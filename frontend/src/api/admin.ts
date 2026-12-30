import { apiGet, apiSend } from './client'

export type AdminSummary = {
  products: number
  hidden_products: number
  categories: number
}

export type AdminProductListItem = {
  id: number
  name: string
  sku: string
  price: number
  stock: number
  is_visible: boolean
  main_photo_url: string | null
  category: { id: number; name: string }
}

export type ProductPhoto = {
  id: number
  url: string
  position: number
}

/** What the owner fills in. */
export type ProductData = {
  name: string
  /** Null to make it from the name. */
  slug: string | null
  short_description: string
  description: string | null
  category_id: number
  price: number
  stock: number
  sku: string
  is_visible: boolean
}

export type AdminProduct = Omit<ProductData, 'slug'> & {
  id: number
  slug: string
  photos: ProductPhoto[]
  created_at: string
  updated_at: string
}

export type AdminProductListResponse = {
  items: AdminProductListItem[]
  total: number
  page: number
  page_size: number
  pages: number
}

export function getAdminProduct(
  id: string,
  signal?: AbortSignal,
): Promise<AdminProduct> {
  return apiGet<AdminProduct>(`/api/admin/products/${encodeURIComponent(id)}`, {
    signal,
  })
}

export function createProduct(data: ProductData): Promise<AdminProduct> {
  return apiSend<AdminProduct>('POST', '/api/admin/products', data)
}

/** Only the fields that are sent change. */
export function updateProduct(
  id: number,
  changes: Partial<ProductData>,
): Promise<AdminProduct> {
  return apiSend<AdminProduct>('PATCH', `/api/admin/products/${id}`, changes)
}

export function deleteProduct(id: number): Promise<void> {
  return apiSend<void>('DELETE', `/api/admin/products/${id}`)
}

/** Returns all the photos of the product. */
export function uploadProductPhotos(
  productId: number,
  files: File[],
): Promise<ProductPhoto[]> {
  const data = new FormData()
  for (const file of files) {
    data.append('files', file)
  }
  return apiSend<ProductPhoto[]>(
    'POST',
    `/api/admin/products/${productId}/photos`,
    data,
  )
}

/** The ids must name every photo once. The first one is the main photo. */
export function reorderProductPhotos(
  productId: number,
  ids: number[],
): Promise<ProductPhoto[]> {
  return apiSend<ProductPhoto[]>(
    'PUT',
    `/api/admin/products/${productId}/photos/order`,
    { ids },
  )
}

export function deleteProductPhoto(
  productId: number,
  photoId: number,
): Promise<void> {
  return apiSend<void>(
    'DELETE',
    `/api/admin/products/${productId}/photos/${photoId}`,
  )
}

export function updateProductVisibility(
  ids: number[],
  isVisible: boolean,
): Promise<{ updated: number }> {
  return apiSend<{ updated: number }>(
    'POST',
    '/api/admin/products/visibility',
    { ids, is_visible: isVisible },
  )
}

export const STOCK_FILTERS = ['in_stock', 'low', 'out'] as const
export type StockFilter = (typeof STOCK_FILTERS)[number]

export const VISIBILITY_FILTERS = ['visible', 'hidden'] as const
export type VisibilityFilter = (typeof VISIBILITY_FILTERS)[number]

export type GetAdminProductsParams = {
  /** Text to look for in names and SKUs. */
  q?: string
  category_id?: number
  stock?: StockFilter
  visibility?: VisibilityFilter
  page?: number
  page_size?: number
}

export function getAdminProducts(
  params: GetAdminProductsParams = {},
  signal?: AbortSignal,
): Promise<AdminProductListResponse> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value))
    }
  }

  const suffix = query.size ? `?${query.toString()}` : ''
  return apiGet<AdminProductListResponse>(`/api/admin/products${suffix}`, {
    signal,
  })
}

export type AdminCategory = {
  id: number
  name: string
  slug: string
  image_url: string | null
  position: number
  is_visible: boolean
  product_count: number
}

export function getAdminCategories(
  signal?: AbortSignal,
): Promise<AdminCategory[]> {
  return apiGet<AdminCategory[]>('/api/admin/categories', { signal })
}

export type NewCategory = {
  name: string
  /** Null to make it from the name. */
  slug: string | null
  is_visible: boolean
}

export function createCategory(category: NewCategory): Promise<AdminCategory> {
  return apiSend<AdminCategory>('POST', '/api/admin/categories', category)
}

/** Only the fields that are sent change. */
export type CategoryChanges = Partial<
  Pick<AdminCategory, 'name' | 'slug' | 'is_visible'>
>

export function updateCategory(
  id: number,
  changes: CategoryChanges,
): Promise<AdminCategory> {
  return apiSend<AdminCategory>('PATCH', `/api/admin/categories/${id}`, changes)
}

/** Replaces the image that the category has. */
export function uploadCategoryImage(
  id: number,
  file: File,
): Promise<AdminCategory> {
  const data = new FormData()
  data.append('file', file)
  return apiSend<AdminCategory>(
    'PUT',
    `/api/admin/categories/${id}/image`,
    data,
  )
}

/** Only works for a category without products. Otherwise it's a 409. */
export function deleteCategory(id: number): Promise<void> {
  return apiSend<void>('DELETE', `/api/admin/categories/${id}`)
}

/** The ids must name every category once, in the new order. */
export function reorderCategories(ids: number[]): Promise<AdminCategory[]> {
  return apiSend<AdminCategory[]>('PUT', '/api/admin/categories/order', { ids })
}

export function getAdminSummary(signal?: AbortSignal): Promise<AdminSummary> {
  return apiGet<AdminSummary>('/api/admin/summary', { signal })
}
