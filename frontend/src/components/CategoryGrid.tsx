import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getCategories, type Category } from '../api/categories'

function formatProductCount(count: number): string {
  return count === 1 ? '1 product' : `${count} products`
}

export function CategoryGrid() {
  const [categories, setCategories] = useState<Category[]>([])
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    getCategories(controller.signal)
      .then((data) => {
        setCategories(data)
        setHasError(false)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') {
          return
        }
        setHasError(true)
      })

    return () => {
      controller.abort()
    }
  }, [])

  return (
    <section aria-labelledby="shop-by-category-heading" className="space-y-6">
      <h2 id="shop-by-category-heading" className="text-h2 text-ink">
        Shop by category
      </h2>

      {hasError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-control bg-danger-tint px-4 py-3 text-small text-danger"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="h-5 w-5 shrink-0"
          >
            <circle cx="10" cy="10" r="8" />
            <path d="M10 6v5" strokeLinecap="round" />
            <circle
              cx="10"
              cy="14"
              r="0.75"
              fill="currentColor"
              stroke="none"
            />
          </svg>
          <span>
            Couldn&apos;t load categories. Check your connection and try again.
          </span>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                to={`/categories/${category.slug}`}
                className="group block overflow-hidden rounded-card border border-border bg-surface no-underline transition-colors hover:border-primary"
              >
                <div className="flex aspect-4/3 items-center justify-center overflow-hidden bg-skeleton text-muted">
                  {category.image_url ? (
                    <img
                      src={category.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="h-6 w-6"
                    >
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <circle cx="9" cy="10" r="1.5" />
                      <path d="M21 16l-5-5-4 4-2-2-7 7" />
                    </svg>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <span className="block truncate text-body font-bold text-ink group-hover:text-primary">
                      {category.name}
                    </span>
                    <span className="block text-small text-muted">
                      {formatProductCount(category.product_count)}
                    </span>
                  </div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    className="h-4 w-4 shrink-0 text-muted group-hover:text-primary"
                  >
                    <path
                      d="M7.5 4.5L13 10l-5.5 5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
