import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductListItem } from '../api/products'
import { HomePage } from '../pages/HomePage'

const products: ProductListItem[] = Array.from({ length: 9 }, (_, index) => ({
  id: index + 1,
  name: `Глечик ${index + 1}`,
  slug: `pitcher-${index + 1}`,
  price: 550.1,
  stock: 5,
  is_new: true,
  main_photo_url: null,
  category: { id: 1, name: 'Кераміка', slug: 'ceramics' },
}))

const productsUrl = '/api/products?new=true&page_size=8'

function mockHomeApi(items: ProductListItem[], status = 200) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/categories') {
      return Response.json([])
    }

    if (url === productsUrl) {
      return Response.json(
        {
          items,
          total: items.length,
          page: 1,
          page_size: 8,
          pages: Math.ceil(items.length / 8),
        },
        { status },
      )
    }

    throw new Error(`Unexpected request: ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderHome() {
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Home new arrivals', () => {
  it('requests new products and shows up to eight cards with category labels', async () => {
    const fetchMock = mockHomeApi(products)
    renderHome()

    const section = await screen.findByRole('region', { name: 'New arrivals' })
    expect(fetchMock).toHaveBeenCalledWith(
      productsUrl,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(section).toHaveAttribute('id', 'new-arrivals')
    expect(
      within(section).getByText('Added in the last 30 days'),
    ).toBeInTheDocument()
    expect(
      within(section).getByRole('link', { name: 'View all new arrivals' }),
    ).toHaveAttribute('href', '/products?new=true')

    const cards = within(section).getAllByRole('listitem')
    expect(cards).toHaveLength(8)
    expect(within(cards[0]).getByRole('link')).toHaveAttribute(
      'href',
      '/products/pitcher-1',
    )
    expect(within(cards[0]).getByText('Кераміка')).toBeInTheDocument()
    expect(within(section).queryByText('Глечик 9')).not.toBeInTheDocument()
  })

  it('hides the section after an empty response has loaded', async () => {
    const fetchMock = mockHomeApi([])
    await act(async () => {
      renderHome()
    })

    expect(fetchMock).toHaveBeenCalledWith(productsUrl, expect.anything())
    expect(
      screen.queryByRole('region', { name: 'New arrivals' }),
    ).not.toBeInTheDocument()
  })

  it('shows the style-guide message when the product request fails', async () => {
    mockHomeApi([], 500)
    renderHome()

    const section = await screen.findByRole('region', { name: 'New arrivals' })
    expect(within(section).getByRole('alert')).toHaveTextContent(
      "Couldn't load products. Check your connection and try again.",
    )
    expect(within(section).queryByRole('list')).not.toBeInTheDocument()
  })
})
