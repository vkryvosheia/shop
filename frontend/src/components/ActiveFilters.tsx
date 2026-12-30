export type ActiveFilter = {
  name: string
  label: string
}

interface ActiveFiltersProps {
  filters: ActiveFilter[]
  onRemove: (name: string) => void
  onClearAll: () => void
}

export function ActiveFilters({
  filters,
  onRemove,
  onClearAll,
}: ActiveFiltersProps) {
  if (filters.length === 0) {
    return null
  }

  return (
    <div
      role="group"
      aria-label="Active filters"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="text-small text-muted">Filters:</span>
      {filters.map(({ name, label }) => (
        <button
          key={name}
          type="button"
          aria-label={`Remove filter: ${label}`}
          onClick={() => onRemove(name)}
          className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-control border border-chip-border bg-primary-tint px-3 text-badge text-primary-hover transition-colors hover:border-primary"
        >
          {label}
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="h-3 w-3"
          >
            <path d="M2 2l8 8M10 2l-8 8" strokeLinecap="round" />
          </svg>
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="h-8 cursor-pointer rounded-control px-2 text-small font-bold text-primary transition-colors hover:text-primary-hover"
      >
        Clear all
      </button>
    </div>
  )
}
