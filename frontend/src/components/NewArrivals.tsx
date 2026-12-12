import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getProducts, type ProductListItem } from '../api/products'
import { Alert } from './Alert'
import { ProductCard } from './ProductCard'

const NEW_ARRIVAL_LIMIT = 8

type NewArrivalsState =
  | { status: 'loading' }
  | { status: 'ready'; items: ProductListItem[] }
  | { status: 'error' }

export function NewArrivals() {
  const [state, setState] = useState<NewArrivalsState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    getProducts({ new: true, page_size: NEW_ARRIVAL_LIMIT }, controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', items })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ status: 'error' })
        }
      })

    return () => controller.abort()
  }, [])

  if (
    state.status === 'loading' ||
    (state.status === 'ready' && state.items.length === 0)
  ) {
    return null
  }

  return (
    <section
      id="new-arrivals"
      aria-labelledby="new-arrivals-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="new-arrivals-heading" className="text-h2 text-ink">
            New arrivals
          </h2>
          <p className="text-small text-muted">Added in the last 30 days</p>
        </div>
        <Link to="/products?new=true" className="text-button">
          View all new arrivals
        </Link>
      </div>

      {state.status === 'error' ? (
        <Alert variant="danger">
          Couldn&apos;t load products. Check your connection and try again.
        </Alert>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {state.items.slice(0, NEW_ARRIVAL_LIMIT).map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard product={product} showCategory />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
