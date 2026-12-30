import type { ReactNode } from 'react'

interface AlertProps {
  variant?: 'danger' | 'success'
  children: ReactNode
  /** A link that helps, on the right. */
  action?: ReactNode
  className?: string
}

const variantStyles = {
  danger: 'bg-danger-tint text-danger',
  success: 'bg-success-tint text-success',
}

export function Alert({
  variant = 'danger',
  children,
  action,
  className = '',
}: AlertProps) {
  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={`flex items-center gap-2 rounded-control px-4 py-3 text-small ${variantStyles[variant]} ${className}`}
    >
      {variant === 'danger' ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-5 w-5 shrink-0"
        >
          <circle cx="10" cy="10" r="8" />
          <path d="M10 6v5" strokeLinecap="round" />
          <circle cx="10" cy="14" r="0.75" fill="currentColor" stroke="none" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-5 w-5 shrink-0"
        >
          <path
            d="M5 10.5l3.5 3.5L15 7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {action ? (
        <div className="flex flex-1 flex-wrap justify-between gap-x-6 gap-y-1">
          <span>{children}</span>
          {action}
        </div>
      ) : (
        <span>{children}</span>
      )}
    </div>
  )
}
