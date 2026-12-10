import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, Wand2, X } from 'lucide-react'
import type { GenerationRecord } from '../../lib/types'
import { copyText, downloadUrl, formatTime, cn } from '../../lib/utils'
import { sizeLabel } from '../../lib/sizes'
import { useAppStore } from '../../store/appStore'

export function DetailDialog({
  open,
  record,
  index,
  onClose,
  onEditOutput,
}: {
  open: boolean
  record: GenerationRecord | null
  index: number
  onClose: () => void
  onEditOutput: (record: GenerationRecord) => void
}) {
  const [current, setCurrent] = useState(index)
  const pushToast = useAppStore((s) => s.pushToast)

  useEffect(() => {
    if (open) setCurrent(index)
  }, [open, index])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') setCurrent((c) => Math.max(0, c - 1))
      if (e.key === 'ArrowRight')
        setCurrent((c) => Math.min((record?.images.length || 1) - 1, c + 1))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose, record])

  if (!open || !record) return null
  const total = record.images.length
  const src = record.images[current]

  return (
    <div className="ui-modal-backdrop fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-6" onClick={onClose}>
      <div
        className="animate-modal-in flex max-h-[94vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-[26px] border border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] shadow-2xl lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black/90 p-3">
          {src ? (
            <img src={src} alt={record.prompt} className="max-h-[62vh] w-auto max-w-full object-contain lg:max-h-[80vh]" />
          ) : (
            <div className="py-20 text-sm text-white/60">图片不存在</div>
          )}
          {total > 1 && (
            <>
              <button
                disabled={current === 0}
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={current >= total - 1}
                onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                {record.images.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrent(i)}
                    className={cn('h-1.5 w-1.5 rounded-full transition', i === current ? 'bg-white' : 'bg-white/35')}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto p-5 lg:w-[340px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">图片详情</h3>
              <p className="mt-0.5 text-[11px] ui-label-muted">{formatTime(record.createdAt)}</p>
            </div>
            <button onClick={onClose} className="rounded-lg p-1 ui-label-muted hover:opacity-70">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-xl border border-[var(--ui-divider)] p-3">
            <div className="mb-1 text-[10px] font-medium ui-label-muted">提示词</div>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-[12px] leading-5">{record.prompt || '（无提示词）'}</p>
            {record.revisedPrompts?.[current] && (
              <p className="mt-2 border-t border-[var(--ui-divider)] pt-2 text-[11px] ui-text-muted">
                实际响应：{record.revisedPrompts[current]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {[
              ['模型', record.model],
              ['尺寸', sizeLabel(record.actualParams?.size || record.params.size)],
              ['质量', record.params.quality],
              ['格式', record.params.output_format.toUpperCase()],
              ['数量', String(record.params.n)],
              ['审核', record.params.moderation],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-lg border border-[var(--ui-divider)] px-2 py-1.5">
                <span className="ui-label-muted">{k}</span>
                <span className="max-w-[120px] truncate font-medium">{v}</span>
              </div>
            ))}
          </div>

          <div className="mt-auto flex flex-col gap-1.5 pt-2">
            <button
              onClick={async () => {
                const ok = await copyText(record.prompt)
                pushToast(ok ? '提示词已复制' : '复制失败', ok ? 'success' : 'error')
              }}
              className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              复制提示词
            </button>
            <button
              onClick={() => src && downloadUrl(src, `klong-${record.createdAt}.png`)}
              className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              下载图片
            </button>
            <button
              onClick={() => onEditOutput(record)}
              className="ui-button-primary flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium"
            >
              <Wand2 className="h-3.5 w-3.5" />
              编辑输出
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
