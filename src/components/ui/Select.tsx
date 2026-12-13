import {
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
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
  groups?: { id: string; label: string; options: SelectOption[] }[]
  placement?: 'above' | 'below'
  portal?: boolean
  onChange: (value: string) => void
  placeholder?: ReactNode
  label?: ReactNode
  className?: string
  compact?: boolean
  disabled?: boolean
  align?: 'left' | 'right'
  buttonClassName?: string
  menuClassName?: string
  searchable?: boolean
  emptyText?: string
}

export function Select({
  value,
  options,
  groups,
  placement = 'below',
  portal = false,
  onChange,
  placeholder = '请选择',
  label,
  className,
  compact,
  disabled,
  align = 'left',
  buttonClassName,
  menuClassName,
  searchable,
  emptyText = '没有可选项',
}: SelectProps) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)
  const current = (groups ? groups.flatMap((group) => group.options) : options).find((o) => o.value === value)
  const optionCount = groups?.reduce((count, group) => count + group.options.length, 0) ?? options.length

  const updateMenuPosition = useCallback(() => {
    const anchor = buttonRef.current?.getBoundingClientRect()
    if (!anchor) return
    const gutter = 8
    const gap = 6
    const roomAbove = Math.max(0, anchor.top - gutter - gap)
    const roomBelow = Math.max(0, window.innerHeight - anchor.bottom - gutter - gap)
    const desiredHeight = Math.min(320, optionCount * 36 + 12)
    const openUp = roomAbove > roomBelow && roomAbove >= Math.min(desiredHeight, 180)
    const maxHeight = Math.max(40, Math.min(320, openUp ? roomAbove : roomBelow))
    const height = Math.min(menuRef.current?.offsetHeight || desiredHeight, maxHeight)
    const width = Math.min(window.innerWidth - gutter * 2, Math.max(anchor.width, 180))
    const left = Math.max(gutter, Math.min(align === 'right' ? anchor.right - width : anchor.left, window.innerWidth - width - gutter))
    const top = openUp
      ? Math.max(gutter, anchor.top - gap - height)
      : Math.min(window.innerHeight - gutter - height, anchor.bottom + gap)
    setMenuStyle({ left, top, width, maxHeight })
  }, [align, optionCount])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node
      if (!wrapRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => {
      document.removeEventListener('mousedown', onDoc)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open || !portal) {
      setMenuStyle(null)
      return
    }
    const update = () => updateMenuPosition()
    update()
    const frame = window.requestAnimationFrame(update)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, portal, updateMenuPosition])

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
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
  }

  const menuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  const menu = open && (
    <div
      ref={menuRef}
      onKeyDown={menuKeyDown}
      style={portal ? (menuStyle || { visibility: 'hidden' }) : undefined}
      className={cn(
        'ui-dropdown-popover max-h-72 w-full min-w-[180px] overflow-y-auto rounded-2xl border p-1.5 shadow-lg',
        portal
          ? 'ui-glass-popover fixed z-[160]'
          : 'animate-dropdown-down absolute z-[70] mt-1',
        !portal && (align === 'right' ? 'right-0' : 'left-0'),
        !portal && placement === 'above' && 'bottom-full mb-2 mt-0 max-h-[45vh]',
        groups && 'ui-glass-popover min-w-[min(280px,calc(100vw-32px))]',
        menuClassName,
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
      {!groups && filtered.length === 0 && <div className="px-3 py-4 text-center text-xs ui-label-muted">{emptyText}</div>}
      {(groups ?? [{ id: 'all', label: '', options: filtered }]).map((group) => (
        <div key={group.id} role={group.label ? 'group' : undefined} aria-label={group.label || undefined}>
          {group.label && <div className="ui-label-muted px-2 pb-1 pt-1 text-[10px] font-semibold">{group.label}</div>}
          {group.options.map((opt) => (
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
              {groups && opt.value === value && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            </button>
          ))}
        </div>
      ))}
    </div>
  )

  return (
    <div ref={wrapRef} className={cn('relative min-w-0', className)}>
      {label && <div className="mb-1 text-[11px] font-medium ui-label-muted">{label}</div>}
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onBtnKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 text-left transition',
          buttonClassName ?? cn(
            'ui-button-outline border',
            compact ? 'h-8 rounded-[10px] px-2.5 text-xs' : 'h-9 rounded-xl px-3 text-[13px]',
          ),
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

      {portal && menu && typeof document !== 'undefined' ? createPortal(menu, document.body) : menu}
    </div>
  )
}

export default Select
