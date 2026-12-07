import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getCategories, type Category } from '../api/categories'
import { Alert } from './Alert'
import { ImagePlaceholderIcon } from './ImagePlaceholderIcon'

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
        <Alert variant="danger">
          Couldn&apos;t load categories. Check your connection and try again.
        </Alert>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                to={`/categories/${category.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface no-underline transition-colors hover:border-primary"
              >
                <div className="flex aspect-4/3 items-center justify-center overflow-hidden bg-skeleton text-muted">
                  {category.image_url ? (
                    <img
                      src={category.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlaceholderIcon />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <span className="block text-h3 text-ink group-hover:text-primary">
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
