import type { ReactNode } from 'react'

interface AdminTableProps {
  /** Names the table for screen readers. */
  caption: string
  /** The header cells. */
  header: ReactNode
  /** The rows. */
  children: ReactNode
}

/** A table in a card. On narrow screens it scrolls sideways inside it. */
export function AdminTable({ caption, header, children }: AdminTableProps) {
  return (
    // "relative" keeps the screen reader texts inside the scrolling card.
    // Without it they would widen the whole page on narrow screens.
    <div className="relative overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-3xl text-left text-small">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>{header}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const rowStyles = {
  default: 'border-l-transparent',
  current: 'border-l-primary bg-primary-tint',
  selected: 'border-l-transparent bg-primary-tint',
  danger: 'border-l-danger bg-danger-tint',
}

interface AdminTableRowProps {
  /** "current" is the row that is being edited, "danger" has a problem. */
  variant?: keyof typeof rowStyles
  /** Leave it out for tables without selection. */
  isSelected?: boolean
  children: ReactNode
}

export function AdminTableRow({
  variant = 'default',
  isSelected,
  children,
}: AdminTableRowProps) {
  return (
    <tr
      aria-current={variant === 'current' || undefined}
      aria-selected={isSelected}
      className={`border-t border-l-4 border-t-border ${rowStyles[isSelected ? 'selected' : variant]}`}
    >
      {children}
    </tr>
  )
}

interface AdminTableHeadProps {
  children: ReactNode
  className?: string
}

export function AdminTableHead({
  children,
  className = '',
}: AdminTableHeadProps) {
  return (
    <th
      scope="col"
      className={`px-4 py-3 text-label text-muted uppercase ${className}`}
    >
      {children}
    </th>
  )
}
