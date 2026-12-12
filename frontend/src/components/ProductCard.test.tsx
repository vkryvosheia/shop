import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { ProductListItem } from '../api/products'
import { ProductCard } from './ProductCard'

const product: ProductListItem = {
  id: 1,
  name: 'Глечик ручної роботи',
  slug: 'ceramic-pitcher',
  price: 1450,
  stock: 10,
  is_new: false,
  main_photo_url: '/api/media/products/pitcher.jpg',
  category: { id: 1, name: 'Кераміка', slug: 'ceramics' },
}

function renderCard(
  overrides: Partial<ProductListItem> = {},
  showCategory = false,
) {
  render(
    <MemoryRouter>
      <ProductCard
        product={{ ...product, ...overrides }}
        showCategory={showCategory}
      />
    </MemoryRouter>,
  )

  return screen.getByRole('link', { name: /Глечик ручної роботи/ })
}

describe('ProductCard', () => {
  it('renders the photo and price inside a single product link', () => {
    const card = renderCard()

    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(card).toHaveAttribute('href', '/products/ceramic-pitcher')
    expect(within(card).getByText('1 450 ₴')).toBeInTheDocument()
    expect(card.querySelector('img')).toHaveAttribute(
      'src',
      product.main_photo_url,
    )
    expect(within(card).queryByText('Кераміка')).not.toBeInTheDocument()
    expect(within(card).queryByText(/Only \d left/)).not.toBeInTheDocument()
    expect(within(card).queryByText('New')).not.toBeInTheDocument()
  })

  it('shows the category in mixed grids', () => {
    expect(
      within(renderCard({}, true)).getByText('Кераміка'),
    ).toBeInTheDocument()
  })

  it('shows the New badge for new products', () => {
    expect(within(renderCard({ is_new: true })).getByText('New')).toHaveClass(
      'bg-accent',
    )
  })

  it.each([1, 2, 3])('shows the low-stock badge at stock %s', (stock) => {
    const card = renderCard({ stock })

    expect(within(card).getByText(`Only ${stock} left`)).toHaveClass(
      'text-warning',
    )
    expect(within(card).queryByText('Out of stock')).not.toBeInTheDocument()
  })

  it('does not show a stock badge at stock 4', () => {
    const card = renderCard({ stock: 4 })

    expect(within(card).queryByText(/Only \d+ left/)).not.toBeInTheDocument()
    expect(within(card).queryByText('Out of stock')).not.toBeInTheDocument()
  })

  it.each([
    { media: 'photo', url: product.main_photo_url, selector: 'img' },
    { media: 'placeholder', url: null, selector: 'svg[aria-hidden="true"]' },
  ])(
    'fades the $media and mutes the price when out of stock',
    ({ url, selector }) => {
      const card = renderCard({ stock: 0, main_photo_url: url })
      const badge = within(card).getByText('Out of stock')

      expect(
        card.querySelector(selector)?.closest('.aspect-square'),
      ).toHaveClass('opacity-50')
      expect(badge).toHaveClass('text-danger')
      expect(badge.closest('.opacity-50')).toBeNull()
      expect(within(card).getByText('1 450 ₴')).toHaveClass('text-muted')
      expect(within(card).queryByText(/Only \d+ left/)).not.toBeInTheDocument()
    },
  )

  it('shows the neutral placeholder when the photo is missing', () => {
    const card = renderCard({ main_photo_url: null })

    expect(card.querySelector('img')).not.toBeInTheDocument()
    expect(card.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument()
  })
})
