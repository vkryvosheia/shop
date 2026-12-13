import { describe, expect, it } from 'vitest'
import { formatPrice } from './formatPrice'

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
