import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { IconButton } from './Button'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: number
  className?: string
  bodyClassName?: string
  hideHeader?: boolean
  closeOnEscape?: boolean
  zIndexClassName?: string
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  width = 560,
  className,
  bodyClassName,
  hideHeader,
  closeOnEscape = true,
  zIndexClassName = 'z-[90]',
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && closeOnEscape && !e.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose, closeOnEscape])

  if (!open) return null

  return createPortal(
    <div
      className={cn('ui-modal-backdrop fixed inset-0 flex items-center justify-center p-3 sm:p-6', zIndexClassName)}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        style={{ maxWidth: width }}
        className={cn(
          'ui-modal-shell animate-modal-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[28px] border',
          'border-[var(--ui-panel-border)] bg-[var(--ui-panel-bg)] text-[var(--ui-fg-strong)] shadow-[var(--ui-panel-shadow)]',
          className,
        )}
      >
        {!hideHeader && (
          <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
            <div className="flex min-w-0 items-start gap-3">
              {icon}
              <div className="min-w-0">
                <h2 className="text-lg font-semibold leading-6">{title}</h2>
                {subtitle && <p className="mt-1 text-xs ui-text-muted">{subtitle}</p>}
              </div>
            </div>
            <IconButton aria-label="关闭" onClick={onClose} className="-mr-1 -mt-1 flex-shrink-0">
              <X className="h-4 w-4" />
            </IconButton>
          </header>
        )}
        <div className={cn('min-h-0 flex-1 overflow-y-auto px-6 pb-5', bodyClassName)}>{children}</div>
        {footer && <div className="border-t border-[var(--ui-divider)] px-6 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: ReactNode
  confirmText?: string
  cancelText?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmText = '确定',
  cancelText = '取消',
  danger,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} width={400} title={title}>
      <div className="text-sm ui-text-muted">{description}</div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          onClick={onClose}
          className="ui-button-outline h-9 rounded-xl border px-4 text-sm font-medium"
        >
          {cancelText}
        </button>
        <button
          onClick={onConfirm}
          className={cn(
            'h-9 rounded-xl border px-4 text-sm font-medium',
            danger ? 'ui-danger-panel ui-danger-text border-[var(--ui-danger-border)]' : 'ui-button-primary',
          )}
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  )
}
