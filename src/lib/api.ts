/**
 * OpenAI 兼容接口客户端。
 * - 图像：/v1/images/generations、/v1/images/edits
 * - 新 Responses 模式：/v1/responses（image_generation 工具）
 * - 文本：/v1/chat/completions（SSE 流式）
 * - Gemini 图像：/v1beta/models/{model}:generateContent
 */
import type {
  GenerateRequest,
  GenerateResult,
  GenerationParams,
  ModelCatalog,
} from './types'
import { isGeminiImageModel, isGptImageModel, isImageModel, pickImageModels, pickTextModels } from './models'
import { dataUrlToBlob, toPngBlob } from './utils'

interface KlongRuntimeConfig {
  VITE_DEFAULT_API_URL?: string
  VITE_GET_KEY_URL?: string
  VITE_PROMPT_OPTIMIZER_MODEL?: string
}

declare global {
  interface Window {
    __DRAW_KLONG_RUNTIME_CONFIG__?: KlongRuntimeConfig
  }
}

const runtimeConfig: KlongRuntimeConfig | undefined =
  typeof window === 'undefined' ? undefined : window.__DRAW_KLONG_RUNTIME_CONFIG__

/** 默认接口地址：优先读运行时配置，其次读构建期环境变量。 */
export const FALLBACK_BASE_URL =
  runtimeConfig?.VITE_DEFAULT_API_URL || import.meta.env.VITE_DEFAULT_API_URL || 'https://api.klong.lat'

/** 获取密钥页地址。 */
export const GET_KEY_URL = runtimeConfig?.VITE_GET_KEY_URL || FALLBACK_BASE_URL

/** 规范化 baseUrl：允许用户只填域名，自动补齐 /v1。 */
export function normalizeBaseUrl(input: string): string {
  const raw = (input || '').trim()
  if (!raw) return ''
  const withScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withScheme)
    const parts = url.pathname.split('/').filter(Boolean)
    const v1 = parts.indexOf('v1')
    const keep = v1 >= 0 ? parts.slice(0, v1 + 1) : parts.length ? [...parts, 'v1'] : []
    return `${url.origin}${keep.length ? `/${keep.join('/')}` : ''}`
  } catch {
    return raw.replace(/\/+$/, '')
  }
}

function apiUrl(baseUrl: string, path: string): string {
  const base = normalizeBaseUrl(baseUrl) || normalizeBaseUrl(FALLBACK_BASE_URL)
  const clean = path.replace(/^\/+/, '')
  return base.endsWith('/v1') ? `${base}/${clean}` : `${base}/v1/${clean}`
}

function geminiUrl(baseUrl: string, model: string, action: string): string {
  const base = normalizeBaseUrl(baseUrl) || normalizeBaseUrl(FALLBACK_BASE_URL)
  const root = base.replace(/\/v1\/?$/, '')
  return `${root}/v1beta/models/${encodeURIComponent(model)}:${action}`
}

export class ApiError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function readError(resp: Response): Promise<string> {
  try {
    const data = await resp.json()
    if (data?.message) return String(data.message)
    if (data?.error?.message) return String(data.error.message)
    if (typeof data?.error === 'string') return data.error
    return JSON.stringify(data).slice(0, 300)
  } catch {
    try {
      return (await resp.text()).slice(0, 300)
    } catch {
      return `请求失败（HTTP ${resp.status}）`
    }
  }
}

function authHeaders(apiKey: string): HeadersInit {
  return { Authorization: `Bearer ${apiKey}` }
}

/** 拉取模型目录，并分类为图片模型/文本模型。 */
export async function fetchModelCatalog(opts: {
  baseUrl: string
  apiKey: string
  timeout?: number
}): Promise<ModelCatalog> {
  const { baseUrl, apiKey, timeout = 300 } = opts
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout * 1000)
  try {
    const resp = await fetch(apiUrl(baseUrl, 'models'), {
      headers: authHeaders(apiKey),
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
    const data = await resp.json()
    const list: string[] = []
    const raw = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.models)
        ? data.models
        : Array.isArray(data)
          ? data
          : []
    const seen = new Set<string>()
    for (const item of raw) {
      const id = typeof item === 'string'
        ? item
        : typeof item?.id === 'string'
          ? item.id
          : typeof item?.model === 'string'
            ? item.model
            : typeof item?.name === 'string'
              ? item.name.replace(/^models\//, '')
              : ''
      const model = id.trim()
      const normalized = model.toLowerCase()
      if (model && !seen.has(normalized)) {
        list.push(model)
        seen.add(normalized)
      }
    }
    if (!list.length) throw new ApiError('该密钥没有返回可用模型')
    return {
      models: list,
      imageModels: pickImageModels(list),
      textModels: pickTextModels(list),
    }
  } catch (err) {
    if (err instanceof ApiError) throw err
    if ((err as Error)?.name === 'AbortError') throw new ApiError('请求超时，请检查网络或稍后重试')
    throw new ApiError((err as Error)?.message || '无法连接接口')
  } finally {
    clearTimeout(timer)
  }
}

function imageMime(format: GenerationParams['output_format']) {
  if (format === 'jpeg') return 'image/jpeg'
  if (format === 'webp') return 'image/webp'
  return 'image/png'
}

function b64ToDataUrl(b64: string, mime: string) {
  return b64.startsWith('data:') ? b64 : `data:${mime};base64,${b64}`
}

async function urlToDataUrl(url: string, mime: string, signal?: AbortSignal) {
  const resp = await fetch(url, { signal })
  if (!resp.ok) throw new ApiError(`图片下载失败（HTTP ${resp.status}）`)
  const blob = await resp.blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([blob], { type: mime || blob.type }))
  })
}

function buildImagePayload(prompt: string, params: GenerationParams, model: string, codexCli: boolean) {
  const payload: Record<string, unknown> = {
    model,
    prompt,
    size: params.size,
    output_format: params.output_format,
    moderation: params.moderation,
  }
  if (!codexCli && params.quality) payload.quality = params.quality
  if (params.output_format !== 'png' && params.output_compression != null) {
    payload.output_compression = params.output_compression
  }
  if (params.n > 1) payload.n = params.n
  return payload
}

interface ProviderImage {
  b64?: string
  url?: string
  revised_prompt?: string
}

async function collectImages(
  items: ProviderImage[],
  mime: string,
  signal?: AbortSignal
): Promise<{ images: string[]; revisedPrompts: string[] }> {
  const images: string[] = []
  const revisedPrompts: string[] = []
  for (const item of items) {
    if (item.b64) {
      images.push(b64ToDataUrl(item.b64, mime))
    } else if (item.url) {
      images.push(await urlToDataUrl(item.url, mime, signal))
    }
    revisedPrompts.push(item.revised_prompt || '')
  }
  if (!images.length) throw new ApiError('接口未返回可用图片数据')
  return { images, revisedPrompts }
}

/** 图像生成主入口：自动选择 provider 与 API 模式。 */
export async function generateImages(req: GenerateRequest): Promise<GenerateResult> {
  const { baseUrl, apiKey, model, prompt, params, referenceImages = [], maskImage, signal } = req
  if (!apiKey.trim()) throw new ApiError('请先配置密钥')
  if (!prompt.trim() && !referenceImages.length) throw new ApiError('请填写提示词')

  if (req.protocol === 'gemini' || (!req.protocol && isGeminiImageModel(model))) return generateViaGemini(req)
  if (req.apiMode === 'responses') return generateViaResponses(req)
  if (!isGptImageModel(model) && !isImageModel(model)) {
    // 未知模型仍按 images 接口尝试
  }

  const controller = new AbortController()
  const outerAbort = () => controller.abort()
  signal?.addEventListener('abort', outerAbort)
  const timeout = setTimeout(() => controller.abort(), (req as any).timeout ?? 300_000)

  try {
    const mime = imageMime(params.output_format)
    let resp: Response
    if (referenceImages.length > 0) {
      const form = new FormData()
      const payload = buildImagePayload(prompt, params, model, req.codexCli)
      for (const [k, v] of Object.entries(payload)) form.append(k, String(v))
      for (let i = 0; i < referenceImages.length; i++) {
        const src = referenceImages[i]
        const blob =
          maskImage && i === 0 ? await toPngBlob(src) : await dataUrlToBlob(src)
        const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
        form.append('image[]', blob, `input-${i + 1}.${ext}`)
      }
      if (maskImage) {
        form.append('mask', await toPngBlob(maskImage), 'mask.png')
      }
      resp = await fetch(apiUrl(baseUrl, 'images/edits'), {
        method: 'POST',
        headers: authHeaders(apiKey),
        body: form,
        cache: 'no-store',
        signal: controller.signal,
      })
    } else {
      resp = await fetch(apiUrl(baseUrl, 'images/generations'), {
        method: 'POST',
        headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
        body: JSON.stringify(buildImagePayload(prompt, params, model, req.codexCli)),
        cache: 'no-store',
        signal: controller.signal,
      })
    }
    if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
    const data = await resp.json()
    const raw = Array.isArray(data?.data) ? data.data : data?.data ? [data.data] : []
    if (!raw.length) throw new ApiError('接口未返回图片数据')
    const { images, revisedPrompts } = await collectImages(
      raw.map((d: any) => ({ b64: d.b64_json, url: d.url, revised_prompt: d.revised_prompt })),
      mime,
      controller.signal
    )
    const actual: Partial<GenerationParams> = {}
    if (data?.output_format) actual.output_format = data.output_format
    if (data?.size) actual.size = data.size
    return { images, actualParams: actual, revisedPrompts }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw new ApiError('生成超时，请稍后重试')
    throw err
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', outerAbort)
  }
}

async function generateViaResponses(req: GenerateRequest): Promise<GenerateResult> {
  const { baseUrl, apiKey, model, prompt, params, referenceImages = [], maskImage } = req
  const mime = imageMime(params.output_format)
  const images: string[] = []
  for (const src of referenceImages) images.push(src)

  const tool: Record<string, unknown> = {
    type: 'image_generation',
    action: referenceImages.length ? 'edit' : 'generate',
    size: params.size,
    output_format: params.output_format,
  }
  if (!req.codexCli && params.quality) tool.quality = params.quality
  if (params.output_format !== 'png' && params.output_compression != null) {
    tool.output_compression = params.output_compression
  }
  if (maskImage) tool.input_image_mask = { image_url: maskImage }

  const content: any[] = [{ type: 'input_text', text: prompt }]
  for (const src of images) content.push({ type: 'input_image', image_url: src })
  const body = {
    model,
    input: [{ role: 'user', content }],
    tools: [tool],
    tool_choice: 'required',
  }
  const resp = await fetch(apiUrl(baseUrl, 'responses'), {
    method: 'POST',
    headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: req.signal,
  })
  if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
  const data = await resp.json()

  const found: ProviderImage[] = []
  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (node.type === 'image_generation_call' && typeof node.result === 'string') {
      found.push({ b64: node.result, revised_prompt: node.revised_prompt })
      return
    }
    if (typeof node.result === 'string' && node.result.length > 100 && /image/i.test(node.type || '')) {
      found.push({ b64: node.result })
    }
    for (const key of Object.keys(node)) walk(node[key])
  }
  walk(data)
  if (!found.length) throw new ApiError('Responses 接口未返回图片数据')
  const collected = await collectImages(found, mime, req.signal)
  return { images: collected.images, revisedPrompts: collected.revisedPrompts }
}

async function generateViaGemini(req: GenerateRequest): Promise<GenerateResult> {
  const { baseUrl, apiKey, model, prompt, params, referenceImages = [], maskImage } = req
  const mime = imageMime(params.output_format)
  const parts: any[] = [{ text: prompt }]
  for (const src of [...referenceImages, ...(maskImage ? [maskImage] : [])]) {
    const blob = await toPngBlob(src)
    const b64 = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
      reader.readAsDataURL(blob)
    })
    parts.push({ inlineData: { mimeType: blob.type || 'image/png', data: b64 } })
  }
  const ratio = ratioFromSize(params.size)
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: ratio, imageSize: params.quality === 'high' ? '2K' : '1K' },
    },
  }
  const resp = await fetch(geminiUrl(baseUrl, model, 'generateContent'), {
    method: 'POST',
    headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: req.signal,
  })
  if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
  const data = await resp.json()
  const candidates: any[] = data?.candidates?.[0]?.content?.parts || []
  const items: ProviderImage[] = []
  for (const part of candidates) {
    const inline = part.inlineData || part.inline_data
    const file = part.fileData || part.file_data
    if (inline?.data) items.push({ b64: inline.data })
    else if (file?.fileUri || file?.file_uri) items.push({ url: file.fileUri || file.file_uri })
  }
  if (!items.length) throw new ApiError('Gemini 未返回图片数据')
  const collected = await collectImages(items, mime, req.signal)
  return { images: collected.images, revisedPrompts: collected.revisedPrompts }
}

function ratioFromSize(size: string): string {
  const map: Record<string, string> = {
    '1536x1024': '3:2',
    '1024x1536': '2:3',
    '1792x1024': '16:9',
    '1024x1792': '9:16',
  }
  return map[size] || '1:1'
}

/** 文本对话（SSE 流式），失败时回退为一次性响应。 */
export async function streamChat(opts: {
  baseUrl: string
  apiKey: string
  model: string
  protocol?: 'openai' | 'gemini'
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  signal?: AbortSignal
  onDelta: (text: string) => void
}): Promise<string> {
  const { baseUrl, apiKey, model, protocol, messages, signal, onDelta } = opts
  if (protocol === 'gemini') {
    const systemInstruction = messages.find((message) => message.role === 'system')?.content
    const contents = messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }],
      }))
    const resp = await fetch(geminiUrl(baseUrl, model, 'generateContent'), {
      method: 'POST',
      headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
      }),
      cache: 'no-store',
      signal,
    })
    if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
    const data = await resp.json()
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((part: { text?: string }) => part.text || '')
      .join('')
    if (!text) throw new ApiError('Gemini 未返回文本内容')
    onDelta(text)
    return text
  }
  const resp = await fetch(apiUrl(baseUrl, 'chat/completions'), {
    method: 'POST',
    headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true }),
    cache: 'no-store',
    signal,
  })
  if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
  if (!resp.body) {
    const data = await resp.json()
    const text = data?.choices?.[0]?.message?.content || ''
    onDelta(text)
    return text
  }
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const payload = trimmed.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const json = JSON.parse(payload)
        const delta = json?.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta) {
          full += delta
          onDelta(delta)
        }
      } catch {
        /* 忽略心跳等非 JSON 数据 */
      }
    }
  }
  return full
}

/** 非流式文本补全（提示词优化使用）。 */
export async function completeChat(opts: {
  baseUrl: string
  apiKey: string
  model: string
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  signal?: AbortSignal
}): Promise<string> {
  const { baseUrl, apiKey, model, messages, signal } = opts
  const resp = await fetch(apiUrl(baseUrl, 'chat/completions'), {
    method: 'POST',
    headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: false }),
    cache: 'no-store',
    signal,
  })
  if (!resp.ok) throw new ApiError(await readError(resp), resp.status)
  const data = await resp.json()
  const content = data?.choices?.[0]?.message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((c: any) => (typeof c === 'string' ? c : c?.text || '')).join('')
  }
  throw new ApiError('接口未返回文本内容')
}
