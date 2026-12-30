export type StockLevel = 'in' | 'low' | 'out'

const LOW_STOCK_LIMIT = 3

export function getStockLevel(stock: number): StockLevel {
  if (stock <= 0) {
    return 'out'
  }
  return stock <= LOW_STOCK_LIMIT ? 'low' : 'in'
}
