import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, Image as ImageIcon, KeyRound, LockKeyhole, MessageSquareText, ShieldCheck } from 'lucide-react'
import { useAppStore } from '../store/appStore'
import { useNavigate } from '../lib/router'
import { Spinner } from '../components/ui/Field'
import { normalizeBaseUrl, FALLBACK_BASE_URL, GET_KEY_URL } from '../lib/api'

export function LoginPage() {
  const navigate = useNavigate()
  const channels = useAppStore((s) => s.channels)
  const addChannel = useAppStore((s) => s.addChannel)
  const setActiveChannel = useAppStore((s) => s.setActiveChannel)
  const pushToast = useAppStore((s) => s.pushToast)

  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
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
      const channel = await addChannel({ apiKey: trimmed, baseUrl: FALLBACK_BASE_URL })
      setActiveChannel(channel.id)
      navigate('draw')
    } catch (err) {
      setError((err as Error)?.message || '密钥验证失败，请检查后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page relative min-h-screen overflow-hidden">
      <div className="relative grid min-h-screen w-full md:grid-cols-[46%_54%]">
        {/* 左侧品牌区 */}
        <section className="login-brand relative hidden flex-col justify-center px-10 md:flex xl:px-16">
          <div className="relative z-10 mx-auto w-full max-w-[470px] pb-24">
            <div className="flex items-center gap-3">
              <span className="login-logo-ring flex h-11 w-11 items-center justify-center rounded-full">
                <img src="./klong.png" alt="恐龙绘图站" className="h-9 w-9 object-contain" />
              </span>
              <div className="leading-tight">
                <div className="text-[15px] font-semibold text-[#1c241c] dark:text-gray-100">恐龙绘图站</div>
                <div className="text-[11px] text-[#7e8f79] dark:text-gray-400">创作工作台</div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#8fa184] dark:text-gray-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9cb78c]" />
              Klong creative studio
            </div>

            <h1 className="mt-3 text-[38px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#111811] sm:text-[50px] dark:text-gray-50">
              把想法，
              <br />
              变成一张图。
            </h1>

            <p className="mt-5 max-w-[420px] text-[13px] leading-6 text-[#5e6b58] dark:text-gray-400">
              从灵感草稿到精修成图，也可以随时切换文本对话。每把密钥独立管理自己的模型。
            </p>

            <div className="mt-8 grid max-w-[420px] grid-cols-2 gap-4 border-t border-[#dfe9d6] pt-6 dark:border-white/10">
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

            <p className="mt-10 text-[11px] text-[#9aa896] dark:text-gray-500">灵感不设限，工具只为创作服务。</p>
          </div>

          <img
            src="./klong.png"
            alt=""
            aria-hidden
            className="login-dino pointer-events-none absolute bottom-0 right-[6%] z-0 h-[210px] w-[210px] object-contain"
          />
        </section>

        {/* 右侧表单区 */}
        <section className="login-form-panel flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-[420px]">
            <div className="mb-6 flex items-center gap-3 md:hidden">
              <img src="./klong.png" alt="恐龙绘图站" className="h-10 w-10 object-contain" />
              <div>
                <div className="text-[15px] font-semibold">恐龙绘图站</div>
                <div className="text-[11px] ui-text-muted">创作工作台</div>
              </div>
            </div>

            <div className="login-card rounded-[26px] border p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <span className="login-lock flex h-10 w-10 items-center justify-center rounded-[14px]">
                  <LockKeyhole className="h-5 w-5" />
                </span>
                <span className="login-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  安全验证
                </span>
              </div>

              <h2 className="mt-4 text-[19px] font-semibold">添加密钥</h2>
              <p className="mt-1 text-[12px] ui-text-muted">验证 Key，先预览模型后再保存</p>

              {channels.length > 0 && (
                <div className="mt-4 space-y-1.5">
                  {channels.map((channel) => (
                    <button
                      key={channel.id}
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
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !loading) void enter(apiKey)
                    }}
                    placeholder="sk-..."
                    className="login-input h-11 w-full rounded-xl border pl-10 pr-10 text-sm outline-none transition focus:ring-2 focus:ring-[#b9d3aa]/60"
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
                onClick={() => void enter(apiKey)}
                disabled={loading}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#171a17] text-sm font-medium text-white transition hover:bg-[#22261f] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white"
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
                className="login-getkey mt-2.5 flex h-12 w-full items-center gap-2.5 rounded-xl border px-4 text-sm font-medium transition hover:brightness-[.98]"
              >
                <KeyRound className="h-4 w-4" />
                <span className="flex-1 text-left">获取 Key</span>
                <ArrowRight className="h-4 w-4" />
              </a>

              <p className="mt-4 text-center text-[10px] ui-label-muted">使用有效密钥即可开始创作</p>
            </div>

            <p className="mt-5 text-center text-[10px] ui-label-muted">
              密钥仅保存在你的浏览器本地 · 支持任意 OpenAI 兼容接口
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
