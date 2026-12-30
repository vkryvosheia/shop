import { describe, expect, it } from 'vitest'
import { parsePrice } from './parsePrice'

describe('parsePrice', () => {
  it.each([
    ['550,10', '550.10'],
    ['550.10', '550.10'],
    [' 1000 ', '1000'],
    ['0', '0'],
  ])('reads %j as %s', (text, expected) => {
    expect(parsePrice(text)).toBe(expected)
  })

  it.each(['', 'abc', '-5', '10 грн', '1,000.50', '5.', '1e3'])(
    'rejects %j',
    (text) => {
      expect(parsePrice(text)).toBeNull()
    },
  )
})
