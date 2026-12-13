import { apiGet } from './client'

export type ProductCategorySummary = {
  id: number
  name: string
  slug: string
}

export type ProductListItem = {
  id: number
  name: string
  slug: string
  price: number
  stock: number
  is_new: boolean
  main_photo_url: string | null
  category: ProductCategorySummary
}

export type ProductListResponse = {
  items: ProductListItem[]
  total: number
  page: number
  page_size: number
  pages: number
}

export type GetProductsParams = {
  category?: string
  price_min?: number
  price_max?: number
  in_stock?: boolean
  new?: boolean
  page?: number
  page_size?: number
}

export function getProducts(
  params: GetProductsParams = {},
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const query = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value))
    }
  }

  const suffix = query.size ? `?${query.toString()}` : ''
  return apiGet<ProductListResponse>(`/api/products${suffix}`, { signal })
}
