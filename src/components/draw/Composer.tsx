import { useEffect, useMemo, useRef } from 'react'
import { fileToDataUrl } from '../../lib/utils'
import { ArrowRight, Eraser, Paperclip, Square, Wand2 } from 'lucide-react'
import type { ApiChannel, GenerationParams, Settings } from '../../lib/types'
import { cn } from '../../lib/utils'
import { Select } from '../ui/Select'
import { sizeLabel } from '../../lib/sizes'
import { ReferenceTray } from './ReferenceTray'

interface ComposerProps {
  prompt: string
  onPromptChange: (v: string) => void
  params: GenerationParams
  onParamsChange: (patch: Partial<GenerationParams>) => void
  settings: Settings
  channels: ApiChannel[]
  activeChannelId: string | null
  onModelChange: (model: string, channelId: string) => void
  referenceImages: string[]
  maskImage: string | null
  onAddReferences: (urls: string[]) => void
  onRemoveReference: (i: number) => void
  onClearReferences: () => void
  onEditMask: () => void
  onOpenMaskFor: (i: number) => void
  onSubmit: () => void
  onStop: () => void
  running: boolean
  onOpenSize: () => void
  onOpenPromptTool: () => void
  disabled?: boolean
  modelRequired?: boolean
}

const QUALITY_OPTIONS = [
  { value: 'auto', label: 'auto' },
  { value: 'low', label: '低' },
  { value: 'medium', label: '中' },
  { value: 'high', label: '高' },
]

const FORMAT_OPTIONS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'webp', label: 'WebP' },
]

const MODERATION_OPTIONS = [
  { value: 'auto', label: 'auto' },
  { value: 'low', label: 'low' },
]

export function Composer(props: ComposerProps) {
  const {
    prompt,
    onPromptChange,
    params,
    onParamsChange,
    settings,
    channels,
    activeChannelId,
    onModelChange,
    referenceImages,
    maskImage,
    onAddReferences,
    onRemoveReference,
    onClearReferences,
    onEditMask,
    onOpenMaskFor,
    onSubmit,
    onStop,
    running,
    onOpenSize,
    onOpenPromptTool,
    disabled,
    modelRequired,
  } = props

  const textRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const pickFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const urls: string[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue
      urls.push(await fileToDataUrl(file))
    }
    if (urls.length) onAddReferences(urls)
    if (fileRef.current) fileRef.current.value = ''
  }

  useEffect(() => {
    const el = textRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }, [prompt])

  const modelGroups = useMemo(() => channels.filter((channel) => channel.imageModels.length).map((channel) => ({
    id: channel.id,
    label: channel.name,
    options: channel.imageModels.map((model) => ({
      value: JSON.stringify([channel.id, model]),
      label: channel.modelConfigs?.[model]?.displayName || model,
      model,
    })),
  })), [channels])

  const qualityDisabled = settings.codexCli
  const moderationDisabled = settings.apiMode === 'responses'
  const compressionDisabled = params.output_format === 'png'

  const keyHint =
    channels.length === 0
      ? '请先配置密钥和图片模型'
      : modelGroups.length === 0
        ? '请先添加密钥并选择图片模型'
        : null

  const canSubmit = !running && prompt.trim().length > 0 && !keyHint && !modelRequired

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(16px,var(--safe-area-bottom))] z-30 flex justify-center px-3 sm:bottom-6 sm:px-4">
      <div className="pointer-events-auto relative w-full max-w-5xl">
        {referenceImages.length > 0 && (
          <div className="mb-2 rounded-2xl border border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] px-3 py-2 shadow-sm backdrop-blur">
            <ReferenceTray
              images={referenceImages}
              maskImage={maskImage}
              onAdd={onAddReferences}
              onRemove={onRemoveReference}
              onClear={onClearReferences}
              onEditMask={onEditMask}
              onOpenMaskFor={onOpenMaskFor}
            />
            <p className="mt-1 text-[10px] ui-label-muted">支持 JPG、PNG、WebP 等格式 · 第一张可作为遮罩主图</p>
          </div>
        )}

        <div className="rounded-[24px] border border-[var(--ui-card-border)] bg-[var(--ui-card-bg)] p-2.5 shadow-[0_18px_44px_rgb(15_23_42/0.10)] backdrop-blur-xl">
          <div className="flex items-start gap-2">
            <textarea
              ref={textRef}
              value={prompt}
              disabled={disabled}
              rows={1}
              onChange={(e) => onPromptChange(e.target.value)}
              onKeyDown={(e) => {
                const submitKey = settings.enterSubmit ? (e.key === 'Enter' && !e.shiftKey) : e.key === 'Enter' && (e.metaKey || e.ctrlKey)
                if (submitKey) {
                  e.preventDefault()
                  if (canSubmit) onSubmit()
                }
              }}
              placeholder={referenceImages.length ? '描述你想生成的图片，可输入 @ 指定当前参考图...' : '描述你想生成的图片...'}
              className="max-h-[200px] min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-[14px] leading-6 text-[var(--ui-fg-strong)] outline-none placeholder:text-[var(--ui-fg-subtle)]"
            />
            <button
              aria-label="优化提示词"
              onClick={onOpenPromptTool}
              className="ui-action-hover mt-1 hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ui-fg-muted)] sm:flex"
              title="打开提示词优化器"
            >
              <Wand2 className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 px-1 sm:grid-cols-4 lg:grid-cols-[minmax(168px,1.55fr)_repeat(6,minmax(66px,1fr))_auto]">
            <div className="col-span-2 min-w-0 lg:col-span-1">
              <div className="mb-1 text-[10px] font-medium ui-label-muted">图片模型</div>
              <Select
                compact
                value={JSON.stringify([activeChannelId, settings.model])}
                placeholder={keyHint || '图片模型'}
                options={[]}
                groups={modelGroups}
                placement="above"
                onChange={(value) => {
                  for (const group of modelGroups) {
                    const option = group.options.find((item) => item.value === value)
                    if (option) {
                      onModelChange(option.model, group.id)
                      break
                    }
                  }
                }}
                disabled={!modelGroups.length}
              />
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">尺寸</div>
              <button
                onClick={onOpenSize}
                className="ui-button-outline flex h-8 w-full items-center justify-between gap-1 rounded-[10px] border px-2.5 text-xs"
              >
                <span className="truncate">{params.size === 'auto' ? 'auto' : sizeLabel(params.size)}</span>
                <span className="text-[10px] ui-label-muted">⋯</span>
              </button>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">质量</div>
              <Select
                compact
                value={params.quality}
                options={QUALITY_OPTIONS}
                placement="above"
                onChange={(v) => onParamsChange({ quality: v as GenerationParams['quality'] })}
                disabled={qualityDisabled}
              />
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">格式</div>
              <Select
                compact
                value={params.output_format}
                options={FORMAT_OPTIONS}
                placement="above"
                onChange={(v) => {
                  const fmt = v as GenerationParams['output_format']
                  onParamsChange({ output_format: fmt, output_compression: fmt === 'png' ? null : params.output_compression })
                }}
              />
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">压缩率</div>
              <input
                type="number"
                min={0}
                max={100}
                value={params.output_compression ?? ''}
                disabled={compressionDisabled}
                onChange={(e) => {
                  const raw = e.target.value
                  onParamsChange({ output_compression: raw === '' ? null : Math.max(0, Math.min(100, Number(raw))) })
                }}
                placeholder="0-100"
                className="ui-button-outline h-8 w-full rounded-[10px] border px-2.5 text-xs outline-none disabled:opacity-40 focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
              />
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">审核</div>
              <Select
                compact
                value={params.moderation}
                options={MODERATION_OPTIONS}
                placement="above"
                onChange={(v) => onParamsChange({ moderation: v as GenerationParams['moderation'] })}
                disabled={moderationDisabled}
              />
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium ui-label-muted">数量</div>
              <input
                type="number"
                min={1}
                max={10}
                value={params.n}
                onChange={(e) => onParamsChange({ n: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
                className="ui-button-outline h-8 w-full rounded-[10px] border px-2.5 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
              />
            </div>

            <div className="col-span-2 flex items-end justify-end gap-2 sm:col-span-4 lg:col-span-1">
              <button
                aria-label="上传参考图"
                onClick={() => fileRef.current?.click()}
                className="ui-button-outline flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition"
                title="上传参考图"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              {maskImage && (
                <button
                  aria-label="编辑遮罩"
                  onClick={onEditMask}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#6ea8f7] bg-[#eaf2fe] px-2 text-[11px] font-medium text-[#2f6fd0] dark:bg-[#13233a] dark:text-[#8fbaf3]"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  遮罩
                </button>
              )}
              {running ? (
                <button
                  aria-label="停止生成"
                  onClick={onStop}
                  className="flex h-9 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[var(--ui-primary-border)] bg-[var(--ui-primary-bg)] text-[var(--ui-primary-fg)] shadow-sm transition hover:brightness-110"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  aria-label="开始生成 (Ctrl/Cmd+Enter 提交)"
                  title={keyHint || 'Ctrl/Cmd+Enter 提交'}
                  onClick={onSubmit}
                  disabled={!canSubmit}
                  className={cn(
                    'flex h-9 flex-1 items-center justify-center gap-2 rounded-[14px] border text-sm transition sm:w-10 sm:flex-none',
                    canSubmit
                      ? 'border-[var(--ui-primary-border)] bg-[var(--ui-primary-bg)] text-[var(--ui-primary-fg)] shadow-sm hover:brightness-110 active:scale-95'
                      : 'cursor-not-allowed border-[var(--ui-control-border)] bg-[var(--ui-muted-surface)] text-[var(--ui-fg-subtle)]',
                  )}
                >
                  <ArrowRight className="h-4 w-4" />
                  <span className="sm:sr-only">开始生成</span>
                </button>
              )}
            </div>
          </div>

          {keyHint && <p className="mt-2 px-1 text-[10px] ui-label-muted">{keyHint}</p>}
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pickFiles(e.target.files)} />
        </div>
      </div>
    </div>
  )
}
