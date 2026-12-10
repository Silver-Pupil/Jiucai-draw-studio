import { useEffect } from 'react'
import { CircleCheck, CircleX, Info } from 'lucide-react'
import { useAppStore } from '../../store/appStore'
import { cn } from '../../lib/utils'

export function ToastHost() {
  const toasts = useAppStore((s) => s.toasts)
  const dismiss = useAppStore((s) => s.dismissToast)
  useEffect(() => {
    if (!toasts.length) return
    const timer = setTimeout(() => dismiss(toasts[0].id), 3000)
    return () => clearTimeout(timer)
  }, [toasts, dismiss])

  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[120] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'animate-modal-in pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm shadow-lg backdrop-blur',
            t.kind === 'error'
              ? 'ui-danger-panel ui-danger-text border-[var(--ui-danger-border)]'
              : t.kind === 'success'
                ? 'ui-success-panel ui-success-text border-[var(--ui-success-border)]'
                : 'border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] text-[var(--ui-fg-strong)]',
          )}
        >
          {t.kind === 'error' ? (
            <CircleX className="h-4 w-4 flex-shrink-0" />
          ) : t.kind === 'success' ? (
            <CircleCheck className="h-4 w-4 flex-shrink-0" />
          ) : (
            <Info className="h-4 w-4 flex-shrink-0" />
          )}
          <span className="min-w-0">{t.message}</span>
        </div>
      ))}
    </div>
  )
}
