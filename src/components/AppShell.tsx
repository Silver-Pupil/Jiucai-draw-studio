import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronLeft,
  CircleHelp,
  Image as ImageIcon,
  Menu,
  MessageCircle,
  MessagesSquare,
  Monitor,
  Moon,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { cn } from '../lib/utils'
import { IconButton } from './ui/Button'
import { applyThemeMode, readThemeMode, useAppStore } from '../store/appStore'
import { useNavigate, type RouteName } from '../lib/router'

const TABS: { key: Extract<RouteName, 'draw' | 'prompt' | 'chat'>; label: string; icon: ReactNode }[] = [
  { key: 'draw', label: '绘图站', icon: <ImageIcon className="h-3.5 w-3.5" /> },
  { key: 'prompt', label: '提示词', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { key: 'chat', label: '对话', icon: <MessagesSquare className="h-3.5 w-3.5" /> },
]

export type DialogKind = 'pricing' | 'support' | 'guide' | 'settings' | null

export function AppShell({
  route,
  children,
  onOpenDialog,
  hideTabs,
}: {
  route: RouteName
  children: ReactNode
  onOpenDialog: (kind: Exclude<DialogKind, null>) => void
  hideTabs?: boolean
}) {
  const navigate = useNavigate()
  const [themeOpen, setThemeOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [mode, setMode] = useState(readThemeMode())
  const themeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    applyThemeMode(mode)
  }, [mode])

  useEffect(() => {
    if (!themeOpen) return
    const onDoc = (e: MouseEvent) => {
      if (!themeRef.current?.contains(e.target as Node)) setThemeOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [themeOpen])

  const themeIcon = mode === 'dark' ? <Moon className="h-5 w-5" /> : mode === 'light' ? <Sun className="h-5 w-5" /> : <Monitor className="h-5 w-5" />

  return (
    <div className="app-shell flex min-h-screen flex-col">
      <header className="ui-glass-header sticky top-0 z-40 w-full border-b backdrop-blur-xl">
        <div className="mx-auto flex h-[60px] w-full max-w-[1440px] items-center gap-3 px-3 sm:px-5">
          <button
            onClick={() => navigate('login')}
            aria-label="返回登录页"
            className="flex shrink-0 items-center gap-2.5 rounded-xl p-1 transition hover:opacity-80"
          >
            <img src="./klong.png" alt="恐龙绘图站" className="ui-panel app-brand-logo h-9 w-9 rounded-xl border object-contain" />
            <span className="hidden text-[15px] font-semibold sm:inline">恐龙绘图站</span>
          </button>

          {!hideTabs && (
            <nav aria-label="工作区切换" className="ui-segmented hidden shrink-0 sm:inline-flex">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => navigate(tab.key)}
                  className={cn(
                    'ui-segmented-item flex h-8 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition',
                    route === tab.key && 'ui-segmented-item-active',
                  )}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-0.5">
            <div ref={themeRef} className="relative">
              <IconButton aria-label="主题" aria-expanded={themeOpen} onClick={() => setThemeOpen((v) => !v)} active={themeOpen}>
                {themeIcon}
              </IconButton>
              {themeOpen && (
                <div className="ui-dropdown-popover animate-dropdown-down absolute right-0 top-[calc(100%+6px)] z-50 w-32 rounded-2xl border p-1.5">
                  {[
                    { key: 'light' as const, label: '浅色', icon: <Sun className="h-3.5 w-3.5" /> },
                    { key: 'dark' as const, label: '深色', icon: <Moon className="h-3.5 w-3.5" /> },
                    { key: 'system' as const, label: '系统', icon: <Monitor className="h-3.5 w-3.5" /> },
                  ].map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        setMode(item.key)
                        setThemeOpen(false)
                      }}
                      className={cn(
                        'ui-menu-item flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs',
                        mode === item.key && 'ui-menu-item-active font-medium',
                      )}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <IconButton aria-label="购买额度" onClick={() => onOpenDialog('pricing')} className="hidden sm:flex">
              <ShoppingBag className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label="售后联系" onClick={() => onOpenDialog('support')} className="hidden sm:flex">
              <MessageCircle className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label="操作指南" onClick={() => onOpenDialog('guide')} className="hidden sm:flex">
              <CircleHelp className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label="设置" onClick={() => onOpenDialog('settings')} className="hidden sm:flex">
              <Settings className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label="打开菜单" onClick={() => setDrawerOpen(true)} className="sm:hidden">
              <Menu className="h-5 w-5" />
            </IconButton>
          </div>
        </div>
      </header>

      {children}

      {drawerOpen && (
        <div className="fixed inset-0 z-[80] sm:hidden" onClick={() => setDrawerOpen(false)}>
          <div className="app-drawer-backdrop absolute inset-0 bg-black/30 backdrop-blur-sm" />
          <div
            className="app-drawer-panel animate-drawer-up-in absolute inset-x-3 bottom-3 rounded-3xl border border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-sm font-semibold">菜单</span>
              <IconButton aria-label="关闭菜单" onClick={() => setDrawerOpen(false)} size={32}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  navigate(tab.key)
                  setDrawerOpen(false)
                }}
                className={cn(
                  'ui-menu-item flex w-full items-center gap-2.5 rounded-2xl px-3 py-3 text-sm',
                  route === tab.key && 'ui-menu-item-active font-medium',
                )}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
            <div className="my-2 h-px bg-[var(--ui-divider)]" />
            {[
              { kind: 'pricing' as const, label: '购买额度', icon: <ShoppingBag className="h-4 w-4" /> },
              { kind: 'support' as const, label: '售后联系', icon: <MessageCircle className="h-4 w-4" /> },
              { kind: 'guide' as const, label: '操作指南', icon: <CircleHelp className="h-4 w-4" /> },
              { kind: 'settings' as const, label: '设置', icon: <Settings className="h-4 w-4" /> },
            ].map((item) => (
              <button
                key={item.kind}
                onClick={() => {
                  onOpenDialog(item.kind)
                  setDrawerOpen(false)
                }}
                className="ui-menu-item flex w-full items-center gap-2.5 rounded-2xl px-3 py-3 text-sm"
              >
                {item.icon}
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                navigate('login')
                setDrawerOpen(false)
              }}
              className="ui-menu-item mt-1 flex w-full items-center gap-2.5 rounded-2xl px-3 py-3 text-sm ui-text-muted"
            >
              <ChevronLeft className="h-4 w-4" />
              返回登录页
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
