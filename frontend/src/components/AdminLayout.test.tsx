import { act, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../routes'

function renderAt(path: string, summary: () => Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/admin/summary'
        ? summary()
        : url === '/api/admin/categories'
          ? Response.json([])
          : Response.json({}, { status: 500 }),
    ),
  )
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const okSummary = () =>
  Response.json({ products: 93, hidden_products: 6, categories: 7 })

const getNavLinks = () =>
  within(screen.getByRole('navigation', { name: 'Admin' })).getAllByRole('link')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AdminLayout', () => {
  it('links to the admin pages with their counts', async () => {
    renderAt('/admin/products', okSummary)

    await screen.findByText('93')
    const links = getNavLinks()
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/admin/products',
      '/admin/categories',
    ])
    expect(links[0]).toHaveAccessibleName('Products 93')
    expect(links[1]).toHaveAccessibleName('Categories 7')
    expect(screen.getByRole('link', { name: 'View store' })).toHaveAttribute(
      'href',
      '/',
    )
    expect(
      screen.getByRole('link', { name: 'Skip to main content' }),
    ).toHaveAttribute('href', `#${screen.getByRole('main').id}`)
  })

  it('marks the current page', async () => {
    const router = renderAt('/admin/products', okSummary)
    await screen.findByText('93')
    const getCurrent = () =>
      getNavLinks().map((link) => link.getAttribute('aria-current'))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Products',
    )
    expect(getCurrent()).toEqual(['page', null])

    await act(() => router.navigate('/admin/categories'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Categories',
    )
    expect(getCurrent()).toEqual([null, 'page'])
    // The counts stay while moving around the admin.
    expect(screen.getByText('93')).toBeInTheDocument()
  })

  it('opens the products from /admin', async () => {
    const router = renderAt('/admin', okSummary)

    await screen.findByText('93')
    expect(router.state.location.pathname).toBe('/admin/products')
  })

  it('leaves the counts out when they fail to load', async () => {
    renderAt('/admin/categories', () => Response.json({}, { status: 500 }))
    await act(async () => {})

    expect(getNavLinks()[0]).toHaveAccessibleName('Products')
    expect(getNavLinks()[1]).toHaveAccessibleName('Categories')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
