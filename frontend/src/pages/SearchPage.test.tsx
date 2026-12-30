import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductListItem } from '../api/products'
import { StoreLayout } from '../components/StoreLayout'
import { SearchPage } from './SearchPage'

const encoded = (text: string) => String(new URLSearchParams({ q: text }))
const jugs = encoded('глечик')

const jug: ProductListItem = {
  id: 1,
  name: 'Глечик ручної роботи',
  slug: 'hlechyk',
  price: 780,
  stock: 5,
  is_new: false,
  main_photo_url: null,
  category: { id: 1, name: 'Кераміка', slug: 'keramika' },
}

const list =
  (items: ProductListItem[], total = items.length) =>
  () =>
    Response.json({
      items,
      total,
      page: 1,
      page_size: 9,
      pages: Math.ceil(total / 9),
    })

const summary = (total: number) => () =>
  Response.json({
    total,
    price_min: total ? 300 : null,
    price_max: total ? 900 : null,
    in_stock_count: total,
    new_count: 0,
  })

function renderAt(
  path: string,
  overrides: Record<string, () => Response> = {},
) {
  const responses: Record<string, () => Response> = {
    '/api/categories': () => Response.json([]),
    '/api/health': () => Response.json({ status: 'ok' }),
    [`/api/products?${jugs}&page_size=9`]: list([jug], 12),
    [`/api/product-filters?${jugs}`]: summary(12),
    ...overrides,
  }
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

  const router = createMemoryRouter(
    [
      {
        element: <StoreLayout />,
        children: [
          { path: '/', element: null },
          { path: '/products', element: null },
          { path: '/search', element: <SearchPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const getBox = () => screen.getByRole('textbox', { name: 'Search products' })

function submit(text: string) {
  fireEvent.change(getBox(), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('search', () => {
  it('opens the results page with the text in the URL', async () => {
    const router = renderAt('/')
    expect(screen.getByRole('search')).toContainElement(getBox())

    submit('  глечик ')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Results for “глечик”',
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/search')
    expect(router.state.location.search).toBe(`?${jugs}`)
    expect(getBox()).toHaveValue('глечик')
    await waitFor(() =>
      expect(document.title).toBe('Results for “глечик” · Shop'),
    )
  })

  it('does nothing when the box is empty', () => {
    const router = renderAt('/')
    submit('   ')
    expect(router.state.location.pathname).toBe('/')
  })

  it('shows the results with category labels, filters and pages', async () => {
    const router = renderAt(`/search?${jugs}`, {
      [`/api/products?${jugs}&in_stock=true&page_size=9`]: list([jug], 3),
    })

    expect(await screen.findByText('12 products')).toBeInTheDocument()
    const card = screen.getByRole('link', { name: /Глечик ручної роботи/ })
    expect(within(card).getByText('Кераміка')).toBeInTheDocument()
    expect(screen.getByText('300–900 ₴')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      `/search?${jugs}&page=2`,
    )

    fireEvent.click(screen.getByRole('checkbox', { name: /^In stock only/ }))
    expect(await screen.findByText('3 of 12 products')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(await screen.findByText('12 products')).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?${jugs}`)
  })

  it('follows the URL and empties the box on other pages', async () => {
    const router = renderAt(`/search?${jugs}`)
    await screen.findByText('12 products')

    await act(() => router.navigate('/'))
    expect(getBox()).toHaveValue('')

    await act(() => router.navigate(-1))
    expect(getBox()).toHaveValue('глечик')
  })

  it('says when nothing was found', async () => {
    const rugs = encoded('килим')
    renderAt(`/search?${rugs}`, {
      [`/api/products?${rugs}&page_size=9`]: list([]),
      [`/api/product-filters?${rugs}`]: summary(0),
    })

    expect(
      await screen.findByRole('heading', { name: 'No products found' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Check the spelling or try a shorter word.'),
    ).toBeInTheDocument()
    expect(screen.getByText('0 products')).toBeInTheDocument()
  })

  it.each(['/search', '/search?q=%20'])(
    'shows all products instead of %s',
    async (path) => {
      const router = renderAt(path)
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/products'),
      )
    },
  )
})
