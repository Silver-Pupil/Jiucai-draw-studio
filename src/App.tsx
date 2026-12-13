import { useEffect, useState } from 'react'
import { AppShell, type DialogKind } from './components/AppShell'
import { ToastHost } from './components/ui/Toast'
import { LoginPage } from './pages/LoginPage'
import { DrawPage } from './pages/DrawPage'
import { PromptPage } from './pages/PromptPage'
import { ChatPage } from './pages/ChatPage'
import { CanvasPage } from './pages/CanvasPage'
import { PricingDialog } from './components/dialogs/PricingDialog'
import { SupportDialog } from './components/dialogs/SupportDialog'
import { GuideDialog } from './components/dialogs/GuideDialog'
import { SettingsDialog } from './components/dialogs/SettingsDialog'
import { useNavigate, useRoute } from './lib/router'
import { useAppStore } from './store/appStore'

export default function App() {
  const route = useRoute()
  const navigate = useNavigate()
  const hydrated = useAppStore((s) => s.hydrated)
  const hydrate = useAppStore((s) => s.hydrate)
  const channels = useAppStore((s) => s.channels)
  const [dialog, setDialog] = useState<DialogKind>(null)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    if (hydrated && route !== 'login' && !channels.length) navigate('login')
  }, [hydrated, route, channels.length, navigate])

  if (!hydrated && channels.length > 0 && route !== 'login') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="text-xs ui-label-muted">正在加载本地数据...</span>
      </div>
    )
  }

  if (route === 'login' || !channels.length) {
    return (
      <>
        <LoginPage />
        <ToastHost />
      </>
    )
  }

  return (
    <>
      <AppShell route={route} onOpenDialog={(kind) => setDialog(kind)}>
        {route === 'draw' && <DrawPage />}
        {route === 'prompt' && <PromptPage />}
        {route === 'chat' && <ChatPage />}
        {route === 'canvas' && <CanvasPage />}
      </AppShell>

      <PricingDialog
        open={dialog === 'pricing'}
        onClose={() => setDialog(null)}
        onContact={() => setDialog('support')}
      />
      <SupportDialog open={dialog === 'support'} onClose={() => setDialog(null)} />
      <GuideDialog open={dialog === 'guide'} onClose={() => setDialog(null)} />
      <SettingsDialog open={dialog === 'settings'} onClose={() => setDialog(null)} />
      <ToastHost />
    </>
  )
}
