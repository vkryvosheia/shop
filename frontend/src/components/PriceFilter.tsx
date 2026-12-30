import { useRef, useState, type FormEvent, type Ref } from 'react'
import { formatPriceRange } from '../utils/formatPrice'
import { parsePrice } from '../utils/parsePrice'
import { orderPriceBounds, type PriceBounds } from '../utils/priceBounds'
import { Button } from './Button'

interface PriceFilterProps {
  /** The bounds that are applied now, as they appear in the URL. */
  applied: PriceBounds
  onApply: (bounds: PriceBounds) => void
  scopeLabel: string
  range: { min: number; max: number } | null
}

export function PriceFilter({
  applied,
  onApply,
  scopeLabel,
  range,
}: PriceFilterProps) {
  const [min, setMin] = useState(applied.min ?? '')
  const [max, setMax] = useState(applied.max ?? '')
  const [invalid, setInvalid] = useState({ min: false, max: false })
  const minRef = useRef<HTMLInputElement>(null)
  const maxRef = useRef<HTMLInputElement>(null)

  // The URL can change without this form, e.g. with the Back button. The
  // inputs then follow it.
  const [previous, setPrevious] = useState(applied)
  if (previous.min !== applied.min || previous.max !== applied.max) {
    setPrevious(applied)
    setMin(applied.min ?? '')
    setMax(applied.max ?? '')
    setInvalid({ min: false, max: false })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    const nextMin = parsePrice(min)
    const nextMax = parsePrice(max)
    const nextInvalid = {
      min: min.trim() !== '' && nextMin === null,
      max: max.trim() !== '' && nextMax === null,
    }
    setInvalid(nextInvalid)

    if (nextInvalid.min || nextInvalid.max) {
      const firstInvalid = nextInvalid.min ? minRef : maxRef
      firstInvalid.current?.focus()
      return
    }

    const bounds = orderPriceBounds({
      min: nextMin ?? undefined,
      max: nextMax ?? undefined,
    })
    // If the swapped prices are already applied, the URL stays the same and
    // wouldn't update the inputs.
    setMin(bounds.min ?? '')
    setMax(bounds.max ?? '')
    onApply(bounds)
  }

  return (
    <form
      aria-labelledby="filters-price-heading"
      noValidate
      onSubmit={handleSubmit}
      className="space-y-3"
    >
      <h3
        id="filters-price-heading"
        className="text-label text-muted uppercase"
      >
        Price, ₴
      </h3>

      <div className="flex items-start gap-2">
        <PriceInput
          ref={minRef}
          id="price-min"
          label="Minimum price"
          placeholder="From"
          value={min}
          isInvalid={invalid.min}
          onChange={(value) => {
            setMin(value)
            setInvalid({ ...invalid, min: false })
          }}
        />
        <span aria-hidden="true" className="py-2.5 text-muted">
          –
        </span>
        <PriceInput
          ref={maxRef}
          id="price-max"
          label="Maximum price"
          placeholder="To"
          value={max}
          isInvalid={invalid.max}
          onChange={(value) => {
            setMax(value)
            setInvalid({ ...invalid, max: false })
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-small text-muted">
          {range && (
            <>
              {scopeLabel}:{' '}
              <span className="whitespace-nowrap">
                {formatPriceRange(range.min, range.max)}
              </span>
            </>
          )}
        </p>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </div>
    </form>
  )
}

interface PriceInputProps {
  ref: Ref<HTMLInputElement>
  id: string
  label: string
  placeholder: string
  value: string
  isInvalid: boolean
  onChange: (value: string) => void
}

function PriceInput({
  ref,
  id,
  label,
  placeholder,
  value,
  isInvalid,
  onChange,
}: PriceInputProps) {
  const errorId = `${id}-error`

  return (
    <div className="min-w-0 flex-1 space-y-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`h-11 w-full rounded-control border bg-surface px-3 text-body text-ink placeholder:text-muted ${
          isInvalid ? 'border-danger' : 'border-border'
        }`}
      />
      {isInvalid && (
        <p id={errorId} className="text-small text-danger">
          Enter a number
        </p>
      )}
    </div>
  )
}
