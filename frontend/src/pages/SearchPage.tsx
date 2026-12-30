import { Navigate, useSearchParams } from 'react-router'
import { ProductListPage } from './ProductListPage'

export function SearchPage() {
  const [searchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()

  return query === '' ? (
    <Navigate to="/products" replace />
  ) : (
    <ProductListPage searchQuery={query} />
  )
}
