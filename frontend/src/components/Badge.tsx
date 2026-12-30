import type { ReactNode } from 'react'

const variantStyles = {
  accent: 'bg-accent text-ink',
  primary: 'bg-primary text-primary-contrast',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning',
  danger: 'bg-danger-tint text-danger',
  neutral: 'bg-ground text-ink',
  outline: 'border border-border bg-ground text-muted',
}

interface BadgeProps {
  variant: keyof typeof variantStyles
  children: ReactNode
}

export function Badge({ variant, children }: BadgeProps) {
  return (
    <span
      className={`rounded-control px-2 py-1 text-badge ${variantStyles[variant]}`}
    >
      {children}
    </span>
  )
}
