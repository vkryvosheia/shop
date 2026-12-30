import { Button } from './Button'

interface BulkActionsProps {
  count: number
  isSaving: boolean
  onVisibilityChange: (isVisible: boolean) => void
  onClear: () => void
}

/** What can be done with the selected products. */
export function BulkActions({
  count,
  isSaving,
  onVisibilityChange,
  onClear,
}: BulkActionsProps) {
  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="flex flex-wrap items-center gap-3 rounded-card border border-chip-border bg-primary-tint px-4 py-2"
    >
      <p role="status" className="text-button text-primary-hover">
        {count} selected
      </p>
      <Button
        variant="secondary"
        size="small"
        disabled={isSaving}
        onClick={() => onVisibilityChange(true)}
      >
        Show in store
      </Button>
      <Button
        variant="secondary"
        size="small"
        disabled={isSaving}
        onClick={() => onVisibilityChange(false)}
      >
        Hide from store
      </Button>
      <Button variant="text" size="small" className="ml-auto" onClick={onClear}>
        Clear selection
      </Button>
    </div>
  )
}
