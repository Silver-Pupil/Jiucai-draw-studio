import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckSquare,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import type { GenerationParams, GenerationRecord } from '../lib/types'
import { cn, downloadUrl, uid } from '../lib/utils'
import { useAppStore, useActiveChannel } from '../store/appStore'
import { generateImages } from '../lib/api'
import { Composer } from '../components/draw/Composer'
import { RecordCard } from '../components/draw/RecordCard'
import { SizeDialog } from '../components/dialogs/SizeDialog'
import { MaskEditorDialog } from '../components/dialogs/MaskEditorDialog'
import { DetailDialog } from '../components/dialogs/DetailDialog'
import { Select } from '../components/ui/Select'
import { ConfirmDialog } from '../components/ui/Modal'
import { useNavigate } from '../lib/router'
import { providerOf } from '../lib/models'

const PARAMS_KEY = 'klong-draw-params'
const DEFAULT_PARAMS: GenerationParams = {
  size: 'auto',
  quality: 'auto',
  output_format: 'png',
  output_compression: null,
  moderation: 'auto',
  n: 1,
}

function loadParams(): GenerationParams {
  try {
    const raw = localStorage.getItem(PARAMS_KEY)
    if (raw) return { ...DEFAULT_PARAMS, ...JSON.parse(raw) }
  } catch {
    /* noop */
  }
  return DEFAULT_PARAMS
}

const STATUS_OPTIONS = [
  { value: 'all', label: '全部状态' },
  { value: 'done', label: '已完成' },
  { value: 'running', label: '生成中' },
  { value: 'error', label: '失败' },
]

export function DrawPage() {
  const navigate = useNavigate()
  const records = useAppStore((s) => s.records)
  const settings = useAppStore((s) => s.settings)
  const setSettings = useAppStore((s) => s.setSettings)
  const channels = useAppStore((s) => s.channels)
  const activeChannel = useActiveChannel()
  const addRecord = useAppStore((s) => s.addRecord)
  const updateRecord = useAppStore((s) => s.updateRecord)
  const removeRecords = useAppStore((s) => s.removeRecords)
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)
  const reorderRecords = useAppStore((s) => s.reorderRecords)
  const pushToast = useAppStore((s) => s.pushToast)
  const setActiveChannel = useAppStore((s) => s.setActiveChannel)

  const [prompt, setPrompt] = useState(() => (settings.persistInputOnRestart ? localStorage.getItem('klong-draw-prompt') || '' : ''))
  const [params, setParams] = useState<GenerationParams>(loadParams)
  const [references, setReferences] = useState<string[]>([])
  const [maskImage, setMaskImage] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sizeOpen, setSizeOpen] = useState(false)
  const [maskTarget, setMaskTarget] = useState<{ image: string; fromRecord?: GenerationRecord } | null>(null)
  const [preview, setPreview] = useState<{ record: GenerationRecord; index: number } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const abortRef = useRef<Map<string, AbortController>>(new Map())

  useEffect(() => {
    if (settings.persistInputOnRestart) localStorage.setItem('klong-draw-prompt', prompt)
  }, [prompt, settings.persistInputOnRestart])

  useEffect(() => {
    localStorage.setItem(PARAMS_KEY, JSON.stringify(params))
  }, [params])

  // 首次进入时选定可用模型
  useEffect(() => {
    if (!channels.length) return
    const channel = activeChannel
    if (!channel) return
    if (!channel.imageModels.length) return
    if (!channel.imageModels.includes(settings.model)) {
      const first = channel.imageModels[0]
      setSettings({ model: first, imageModelSelection: first })
    }
  }, [channels, activeChannel, settings.model, setSettings])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return records.filter((r) => {
      if (favoritesOnly && !r.favorite) return false
      if (status !== 'all' && r.status !== status) return false
      if (!q) return true
      return (
        r.prompt.toLowerCase().includes(q) ||
        r.model.toLowerCase().includes(q) ||
        (r.params.size || '').toLowerCase().includes(q)
      )
    })
  }, [records, query, status, favoritesOnly])

  const runRecord = useCallback(
    async (record: GenerationRecord) => {
      const controller = new AbortController()
      abortRef.current.set(record.id, controller)
      setRunningId(record.id)
      try {
        const count = Math.max(1, record.params.n)
        const tasks: Promise<import('../lib/types').GenerateResult>[] = []
        const channel = channels.find((item) => item.id === record.channelId)
        for (let i = 0; i < count; i++) {
          tasks.push(
            generateImages({
              baseUrl: record.baseUrl,
              apiKey: channel?.apiKey || activeChannel?.apiKey || '',
              protocol: channel?.modelConfigs?.[record.model]?.protocol ?? providerOf(record.model),
              apiMode: settings.apiMode,
              codexCli: settings.codexCli,
              model: record.model,
              prompt: record.prompt,
              params: { ...record.params, n: 1 },
              referenceImages: record.referenceImages,
              maskImage: record.maskImage,
              signal: controller.signal,
            }),
          )
        }
        const settled = await Promise.allSettled(tasks)
        const images: string[] = []
        const revised: string[] = []
        let errorMessage = ''
        for (const item of settled) {
          if (item.status === 'fulfilled') {
            images.push(...item.value.images)
            revised.push(...(item.value.revisedPrompts || []))
          } else if (!errorMessage) {
            errorMessage = (item.reason as Error)?.message || '生成失败'
          }
        }
        if (!images.length) throw new Error(errorMessage || '生成失败')
        updateRecord(record.id, {
          status: images.length === count ? 'done' : 'done',
          images,
          revisedPrompts: revised,
          finishedAt: Date.now(),
          error: errorMessage || undefined,
          durationMs: Date.now() - record.createdAt,
        })
        if (errorMessage) pushToast(`部分任务失败：${errorMessage}`, 'error')
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          updateRecord(record.id, { status: 'error', error: '已取消生成' })
        } else {
          updateRecord(record.id, { status: 'error', error: (err as Error)?.message || '生成失败', finishedAt: Date.now() })
        }
      } finally {
        abortRef.current.delete(record.id)
        setRunningId(null)
      }
    },
      [channels, activeChannel, settings.apiMode, settings.codexCli, updateRecord, pushToast],
  )

  const submit = useCallback(() => {
    const key = activeChannel?.apiKey || ''
    if (!key) {
      pushToast('请先配置密钥和图片模型', 'error')
      navigate('login')
      return
    }
    if (!settings.model) {
      pushToast('请先添加密钥并选择图片模型', 'error')
      return
    }
    if (!prompt.trim() && references.length === 0) {
      pushToast('请填写提示词或上传参考图', 'error')
      return
    }
    const record: GenerationRecord = {
      id: uid('rec_'),
      prompt: prompt.trim(),
      model: settings.model,
      channelId: activeChannel?.id || '',
      baseUrl: activeChannel?.baseUrl || settings.baseUrl,
      params: { ...params },
      referenceImages: references.length ? references : undefined,
      maskImage: maskImage || undefined,
      status: 'running',
      images: [],
      createdAt: Date.now(),
    }
    addRecord(record)
    if (settings.clearInputAfterSubmit) setPrompt('')
    void runRecord(record)
  }, [activeChannel, settings, prompt, references, maskImage, params, addRecord, runRecord, pushToast, navigate])

  const retry = (record: GenerationRecord) => {
    updateRecord(record.id, { status: 'running', images: [], error: undefined, createdAt: Date.now() })
    void runRecord({ ...record, status: 'running', images: [], error: undefined, createdAt: Date.now() })
  }

  const reuse = (record: GenerationRecord) => {
    setPrompt(record.prompt)
    setParams({
      ...DEFAULT_PARAMS,
      ...record.params,
      size: record.actualParams?.size || record.params.size,
    })
    setReferences(record.referenceImages || [])
    setMaskImage(record.maskImage || null)
    if (record.channelId) setActiveChannel(record.channelId)
    setSettings({ model: record.model, imageModelSelection: record.model })
    pushToast('已复用该记录的配置')
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    removeRecords(deleteTarget)
    setSelected((s) => s.filter((id) => !deleteTarget.includes(id)))
    setDeleteTarget(null)
  }

  const downloadSelected = () => {
    const items = records.filter((r) => selected.includes(r.id) && r.images.length)
    if (!items.length) {
      pushToast('选中的记录没有可下载图片', 'error')
      return
    }
    let delay = 0
    for (const record of items) {
      for (const src of record.images) {
        const name = `klong-${record.createdAt}-${delay}.png`
        setTimeout(() => downloadUrl(src, name), delay * 150)
        delay++
      }
    }
  }

  return (
    <main className="safe-area-x mx-auto w-full max-w-7xl flex-1 px-3 pb-[360px] sm:px-5 sm:pb-48">
      <div className="mb-4 mt-6 flex items-center gap-3">
        <button
          aria-label="只看收藏"
          onClick={() => setFavoritesOnly((v) => !v)}
          className={cn(
            'ui-button-outline flex h-9 w-9 items-center justify-center rounded-xl border transition',
            favoritesOnly && 'ui-active-panel',
          )}
        >
          <Star className={cn('h-4 w-4', favoritesOnly && 'fill-current text-amber-500')} />
        </button>
        <div className="w-28 shrink-0">
          <Select compact value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        </div>
        <div className="relative flex-1">
          <Search className="ui-label-muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索提示词、参数..."
            className="ui-button-outline h-9 w-full rounded-xl border pl-9 pr-9 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
          />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 ui-label-muted">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {records.length > 0 && selected.length > 0 && (
          <button
            onClick={() => setSelected(selected.length === filtered.length ? [] : filtered.map((r) => r.id))}
            className="ui-button-outline hidden h-9 items-center gap-1.5 rounded-xl border px-3 text-xs sm:flex"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            {selected.length === filtered.length && filtered.length ? '取消全选' : '全选当前可见'}
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex min-h-[52vh] items-center justify-center">
          <div className="ui-empty-state">
            <span className="ui-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-card-bg)]">
              <ImageIcon className="h-6 w-6" />
            </span>
            <p className="text-[13px]">
              {records.length === 0 ? '输入提示词开始生成图片' : '没有找到匹配的记录'}
            </p>
            {records.length > 0 && (
              <button
                onClick={() => {
                  setQuery('')
                  setStatus('all')
                  setFavoritesOnly(false)
                }}
                className="ui-button-outline h-8 rounded-lg border px-3 text-xs"
              >
                清除筛选
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 items-start gap-3 pb-10 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((record) => (
            <RecordCard
              key={record.id}
              record={record}
              selected={selected.includes(record.id)}
              onToggleSelect={(id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
              onFavorite={(id) => toggleFavorite([id])}
              onDelete={(id) => setDeleteTarget([id])}
              onRetry={retry}
              onReuse={reuse}
              onEditOutput={(r) => setMaskTarget({ image: r.images[0], fromRecord: r })}
              onPreview={(r, index) => setPreview({ record: r, index })}
              onDragStart={setDragId}
              onDrop={(id) => {
                if (dragId && dragId !== id) reorderRecords(dragId, id)
                setDragId(null)
              }}
            />
          ))}
        </div>
      )}

      <Composer
        prompt={prompt}
        onPromptChange={setPrompt}
        params={params}
        onParamsChange={(patch) => setParams((p) => ({ ...p, ...patch }))}
        settings={settings}
        channels={channels}
        activeChannelId={activeChannel?.id || null}
        onModelChange={(model, channelId) => {
          setSettings({ model, imageModelSelection: model })
          setActiveChannel(channelId)
        }}
        referenceImages={references}
        maskImage={maskImage}
        onAddReferences={(urls) => setReferences((prev) => [...prev, ...urls])}
        onRemoveReference={(i) =>
          setReferences((prev) => {
            if (i === 0) setMaskImage(null)
            return prev.filter((_, idx) => idx !== i)
          })
        }
        onClearReferences={() => {
          setReferences([])
          setMaskImage(null)
        }}
        onEditMask={() => {
          if (references[0]) setMaskTarget({ image: references[0] })
        }}
        onOpenMaskFor={(i) => setMaskTarget({ image: references[i] })}
        onSubmit={submit}
        onStop={() => {
          if (runningId) {
            abortRef.current.get(runningId)?.abort()
            pushToast('已停止生成', 'info')
          }
        }}
        running={!!runningId}
        onOpenSize={() => setSizeOpen(true)}
        onOpenPromptTool={() => navigate('prompt')}
      />

      {selected.length > 0 && (
        <div className="fixed inset-x-0 bottom-[132px] z-40 flex justify-center px-3">
          <div className="animate-modal-in flex items-center gap-2 rounded-2xl border border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] px-2.5 py-2 shadow-xl backdrop-blur-xl">
            <span className="px-1 text-xs ui-text-muted">已选 {selected.length} 条</span>
            <button onClick={() => toggleFavorite(selected)} className="ui-button-outline flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs">
              <Star className="h-3.5 w-3.5" />
              收藏
            </button>
            <button onClick={downloadSelected} className="ui-button-outline flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs">
              <Download className="h-3.5 w-3.5" />
              下载
            </button>
            <button
              onClick={() => setDeleteTarget(selected)}
              className="ui-danger-panel flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ui-danger-border)] px-2.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除
            </button>
            <button onClick={() => setSelected(selected.length === filtered.length ? [] : filtered.map((r) => r.id))} className="ui-button-outline flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs">
              <CheckSquare className="h-3.5 w-3.5" />
              {selected.length === filtered.length && filtered.length ? '取消全选' : '全选'}
            </button>
            <button onClick={() => setSelected([])} className="rounded-lg p-1.5 ui-label-muted">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <SizeDialog
        open={sizeOpen}
        value={params.size}
        onClose={() => setSizeOpen(false)}
        onConfirm={(size) => setParams((p) => ({ ...p, size }))}
      />

      <MaskEditorDialog
        open={!!maskTarget}
        image={maskTarget?.image || ''}
        onClose={() => setMaskTarget(null)}
        onSubmit={(mask) => {
          if (!maskTarget) return
          if (!references.length && maskTarget.image) {
            setReferences([maskTarget.image])
          }
          setMaskImage(mask)
          if (maskTarget.fromRecord) {
            setPrompt(maskTarget.fromRecord.prompt)
            setParams({ ...DEFAULT_PARAMS, ...maskTarget.fromRecord.params })
          }
          pushToast('已添加遮罩主图，可继续描述并生成', 'success')
        }}
      />

      <DetailDialog
        open={!!preview}
        record={preview?.record || null}
        index={preview?.index || 0}
        onClose={() => setPreview(null)}\n        onRetry={(r) => { setPreview(null); retry(r) }}\n        onReuse={(r) => { setPreview(null); reuse(r) }}\n        onDelete={(r) => { setPreview(null); setDeleteTarget([r.id]) }}\n        onFavorite={(r) => toggleFavorite([r.id])}\n        onEditOutput={(r) => {
          setPreview(null)
          setMaskTarget({ image: r.images[0], fromRecord: r })
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除记录"
        description="确定要删除这条记录吗？关联的图片资源也会被清理（如果没有其他任务引用）。"
        confirmText="删除"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </main>
  )
}
