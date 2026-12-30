import { describe, expect, it } from 'vitest'
import { formatPrice, formatPriceRange } from './formatPrice'

describe('formatPrice', () => {
  it.each([
    [1450, '1 450 ₴'],
    [1000, '1 000 ₴'],
    [780, '780 ₴'],
    [550.1, '550,10 ₴'],
    [0.5, '0,50 ₴'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatPrice(value)).toBe(expected)
  })
})

describe('formatPriceRange', () => {
  it.each([
    [290, 960, '290–960 ₴'],
    [120, 2300, '120–2 300 ₴'],
    [290.9, 959.1, '290–960 ₴'],
  ])('formats %s to %s as %s', (min, max, expected) => {
    expect(formatPriceRange(min, max)).toBe(expected)
  })
})
