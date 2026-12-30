import type { ReactNode } from 'react'

interface FiltersPanelProps {
  children: ReactNode
}

export function FiltersPanel({ children }: FiltersPanelProps) {
  return (
    <section
      aria-labelledby="filters-heading"
      className="space-y-4 rounded-card border border-border bg-surface p-4 lg:w-60 lg:shrink-0"
    >
      <h2 id="filters-heading" className="text-h3 text-ink">
        Filters
      </h2>
      <div className="space-y-4 divide-y divide-border *:not-last:pb-4">
        {children}
      </div>
    </section>
  )
}
