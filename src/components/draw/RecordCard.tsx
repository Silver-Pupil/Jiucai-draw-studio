import { useState } from 'react'
import {
  Check,
  Clock,
  MoreHorizontal,
  Download,
  ImageOff,
  RotateCw,
  SlidersHorizontal,
  Star,
  Trash2,
  Wand2,
} from 'lucide-react'
import type { GenerationRecord } from '../../lib/types'
import { cn, downloadUrl } from '../../lib/utils'
import { parseSize } from '../../lib/sizes'

interface RecordCardProps {
  record: GenerationRecord
  selected: boolean
  onToggleSelect: (id: string) => void
  onFavorite: (id: string) => void
  onDelete: (id: string) => void
  onRetry: (record: GenerationRecord) => void
  onReuse: (record: GenerationRecord) => void
  onEditOutput: (record: GenerationRecord) => void
  onPreview: (record: GenerationRecord, index: number) => void
  onDragStart?: (id: string) => void
  onDrop?: (id: string) => void
}

export function RecordCard({
  record,
  selected,
  onToggleSelect,
  onFavorite,
  onDelete,
  onRetry,
  onReuse,
  onEditOutput,
  onPreview,
  onDragStart,
  onDrop,
}: RecordCardProps) {
  const [dragOver, setDragOver] = useState(false)
  const running = record.status === 'running'
  const failed = record.status === 'error'
  const images = record.images || []
  const [menuOpen, setMenuOpen] = useState(false)
  const [imageSize, setImageSize] = useState<{ src: string; width: number; height: number }>()
  const size = imageSize?.src === images[0] ? imageSize : parseSize(record.actualParams?.size || record.params.size)
  const seconds = Math.max(0, Math.floor((record.durationMs ?? ((record.finishedAt ?? record.createdAt) - record.createdAt)) / 1000))
  const duration = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const actionClass = 'ui-card-action grid h-7 w-7 place-items-center rounded-full disabled:opacity-30 sm:h-8 sm:w-8'

  const selectOrPreview = (event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey) onToggleSelect(record.id)
    else onPreview(record, 0)
  }

  return (
    <article
      draggable={!running}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', record.id)
        onDragStart?.(record.id)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        onDrop?.(record.id)
      }}
      className={cn(
        'ui-image-card group relative flex flex-col rounded-2xl border transition',
        menuOpen && 'z-20',
        'hover:shadow-[var(--ui-card-hover-shadow)]',
        selected && 'ui-image-card-selected',
        dragOver && 'ui-drag-target',
        running && 'image-card-running',
      )}
    >
      {/* 选择标记 */}
      <button
        aria-label={selected ? '取消选择' : '选择当前记录'}
        onClick={(e) => {
          e.stopPropagation()
          onToggleSelect(record.id)
        }}
        className={cn(
          'absolute left-2 top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border text-white transition',
          selected
            ? 'border-[var(--ui-primary-bg)] bg-[var(--ui-primary-bg)] opacity-100'
            : 'border-white/70 bg-black/25 opacity-0 backdrop-blur group-hover:opacity-100',
        )}
      >
        {selected ? <Check className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full bg-white/80" />}
      </button>

      {/* 状态 */}
      <div className="absolute right-2 top-2 z-20 flex items-center gap-1.5">
        {running && (
          <span className="ui-status-pill-running flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            生成中
          </span>
        )}
        {failed && (
          <span className="ui-status-pill-error rounded-full px-2 py-0.5 text-[10px] font-medium">失败</span>
        )}
        {record.favorite && !running && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur">
            <Star className="h-3 w-3 fill-current" />
          </span>
        )}
      </div>

      {/* 图片区域 */}
      <div className="ui-image-preview relative aspect-[4/3] overflow-hidden rounded-t-2xl">
        {running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--ui-muted-surface)]">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--ui-fg-subtle)] border-t-transparent" />
            <span className="text-xs ui-text-muted">正在生成...</span>
          </div>
        )}
        {!running && failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--ui-muted-surface)] px-4 text-center">
            <ImageOff className="h-6 w-6 text-[var(--ui-danger-fg)]" />
            <span className="line-clamp-3 text-[11px] ui-text-muted">{record.error || '生成失败'}</span>
            <button
              onClick={() => onRetry(record)}
              className="ui-button-outline mt-1 flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs"
            >
              <RotateCw className="h-3.5 w-3.5" />
              重试任务
            </button>
          </div>
        )}
        {!running && !failed && (
          <button type="button" onClick={selectOrPreview} aria-label="打开完成记录详情" className="absolute inset-0 w-full">
            {images[0] ? (
              <img src={images[0]} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"
                onLoad={({ currentTarget }) => setImageSize({ src: images[0], width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} />
            ) : <ImageOff className="mx-auto h-8 w-8 ui-label-muted" />}
            {size && <span className="ui-image-info-pill absolute left-2.5 top-2.5 font-mono">{size.width}×{size.height}</span>}
            {images.length > 1 && <span className="ui-image-info-pill absolute bottom-2.5 right-2.5">{images.length} 张</span>}
          </button>
        )}
      </div>

      <div className="space-y-2 px-2 py-2 sm:p-3">
        <div className="flex items-center gap-1.5 overflow-hidden">
          {[record.params.size === 'auto' ? 'auto' : record.params.size, record.params.quality, String(record.params.n)].map((value, index) => (
            <span key={index} className="ui-tag-pill truncate rounded-full px-2 py-0.5 text-[11px] font-medium">{value}</span>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <span className="inline-flex min-w-0 items-center gap-1 text-xs ui-label-muted" title={record.prompt}>
            <Clock className="h-3.5 w-3.5 shrink-0" />{duration}
          </span>
          {!running && (
            <div className="flex shrink-0 items-center gap-0.5">
              {failed && <button type="button" title="重试任务" aria-label="重试任务" onClick={() => onRetry(record)} className={actionClass}><RotateCw className="h-4 w-4" /></button>}
              <button type="button" title="复用配置" aria-label="复用配置" onClick={() => onReuse(record)} className={actionClass}><SlidersHorizontal className="h-4 w-4" /></button>
              <button type="button" title="编辑输出" aria-label="编辑输出" disabled={!images.length} onClick={() => onEditOutput(record)} className={actionClass}><Wand2 className="h-4 w-4" /></button>
              <button type="button" title="删除记录" aria-label="删除记录" onClick={() => onDelete(record.id)} className={cn(actionClass, 'ui-card-action-danger')}><Trash2 className="h-4 w-4" /></button>
              <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false) }} onKeyDown={(event) => {
                if (event.key === 'Escape' && menuOpen) {
                  setMenuOpen(false)
                  event.currentTarget.querySelector('button')?.focus()
                }
              }}>
                <button type="button" title="图片操作" aria-label="图片操作" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className={actionClass}><MoreHorizontal className="h-4 w-4" /></button>
                {menuOpen && (
                  <div className="ui-glass-popover ui-dropdown-popover absolute bottom-full right-0 z-30 mb-1 w-32 rounded-2xl p-1.5">
                    <button type="button" className="ui-menu-item flex w-full items-center gap-2 rounded-xl p-2 text-xs" onClick={() => { onFavorite(record.id); setMenuOpen(false) }}><Star className="h-4 w-4" />{record.favorite ? '取消收藏' : '收藏'}</button>
                    <button type="button" disabled={!images.length} className="ui-menu-item flex w-full items-center gap-2 rounded-xl p-2 text-xs disabled:opacity-40" onClick={() => {
                      images.forEach((src, index) => setTimeout(() => downloadUrl(src, `klong-${record.createdAt}-${index + 1}.${record.params.output_format}`), index * 120))
                      setMenuOpen(false)
                    }}><Download className="h-4 w-4" />下载</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
