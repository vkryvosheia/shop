import { describe, expect, it } from 'vitest'
import { orderPriceBounds } from './priceBounds'

describe('orderPriceBounds', () => {
  it('swaps the bounds when "From" is bigger than "To"', () => {
    // As text, "1000" sorts before "500".
    expect(orderPriceBounds({ min: '1000', max: '500' })).toEqual({
      min: '500',
      max: '1000',
    })
  })

  it.each([
    { min: '500', max: '1000' },
    { min: '500', max: '500.00' },
    { min: '500', max: undefined },
    { min: undefined, max: '500' },
  ])('keeps $min to $max', (bounds) => {
    expect(orderPriceBounds(bounds)).toEqual(bounds)
  })
})
