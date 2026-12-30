import { Link } from 'react-router'
import type { ProductListItem } from '../api/products'
import { formatPrice } from '../utils/formatPrice'
import { getStockLevel } from '../utils/getStockLevel'
import { Badge } from './Badge'
import { ImagePlaceholderIcon } from './ImagePlaceholderIcon'

interface ProductCardProps {
  product: ProductListItem
  showCategory?: boolean
}

export function ProductCard({
  product,
  showCategory = false,
}: ProductCardProps) {
  const stockLevel = getStockLevel(product.stock)
  const outOfStock = stockLevel === 'out'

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
            {product.is_new && <Badge variant="accent">New</Badge>}
            {outOfStock && <Badge variant="danger">Out of stock</Badge>}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {showCategory && (
          <span className="text-label wrap-break-word text-muted uppercase">
            {product.category.name}
          </span>
        )}
        <span
          lang="uk"
          className="line-clamp-2 text-h3 wrap-break-word text-ink group-hover:text-primary"
        >
          {product.name}
        </span>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-price whitespace-nowrap ${outOfStock ? 'text-muted' : 'text-ink'}`}
          >
            {formatPrice(product.price)}
          </span>
          {stockLevel === 'low' && (
            <Badge variant="warning">Only {product.stock} left</Badge>
          )}
        </div>
      </div>
    </Link>
  )
}
