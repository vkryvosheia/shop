import { useEffect, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { getProduct, type Product } from '../api/products'
import { Alert } from '../components/Alert'
import { Badge } from '../components/Badge'
import { Breadcrumb } from '../components/Breadcrumb'
import { NotFound } from '../components/NotFound'
import { PriceBox } from '../components/PriceBox'
import { ProductGallery } from '../components/ProductGallery'
import { RelatedProducts } from '../components/RelatedProducts'
import { useLoad } from '../hooks/useLoad'
import { getStockLevel } from '../utils/getStockLevel'

export function ProductPage() {
  const { slug = '' } = useParams()
  const product = useLoad(slug, (signal) => getProduct(slug, signal))

  const isNotFound =
    product.status === 'error' &&
    product.error instanceof ApiError &&
    product.error.status === 404

  let titlePrefix: string | null = null
  if (product.status === 'ready') {
    titlePrefix = product.data.name
  } else if (isNotFound) {
    titlePrefix = "This product isn't available"
  }

  useEffect(() => {
    document.title = titlePrefix ? `${titlePrefix} · Shop` : 'Shop'
  }, [titlePrefix])

  if (product.status === 'loading') {
    return (
      <p role="status" className="text-small text-muted">
        Loading product…
      </p>
    )
  }

  if (isNotFound) {
    return (
      <NotFound
        heading="This product isn't available"
        message="It may have been removed, or the link is wrong."
      />
    )
  }

  if (product.status === 'error') {
    return (
      <Alert variant="danger">
        Couldn&apos;t load this product. Check your connection and try again.
      </Alert>
    )
  }

  return <ProductDetails product={product.data} />
}

// Product texts are Ukrainian. The lang attribute makes screen readers
// pronounce them correctly on this English page.
function ProductDetails({ product }: { product: Product }) {
  const isOutOfStock = getStockLevel(product.stock) === 'out'
  const categoryPath = `/categories/${product.category.slug}`
  const paragraphs = (product.description ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '')

  return (
    <div className="space-y-8">
      <Breadcrumb
        parent={{ to: categoryPath, name: product.category.name }}
        current={<span lang="uk">{product.name}</span>}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-12">
        <ProductGallery
          key={product.id}
          name={product.name}
          photos={product.photos}
          isFaded={isOutOfStock}
        />

        <div className="min-w-0 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={categoryPath}
                className="text-label wrap-break-word uppercase no-underline"
              >
                {product.category.name}
              </Link>
              {product.is_new && !isOutOfStock && (
                <Badge variant="accent">New</Badge>
              )}
            </div>
            <h1 lang="uk" className="text-h1 wrap-break-word text-ink">
              {product.name}
            </h1>
          </div>

          <PriceBox price={product.price} stock={product.stock} />

          <p lang="uk" className="text-body wrap-break-word text-ink">
            {product.short_description}
          </p>

          <dl className="space-y-3 border-t border-border pt-4 text-small">
            <DetailRow label="Category">
              <Link to={categoryPath} className="no-underline">
                {product.category.name}
              </Link>
            </DetailRow>
            <DetailRow label="Availability">
              {isOutOfStock ? 'None in stock' : `${product.stock} in stock`}
            </DetailRow>
            <DetailRow label="SKU">
              <span className="font-mono text-mono">{product.sku}</span>
            </DetailRow>
          </dl>
        </div>
      </div>

      {paragraphs.length > 0 && (
        <section
          aria-labelledby="description-heading"
          className="space-y-3 rounded-card border border-border bg-surface p-6 lg:p-8"
        >
          <h2 id="description-heading" className="text-h2 text-ink">
            Description
          </h2>
          <div lang="uk" className="max-w-3xl space-y-3">
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="text-body wrap-break-word text-ink">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      )}

      <RelatedProducts
        category={product.category}
        currentProductId={product.id}
      />
    </div>
  )
}

interface DetailRowProps {
  label: string
  children: ReactNode
}

function DetailRow({ label, children }: DetailRowProps) {
  return (
    <div className="flex gap-4">
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 wrap-break-word text-ink">{children}</dd>
    </div>
  )
}
