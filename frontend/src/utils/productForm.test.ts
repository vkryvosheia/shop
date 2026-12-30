import { describe, expect, it } from 'vitest'
import {
  checkProductField,
  NEW_PRODUCT,
  toProductData,
  type ProductField,
} from './productForm'

const check = (field: ProductField, value: string) =>
  checkProductField(field, { ...NEW_PRODUCT, [field]: value })?.message

describe('checkProductField', () => {
  it.each([
    ['name', ' ', 'Enter a product name'],
    ['short_description', '', 'Enter a short description'],
    ['short_description', 'а'.repeat(201), 'Use at most 200 characters'],
    ['category_id', '', 'Choose a category'],
    ['price', '', 'Enter a price'],
    ['price', 'abc', 'Enter a number, like 550 or 550,10'],
    ['price', '0', 'Must be above 0 ₴'],
    ['price', '0,00', 'Must be above 0 ₴'],
    ['price', '-5', 'Must be above 0 ₴'],
    ['price', '10,555', 'Use at most 2 decimals'],
    ['price', '100000000', 'Must be below 100 000 000 ₴'],
    ['stock', '', 'Enter how many you have'],
    ['stock', '-1', 'Enter a whole number, 0 or more'],
    ['stock', '1,5', 'Enter a whole number, 0 or more'],
    ['sku', '', 'Enter an SKU'],
  ] as const)('%s "%s": %s', (field, value, message) => {
    expect(check(field, value)).toBe(message)
  })

  it.each([
    ['name', 'Ваза'],
    ['slug', ''],
    ['short_description', 'а'.repeat(200)],
    ['category_id', '4'],
    ['price', '550'],
    ['price', '550,10'],
    ['price', '1 450.5'],
    ['price', '99999999,99'],
    ['stock', '0'],
    ['sku', 'CER-0142'],
  ] as const)('%s "%s" is fine', (field, value) => {
    expect(check(field, value)).toBeUndefined()
  })
})

describe('toProductData', () => {
  it('reads a price with spaces and a comma', () => {
    expect(toProductData({ ...NEW_PRODUCT, price: '1 450,50' }).price).toBe(
      1450.5,
    )
  })
})
