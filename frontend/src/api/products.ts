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

export type ProductPhoto = {
  id: number
  url: string
  position: number
}

export type Product = {
  id: number
  name: string
  slug: string
  short_description: string
  description: string | null
  price: number
  stock: number
  sku: string
  is_new: boolean
  created_at: string
  category: ProductCategorySummary
  photos: ProductPhoto[]
}

export type ProductListResponse = {
  items: ProductListItem[]
  total: number
  page: number
  page_size: number
  pages: number
}

export const PRODUCT_SORTS = [
  'newest',
  'price_asc',
  'price_desc',
  'name_asc',
] as const

export type ProductSort = (typeof PRODUCT_SORTS)[number]

export type GetProductsParams = {
  /** Text to look for in product names. */
  q?: string
  category?: string
  price_min?: number
  price_max?: number
  in_stock?: boolean
  new?: boolean
  sort?: ProductSort
  page?: number
  page_size?: number
}

export function getProduct(
  slug: string,
  signal?: AbortSignal,
): Promise<Product> {
  return apiGet<Product>(`/api/products/${encodeURIComponent(slug)}`, {
    signal,
  })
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
