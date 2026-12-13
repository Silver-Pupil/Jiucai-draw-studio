import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp,
  Bot,
  ImagePlus,
  MessageCircle,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import type { ChatConversation, ChatMessage } from '../lib/types'
import { cn, copyText, fileToDataUrl, uid } from '../lib/utils'
import { useAppStore, useActiveChannel } from '../store/appStore'
import { streamChat } from '../lib/api'
import { Select } from '../components/ui/Select'
import { useNavigate } from '../lib/router'
import { providerOf } from '../lib/models'

/** 轻量 Markdown 渲染：代码块 / 行内代码 / 粗体 / 标题 / 列表。 */
function renderMarkdown(text: string) {
  const blocks: React.ReactNode[] = []
  const parts = text.split(/```(\w*)\n?([\s\S]*?)```/g)
  for (let i = 0; i < parts.length; i += 3) {
    const plain = parts[i]
    if (plain) blocks.push(<span key={`t${i}`}>{renderInline(plain)}</span>)
    const code = parts[i + 2]
    if (code !== undefined) {
      blocks.push(
        <div key={`c${i}`} className="my-2 overflow-hidden rounded-xl border border-[var(--ui-divider)] bg-[var(--ui-muted-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--ui-divider)] px-3 py-1.5 text-[10px] ui-label-muted">
            <span>{parts[i + 1] || 'code'}</span>
            <button
              onClick={() => void copyText(code)}
              className="rounded px-1.5 py-0.5 transition hover:bg-black/5 dark:hover:bg-white/10"
            >
              复制
            </button>
          </div>
          <pre className="overflow-x-auto p-3 text-[12px] leading-5">
            <code>{code.replace(/\n$/, '')}</code>
          </pre>
        </div>,
      )
    }
  }
  return blocks
}

function renderInline(text: string) {
  const nodes: React.ReactNode[] = []
  const lines = text.split('\n')
  lines.forEach((line, li) => {
    if (line.trim()) {
      if (/^###\s/.test(line)) {
        nodes.push(<div key={`h${li}`} className="mt-2 mb-1 text-[13px] font-semibold">{line.replace(/^###\s/, '')}</div>)
        return
      }
      if (/^##\s/.test(line)) {
        nodes.push(<div key={`h${li}`} className="mt-2 mb-1 text-[14px] font-semibold">{line.replace(/^##\s/, '')}</div>)
        return
      }
      if (/^#\s/.test(line)) {
        nodes.push(<div key={`h${li}`} className="mt-2 mb-1 text-[15px] font-semibold">{line.replace(/^#\s/, '')}</div>)
        return
      }
      if (/^[-*]\s/.test(line)) {
        nodes.push(
          <div key={`l${li}`} className="flex gap-1.5 pl-1">
            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current opacity-50" />
            <span>{inlineStyle(line.replace(/^[-*]\s/, ''))}</span>
          </div>,
        )
        return
      }
    }
    nodes.push(<span key={`p${li}`}>{inlineStyle(line)}{li < lines.length - 1 ? <br /> : null}</span>)
  })
  return nodes
}

function inlineStyle(text: string) {
  const out: React.ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let key = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const token = m[0]
    if (token.startsWith('**')) out.push(<strong key={key++}>{token.slice(2, -2)}</strong>)
    else out.push(<code key={key++} className="rounded bg-black/5 px-1 py-0.5 text-[11px] dark:bg-white/10">{token.slice(1, -1)}</code>)
    last = m.index + token.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function ChatPage() {
  const navigate = useNavigate()
  const conversations = useAppStore((s) => s.conversations)
  const createConversation = useAppStore((s) => s.createConversation)
  const updateConversation = useAppStore((s) => s.updateConversation)
  const removeConversation = useAppStore((s) => s.removeConversation)
  const settings = useAppStore((s) => s.settings)
  const setSettings = useAppStore((s) => s.setSettings)
  const channels = useAppStore((s) => s.channels)
  const activeChannel = useActiveChannel()
  const pushToast = useAppStore((s) => s.pushToast)

  const [currentId, setCurrentId] = useState<string | null>(conversations[0]?.id || null)
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [streaming, setStreaming] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const current = conversations.find((c) => c.id === currentId) || null

  const textModels = useMemo(() => {
    const list: { value: string; label: string; hint?: string }[] = []
    for (const channel of channels) for (const model of channel.textModels) list.push({ value: model, label: model, hint: channel.name })
    return list
  }, [channels])

  const model = current?.model || settings.chatModelSelection || textModels[0]?.value || ''

  useEffect(() => {
    if (!currentId && conversations.length) setCurrentId(conversations[0].id)
  }, [conversations, currentId])

  const bootstrapped = useRef(false)
  useEffect(() => {
    if (bootstrapped.current || conversations.length || !model) return
    bootstrapped.current = true
    const conv = createConversation(model, activeChannel?.id || '')
    setCurrentId(conv.id)
  }, [conversations.length, model, activeChannel?.id, createConversation])

  useEffect(() => {
    if (!settings.chatModelSelection && textModels.length) setSettings({ chatModelSelection: textModels[0].value })
  }, [settings.chatModelSelection, textModels, setSettings])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [current?.messages, streaming])

  const filtered = conversations.filter((c) => !search.trim() || c.title.toLowerCase().includes(search.trim().toLowerCase()))

  const ensureConversation = (): ChatConversation => {
    if (current) return current
    const conv = createConversation(model, activeChannel?.id || '')
    setCurrentId(conv.id)
    return conv
  }

  const send = async (opts?: { text?: string; images?: string[]; base?: ChatMessage[] }) => {
    const text = (opts?.text ?? input).trim()
    const images = opts?.images ?? attachments
    if (!text && !images.length) return
    const chatChannel = channels.find((channel) => channel.id === current?.channelId && channel.textModels.includes(model))
      || channels.find((channel) => channel.textModels.includes(model))
      || activeChannel
    const key = chatChannel?.apiKey
    if (!key) {
      pushToast('请先配置密钥和文本模型', 'error')
      navigate('login')
      return
    }
    if (!model) {
      pushToast('请选择文本模型', 'error')
      return
    }
    const conv = ensureConversation()
    const base = opts?.base ?? conv.messages
    const userMessage: ChatMessage = {
      id: uid('msg_'),
      role: 'user',
      content: text,
      images: images.length ? images : undefined,
      createdAt: Date.now(),
      status: 'done',
    }
    const assistantMessage: ChatMessage = {
      id: uid('msg_'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      status: 'streaming',
      model,
    }
    const nextMessages = [...base, userMessage, assistantMessage]
    const title = base.length === 0 ? text.slice(0, 18) || '图片对话' : conv.title
    updateConversation(conv.id, { messages: nextMessages, title, model })
    setInput('')
    setAttachments([])
    setStreaming(true)

    const controller = new AbortController()
    abortRef.current = controller

    const history = nextMessages
      .filter((m) => m.status !== 'error')
      .slice(0, -1)
      .map((m) => ({ role: m.role, content: m.content }))

    try {
      let acc = ''
      await streamChat({
        baseUrl: chatChannel?.baseUrl || settings.baseUrl,
        apiKey: key,
        model,
        protocol: chatChannel?.modelConfigs?.[model]?.protocol ?? providerOf(model),
        messages: history,
        signal: controller.signal,
        onDelta: (delta) => {
          acc += delta
          const list = nextMessages.map((m) => (m.id === assistantMessage.id ? { ...m, content: acc } : m))
          updateConversation(conv.id, { messages: list })
        },
      })
      updateConversation(conv.id, {
        messages: nextMessages.map((m) => (m.id === assistantMessage.id ? { ...m, content: acc, status: 'done' } : m)),
      })
    } catch (err) {
      const aborted = (err as Error)?.name === 'AbortError'
      updateConversation(conv.id, {
        messages: nextMessages.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, status: 'error', error: aborted ? '已停止生成' : (err as Error)?.message || '生成失败' }
            : m,
        ),
      })
    } finally {
      setStreaming(false)
      abortRef.current = null
    }
  }

  const retryLast = () => {
    if (!current) return
    const index = current.messages.map((m) => m.role).lastIndexOf('user')
    if (index < 0) return
    const lastUser = current.messages[index]
    const base = current.messages.slice(0, index)
    updateConversation(current.id, { messages: base })
    void send({ text: lastUser.content, images: lastUser.images, base })
  }

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 gap-3 px-3 pb-3 pt-3 sm:px-5">
      {sidebarOpen && (
        <aside className="flex w-[260px] shrink-0 flex-col rounded-[22px] border border-[var(--ui-card-border)] bg-[var(--ui-card-bg)] p-2 shadow-[var(--ui-card-shadow)]">
          <div className="mb-1.5 flex items-center gap-1.5 px-1">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <MessageCircle className="h-3.5 w-3.5" />
              对话
            </span>
            <button
              aria-label="新对话"
              onClick={() => {
                const conv = createConversation(model, activeChannel?.id || '')
                setCurrentId(conv.id)
              }}
              className="ui-action-hover ml-auto flex h-7 w-7 items-center justify-center rounded-lg"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              aria-label="折叠侧栏"
              onClick={() => setSidebarOpen(false)}
              className="ui-action-hover flex h-7 w-7 items-center justify-center rounded-lg"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
          <div className="relative mb-1.5">
            <Search className="ui-label-muted pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索对话"
              className="ui-button-outline h-8 w-full rounded-xl border pl-8 pr-2 text-[11px] outline-none"
            />
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {filtered.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setCurrentId(conv.id)}
                className={cn(
                  'group cursor-pointer rounded-xl border px-2.5 py-2 transition',
                  conv.id === current?.id
                    ? 'ui-active-panel border-[var(--ui-active-border)]'
                    : 'border-transparent hover:bg-[var(--ui-action-hover-bg)]',
                )}
              >
                <div className="flex items-center gap-1">
                  {renaming === conv.id ? (
                    <input
                      autoFocus
                      defaultValue={conv.title}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={(e) => {
                        updateConversation(conv.id, { title: e.target.value.trim() || conv.title })
                        setRenaming(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                        if (e.key === 'Escape') setRenaming(null)
                      }}
                      className="ui-input h-6 w-full rounded-md border px-1.5 text-[11px] outline-none"
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{conv.title}</span>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setRenaming(conv.id)
                    }}
                    className="rounded p-0.5 ui-label-muted opacity-0 transition group-hover:opacity-100"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeConversation(conv.id)
                    }}
                    className="rounded p-0.5 ui-label-muted opacity-0 transition hover:text-[var(--ui-danger-fg)] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <div className="mt-0.5 truncate text-[10px] ui-label-muted">
                  {conv.messages.length ? `${conv.messages.length} 条 · ` : '空对话 · '}
                  {conv.model}
                </div>
              </div>
            ))}
            {!filtered.length && <div className="py-6 text-center text-[11px] ui-label-muted">没有对话</div>}
          </div>
        </aside>
      )}

      <section className="flex min-h-0 flex-1 flex-col rounded-[22px] border border-[var(--ui-card-border)] bg-[var(--ui-card-bg)] shadow-[var(--ui-card-shadow)]">
        <div className="flex items-center gap-2 border-b border-[var(--ui-divider)] px-4 py-2.5">
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="ui-action-hover flex h-7 w-7 items-center justify-center rounded-lg">
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold">{current?.title || '新对话'}</div>
            <div className="text-[10px] ui-label-muted">{streaming ? '正在生成...' : '准备就绪'}</div>
          </div>
          <button
            onClick={() => {
              if (current) updateConversation(current.id, { messages: [] })
            }}
            className="ui-button-outline hidden h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] sm:flex"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空
          </button>
          <button
            onClick={async () => {
              if (!current) return
              const text = current.messages.map((m) => `${m.role === 'user' ? '我' : '助手'}：${m.content}`).join('\n\n')
              const ok = await copyText(text)
              pushToast(ok ? '对话内容已复制，可自行分享' : '复制失败', ok ? 'success' : 'error')
            }}
            className="ui-button-outline hidden h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] sm:flex"
          >
            <Share2 className="h-3.5 w-3.5" />
            分享
          </button>
          <button className="ui-action-hover flex h-8 w-8 items-center justify-center rounded-lg">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
          {!current?.messages.length ? (
            <div className="flex h-full items-center justify-center">
              <div className="ui-empty-state max-w-[420px] items-center text-center">
                <span className="ui-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--ui-divider)]">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <p className="text-[13px] font-medium text-[var(--ui-fg-strong)]">开始一个对话</p>
                <p className="text-[11px]">支持图片识别、Markdown、代码块复制、停止生成和重试。</p>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-[780px] flex-col gap-4">
              {current.messages.map((msg) => (
                <div key={msg.id} className={cn('flex gap-2.5', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {msg.role === 'assistant' && (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--ui-divider)] bg-[var(--ui-muted-surface)]">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className={cn('max-w-[86%] min-w-0', msg.role === 'user' && 'order-1')}>
                    <div
                      className={cn(
                        'rounded-2xl px-3.5 py-2.5 text-[13px] leading-6',
                        msg.role === 'user'
                          ? 'bg-[var(--ui-primary-bg)] text-[var(--ui-primary-fg)]'
                          : 'border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)]',
                      )}
                    >
                      {msg.images?.length ? (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.images.map((src, i) => (
                            <img key={i} src={src} className="h-16 w-16 rounded-lg object-cover" alt="" />
                          ))}
                        </div>
                      ) : null}
                      {msg.role === 'assistant' ? (
                        msg.content ? (
                          <div className="break-words">{renderMarkdown(msg.content)}</div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] ui-label-muted">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                            正在思考...
                          </span>
                        )
                      ) : (
                        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                      )}
                      {msg.status === 'error' && <div className="mt-1 text-[11px] text-[var(--ui-danger-fg)]">{msg.error}</div>}
                    </div>
                    {msg.role === 'assistant' && msg.status !== 'streaming' && msg.content && (
                      <div className="mt-1 flex items-center gap-2 px-1 text-[10px] ui-label-muted">
                        <button onClick={() => void copyText(msg.content)} className="transition hover:text-[var(--ui-fg-strong)]">
                          复制
                        </button>
                        <button onClick={retryLast} className="flex items-center gap-1 transition hover:text-[var(--ui-fg-strong)]">
                          <RefreshCw className="h-3 w-3" />
                          重试
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--ui-divider)] p-3">
          <div className="mx-auto max-w-[860px]">
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {attachments.map((src, i) => (
                  <div key={i} className="relative h-12 w-12 overflow-hidden rounded-lg border border-[var(--ui-divider)]">
                    <img src={src} className="h-full w-full object-cover" alt="" />
                    <button
                      onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute right-0 top-0 rounded-full bg-black/50 p-0.5 text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="mb-1.5 flex items-center gap-1.5">
              <div className="w-[200px]">
                <Select
                  compact
                  value={model}
                  options={textModels}
                  onChange={(v) => {
                    setSettings({ chatModelSelection: v })
                    const channel = channels.find((c) => c.textModels.includes(v))
                    if (channel) useAppStore.getState().setActiveChannel(channel.id)
                    if (current) updateConversation(current.id, { model: v })
                  }}
                  placeholder={channels.length ? '选择模型' : '请先配置密钥'}
                  searchable
                />
              </div>
              <button
                onClick={() => fileRef.current?.click()}
                className="ui-button-outline flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                图片
              </button>
              <button className="ui-button-outline flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                设置
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const files = e.target.files
                  if (!files?.length) return
                  const list: string[] = []
                  for (const file of Array.from(files)) list.push(await fileToDataUrl(file))
                  setAttachments((prev) => [...prev, ...list])
                  e.target.value = ''
                }}
              />
            </div>
            <div className="relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault()
                    void send()
                  }
                }}
                rows={2}
                placeholder="输入消息，Ctrl/Cmd + Enter 发送"
                className="ui-input max-h-[160px] min-h-[64px] w-full resize-none rounded-2xl border px-3.5 py-2.5 pr-12 text-[13px] leading-6 outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
              />
              {streaming ? (
                <button
                  aria-label="停止生成"
                  onClick={() => abortRef.current?.abort()}
                  className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--ui-primary-border)] bg-[var(--ui-primary-bg)] text-[var(--ui-primary-fg)]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  aria-label="发送"
                  disabled={!input.trim() && !attachments.length}
                  onClick={() => void send()}
                  className="ui-button-primary absolute bottom-2.5 right-2.5 flex h-8 items-center gap-1 rounded-xl border px-3 text-[11px] font-medium disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  发送
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
