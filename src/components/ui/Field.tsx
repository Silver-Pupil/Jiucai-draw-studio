import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'ui-input h-10 w-full rounded-xl border px-3 text-sm outline-none transition',
          'placeholder:text-[var(--ui-fg-subtle)] focus:ring-2 focus:ring-[var(--ui-accent-ring)]',
          className,
        )}
        {...rest}
      />
    )
  },
)

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ className, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          'ui-input w-full resize-none rounded-xl border px-3 py-2.5 text-sm leading-6 outline-none transition',
          'placeholder:text-[var(--ui-fg-subtle)] focus:ring-2 focus:ring-[var(--ui-accent-ring)]',
          className,
        )}
        {...rest}
      />
    )
  },
)

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      {label && <div className="mb-1.5 text-[11px] font-medium ui-label-muted">{label}</div>}
      {children}
      {hint && <div className="mt-1 text-[10px] ui-label-muted">{hint}</div>}
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  label?: ReactNode
}) {
  return (
    <label className={cn('flex cursor-pointer items-center gap-2.5', disabled && 'cursor-not-allowed opacity-50')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-[22px] w-[38px] flex-shrink-0 rounded-full border transition',
          checked
            ? 'border-[var(--ui-primary-border)] bg-[var(--ui-primary-bg)]'
            : 'border-[var(--ui-control-border)] bg-[var(--ui-muted-surface)]',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 h-[16px] w-[16px] -translate-y-1/2 rounded-full bg-white shadow-sm transition-all duration-200',
            checked ? 'left-[19px]' : 'left-[3px]',
          )}
        />
      </button>
      {label && <span className="text-sm">{label}</span>}
    </label>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('h-4 w-4 animate-spin', className)} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" opacity=".25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
