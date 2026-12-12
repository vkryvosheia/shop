import { Link } from 'react-router'
import type { ProductListItem } from '../api/products'
import { formatPrice } from '../utils/formatPrice'
import { ImagePlaceholderIcon } from './ImagePlaceholderIcon'

interface ProductCardProps {
  product: ProductListItem
  showCategory?: boolean
}

export function ProductCard({
  product,
  showCategory = false,
}: ProductCardProps) {
  const outOfStock = product.stock === 0
  const lowStock = product.stock >= 1 && product.stock <= 3

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface no-underline transition-colors hover:border-primary"
    >
      <div className="relative">
        <div
          className={`aspect-square overflow-hidden bg-skeleton ${outOfStock ? 'opacity-50' : ''}`}
        >
          {product.main_photo_url ? (
            <img
              src={product.main_photo_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted">
              <ImagePlaceholderIcon />
            </div>
          )}
        </div>

        {(product.is_new || outOfStock) && (
          <div className="absolute inset-x-2 top-2 flex flex-wrap gap-1">
            {product.is_new && (
              <span className="rounded-control bg-accent px-2 py-1 text-badge text-ink">
                New
              </span>
            )}
            {outOfStock && (
              <span className="rounded-control bg-danger-tint px-2 py-1 text-badge text-danger">
                Out of stock
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {showCategory && (
          <span className="text-label wrap-break-word text-muted uppercase">
            {product.category.name}
          </span>
        )}
        <span className="line-clamp-2 text-h3 wrap-break-word text-ink group-hover:text-primary">
          {product.name}
        </span>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-price whitespace-nowrap ${outOfStock ? 'text-muted' : 'text-ink'}`}
          >
            {formatPrice(product.price)}
          </span>
          {lowStock && (
            <span className="rounded-control bg-warning-tint px-2 py-1 text-badge text-warning">
              Only {product.stock} left
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
