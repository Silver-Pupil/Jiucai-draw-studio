import { useEffect, useMemo, useState } from 'react'
import { Frame, Maximize, Ruler } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { cn } from '../../lib/utils'
import {
  RATIO_LIST,
  SIZE_TIERS,
  SIZE_TIER_LIST,
  normalizeDimensions,
  parseRatio,
  parseSize,
  type SizeTier,
} from '../../lib/sizes'

type Mode = 'auto' | 'ratio' | 'custom'

const RATIO_VISUAL: Record<string, { w: number; h: number }> = {
  '1:1': { w: 40, h: 40 },
  '3:2': { w: 48, h: 32 },
  '2:3': { w: 32, h: 48 },
  '7:5': { w: 48, h: 34 },
  '5:7': { w: 34, h: 48 },
  '4:3': { w: 46, h: 35 },
  '3:4': { w: 35, h: 46 },
  '5:4': { w: 47, h: 38 },
  '4:5': { w: 38, h: 47 },
  '16:9': { w: 50, h: 28 },
  '9:16': { w: 28, h: 50 },
  '21:9': { w: 52, h: 22 },
}

export function SizeDialog({
  open,
  value,
  onClose,
  onConfirm,
}: {
  open: boolean
  value: string
  onClose: () => void
  onConfirm: (size: string) => void
}) {
  const [mode, setMode] = useState<Mode>('auto')
  const [tier, setTier] = useState<SizeTier>('1K')
  const [ratio, setRatio] = useState('1:1')
  const [customRatio, setCustomRatio] = useState('')
  const [width, setWidth] = useState('1024')
  const [height, setHeight] = useState('1024')

  useEffect(() => {
    if (!open) return
    if (!value || value === 'auto') {
      setMode('auto')
      return
    }
    const parsed = parseSize(value)
    if (parsed) {
      setMode('custom')
      setWidth(String(parsed.width))
      setHeight(String(parsed.height))
      const found = (Object.keys(SIZE_TIERS) as SizeTier[]).find((t) =>
        (Object.keys(SIZE_TIERS[t]) as string[]).some((r) => SIZE_TIERS[t][r as keyof (typeof SIZE_TIERS)[SizeTier]] === value),
      )
      if (found) setTier(found)
    }
  }, [open, value])

  const resolved = useMemo(() => {
    if (mode === 'auto') return 'auto'
    if (mode === 'ratio') {
      const custom = parseRatio(customRatio)
      if (customRatio.trim() && custom) {
        const base = parseSize(SIZE_TIERS[tier]['1:1'])!
        const w = base.width
        const target = normalizeDimensions(Math.round(w * (custom[0] / custom[1])), w)
        return `${target.width}x${target.height}`
      }
      return SIZE_TIERS[tier][ratio as keyof (typeof SIZE_TIERS)[SizeTier]]
    }
    const p = normalizeDimensions(Number(width) || 1024, Number(height) || 1024)
    return `${p.width}x${p.height}`
  }, [mode, tier, ratio, customRatio, width, height])

  const normalized = parseSize(resolved || '') || null

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={600}
      title="设置图像尺寸"
      icon={
        <span className="ui-section-icon h-8 w-8 rounded-xl">
          <Frame className="h-4 w-4" />
        </span>
      }
      subtitle="由于模型限制，最终输出会自动规整到合法尺寸：宽高均为 16 的倍数，最大边长 3840px，宽高比不超过 3:1，总像素限制为 655360-8294400。"
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="text-[11px] ui-text-muted">
            {normalized ? (
              <>
                将使用 <span className="font-medium text-[var(--ui-fg-strong)]">{normalized.width} × {normalized.height}</span>
              </>
            ) : (
              '不向模型传递具体的分辨率参数'
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="ui-button-outline h-9 rounded-xl border px-4 text-sm">
              取消
            </button>
            <button
              onClick={() => {
                onConfirm(resolved)
                onClose()
              }}
              className="ui-button-primary h-9 rounded-xl border px-4 text-sm font-medium"
            >
              确定
            </button>
          </div>
        </div>
      }
    >
      <div className="ui-segmented mb-4 flex w-full">
        {[
          { key: 'auto' as const, label: '自动', icon: <Maximize className="h-3.5 w-3.5" /> },
          { key: 'ratio' as const, label: '按比例', icon: <Ruler className="h-3.5 w-3.5" /> },
          { key: 'custom' as const, label: '自定义宽高', icon: <Frame className="h-3.5 w-3.5" /> },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setMode(item.key)}
            className={cn(
              'ui-segmented-item flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium transition',
              mode === item.key && 'ui-segmented-item-active',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {mode === 'auto' && (
        <div className="ui-empty-state w-full max-w-none items-start rounded-2xl p-4">
          <div className="text-sm font-medium text-[var(--ui-fg-strong)]">自动尺寸</div>
          <p className="text-xs ui-text-muted">不向模型传递具体的分辨率参数，由模型自己决定生成尺寸。</p>
        </div>
      )}

      {mode === 'ratio' && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-medium ui-label-muted">基准分辨率</span>
            <span className="text-[11px] font-medium ui-label-muted">图像比例</span>
          </div>
          <div className="flex items-start gap-4">
            <div className="ui-segmented flex-col p-1">
              {SIZE_TIER_LIST.map((t) => (
                <button
                  key={t}
                  onClick={() => setTier(t)}
                  className={cn(
                    'ui-segmented-item h-9 w-14 rounded-lg text-xs font-medium',
                    tier === t && 'ui-segmented-item-active',
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {RATIO_LIST.map((r) => {
                const visual = RATIO_VISUAL[r] || { w: 40, h: 40 }
                return (
                  <button
                    key={r}
                    onClick={() => {
                      setRatio(r)
                      setCustomRatio('')
                    }}
                    className={cn(
                      'ui-choice flex flex-col items-center gap-1.5 py-2 text-[11px]',
                      ratio === r && !customRatio.trim() && 'ui-choice-active',
                    )}
                  >
                    <span
                      className="rounded-[3px] border border-[var(--ui-fg-subtle)]"
                      style={{ width: visual.w, height: visual.h }}
                    />
                    {r}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-medium ui-label-muted">自定义比例</div>
            <input
              value={customRatio}
              onChange={(e) => setCustomRatio(e.target.value)}
              placeholder="例如 5:4 / 2.39:1"
              className="ui-input h-9 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
            />
          </div>
        </div>
      )}

      {mode === 'custom' && (
        <div>
          <div className="mb-1.5 text-[11px] font-medium ui-label-muted">输入具体像素值</div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] ui-text-muted">宽度 (Width)</span>
              <input
                type="number"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                placeholder="例如 1024"
                className="ui-input h-9 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] ui-text-muted">高度 (Height)</span>
              <input
                type="number"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="例如 1024"
                className="ui-input h-9 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
              />
            </label>
          </div>
          <p className="mt-2 text-[11px] ui-label-muted">输出会自动调整为 16 的倍数，并落在允许的像素区间内。</p>
        </div>
      )}
    </Modal>
  )
}
