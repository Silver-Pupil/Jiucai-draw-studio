import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function uid(prefix = '') {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

export function formatTime(ts: number) {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function relativeTime(ts: number) {
  const diff = Date.now() - ts
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return formatTime(ts)
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

export function downloadUrl(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.target = '_blank'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function extOfMime(mime: string) {
  if (mime.includes('jpeg')) return 'jpg'
  if (mime.includes('webp')) return 'webp'
  return 'png'
}

/** 读取文件为 dataURL。 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error || new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

export async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

/** dataURL -> Blob */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  if (dataUrl.startsWith('data:')) {
    const [head, body] = dataUrl.split(',')
    const mime = /data:([^;]+)/.exec(head)?.[1] || 'image/png'
    const bin = atob(body)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: mime })
  }
  const resp = await fetch(dataUrl)
  return resp.blob()
}

/** 统一转 PNG（遮罩/编辑接口要求 png）。 */
export async function toPngBlob(dataUrl: string): Promise<Blob> {
  const img = await loadImage(dataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 Canvas')
  ctx.drawImage(img, 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b)
      else reject(new Error('图片导出失败'))
    }, 'image/png')
  })
}

/** 压缩过大的参考图，避免请求体过大。 */
export async function compressImage(dataUrl: string, maxEdge = 2048): Promise<string> {
  const img = await loadImage(dataUrl)
  const long = Math.max(img.naturalWidth, img.naturalHeight)
  if (long <= maxEdge) return dataUrl
  const scale = maxEdge / long
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}

/** 把遮罩编辑器的画布导出为“白色可编辑区域 + 透明锁定区域”的 mask.png */
export async function buildMaskPng(
  imageDataUrl: string,
  paintCanvas: HTMLCanvasElement
): Promise<string> {
  const img = await loadImage(imageDataUrl)
  const w = img.naturalWidth
  const h = img.naturalHeight
  const painted = document.createElement('canvas')
  painted.width = w
  painted.height = h
  const pctx = painted.getContext('2d')
  if (!pctx) throw new Error('当前浏览器不支持 Canvas')
  pctx.drawImage(paintCanvas, 0, 0, w, h)

  const src = painted.getContext('2d')!.getImageData(0, 0, w, h)
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const octx = out.getContext('2d')!
  const outData = octx.createImageData(w, h)
  for (let i = 0; i < src.data.length; i += 4) {
    const paintedAlpha = src.data[i + 3]
    // 约定：涂抹区域（要编辑）在 mask 中透明，未涂抹区域保持不透明。
    const editable = paintedAlpha > 12
    outData.data[i] = 255
    outData.data[i + 1] = 255
    outData.data[i + 2] = 255
    outData.data[i + 3] = editable ? 0 : 255
  }
  octx.putImageData(outData, 0, 0)
  return out.toDataURL('image/png')
}

export function useCoarsePointer() {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
}
