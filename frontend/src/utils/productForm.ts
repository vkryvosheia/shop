import type { AdminProduct, ProductData } from '../api/admin'
import { parsePrice } from './parsePrice'

export const MAX_SHORT_DESCRIPTION = 200

/** The product form keeps numbers as the text that the owner types. */
export type ProductFormValues = {
  name: string
  slug: string
  short_description: string
  description: string
  category_id: string
  price: string
  stock: string
  sku: string
  is_visible: boolean
}

export const NEW_PRODUCT: ProductFormValues = {
  name: '',
  slug: '',
  short_description: '',
  description: '',
  category_id: '',
  price: '',
  stock: '',
  sku: '',
  is_visible: false,
}

export function toFormValues(product: AdminProduct): ProductFormValues {
  const { price } = product
  return {
    name: product.name,
    slug: product.slug,
    short_description: product.short_description,
    description: product.description ?? '',
    category_id: String(product.category_id),
    price: Number.isInteger(price)
      ? String(price)
      : price.toFixed(2).replace('.', ','),
    stock: String(product.stock),
    sku: product.sku,
    is_visible: product.is_visible,
  }
}

/** Like parsePrice, but "1 450,50" is fine too. */
function readPrice(text: string): string | null {
  return parsePrice(text.replace(/\s/g, ''))
}

export function toProductData(values: ProductFormValues): ProductData {
  return {
    name: values.name.trim(),
    slug: values.slug.trim() || null,
    short_description: values.short_description.trim(),
    description: values.description.trim() || null,
    category_id: Number(values.category_id),
    price: Number(readPrice(values.price)),
    stock: Number(values.stock),
    sku: values.sku.trim(),
    is_visible: values.is_visible,
  }
}

/** The fields that can have an error, in their order on the page. */
export const PRODUCT_FIELDS = [
  'name',
  'slug',
  'short_description',
  'category_id',
  'price',
  'stock',
  'sku',
] as const

export type ProductField = (typeof PRODUCT_FIELDS)[number]

export type FieldError = {
  /** Shown under the field. */
  message: string
  /** Shown in the list above the form, so it names the field. */
  summary: string
}

export type ProductErrors = Partial<Record<ProductField, FieldError>>

const FIELD_LABELS: Record<ProductField, string> = {
  name: 'Name',
  slug: 'URL',
  short_description: 'Short description',
  category_id: 'Category',
  price: 'Price',
  stock: 'Stock',
  sku: 'SKU',
}

/** Turns the messages of the server into errors of the form. */
export function toProductErrors(
  messages: Record<string, string>,
): ProductErrors {
  const errors: ProductErrors = {}
  for (const field of PRODUCT_FIELDS) {
    const message = messages[field]
    if (message) {
      errors[field] = { message, summary: `${FIELD_LABELS[field]}: ${message}` }
    }
  }
  return errors
}

export function checkProduct(values: ProductFormValues): ProductErrors {
  const errors: ProductErrors = {}
  for (const field of PRODUCT_FIELDS) {
    const error = checkProductField(field, values)
    if (error) {
      errors[field] = error
    }
  }
  return errors
}

/** The server checks everything again, and also what only it can know. */
export function checkProductField(
  field: ProductField,
  values: ProductFormValues,
): FieldError | undefined {
  const value = values[field].trim()
  const missing = (message: string): FieldError => ({
    message,
    summary: `${FIELD_LABELS[field]} is missing`,
  })

  switch (field) {
    case 'name':
      return value ? undefined : missing('Enter a product name')
    case 'sku':
      return value ? undefined : missing('Enter an SKU')
    case 'category_id':
      return value
        ? undefined
        : { message: 'Choose a category', summary: 'Category is not chosen' }
    case 'short_description':
      if (!value) {
        return missing('Enter a short description')
      }
      return value.length > MAX_SHORT_DESCRIPTION
        ? {
            message: `Use at most ${MAX_SHORT_DESCRIPTION} characters`,
            summary: `Short description is longer than ${MAX_SHORT_DESCRIPTION} characters`,
          }
        : undefined
    case 'price':
      return value ? checkPrice(value) : missing('Enter a price')
    case 'stock':
      if (!value) {
        return missing('Enter how many you have')
      }
      return /^\d+$/.test(value)
        ? undefined
        : {
            message: 'Enter a whole number, 0 or more',
            summary: 'Stock must be a whole number, 0 or more',
          }
    case 'slug':
      // An empty URL is made from the name. The rest is up to the server.
      return undefined
  }
}

function checkPrice(value: string): FieldError | undefined {
  const isNegative = value.startsWith('-')
  const price = readPrice(isNegative ? value.slice(1) : value)
  if (price === null) {
    return {
      message: 'Enter a number, like 550 or 550,10',
      summary: 'Price is not a number',
    }
  }
  if (isNegative || Number(price) === 0) {
    return { message: 'Must be above 0 ₴', summary: 'Price must be above 0 ₴' }
  }
  if (/\.\d{3,}$/.test(price)) {
    return {
      message: 'Use at most 2 decimals',
      summary: 'Price has more than 2 decimals',
    }
  }
  if (Number(price) >= 100_000_000) {
    return {
      message: 'Must be below 100 000 000 ₴',
      summary: 'Price must be below 100 000 000 ₴',
    }
  }
  return undefined
}
