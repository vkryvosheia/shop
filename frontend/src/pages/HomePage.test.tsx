import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { HomePage } from './HomePage'
import * as categoriesApi from '../api/categories'

vi.mock('../api/categories', () => ({
  getCategories: vi.fn(),
}))

vi.mock('../api/products', () => ({
  getProducts: vi.fn().mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    page_size: 8,
    pages: 0,
  }),
}))

const mockedGetCategories = vi.mocked(categoriesApi.getCategories)

const sampleCategories: categoriesApi.Category[] = [
  {
    id: 1,
    name: 'Ceramics',
    slug: 'ceramics',
    image_url: '/api/media/categories/ceramics.jpg',
    product_count: 24,
  },
  {
    id: 2,
    name: 'Textiles',
    slug: 'textiles',
    image_url: null,
    product_count: 1,
  },
  {
    id: 3,
    name: 'Candles',
    slug: 'candles',
    image_url: null,
    product_count: 0,
  },
]

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the hero banner with headings, description and action links', async () => {
    mockedGetCategories.mockResolvedValue([])

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Made in small workshops')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Handmade things for a warm home',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Ceramics, textiles and candles, made in Ukraine by people who sign their work.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: 'Browse all products' }),
    ).toHaveAttribute('href', '/products')
    expect(
      screen.getByRole('link', { name: "See what's new" }),
    ).toHaveAttribute('href', '#new-arrivals')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Shop by category',
      }),
    ).toBeInTheDocument()
  })

  it('renders category tiles with links, singular/plural counts and image fallback', async () => {
    mockedGetCategories.mockResolvedValue(sampleCategories)

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const ceramicsLink = await screen.findByRole('link', {
      name: /Ceramics/i,
    })
    expect(ceramicsLink).toHaveAttribute('href', '/categories/ceramics')
    expect(ceramicsLink).toHaveTextContent('24 products')
    const ceramicsImg = ceramicsLink.querySelector('img')
    expect(ceramicsImg).toHaveAttribute(
      'src',
      '/api/media/categories/ceramics.jpg',
    )

    const textilesLink = screen.getByRole('link', { name: /Textiles/i })
    expect(textilesLink).toHaveAttribute('href', '/categories/textiles')
    expect(textilesLink).toHaveTextContent('1 product')
    expect(textilesLink.querySelector('img')).not.toBeInTheDocument()

    const candlesLink = screen.getByRole('link', { name: /Candles/i })
    expect(candlesLink).toHaveAttribute('href', '/categories/candles')
    expect(candlesLink).toHaveTextContent('0 products')
    expect(candlesLink.querySelector('img')).not.toBeInTheDocument()

    const categorySection = screen.getByRole('region', {
      name: 'Shop by category',
    })
    const tileLinks = within(categorySection).getAllByRole('link')
    expect(tileLinks).toHaveLength(3)
  })

  it('shows the error message when loading categories fails', async () => {
    mockedGetCategories.mockRejectedValue(new Error('Network error'))

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      "Couldn't load categories. Check your connection and try again.",
    )

    const categorySection = screen.getByRole('region', {
      name: 'Shop by category',
    })
    expect(within(categorySection).queryAllByRole('link')).toHaveLength(0)
  })
})
