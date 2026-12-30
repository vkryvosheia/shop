import { apiGet } from './client'

export type ProductFilterSummary = {
  total: number
  price_min: number | null
  price_max: number | null
  in_stock_count: number
  new_count: number
}

export function getProductFilterSummary(
  scope: { q?: string; category?: string } = {},
  signal?: AbortSignal,
): Promise<ProductFilterSummary> {
  const query = new URLSearchParams()
  if (scope.q) {
    query.set('q', scope.q)
  }
  if (scope.category) {
    query.set('category', scope.category)
  }

  const suffix = query.size ? `?${query.toString()}` : ''
  return apiGet<ProductFilterSummary>(`/api/product-filters${suffix}`, {
    signal,
  })
}
