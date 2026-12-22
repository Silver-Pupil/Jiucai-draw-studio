import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, Heart, RotateCw, Trash2, Wand2, X, ZoomIn } from 'lucide-react'
import type { GenerationRecord } from '../../lib/types'
import { copyText, downloadUrl, formatTime, cn } from '../../lib/utils'
import { sizeLabel } from '../../lib/sizes'
import { useAppStore } from '../../store/appStore'

interface DetailDialogProps {
  open: boolean
  record: GenerationRecord | null
  index: number
  onClose: () => void
  onEditOutput: (record: GenerationRecord) => void
  onRetry?: (record: GenerationRecord) => void
  onReuse?: (record: GenerationRecord) => void
  onDelete?: (record: GenerationRecord) => void
  onFavorite?: (record: GenerationRecord) => void
}

export function DetailDialog({ open, record, index, onClose, onEditOutput, onRetry, onReuse, onDelete, onFavorite }: DetailDialogProps) {
  const [current, setCurrent] = useState(index)
  const [lightbox, setLightbox] = useState(false)
  const [scale, setScale] = useState(1)
  const pushToast = useAppStore((s) => s.pushToast)

  useEffect(() => {
    if (open) {
      setCurrent(index)
      setLightbox(false)
      setScale(1)
    }
  }, [open, index])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightbox) setLightbox(false)
        else onClose()
      }
      if (e.key === 'ArrowLeft') setCurrent((c) => Math.max(0, c - 1))
      if (e.key === 'ArrowRight') setCurrent((c) => Math.min((record?.images.length || 1) - 1, c + 1))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose, record, lightbox])

  if (!open || !record) return null
  const total = record.images.length
  const src = record.images[current]
  const actual = record.actualParams || record.params
  const move = (next: number) => setCurrent(Math.max(0, Math.min(total - 1, next)))

  return (
    <>
      <div className="ui-modal-backdrop fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-6" onClick={onClose}>
        <div className="animate-modal-in flex max-h-[94vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-[26px] border border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] shadow-2xl lg:flex-row" onClick={(e) => e.stopPropagation()}>
          <div className="relative flex min-h-[310px] min-w-0 flex-1 items-center justify-center bg-black/90 p-3">
            {src ? <img src={src} alt={record.prompt} onClick={() => setLightbox(true)} className="max-h-[62vh] w-auto max-w-full cursor-zoom-in object-contain lg:max-h-[80vh]" /> : <div className="py-20 text-sm text-white/60">图片不存在</div>}
            <button type="button" onClick={() => setLightbox(true)} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/85 backdrop-blur" title="放大查看"><ZoomIn className="h-4 w-4" /></button>
            {total > 1 && <>
              <button disabled={current === 0} onClick={() => move(current - 1)} className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
              <button disabled={current >= total - 1} onClick={() => move(current + 1)} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] text-white/85">{current + 1} / {total}</span>
            </>}
          </div>

          <div className="flex w-full shrink-0 flex-col overflow-y-auto lg:w-[370px]">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--ui-divider)] p-5 pb-3"><div><h3 className="text-sm font-semibold">生成结果</h3><p className="mt-0.5 text-[11px] ui-label-muted">创建于 {formatTime(record.createdAt)}</p></div><button onClick={onClose} className="rounded-lg p-1 ui-label-muted hover:opacity-70"><X className="h-4 w-4" /></button></div>
            <div className="space-y-4 p-5">
              <section><div className="mb-1 flex items-center justify-between"><h4 className="text-[10px] font-medium uppercase tracking-wider ui-label-muted">输入内容</h4><button onClick={async () => pushToast((await copyText(record.prompt)) ? '提示词已复制' : '复制失败', 'success')} className="rounded-md p-1 ui-label-muted" title="复制提示词"><Copy className="h-3.5 w-3.5" /></button></div><p className="whitespace-pre-wrap text-[12px] leading-5">{record.prompt || '（无提示词）'}</p>{record.revisedPrompts?.[current] && <p className="mt-2 border-t border-[var(--ui-divider)] pt-2 text-[11px] ui-text-muted">实际响应：{record.revisedPrompts[current]}</p>}</section>
              <section><h4 className="mb-2 text-[10px] font-medium uppercase tracking-wider ui-label-muted">参数配置</h4><div className="grid grid-cols-2 gap-2 text-[11px]">{[['尺寸', sizeLabel(actual.size || 'auto')], ['质量', actual.quality], ['格式', actual.output_format?.toUpperCase()], ['审核', actual.moderation], ['数量', String(actual.n)], ...(actual.output_compression != null ? [['压缩率', String(actual.output_compression)]] : [])].map(([k, v]) => <div key={k} className="ui-metric-card"><div className="ui-label-muted">{k}</div><div className="mt-1 font-medium">{v || '-'}</div></div>)}</div></section>
              <div className="text-[11px] ui-label-muted">模型：<span className="font-medium text-[var(--ui-fg-strong)]">{record.model}</span>{record.durationMs != null && <> · 耗时 {Math.floor(record.durationMs / 1000)}s</>}</div>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[var(--ui-divider)] p-4">
              {(record.status === 'error' || record.status === 'done') && <button onClick={() => onRetry?.(record)} className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs"><RotateCw className="h-3.5 w-3.5" />{record.status === 'error' ? '重试任务' : '重新生成'}</button>}
              <button onClick={() => onReuse?.(record)} className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs"><Copy className="h-3.5 w-3.5" />复用配置</button>
              <button onClick={() => onEditOutput(record)} disabled={!total} className="ui-button-primary flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs disabled:opacity-50"><Wand2 className="h-3.5 w-3.5" />编辑输出</button>
              <button onClick={() => src && downloadUrl(src, `klong-${record.createdAt}-${current + 1}.png`)} className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs"><Download className="h-3.5 w-3.5" />下载图片</button>
              <button onClick={() => onDelete?.(record)} className="ui-danger-panel flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--ui-danger-border)] text-xs"><Trash2 className="h-3.5 w-3.5" />删除记录</button>
              <button onClick={() => onFavorite?.(record)} className={cn('flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs', record.favorite ? 'ui-button-primary' : 'ui-button-outline')}><Heart className={cn('h-3.5 w-3.5', record.favorite && 'fill-current')} />{record.favorite ? '已收藏' : '收藏记录'}</button>
            </div>
          </div>
        </div>
      </div>

      {lightbox && src && <div className="fixed inset-0 z-[110] flex items-center justify-center select-none" onClick={() => setLightbox(false)} onWheel={(e) => { e.preventDefault(); setScale((v) => Math.max(1, Math.min(4, v * (e.deltaY < 0 ? 1.15 : 0.87)))) }}><div className="absolute inset-0 bg-black/75 backdrop-blur-md" /><button onClick={(e) => { e.stopPropagation(); setLightbox(false) }} className="absolute right-4 top-4 z-10 rounded-full bg-black/45 p-2 text-white"><X className="h-5 w-5" /></button>{total > 1 && <><button onClick={(e) => { e.stopPropagation(); move(current - 1) }} className="absolute left-4 top-1/2 z-10 rounded-full bg-black/45 p-2 text-white"><ChevronLeft className="h-5 w-5" /></button><button onClick={(e) => { e.stopPropagation(); move(current + 1) }} className="absolute right-4 top-1/2 z-10 rounded-full bg-black/45 p-2 text-white"><ChevronRight className="h-5 w-5" /></button></>}<img src={src} alt={record.prompt} onClick={(e) => e.stopPropagation()} onDoubleClick={() => setScale((v) => v > 1 ? 1 : 3)} style={{ transform: `scale(${scale})` }} className="relative z-[1] max-h-[85vh] max-w-[85vw] rounded-lg object-contain shadow-2xl transition-transform" /></div>}
    </>
  )
}