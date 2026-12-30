import type { ReactNode } from 'react'

interface EmptyCardProps {
  /** The shapes of the icon. */
  icon: ReactNode
  heading: string
  headingLevel?: 2 | 3
  message?: string
  /** What to do next, e.g. a button. */
  children?: ReactNode
}

export function EmptyCard({
  icon,
  heading,
  headingLevel = 2,
  message,
  children,
}: EmptyCardProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'

  return (
    <div className="flex flex-col items-center gap-4 rounded-card border border-border bg-surface px-6 py-16 text-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-10 w-10 text-muted"
      >
        {icon}
      </svg>
      <Heading className="text-h2 text-ink">{heading}</Heading>
      {message && <p className="max-w-md text-body text-muted">{message}</p>}
      {children}
    </div>
  )
}
