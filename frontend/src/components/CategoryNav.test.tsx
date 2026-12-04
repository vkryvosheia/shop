import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CategoryNav } from './CategoryNav'
import * as categoriesApi from '../api/categories'

vi.mock('../api/categories', () => ({
  getCategories: vi.fn(),
}))

const mockedGetCategories = vi.mocked(categoriesApi.getCategories)

const sampleCategories: categoriesApi.Category[] = [
  {
    id: 1,
    name: 'Ceramics',
    slug: 'ceramics',
    image_url: null,
    product_count: 12,
  },
  {
    id: 2,
    name: 'Textiles',
    slug: 'textiles',
    image_url: null,
    product_count: 8,
  },
  {
    id: 3,
    name: 'Candles',
    slug: 'candles',
    image_url: null,
    product_count: 5,
  },
]

describe('CategoryNav Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders "All products" followed by mocked categories in API order', async () => {
    mockedGetCategories.mockResolvedValue(sampleCategories)

    render(
      <MemoryRouter initialEntries={['/']}>
        <CategoryNav />
      </MemoryRouter>,
    )

    const nav = screen.getByRole('navigation', { name: 'Categories' })
    expect(nav).toBeInTheDocument()

    await waitFor(() => {
      const links = screen.getAllByRole('link')
      expect(links.map((link) => link.textContent)).toEqual([
        'All products',
        'Ceramics',
        'Textiles',
        'Candles',
      ])
    })

    expect(screen.getByRole('link', { name: 'All products' })).toHaveAttribute(
      'href',
      '/products',
    )
    expect(screen.getByRole('link', { name: 'Ceramics' })).toHaveAttribute(
      'href',
      '/categories/ceramics',
    )
    expect(screen.getByRole('link', { name: 'Textiles' })).toHaveAttribute(
      'href',
      '/categories/textiles',
    )
    expect(screen.getByRole('link', { name: 'Candles' })).toHaveAttribute(
      'href',
      '/categories/candles',
    )
  })

  it('marks the current category with aria-current="page" and active styles', async () => {
    mockedGetCategories.mockResolvedValue(sampleCategories)

    render(
      <MemoryRouter initialEntries={['/categories/ceramics']}>
        <CategoryNav />
      </MemoryRouter>,
    )

    const activeLink = await screen.findByRole('link', { name: 'Ceramics' })
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    expect(activeLink).toHaveClass('text-primary', 'border-primary')

    const allProductsLink = screen.getByRole('link', { name: 'All products' })
    expect(allProductsLink).not.toHaveAttribute('aria-current')

    const otherLink = screen.getByRole('link', { name: 'Textiles' })
    expect(otherLink).not.toHaveAttribute('aria-current')
  })

  it('marks "All products" with aria-current="page" on /products', async () => {
    mockedGetCategories.mockResolvedValue(sampleCategories)

    render(
      <MemoryRouter initialEntries={['/products']}>
        <CategoryNav />
      </MemoryRouter>,
    )

    await screen.findByRole('link', { name: 'Ceramics' })

    const allProductsLink = screen.getByRole('link', { name: 'All products' })
    expect(allProductsLink).toHaveAttribute('aria-current', 'page')
    expect(allProductsLink).toHaveClass('text-primary', 'border-primary')
  })

  it('shows only "All products" and no error message when the API request fails', async () => {
    let rejectRequest!: (reason?: unknown) => void
    mockedGetCategories.mockReturnValue(
      new Promise((_, reject) => {
        rejectRequest = reject
      }),
    )

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <CategoryNav />
      </MemoryRouter>,
    )

    await act(async () => {
      rejectRequest(new Error('Network error'))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveTextContent('All products')
    expect(links[0]).toHaveAttribute('href', '/products')
    expect(container).toHaveTextContent(/^All products$/)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
