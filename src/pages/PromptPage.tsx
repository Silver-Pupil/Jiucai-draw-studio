import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Clipboard,
  Copy,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { useAppStore, useActiveChannel } from '../store/appStore'
import { Select } from '../components/ui/Select'
import { Modal } from '../components/ui/Modal'
import { cn, copyText, fileToDataUrl } from '../lib/utils'
import { completeChat } from '../lib/api'
import { buildOptimizerMessages, TEMPLATE_OPTIONS } from '../lib/promptTemplates'
import { PROMPT_OPTIMIZER_MODEL } from '../lib/models'
import { useNavigate } from '../lib/router'

export function PromptPage() {
  const navigate = useNavigate()
  const channels = useAppStore((s) => s.channels)
  const settings = useAppStore((s) => s.settings)
  const setSettings = useAppStore((s) => s.setSettings)
  const activeChannel = useActiveChannel()
  const pushToast = useAppStore((s) => s.pushToast)

  const [template, setTemplate] = useState('general')
  const [customInstruction, setCustomInstruction] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [source, setSource] = useState('')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [refImages, setRefImages] = useState<string[]>([])
  const refInput = useRef<HTMLInputElement>(null)

  const textModels = useMemo(() => {
    const options: { value: string; label: string; hint?: string }[] = []
    for (const channel of channels) {
      for (const model of channel.textModels) {
        options.push({ value: model, label: model, hint: channel.name })
      }
    }
    return options
  }, [channels])

  const model = settings.textModelSelection || textModels[0]?.value || PROMPT_OPTIMIZER_MODEL

  useEffect(() => {
    if (!settings.textModelSelection && textModels.length) {
      setSettings({ textModelSelection: textModels[0].value })
    }
  }, [settings.textModelSelection, textModels, setSettings])

  const syncFromDraw = () => {
    try {
      const draft = localStorage.getItem('klong-draw-prompt') || ''
      if (!draft.trim()) {
        pushToast('绘图站还没有输入内容', 'info')
        return
      }
      setSource(draft)
      pushToast('已同步绘图站输入')
    } catch {
      /* noop */
    }
  }

  const optimize = async (text = source) => {
    const key = activeChannel?.apiKey
    if (!key) {
      pushToast('请先配置密钥和文本模型', 'error')
      navigate('login')
      return
    }
    if (!text.trim()) {
      pushToast('请先填写原始描述', 'error')
      return
    }
    if (!model) {
      pushToast('请选择文本模型', 'error')
      return
    }
    setLoading(true)
    try {
      const messages = buildOptimizerMessages({
        template: template === 'custom' ? `custom:${customInstruction}` : template,
        customInstruction,
        sourcePrompt: text,
        referenceCount: refImages.length,
      })
      const channel = channels.find((c) => c.textModels.includes(model)) || activeChannel
      const out = await completeChat({
        baseUrl: channel?.baseUrl || settings.baseUrl,
        apiKey: channel?.apiKey || key,
        model,
        messages,
      })
      setResult(out.trim())
    } catch (err) {
      pushToast((err as Error)?.message || '优化失败', 'error')
    } finally {
      setLoading(false)
    }
  }

  const writeBack = (mode: 'replace' | 'append') => {
    if (!result.trim()) {
      pushToast('优化结果为空', 'error')
      return
    }
    try {
      const prev = mode === 'append' ? localStorage.getItem('klong-draw-prompt') || '' : ''
      const next = mode === 'append' && prev ? `${prev}\n${result}` : result
      localStorage.setItem('klong-draw-prompt', next)
      pushToast(mode === 'append' ? '已追加到输入框' : '已替换输入框')
    } catch {
      pushToast('写入失败，可能是浏览器限制', 'error')
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 pb-8 pt-3 sm:px-5">
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_260px_120px]">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-medium ui-label-muted">优化模板</span>
            <button
              onClick={() => setCustomOpen(true)}
              className="flex items-center gap-1 text-[11px] font-medium text-[var(--ui-fg-muted)] transition hover:text-[var(--ui-fg-strong)]"
            >
              <Plus className="h-3.5 w-3.5" />
              自定义
            </button>
          </div>
          <Select
            value={template}
            options={[
              ...TEMPLATE_OPTIONS.filter((t) => !t.value.startsWith('custom:')).map((t) => ({
                value: t.value,
                label: t.label,
              })),
              ...(template === 'custom' ? [{ value: 'custom', label: '自定义模板' }] : []),
            ]}
            onChange={(v) => {
              setTemplate(v)
              setCustomOpen(false)
            }}
          />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-medium ui-label-muted">文本模型</div>
          <Select
            value={model}
            options={textModels}
            placeholder={channels.length ? '没有可用文本模型' : '请先配置密钥'}
            onChange={(v) => {
              const channel = channels.find((c) => c.textModels.includes(v))
              if (channel) {
                setSettings({ textModelSelection: v })
                useAppStore.getState().setActiveChannel(channel.id)
              }
            }}
            searchable
          />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-medium ui-label-muted">参考图</div>
          <button
            onClick={() => refInput.current?.click()}
            className="ui-button-outline flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-xs"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {refImages.length} 张
          </button>
          <input
            ref={refInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={async (e) => {
              const files = e.target.files
              if (!files?.length) return
              const list: string[] = []
              for (const file of Array.from(files)) list.push(await fileToDataUrl(file))
              setRefImages((prev) => [...prev, ...list])
              e.target.value = ''
            }}
          />
        </div>
      </div>

      {refImages.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {refImages.map((src, i) => (
            <div key={i} className="group relative h-12 w-12 overflow-hidden rounded-lg border border-[var(--ui-divider)]">
              <img src={src} className="h-full w-full object-cover" alt="" />
              <button
                onClick={() => setRefImages((prev) => prev.filter((_, idx) => idx !== i))}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/50 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section className="flex min-h-[520px] flex-col rounded-[24px] border border-[var(--ui-card-border)] bg-[var(--ui-card-bg)] p-3 shadow-[var(--ui-card-shadow)]">
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="ui-section-icon">
                <Wand2 className="h-4 w-4" />
              </span>
              <span className="text-[13px] font-semibold">原始描述</span>
            </div>
            <button onClick={syncFromDraw} className="ui-button-outline h-8 rounded-lg border px-2.5 text-[11px]">
              同步绘图站输入
            </button>
          </div>
          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="输入简单想法，或从绘图站同步已有提示词"
            className="ui-input min-h-[380px] w-full flex-1 resize-none rounded-2xl border px-3.5 py-3 text-sm leading-6 outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
          />
          <div className="mt-3 flex justify-end">
            <button
              onClick={() => void optimize()}
              disabled={loading}
              className="ui-button-primary flex h-10 items-center gap-1.5 rounded-xl border px-4 text-sm font-medium disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              开始优化
            </button>
          </div>
        </section>

        <section className="flex min-h-[520px] flex-col rounded-[24px] border border-[var(--ui-card-border)] bg-[var(--ui-card-bg)] p-3 shadow-[var(--ui-card-shadow)]">
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="ui-section-icon">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-[13px] font-semibold">优化结果</span>
            </div>
            <button
              onClick={async () => {
                const ok = await copyText(result)
                pushToast(ok ? '已复制到剪贴板' : '复制失败', ok ? 'success' : 'error')
              }}
              className="ui-button-outline flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px]"
            >
              <Copy className="h-3.5 w-3.5" />
              复制
            </button>
          </div>
          <textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            placeholder="优化后的提示词会显示在这里，可编辑后填回绘图站"
            className="ui-input min-h-[380px] w-full flex-1 resize-none rounded-2xl border px-3.5 py-3 text-sm leading-6 outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => writeBack('replace')} className="ui-button-outline h-9 rounded-xl border text-xs">
              替换输入框
            </button>
            <button onClick={() => writeBack('append')} className="ui-button-outline h-9 rounded-xl border text-xs">
              追加到输入框
            </button>
            <button
              onClick={() => void optimize(result || source)}
              disabled={loading}
              className="ui-button-outline flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              再优化
            </button>
            <button
              onClick={() => navigate('draw')}
              className="ui-button-primary flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium"
            >
              去绘图
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      <Modal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        width={560}
        title="自定义优化指令"
        subtitle="自定义模板优先级更高，但仍需遵守只输出最终提示词、不添加参数/权重/负面清单等基础要求。"
        footer={
          <div className="flex justify-end gap-2">
            <button onClick={() => setCustomOpen(false)} className="ui-button-outline h-9 rounded-xl border px-4 text-sm">
              取消
            </button>
            <button
              onClick={() => {
                setTemplate('custom')
                setCustomOpen(false)
                pushToast('已启用自定义模板')
              }}
              className="ui-button-primary h-9 rounded-xl border px-4 text-sm font-medium"
            >
              使用自定义
            </button>
          </div>
        }
      >
        <textarea
          value={customInstruction}
          onChange={(e) => setCustomInstruction(e.target.value)}
          placeholder="例如：按日系杂志编辑风格，强调留白、纸质肌理与安静氛围。"
          className="ui-input h-40 w-full resize-none rounded-2xl border px-3 py-2.5 text-sm leading-6 outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
        />
      </Modal>
    </main>
  )
}
