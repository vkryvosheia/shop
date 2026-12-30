import { Link } from 'react-router'
import { getProducts, type ProductCategorySummary } from '../api/products'
import { useLoad } from '../hooks/useLoad'
import { ProductCard } from './ProductCard'

const RELATED_LIMIT = 4

interface RelatedProductsProps {
  category: ProductCategorySummary
  currentProductId: number
}

export function RelatedProducts({
  category,
  currentProductId,
}: RelatedProductsProps) {
  // One more than needed, because the current product can be among them.
  const products = useLoad(category.slug, (signal) =>
    getProducts(
      { category: category.slug, page_size: RELATED_LIMIT + 1 },
      signal,
    ),
  )

  // The section is an extra: the page is fine without it if loading fails.
  if (products.status !== 'ready') {
    return null
  }

  const related = products.data.items
    .filter((product) => product.id !== currentProductId)
    .slice(0, RELATED_LIMIT)

  if (related.length === 0) {
    return null
  }

  return (
    <section aria-labelledby="related-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="related-heading" className="text-h2 wrap-break-word text-ink">
          More from {category.name}
        </h2>
        <Link
          to={`/categories/${category.slug}`}
          className="text-button no-underline"
        >
          View all {products.data.total}
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
        {related.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  )
}
