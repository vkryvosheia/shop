import { formatProductCount } from '../utils/formatProductCount'

interface ShowFilterProps {
  inStock: boolean
  onInStockChange: (checked: boolean) => void
  /** Undefined while the counts aren't known. */
  inStockCount?: number
  isNew: boolean
  onIsNewChange: (checked: boolean) => void
  newCount?: number
}

export function ShowFilter({
  inStock,
  onInStockChange,
  inStockCount,
  isNew,
  onIsNewChange,
  newCount,
}: ShowFilterProps) {
  return (
    <div role="group" aria-labelledby="filters-show-heading">
      <h3 id="filters-show-heading" className="text-label text-muted uppercase">
        Show
      </h3>
      <CheckboxRow
        label="In stock only"
        count={inStockCount}
        checked={inStock}
        onChange={onInStockChange}
      />
      <CheckboxRow
        label="New arrivals only"
        count={newCount}
        checked={isNew}
        onChange={onIsNewChange}
      />
    </div>
  )
}

interface CheckboxRowProps {
  label: string
  count?: number
  checked: boolean
  onChange: (checked: boolean) => void
}

function CheckboxRow({ label, count, checked, onChange }: CheckboxRowProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-small text-ink">
      <input
        type="checkbox"
        aria-label={
          count === undefined
            ? undefined
            : `${label}, ${formatProductCount(count)}`
        }
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 cursor-pointer accent-primary"
      />
      {label}
      {count !== undefined && (
        <span className="ml-auto text-muted">{count}</span>
      )}
    </label>
  )
}
