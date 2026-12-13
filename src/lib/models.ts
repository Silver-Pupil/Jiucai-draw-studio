/** 模型能力识别：与原站一致的命名约定判定。 */

const GPT_IMAGE_2_FAMILY = new Set([
  'gpt-image-2',
  'gpt-image-2.5',
  'gpt-image-2.5-flare',
  'gpt-image-2.5-sunburst',
  'gpt-image-2-exact',
  'gpt-image-2.5-exact',
  'gpt-image-2-vip',
  'gpt-image-2-high',
])

export const DEFAULT_IMAGE_MODEL = 'gpt-image-2'
export const DEFAULT_TEXT_MODEL = 'gpt-5.5'
export const PROMPT_OPTIMIZER_MODEL = 'gpt-5.5'

export function isGptImageModel(model: string): boolean {
  const m = (model || '').trim().toLowerCase()
  if (!m) return false
  return (m.startsWith('gpt-image-') && !m.includes('-codex')) || m.startsWith('nano-banana')
}

export function isGeminiImageModel(model: string): boolean {
  const m = (model || '').trim().toLowerCase()
  return m.startsWith('gemini-') && m.includes('image')
}

export function isImageModel(model: string): boolean {
  return isGptImageModel(model) || isGeminiImageModel(model)
}

export function providerOf(model: string): 'gemini' | 'openai' {
  return /^gemini(?:[-/]|$)/i.test((model || '').trim()) ? 'gemini' : 'openai'
}

export function isGptImage2Family(model: string): boolean {
  return GPT_IMAGE_2_FAMILY.has((model || '').trim().toLowerCase())
}

/** 从模型列表中筛出图片模型，去重并保持顺序。 */
export function pickImageModels(models: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of models || []) {
    if (!isImageModel(m)) continue
    const t = m.trim()
    if (seen.has(t)) continue
    seen.add(t)
    out.push(t)
  }
  return out
}

const NON_CHAT_MODEL_MARKERS = [
  'audio',
  'dall',
  'embedding',
  'image',
  'moderation',
  'rerank',
  'speech',
  'tts',
  'transcribe',
  'whisper',
]

/** 文本模型：过滤出可参与对话的模型，并排除图像、音频和嵌入模型。 */
export function pickTextModels(models: string[]): string[] {
  return (models || []).filter((model) => {
    const normalized = (model || '').trim().toLowerCase()
    return normalized && !NON_CHAT_MODEL_MARKERS.some((marker) => normalized.includes(marker)) && !isImageModel(normalized)
  })
}

export function modelLabel(model: string, channelName?: string): string {
  return channelName ? `${model} · ${channelName}` : model
}

export function keyMask(key: string): string {
  const k = (key || '').trim()
  if (!k) return ''
  if (k.length <= 8) return `${k.slice(0, 2)}****`
  return `${k.slice(0, 3)}****${k.slice(-4)}`
}
