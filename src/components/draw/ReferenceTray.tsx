import { useRef } from 'react'
import { Eraser, ImagePlus, X } from 'lucide-react'
import { cn, fileToDataUrl } from '../../lib/utils'

export function ReferenceTray({
  images,
  maskImage,
  onAdd,
  onRemove,
  onClear,
  onEditMask,
  onOpenMaskFor,
  disabled,
}: {
  images: string[]
  maskImage: string | null
  onAdd: (dataUrls: string[]) => void
  onRemove: (index: number) => void
  onClear: () => void
  onEditMask: () => void
  onOpenMaskFor: (index: number) => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const list: string[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue
      list.push(await fileToDataUrl(file))
    }
    if (list.length) onAdd(list)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {images.map((src, i) => (
          <div
            key={i}
            className={cn(
              'group relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-[var(--ui-muted-surface)]',
              i === 0 && maskImage ? 'border-[#6ea8f7]' : 'border-[var(--ui-divider)]',
            )}
          >
            <img src={src} alt={`参考图 ${i + 1}`} className="h-full w-full object-cover" />
            <button
              aria-label="移除参考图"
              onClick={() => onRemove(i)}
              className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100"
            >
              <X className="h-2.5 w-2.5" />
            </button>
            {i === 0 && maskImage ? (
              <button
                onClick={onEditMask}
                className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-[#3b82f6]/85 py-0.5 text-[9px] font-medium text-white"
              >
                <Eraser className="h-2.5 w-2.5" />
                遮罩主图
              </button>
            ) : (
              <button
                onClick={() => onOpenMaskFor(i)}
                className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/45 py-0.5 text-[9px] text-white opacity-0 transition group-hover:opacity-100"
              >
                <Eraser className="h-2.5 w-2.5" />
                添加遮罩
              </button>
            )}
          </div>
        ))}

        <button
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className="flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-[var(--ui-control-border)] text-[var(--ui-fg-subtle)] transition hover:border-[var(--ui-accent-border-strong)] hover:text-[var(--ui-fg-muted)] disabled:opacity-40"
        >
          <ImagePlus className="h-4 w-4" />
          <span className="text-[9px]">参考图</span>
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
    </div>
  )
}
