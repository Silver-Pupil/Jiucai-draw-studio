import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

type Variant = 'primary' | 'outline' | 'ghost' | 'tonal' | 'danger'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variantClass: Record<Variant, string> = {
  primary: 'ui-button-primary',
  outline: 'ui-button-outline',
  ghost: 'ui-action-hover border border-transparent bg-transparent text-[var(--ui-fg-muted)]',
  tonal: 'ui-button-tonal',
  danger: 'ui-danger-panel ui-danger-text',
}

const sizeClass: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs rounded-[10px]',
  md: 'h-10 px-4 text-sm rounded-xl',
  lg: 'h-11 px-5 text-sm rounded-xl',
  icon: 'h-10 w-10 rounded-xl',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'outline', size = 'md', block, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 border font-medium transition-all duration-150',
        'hover:brightness-[.985] active:scale-[.985] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-accent-ring)]',
        variantClass[variant],
        sizeClass[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})

export function IconButton({
  className,
  children,
  active,
  size = 40,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; size?: number }) {
  return (
    <button
      {...rest}
      style={{ width: size, height: size, ...(rest.style || {}) }}
      className={cn(
        'ui-icon-button ui-action-hover flex items-center justify-center border border-transparent text-[var(--ui-fg-muted)]',
        active && 'ui-active-panel text-[var(--ui-fg-strong)]',
        'disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}
