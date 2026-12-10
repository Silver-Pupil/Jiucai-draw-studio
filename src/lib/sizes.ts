/** 尺寸预设与规整：与原站一致的 1K/2K/4K × 12 比例。 */

export const STEP = 16
export const MAX_EDGE = 3840
export const MAX_RATIO = 3
export const MIN_PIXELS = 655360
export const MAX_PIXELS = 8294400

export const SIZE_TIERS = {
  '1K': {
    '1:1': '1024x1024',
    '3:2': '1216x832',
    '2:3': '832x1216',
    '7:5': '1184x848',
    '5:7': '848x1184',
    '4:3': '1152x864',
    '3:4': '864x1152',
    '5:4': '1120x896',
    '4:5': '896x1120',
    '16:9': '1344x768',
    '9:16': '768x1344',
    '21:9': '1536x640',
  },
  '2K': {
    '1:1': '1248x1248',
    '3:2': '1536x1024',
    '2:3': '1024x1536',
    '7:5': '1488x1056',
    '5:7': '1056x1488',
    '4:3': '1440x1088',
    '3:4': '1088x1440',
    '5:4': '1392x1120',
    '4:5': '1120x1392',
    '16:9': '1664x928',
    '9:16': '928x1664',
    '21:9': '1904x816',
  },
  '4K': {
    '1:1': '2480x2480',
    '3:2': '3056x2032',
    '2:3': '2032x3056',
    '7:5': '2944x2096',
    '5:7': '2096x2944',
    '4:3': '2880x2160',
    '3:4': '2160x2880',
    '5:4': '2784x2224',
    '4:5': '2224x2784',
    '16:9': '3312x1872',
    '9:16': '1872x3312',
    '21:9': '3808x1632',
  },
} as const

export type SizeTier = keyof typeof SIZE_TIERS
export const SIZE_TIER_LIST: SizeTier[] = ['1K', '2K', '4K']
export const RATIO_LIST = Object.keys(SIZE_TIERS['1K'])

const ceilStep = (v: number) => Math.max(STEP, Math.ceil(v / STEP) * STEP)
const floorStep = (v: number) => Math.max(STEP, Math.floor(v / STEP) * STEP)

/** 将任意宽高规整到 16 的倍数、比例 ≤ 3:1、总像素在允许区间内。 */
export function normalizeDimensions(width: number, height: number) {
  let w = ceilStep(width)
  let h = ceilStep(height)
  const shrink = (k: number) => {
    w = floorStep(w * k)
    h = floorStep(h * k)
  }
  const grow = (k: number) => {
    w = ceilStep(w * k)
    h = ceilStep(h * k)
  }
  for (let i = 0; i < 4; i++) {
    const edge = Math.max(w, h)
    if (edge > MAX_EDGE) shrink(MAX_EDGE / edge)
    if (w / h > MAX_RATIO) w = floorStep(h * MAX_RATIO)
    else if (h / w > MAX_RATIO) h = floorStep(w * MAX_RATIO)
    const pixels = w * h
    if (pixels > MAX_PIXELS) shrink(Math.sqrt(MAX_PIXELS / pixels))
    else if (pixels < MIN_PIXELS) grow(Math.sqrt(MIN_PIXELS / pixels))
  }
  return { width: w, height: h }
}

export function parseSize(size: string): { width: number; height: number } | null {
  const m = /^\s*(\d+)\s*[xX×]\s*(\d+)\s*$/.exec(size || '')
  if (!m) return null
  return { width: Number(m[1]), height: Number(m[2]) }
}

export function parseRatio(input: string): [number, number] | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:xX×/]\s*(\d+(?:\.\d+)?)\s*$/.exec(input || '')
  if (!m) return null
  const a = Number(m[1])
  const b = Number(m[2])
  if (!a || !b) return null
  return [a, b]
}

export function sizeLabel(size: string): string {
  if (!size || size === 'auto') return 'auto'
  return size.replace('x', ' × ')
}

/** 依据尺寸推断最接近的比例（用于参考图/预览占位）。 */
export function ratioOf(size: string): number {
  const p = parseSize(size)
  if (!p) return 1
  return p.width / p.height
}
