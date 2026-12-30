import { act, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Product, ProductListItem } from '../api/products'
import { ProductPage } from './ProductPage'

const ceramics = { id: 1, name: 'Кераміка', slug: 'keramika' }

const jug: Product = {
  id: 42,
  name: 'Глечик ручної роботи, 1 л',
  slug: 'hlechyk',
  short_description: 'Глечик з червоної глини.',
  description: 'Виготовлений вручну.\n\nОб’єм 1 л.',
  price: 780,
  stock: 12,
  sku: 'CER-0142',
  is_new: true,
  created_at: '2026-10-10T09:30:00Z',
  category: ceramics,
  photos: [
    { id: 7, url: '/api/media/products/42/a.jpg', position: 1 },
    { id: 8, url: '/api/media/products/42/b.jpg', position: 2 },
  ],
}

function mockApi(responses: Record<string, () => Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const respond = responses[url]
      if (!respond) {
        throw new Error(`Unexpected request: ${url}`)
      }
      return respond()
    }),
  )
}

const relatedUrl = '/api/products?category=keramika&page_size=5'

function relatedList(ids: number[], total: number) {
  const items: ProductListItem[] = ids.map((id) => ({
    id,
    name: `Товар ${id}`,
    slug: `tovar-${id}`,
    price: 320,
    stock: 5,
    is_new: false,
    main_photo_url: null,
    category: ceramics,
  }))
  return Response.json({ items, total, page: 1, page_size: 5, pages: 1 })
}

function mockProduct(
  changes: Partial<Product> = {},
  respondRelated = () => relatedList([jug.id], 1),
) {
  mockApi({
    [relatedUrl]: respondRelated,
    '/api/products/hlechyk': () => Response.json({ ...jug, ...changes }),
  })
}

function renderPage() {
  const router = createMemoryRouter(
    [{ path: '/products/:slug', element: <ProductPage /> }],
    { initialEntries: ['/products/hlechyk'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ProductPage', () => {
  it('shows the details of the product', async () => {
    mockProduct()
    renderPage()

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Глечик ручної роботи, 1 л')
    expect(heading).toHaveAttribute('lang', 'uk')
    await waitFor(() =>
      expect(document.title).toBe('Глечик ручної роботи, 1 л · Shop'),
    )

    expect(screen.getByText('New')).toBeInTheDocument()
    expect(screen.getByText('780 ₴')).toBeInTheDocument()
    expect(screen.getByText('Глечик з червоної глини.')).toHaveAttribute(
      'lang',
      'uk',
    )
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(
      ['Category', 'Availability', 'SKU'],
    )
    expect(
      screen.getAllByRole('definition').map((item) => item.textContent),
    ).toEqual(['Кераміка', '12 in stock', 'CER-0142'])
    expect(
      screen.getByRole('img', { name: `${jug.name}, photo 1 of 2` }),
    ).toHaveAttribute('src', '/api/media/products/42/a.jpg')
  })

  it('links to the category from the breadcrumb, the label and the details', async () => {
    mockProduct()
    renderPage()

    const breadcrumb = await screen.findByRole('navigation', {
      name: 'Breadcrumb',
    })
    expect(
      within(breadcrumb)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Home', '/'],
      ['Кераміка', '/categories/keramika'],
    ])
    expect(
      within(breadcrumb).getByText(jug.name).closest('li'),
    ).toHaveAttribute('aria-current', 'page')

    const links = screen.getAllByRole('link', { name: 'Кераміка' })
    expect(links).toHaveLength(3)
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/categories/keramika')
    }
  })

  it('splits the description into paragraphs at blank lines', async () => {
    mockProduct({
      description: 'Перший\nрядок.\r\n\r\nДругий.\n \n\nТретій.\n',
    })
    renderPage()

    const section = await screen.findByRole('region', { name: 'Description' })
    const paragraphs = within(section).getAllByRole('paragraph')
    expect(paragraphs).toHaveLength(3)
    expect(paragraphs[0]).toHaveTextContent('Перший рядок.')
    expect(paragraphs[2]).toHaveTextContent('Третій.')
  })

  it.each([null, '', ' \n\n '])(
    'hides the description when it is %j',
    async (description) => {
      mockProduct({ description })
      renderPage()

      await screen.findByRole('heading', { level: 1 })
      expect(screen.queryByText('Description')).not.toBeInTheDocument()
    },
  )

  it('shows no "New" badge, photo or stock when there are none', async () => {
    mockProduct({ is_new: false, photos: [], stock: 0 })
    renderPage()

    expect(await screen.findByText('None in stock')).toBeInTheDocument()
    expect(screen.queryByText('New')).not.toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it.each([4, 12])('says "In stock" when %i are left', async (stock) => {
    mockProduct({ stock })
    renderPage()

    expect(await screen.findByText('In stock')).toBeInTheDocument()
    expect(screen.getByText('Ready to ship')).toBeInTheDocument()
    expect(screen.queryByText(/^Only/)).not.toBeInTheDocument()
  })

  it.each([1, 3])('warns when only %i are left', async (stock) => {
    mockProduct({ stock })
    renderPage()

    expect(await screen.findByText(`Only ${stock} left`)).toBeInTheDocument()
    expect(screen.getByText('Ready to ship')).toBeInTheDocument()
    expect(screen.getByText('New')).toBeInTheDocument()
    expect(screen.queryByText('In stock')).not.toBeInTheDocument()
  })

  it('shows an out-of-stock product as unavailable', async () => {
    mockProduct({ stock: 0, is_new: true })
    renderPage()

    expect(await screen.findByText('Out of stock')).toBeInTheDocument()
    expect(screen.getByText('Currently unavailable')).toBeInTheDocument()
    expect(screen.queryByText('Ready to ship')).not.toBeInTheDocument()
    expect(screen.queryByText('New')).not.toBeInTheDocument()
    expect(screen.getByText('780 ₴')).toHaveClass('text-muted')
    expect(
      screen.getByRole('img', { name: `${jug.name}, photo 1 of 2` })
        .parentElement,
    ).toHaveClass('opacity-50')
  })

  describe('related products', () => {
    async function getRelatedLinks() {
      const section = await screen.findByRole('region', {
        name: 'More from Кераміка',
      })
      return within(section)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'))
    }

    it('leaves the current product out and links to the category', async () => {
      mockProduct({}, () => relatedList([50, 49, jug.id, 41, 40], 24))
      renderPage()

      expect(await getRelatedLinks()).toEqual([
        '/categories/keramika',
        '/products/tovar-50',
        '/products/tovar-49',
        '/products/tovar-41',
        '/products/tovar-40',
      ])
      const viewAll = screen.getByRole('link', { name: 'View all 24' })
      expect(viewAll).toHaveAttribute('href', '/categories/keramika')
      // The breadcrumb, the label and the details, but none of the cards.
      expect(screen.getAllByText('Кераміка')).toHaveLength(3)
    })

    it('shows four products when the current one is not among them', async () => {
      mockProduct({}, () => relatedList([54, 53, 52, 51, 50], 24))
      renderPage()

      expect(await getRelatedLinks()).toEqual([
        '/categories/keramika',
        '/products/tovar-54',
        '/products/tovar-53',
        '/products/tovar-52',
        '/products/tovar-51',
      ])
    })

    it.each([
      ['there are no others', () => relatedList([jug.id], 1)],
      ['they fail to load', () => Response.json({}, { status: 500 })],
    ])('is hidden when %s', async (_, respondRelated) => {
      mockProduct({}, respondRelated)
      renderPage()

      await screen.findByRole('heading', { level: 1 })
      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(relatedUrl, expect.anything()),
      )
      // Lets the response arrive before checking that nothing was added.
      await act(async () => {})
      expect(screen.queryByText(/More from/)).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  it('shows the not-found block for an unknown product', async () => {
    mockApi({
      '/api/products/hlechyk': () =>
        Response.json({ detail: 'Product not found' }, { status: 404 }),
    })
    renderPage()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: "This product isn't available",
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('It may have been removed, or the link is wrong.'),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(document.title).toBe("This product isn't available · Shop"),
    )
  })

  it('shows an error, not the not-found block, when the API fails', async () => {
    mockApi({
      '/api/products/hlechyk': () => Response.json({}, { status: 500 }),
    })
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load this product. Check your connection and try again.",
    )
    expect(screen.queryByText(/isn't available/)).not.toBeInTheDocument()
  })
})
