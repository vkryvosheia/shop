export type PriceBounds = {
  min?: string
  max?: string
}

/** Swaps the bounds when "From" is bigger than "To", like the API does. */
export function orderPriceBounds({ min, max }: PriceBounds): PriceBounds {
  return min !== undefined && max !== undefined && Number(min) > Number(max)
    ? { min: max, max: min }
    : { min, max }
}
