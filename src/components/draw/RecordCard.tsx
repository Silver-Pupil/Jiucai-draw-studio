import { useState } from 'react'
import {
  Check,
  Clock,
  Copy,
  Download,
  ImageOff,
  RotateCw,
  SlidersHorizontal,
  Star,
  Trash2,
  Wand2,
} from 'lucide-react'
import type { GenerationRecord } from '../../lib/types'
import { cn, copyText, downloadUrl, formatTime, relativeTime } from '../../lib/utils'
import { sizeLabel } from '../../lib/sizes'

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
  onCopyPrompt: (prompt: string) => void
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
  onCopyPrompt,
  onDragStart,
  onDrop,
}: RecordCardProps) {
  const [dragOver, setDragOver] = useState(false)
  const running = record.status === 'running'
  const failed = record.status === 'error'
  const images = record.images || []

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
        'ui-image-card group relative flex flex-col overflow-hidden rounded-2xl border transition',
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
      <div className="relative">
        {running && (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-3 bg-[var(--ui-muted-surface)]">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--ui-fg-subtle)] border-t-transparent" />
            <span className="text-xs ui-text-muted">正在生成...</span>
          </div>
        )}
        {!running && failed && (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 bg-[var(--ui-muted-surface)] px-4 text-center">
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
          <div className={cn('grid gap-0.5 bg-[var(--ui-muted-surface)]', images.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
            {images.map((src, i) => (
              <button
                key={i}
                onClick={() => onPreview(record, i)}
                className="group/img relative block overflow-hidden bg-black/5"
              >
                <img
                  src={src}
                  alt={record.prompt}
                  loading="lazy"
                  className="block h-full w-full object-cover transition duration-300 group-hover/img:scale-[1.02]"
                />
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover/img:bg-black/20 group-hover/img:opacity-100">
                  <span className="rounded-full bg-black/50 px-2.5 py-1 text-[10px] text-white backdrop-blur">查看</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 信息区 */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 flex-1 text-[12px] leading-5 text-[var(--ui-fg-strong)]" title={record.prompt}>
            {record.prompt || '（无提示词）'}
          </p>
          {!running && (
            <button
              aria-label="复制"
              onClick={() => onCopyPrompt(record.prompt)}
              className="mt-0.5 shrink-0 rounded-md p-1 ui-label-muted opacity-0 transition hover:opacity-70 group-hover:opacity-100"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] ui-label-muted">
          <span className="truncate">{record.model}</span>
          <span>·</span>
          <span>{sizeLabel(record.actualParams?.size || record.params.size)}</span>
          {record.params.n > 1 && (
            <>
              <span>·</span>
              <span>{images.length || record.params.n} 张</span>
            </>
          )}
          <span className="ml-auto flex items-center gap-1" title={formatTime(record.createdAt)}>
            <Clock className="h-3 w-3" />
            {relativeTime(record.createdAt)}
          </span>
        </div>

        {!running && (
          <div className="flex items-center gap-0.5 border-t border-[var(--ui-divider)] pt-2">
            <button
              aria-label={record.favorite ? '取消收藏' : '收藏'}
              onClick={() => onFavorite(record.id)}
              className={cn(
                'rounded-lg p-1.5 transition hover:bg-[var(--ui-action-hover-bg)]',
                record.favorite ? 'text-amber-500' : 'ui-label-muted',
              )}
            >
              <Star className={cn('h-3.5 w-3.5', record.favorite && 'fill-current')} />
            </button>
            <button
              aria-label="下载"
              disabled={!images.length}
              onClick={() => images.forEach((src, i) => setTimeout(() => downloadUrl(src, `klong-${record.createdAt}-${i + 1}.png`), i * 120))}
              className="rounded-lg p-1.5 ui-label-muted transition hover:bg-[var(--ui-action-hover-bg)] disabled:opacity-30"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              aria-label="编辑输出"
              disabled={!images.length}
              onClick={() => onEditOutput(record)}
              className="rounded-lg p-1.5 ui-label-muted transition hover:bg-[var(--ui-action-hover-bg)] disabled:opacity-30"
            >
              <Wand2 className="h-3.5 w-3.5" />
            </button>
            <button
              aria-label="复用配置"
              onClick={() => onReuse(record)}
              className="rounded-lg p-1.5 ui-label-muted transition hover:bg-[var(--ui-action-hover-bg)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
            {failed && (
              <button
                aria-label="重试任务"
                onClick={() => onRetry(record)}
                className="rounded-lg p-1.5 ui-label-muted transition hover:bg-[var(--ui-action-hover-bg)]"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              aria-label="删除记录"
              onClick={() => onDelete(record.id)}
              className="ml-auto rounded-lg p-1.5 ui-label-muted transition hover:bg-[var(--ui-danger-bg)] hover:text-[var(--ui-danger-fg)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
