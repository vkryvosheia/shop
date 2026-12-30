import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import {
  getAdminCategories,
  STOCK_FILTERS,
  VISIBILITY_FILTERS,
  type StockFilter,
  type VisibilityFilter,
} from '../api/admin'
import { useLoad } from '../hooks/useLoad'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

const SEARCH_DELAY_MS = 300

const STOCK_LABELS: Record<StockFilter, string> = {
  in_stock: 'In stock',
  low: 'Low (3 or fewer)',
  out: 'Out of stock',
}

const VISIBILITY_LABELS: Record<VisibilityFilter, string> = {
  visible: 'Visible',
  hidden: 'Hidden',
}

/** The filters as they appear in the URL. An empty string means no filter. */
export type AdminProductFilterValues = {
  q: string
  category: string
  stock: StockFilter | ''
  visibility: VisibilityFilter | ''
}

interface AdminProductFiltersProps {
  applied: AdminProductFilterValues
  onChange: (changes: Partial<Record<string, string>>) => void
}

export function AdminProductFilters({
  applied,
  onChange,
}: AdminProductFiltersProps) {
  const categories = useLoad('admin-categories', getAdminCategories)
  const options = categories.status === 'ready' ? categories.data : []
  const isKnownCategory = options.some(
    ({ id }) => String(id) === applied.category,
  )

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <div className="sm:col-span-3">
        <SearchField applied={applied.q} onSearch={(q) => onChange({ q })} />
      </div>
      <SelectField
        label="Category"
        value={applied.category}
        onChange={(category) => onChange({ category })}
      >
        <option value="">All categories</option>
        {options.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
        {/* Without it the select would claim that all categories are shown. */}
        {applied.category !== '' && !isKnownCategory && (
          <option value={applied.category}>
            {categories.status === 'loading' ? 'Loading…' : 'Unknown category'}
          </option>
        )}
      </SelectField>
      <SelectField
        label="Stock"
        value={applied.stock}
        onChange={(stock) => onChange({ stock })}
      >
        <option value="">Any</option>
        {STOCK_FILTERS.map((stock) => (
          <option key={stock} value={stock}>
            {STOCK_LABELS[stock]}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Visibility"
        value={applied.visibility}
        onChange={(visibility) => onChange({ visibility })}
      >
        <option value="">Any</option>
        {VISIBILITY_FILTERS.map((visibility) => (
          <option key={visibility} value={visibility}>
            {VISIBILITY_LABELS[visibility]}
          </option>
        ))}
      </SelectField>
    </div>
  )
}

interface SearchFieldProps {
  applied: string
  onSearch: (text: string) => void
}

/** Searches shortly after typing stops, or straight away on Enter. */
function SearchField({ applied, onSearch }: SearchFieldProps) {
  const [text, setText] = useState(applied)

  // Follow the URL when something else changes it, e.g. the Back button. Our
  // own searches come back through the URL too, and must not touch the text:
  // the owner may have typed more since.
  const [sent, setSent] = useState(applied)
  const [previous, setPrevious] = useState(applied)
  if (previous !== applied) {
    setPrevious(applied)
    if (applied !== sent) {
      setSent(applied)
      setText(applied)
    }
  }

  const search = () => {
    const query = text.trim()
    if (query !== applied) {
      setSent(query)
      onSearch(query)
    }
  }

  const onTypingStopped = useEffectEvent(search)
  useEffect(() => {
    const timeout = window.setTimeout(onTypingStopped, SEARCH_DELAY_MS)
    return () => window.clearTimeout(timeout)
  }, [text])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    search()
  }

  return (
    <form role="search" onSubmit={handleSubmit}>
      <TextField
        id="admin-product-search"
        label="Search"
        enterKeyHint="search"
        placeholder="Name or SKU"
        maxLength={200}
        value={text}
        onChange={setText}
      />
    </form>
  )
}
