import { apiGet } from './client'

export type Category = {
  id: number
  name: string
  slug: string
  image_url: string | null
  product_count: number
}

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  return apiGet<Category[]>('/api/categories', { signal })
}
