import type { ProductSort } from '../api/products'

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest first',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  name_asc: 'Name: А to Я',
}

interface SortSelectProps {
  value: ProductSort
  onChange: (sort: ProductSort) => void
}

export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <label className="flex items-center gap-3 text-small font-semibold whitespace-nowrap text-ink">
      Sort by
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as ProductSort)}
        className="h-11 cursor-pointer rounded-control border border-border bg-surface px-3 text-body text-ink"
      >
        {Object.entries(SORT_LABELS).map(([sort, label]) => (
          <option key={sort} value={sort}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
