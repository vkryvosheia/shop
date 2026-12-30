import type { ReactNode } from 'react'

interface IconProps {
  /** The shapes, drawn on a 24×24 grid. */
  children: ReactNode
  className?: string
}

/** A decorative line icon. The text next to it, or an aria-label, names it. */
export function Icon({ children, className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  )
}
