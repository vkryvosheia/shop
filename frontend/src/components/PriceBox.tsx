import { formatPrice } from '../utils/formatPrice'
import { getStockLevel } from '../utils/getStockLevel'
import { Badge } from './Badge'

interface PriceBoxProps {
  price: number
  stock: number
}

export function PriceBox({ price, stock }: PriceBoxProps) {
  const stockLevel = getStockLevel(stock)
  const isOut = stockLevel === 'out'

  return (
    <div className="space-y-2 rounded-card border border-border bg-surface p-4">
      <p className={`text-display ${isOut ? 'text-muted' : 'text-ink'}`}>
        {formatPrice(price)}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-small text-muted">
        {stockLevel === 'in' && <Badge variant="success">In stock</Badge>}
        {stockLevel === 'low' && (
          <Badge variant="warning">Only {stock} left</Badge>
        )}
        {isOut && <Badge variant="danger">Out of stock</Badge>}
        <span>{isOut ? 'Currently unavailable' : 'Ready to ship'}</span>
      </p>
    </div>
  )
}
