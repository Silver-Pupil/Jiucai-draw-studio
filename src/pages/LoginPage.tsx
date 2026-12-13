import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, Image as ImageIcon, KeyRound, LockKeyhole, MessageSquareText, ShieldCheck } from 'lucide-react'
import { useAppStore } from '../store/appStore'
import { useNavigate } from '../lib/router'
import { Spinner } from '../components/ui/Field'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { fetchModelCatalog, FALLBACK_BASE_URL, GET_KEY_URL } from '../lib/api'
import { keyMask } from '../lib/models'

export function LoginPage() {
  const navigate = useNavigate()
  const channels = useAppStore((s) => s.channels)
  const addChannel = useAppStore((s) => s.addChannel)
  const setActiveChannel = useAppStore((s) => s.setActiveChannel)
  const timeout = useAppStore((s) => s.settings.timeout)

  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ key: string; models: string[] } | null>(null)
  const [excluded, setExcluded] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.get('apiKey') || params.get('key')
    if (key) setApiKey(key)
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (channels.length === 0) inputRef.current?.focus()
  }, [channels.length])

  const enter = async (key: string) => {
    const trimmed = key.trim()
    if (!trimmed) {
      setError('请填写 API Key')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { models } = await fetchModelCatalog({ apiKey: trimmed, baseUrl: FALLBACK_BASE_URL, timeout })
      setExcluded([])
      setPreview({ key: trimmed, models: [...new Set(models)] })
    } catch (err) {
      setError((err as Error)?.message || '密钥验证失败，请检查后重试')
    } finally {
      setLoading(false)
    }
  }

  const enabled = preview?.models.filter((model) => !excluded.includes(model)) ?? []
  const closePreview = () => { if (!loading) setPreview(null) }
  const confirmChannel = async () => {
    if (!preview || !enabled.length || loading) return
    setLoading(true)
    try {
      const channel = await addChannel({ apiKey: preview.key, baseUrl: FALLBACK_BASE_URL, models: enabled })
      setActiveChannel(channel.id)
      setPreview(null)
      navigate('draw')
    } catch (err) {
      setPreview(null)
      setError((err as Error).message || '保存密钥失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="ui-app-background relative min-h-screen overflow-hidden px-4 py-5 text-[var(--ui-fg-strong)] sm:px-6 sm:py-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden w-[48vw] border-r border-[#dfe8d8] bg-[#eef4e9] dark:border-white/[0.06] dark:bg-[#101a15] lg:block" />
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-2.5rem)] w-full max-w-6xl items-center gap-8 py-4 sm:min-h-[calc(100vh-4rem)] sm:py-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] lg:gap-16 lg:py-8">
        {/* 左侧品牌区 */}
        <div className="flex min-h-[230px] flex-col justify-between lg:min-h-[560px] lg:py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#c7d8bf] bg-white/75 p-1.5 shadow-sm dark:border-white/[0.10] dark:bg-white/[0.08]">
                <img src="./klong.png" alt="" className="h-full w-full object-contain" />
              </span>
              <div className="leading-tight">
                <div className="text-[15px] font-semibold text-[#1c241c] dark:text-gray-100">恐龙绘图站</div>
                <div className="text-[11px] text-[#7e8f79] dark:text-gray-400">创作工作台</div>
              </div>
            </div>

          <div className="relative mt-8 max-w-[560px] lg:mt-0">
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase text-[#547047] dark:text-[#b7d5a8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9cb78c]" />
              Klong creative studio
            </div>

            <h1 className="max-w-[520px] text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">
              把想法，
              <br className="hidden sm:block" />
              变成一张图。
            </h1>

            <p className="ui-text-muted mt-5 max-w-[430px] text-sm leading-7 sm:text-base">
              从灵感草稿到精修成图，也可以随时切换文本对话。每把密钥独立管理自己的模型。
            </p>

            <div className="mt-8 grid max-w-[470px] grid-cols-2 gap-3 border-t border-[#d3dfce] pt-4 dark:border-white/10 sm:mt-10 sm:gap-7">
              <div className="flex items-start gap-2.5">
                <span className="login-feature-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-[#20281f] dark:text-gray-100">图像创作</div>
                  <div className="mt-0.5 text-[11px] text-[#7f8d79] dark:text-gray-400">生成、改图与参考图工作流</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="login-feature-icon login-feature-icon--warm flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]">
                  <MessageSquareText className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-[#20281f] dark:text-gray-100">文本对话</div>
                  <div className="mt-0.5 text-[11px] text-[#7f8d79] dark:text-gray-400">写作、推理与模型切换</div>
                </div>
              </div>
            </div>

          </div>
          <div className="mt-8 hidden items-end justify-between gap-6 lg:flex">
            <p className="ui-text-subtle text-xs">灵感不设限，工具只为创作服务。</p>
            <div className="relative h-40 w-48">
              <img src="./klong.png" alt="" className="absolute -bottom-1 left-0 h-52 w-52 object-contain drop-shadow-[0_18px_18px_rgba(72,90,57,0.16)]" />
            </div>
          </div>
        </div>

        {/* 右侧表单区 */}
        <form className="ui-glass-shell w-full rounded-[2rem] p-5 sm:p-7" onSubmit={(event) => {
          event.preventDefault()
          if (!loading) void enter(apiKey)
        }}>
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--ui-primary-bg)] text-[var(--ui-primary-fg)] shadow-[var(--ui-primary-shadow)]">
                    <LockKeyhole className="h-5 w-5" />
                  </span>
                  <h2 className="text-2xl font-bold">添加密钥</h2>
                  <p className="ui-text-muted mt-1.5 text-sm">验证 Key，先预览模型后再保存</p>
                </div>
                <span className="ui-text-muted inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d8e5d2] bg-[#f5f9f2] px-2.5 py-1 text-[11px] font-medium dark:border-white/10 dark:bg-white/[0.06]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  安全验证
                </span>
              </div>

              {channels.length > 0 && (
                <div className="mt-4 space-y-1.5">
                  {channels.map((channel) => (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => {
                        setActiveChannel(channel.id)
                        navigate('draw')
                      }}
                      className="ui-button-outline flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition hover:brightness-95"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0 ui-text-muted" />
                      <span className="min-w-0 flex-1 truncate">
                        {channel.name} · {channel.keyMask}
                        {!channel.modelsSyncedAt && <span className="ml-1 ui-label-muted">尚未拉取模型</span>}
                      </span>
                      <span className="shrink-0 text-[11px] font-medium">进入</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-5">
                <label htmlFor="api-key" className="mb-1.5 block text-[11px] font-medium ui-label-muted">
                  API Key
                </label>
                <div className="relative">
                  <KeyRound className="ui-text-subtle pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    id="api-key"
                    ref={inputRef}
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => {
                      setApiKey(e.target.value)
                      setError('')
                    }}
                    placeholder="sk-..."
                    className="ui-control h-14 w-full rounded-2xl pl-11 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    aria-label="显示密钥"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 ui-text-muted transition hover:opacity-70"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {error && <p className="mt-2 text-[11px] text-[var(--ui-danger-fg)]">{error}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="ui-button-primary mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border text-sm font-medium disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Spinner className="h-4 w-4" />
                    验证中...
                  </>
                ) : (
                  <>
                    进入工作台
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <a
                href={GET_KEY_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex h-16 w-full items-center justify-between rounded-2xl border border-[#9ab788] bg-[#dcebd4] px-5 text-[#294125] shadow-[0_8px_18px_rgba(91,120,75,0.14)] transition hover:bg-[#d1e5c7] dark:border-[#759766] dark:bg-[#b8d79e] dark:text-[#1c2b18]"
              >
                <span className="flex items-center gap-3 font-bold">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/60 dark:bg-black/10"><KeyRound className="h-4 w-4" /></span>
                  获取 Key
                </span>
                <ArrowRight className="h-4 w-4" />
              </a>

              <p className="ui-text-subtle mt-4 text-center text-[11px]">使用有效密钥即可开始创作</p>
        </form>
      </section>
      {preview && (
        <Modal open onClose={closePreview} title="确认保存密钥" subtitle="勾选要启用的模型。" footer={(
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs ui-label-muted">已启用 {enabled.length} / {preview.models.length}</span>
            <div className="flex gap-2">
              <Button size="sm" disabled={loading} onClick={closePreview}>取消</Button>
              <Button size="sm" variant="primary" disabled={loading || !enabled.length} onClick={() => void confirmChannel()}>
                {loading ? '保存中...' : '确认保存'}
              </Button>
            </div>
          </div>
        )}>
          <div className="mb-3 break-all text-xs ui-text-muted">{keyMask(preview.key)}</div>
          <ul className="divide-y divide-[var(--ui-divider)]">
            {preview.models.map((model) => (
              <li key={model}>
                <label className="flex cursor-pointer items-center gap-2 py-2 text-sm">
                  <input type="checkbox" checked={!excluded.includes(model)} disabled={loading} onChange={(event) => {
                    const checked = event.target.checked
                    setExcluded((current) => checked ? current.filter((id) => id !== model) : [...current, model])
                  }} />
                  <span className="min-w-0 break-all">{model}</span>
                </label>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </main>
  )
}
