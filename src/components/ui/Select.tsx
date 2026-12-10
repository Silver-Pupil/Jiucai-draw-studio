import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface SelectOption {
  value: string
  label: ReactNode
  hint?: string
  disabled?: boolean
}

interface SelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: ReactNode
  label?: ReactNode
  className?: string
  compact?: boolean
  disabled?: boolean
  align?: 'left' | 'right'
  searchable?: boolean
  emptyText?: string
}

export function Select({
  value,
  options,
  onChange,
  placeholder = '请选择',
  label,
  className,
  compact,
  disabled,
  align = 'left',
  searchable,
  emptyText = '没有可选项',
}: SelectProps) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const current = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) setKeyword('')
  }, [open])

  const filtered = useMemo(() => {
    if (!keyword.trim()) return options
    const k = keyword.trim().toLowerCase()
    return options.filter((o) => String(o.label).toLowerCase().includes(k) || o.value.toLowerCase().includes(k))
  }, [options, keyword])

  const choose = (opt: SelectOption) => {
    if (opt.disabled) return
    onChange(opt.value)
    setOpen(false)
  }

  const onBtnKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setOpen(true)
    }
  }

  return (
    <div ref={wrapRef} className={cn('relative min-w-0', className)}>
      {label && <div className="mb-1 text-[11px] font-medium ui-label-muted">{label}</div>}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onBtnKeyDown}
        className={cn(
          'ui-button-outline flex w-full items-center justify-between gap-2 border text-left transition',
          compact ? 'h-8 rounded-[10px] px-2.5 text-xs' : 'h-9 rounded-xl px-3 text-[13px]',
          open && 'ring-2 ring-[var(--ui-accent-ring)]',
          disabled && 'cursor-not-allowed opacity-45',
        )}
      >
        <span className={cn('min-w-0 truncate', !current && 'ui-label-muted')}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 flex-shrink-0 text-[var(--ui-fg-muted)] transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div
          className={cn(
            'ui-dropdown-popover animate-dropdown-down absolute z-[70] mt-1 max-h-72 w-full min-w-[180px] overflow-y-auto rounded-2xl border p-1.5 shadow-lg',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {searchable && (
            <input
              autoFocus
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索..."
              className="ui-input mb-1 h-8 w-full rounded-lg border px-2 text-xs outline-none"
            />
          )}
          {filtered.length === 0 && <div className="px-3 py-4 text-center text-xs ui-label-muted">{emptyText}</div>}
          {filtered.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={opt.disabled}
              onClick={() => choose(opt)}
              className={cn(
                'ui-menu-item flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition',
                opt.value === value && 'ui-menu-item-active font-medium',
                opt.disabled && 'cursor-not-allowed opacity-40',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{opt.label}</span>
                {opt.hint && <span className="mt-0.5 text-[10px] ui-label-muted">{opt.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default Select
