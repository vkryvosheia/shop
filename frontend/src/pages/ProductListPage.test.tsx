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
import type { Category } from '../api/categories'
import type { ProductListItem } from '../api/products'
import { ProductListPage } from './ProductListPage'

const ceramics = { id: 1, name: 'Кераміка', slug: 'keramika' }
const textiles = { id: 2, name: 'Текстиль', slug: 'tekstyl' }

const categories: Category[] = [
  { ...ceramics, image_url: null, product_count: 24 },
  { ...textiles, image_url: null, product_count: 1 },
]

function makeProducts(
  count: number,
  category: ProductListItem['category'],
): ProductListItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: category.id * 100 + index,
    name: `${category.name} ${index + 1}`,
    slug: `${category.slug}-${index + 1}`,
    price: 320,
    stock: 5,
    is_new: false,
    main_photo_url: null,
    category,
  }))
}

function productList(items: ProductListItem[], total: number) {
  return Response.json({
    items,
    total,
    page: 1,
    page_size: 9,
    pages: Math.ceil(total / 9),
  })
}

function mockApi(overrides: Record<string, () => Response> = {}) {
  const responses: Record<string, () => Response> = {
    '/api/categories': () => Response.json(categories),
    '/api/product-filters': () =>
      Response.json({
        total: 25,
        price_min: 120,
        price_max: 2300,
        in_stock_count: 22,
        new_count: 5,
      }),
    '/api/product-filters?category=keramika': () =>
      Response.json({
        total: 24,
        price_min: 290,
        price_max: 960,
        in_stock_count: 21,
        new_count: 4,
      }),
    '/api/product-filters?category=tekstyl': () =>
      Response.json({
        total: 1,
        price_min: 320,
        price_max: 320,
        in_stock_count: 1,
        new_count: 0,
      }),
    '/api/products?page_size=9': () =>
      productList(makeProducts(9, ceramics), 25),
    '/api/products?category=keramika&page_size=9': () =>
      productList(makeProducts(9, ceramics), 24),
    '/api/products?category=tekstyl&page_size=9': () =>
      productList(makeProducts(1, textiles), 1),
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
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/products', element: <ProductListPage /> },
      { path: '/categories/:slug', element: <ProductListPage /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

function getCards() {
  return screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href')?.startsWith('/products/'))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ProductListPage', () => {
  it('shows the heading, count and cards of a category', async () => {
    mockApi()
    renderAt('/categories/keramika')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Кераміка' }),
    ).toBeInTheDocument()
    expect(screen.getByText('24 products')).toHaveAttribute(
      'aria-live',
      'polite',
    )
    await waitFor(() => expect(document.title).toBe('Кераміка · Shop'))

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(
      within(breadcrumb).getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('href', '/')
    expect(within(breadcrumb).getByText('Кераміка')).toHaveAttribute(
      'aria-current',
      'page',
    )

    const cards = getCards()
    expect(cards).toHaveLength(9)
    expect(cards[0]).toHaveAttribute('href', '/products/keramika-1')
    expect(within(cards[0]).queryByText('Кераміка')).not.toBeInTheDocument()
  })

  it('shows all products with category labels', async () => {
    mockApi()
    renderAt('/products')

    expect(await screen.findByText('25 products')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'All products' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('All products · Shop'))

    const cards = getCards()
    expect(cards).toHaveLength(9)
    expect(within(cards[0]).getByText('Кераміка')).toBeInTheDocument()
  })

  it('replaces the products when the category changes', async () => {
    mockApi()
    const router = renderAt('/categories/keramika')
    await screen.findByText('24 products')

    await act(() => router.navigate('/categories/tekstyl'))

    expect(await screen.findByText('1 product')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Текстиль' }),
    ).toBeInTheDocument()
    expect(getCards()).toHaveLength(1)
    await waitFor(() => expect(document.title).toBe('Текстиль · Shop'))
  })

  it('shows the not-found block for an unknown category', async () => {
    mockApi({
      '/api/products?category=unknown&page_size=9': () =>
        Response.json({ detail: 'Category not found' }, { status: 404 }),
    })
    renderAt('/categories/unknown')

    expect(
      await screen.findByRole('heading', { name: 'Category not found' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Error 404')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Browse all products' }),
    ).toHaveAttribute('href', '/products')
    await waitFor(() =>
      expect(document.title).toBe('Category not found · Shop'),
    )
  })

  it('shows an error message, not the not-found block, when the API fails', async () => {
    mockApi({
      '/api/products?category=keramika&page_size=9': () =>
        Response.json({}, { status: 500 }),
    })
    renderAt('/categories/keramika')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load products. Check your connection and try again.",
    )
    expect(screen.queryByText('Error 404')).not.toBeInTheDocument()
  })

  it('shows the category list with counts and marks the current category', async () => {
    mockApi()
    renderAt('/categories/keramika')

    const nav = await screen.findByRole('navigation', { name: 'Category' })
    const links = within(nav).getAllByRole('link')
    expect(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['All products 25', '/products'],
      ['Кераміка 24', '/categories/keramika'],
      ['Текстиль 1', '/categories/tekstyl'],
    ])

    expect(links[1]).toHaveAttribute('aria-current', 'page')
    expect(links[1]).toHaveClass('bg-primary-tint')
    expect(links[0]).not.toHaveAttribute('aria-current')
    expect(links[2]).not.toHaveAttribute('aria-current')
  })

  it('switches category from the list and keeps the panel in place', async () => {
    mockApi()
    renderAt('/products')

    const nav = await screen.findByRole('navigation', { name: 'Category' })
    expect(
      within(nav).getByRole('link', { name: 'All products 25' }),
    ).toHaveAttribute('aria-current', 'page')

    const textilesLink = within(nav).getByRole('link', { name: 'Текстиль 1' })
    fireEvent.click(textilesLink)

    expect(await screen.findByText('1 product')).toBeInTheDocument()
    // The same element stays on the page, so keyboard focus isn't lost.
    expect(textilesLink).toBeInTheDocument()
    expect(textilesLink).toHaveAttribute('aria-current', 'page')
  })

  it('still shows all products when the categories fail to load', async () => {
    mockApi({ '/api/categories': () => Response.json({}, { status: 500 }) })
    renderAt('/products')

    expect(await screen.findByText('25 products')).toBeInTheDocument()
    expect(getCards()).toHaveLength(9)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Category' }),
    ).not.toBeInTheDocument()
  })

  describe('price filter', () => {
    const filteredUrl =
      '/api/products?category=keramika&price_min=300&price_max=550.1&page_size=9'
    const filteredApi = {
      [filteredUrl]: () => productList(makeProducts(3, ceramics), 3),
    }

    function getInputs() {
      return {
        min: screen.getByRole('textbox', { name: 'Minimum price' }),
        max: screen.getByRole('textbox', { name: 'Maximum price' }),
      }
    }

    function getProductRequests() {
      return vi
        .mocked(fetch)
        .mock.calls.filter(([url]) => String(url).startsWith('/api/products'))
    }

    it('shows the price range of the category or of all products', async () => {
      mockApi()
      const router = renderAt('/categories/keramika')
      expect(await screen.findByText('290–960 ₴')).toBeInTheDocument()
      expect(screen.getByText(/In this category:/)).toBeInTheDocument()

      await act(() => router.navigate('/products'))
      expect(await screen.findByText('120–2 300 ₴')).toBeInTheDocument()
      expect(screen.getByText(/All products:/)).toBeInTheDocument()
    })

    it('puts the prices in the URL, keeps other parameters and updates the results', async () => {
      mockApi(filteredApi)
      const router = renderAt('/categories/keramika?ref=mail')
      expect(await screen.findByText('24 products')).toBeInTheDocument()

      const { min, max } = getInputs()
      fireEvent.change(min, { target: { value: '300' } })
      fireEvent.change(max, { target: { value: '550,10' } })
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

      expect(await screen.findByText('3 of 24 products')).toBeInTheDocument()
      expect(getCards()).toHaveLength(3)
      expect(router.state.location.search).toBe(
        '?ref=mail&price_min=300&price_max=550.10',
      )
    })

    it('fills the inputs from the URL and follows the Back button', async () => {
      mockApi(filteredApi)
      const router = renderAt('/categories/keramika')
      await screen.findByText('24 products')

      await act(() =>
        router.navigate('/categories/keramika?price_min=300&price_max=550.10'),
      )
      expect(await screen.findByText('3 of 24 products')).toBeInTheDocument()
      expect(getInputs().min).toHaveValue('300')
      expect(getInputs().max).toHaveValue('550.10')

      await act(() => router.navigate(-1))
      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(getInputs().min).toHaveValue('')
      expect(getInputs().max).toHaveValue('')
    })

    it('shows an error and sends no request when the text is not a number', async () => {
      mockApi()
      const router = renderAt('/categories/keramika')
      await screen.findByText('24 products')
      const requestsBefore = getProductRequests().length

      const { max } = getInputs()
      fireEvent.change(max, { target: { value: 'cheap' } })
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

      expect(max).toBeInvalid()
      expect(max).toHaveAccessibleDescription('Enter a number')
      expect(max).toHaveFocus()
      expect(getInputs().min).toBeValid()
      expect(router.state.location.search).toBe('')
      expect(getProductRequests()).toHaveLength(requestsBefore)

      fireEvent.change(max, { target: { value: '900' } })
      expect(screen.queryByText('Enter a number')).not.toBeInTheDocument()
    })

    it('swaps the prices when "From" is bigger than "To"', async () => {
      mockApi(filteredApi)
      const router = renderAt('/categories/keramika')
      await screen.findByText('24 products')

      // The second time the URL doesn't change, but the inputs still do.
      for (let attempt = 0; attempt < 2; attempt++) {
        const { min, max } = getInputs()
        fireEvent.change(min, { target: { value: '550,10' } })
        fireEvent.change(max, { target: { value: '300' } })
        fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

        expect(await screen.findByText('3 of 24 products')).toBeInTheDocument()
        expect(router.state.location.search).toBe(
          '?price_min=300&price_max=550.10',
        )
        expect(getInputs().min).toHaveValue('300')
        expect(getInputs().max).toHaveValue('550.10')
      }
    })

    it('reads swapped prices from the URL and removes the right one', async () => {
      mockApi({
        ...filteredApi,
        '/api/products?category=keramika&price_max=550.1&page_size=9': () =>
          productList(makeProducts(5, ceramics), 5),
      })
      const router = renderAt(
        '/categories/keramika?price_min=550.10&price_max=300',
      )
      expect(await screen.findByText('3 of 24 products')).toBeInTheDocument()
      expect(getInputs().min).toHaveValue('300')

      fireEvent.click(
        screen.getByRole('button', { name: 'Remove filter: From 300 ₴' }),
      )
      expect(await screen.findByText('5 of 24 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?price_max=550.10')
    })

    it('ignores prices in the URL that are not numbers', async () => {
      mockApi()
      renderAt('/categories/keramika?price_min=abc')

      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(getInputs().min).toHaveValue('')
    })

    it('still filters when the summary fails to load', async () => {
      mockApi({
        ...filteredApi,
        '/api/product-filters?category=keramika': () =>
          Response.json({}, { status: 500 }),
      })
      renderAt('/categories/keramika?price_min=300&price_max=550.10')

      expect(await screen.findByText('3 products')).toBeInTheDocument()
      expect(screen.queryByText(/In this category/)).not.toBeInTheDocument()
    })
  })

  describe('stock and new filters', () => {
    // The name goes on with the count, e.g. "In stock only, 21 products".
    const getCheckbox = (label: string) =>
      screen.getByRole('checkbox', { name: new RegExp(`^${label}`) })

    it('shows counts of the whole category that ignore other filters', async () => {
      mockApi({
        '/api/products?category=keramika&in_stock=true&page_size=9': () =>
          productList(makeProducts(9, ceramics), 21),
      })
      renderAt('/categories/keramika')
      await screen.findByText('24 products')

      const expectCounts = () => {
        const inStock = getCheckbox('In stock only')
        expect(inStock).toHaveAccessibleName('In stock only, 21 products')
        expect(inStock.closest('label')).toHaveTextContent('In stock only21')
        const isNew = getCheckbox('New arrivals only')
        expect(isNew).toHaveAccessibleName('New arrivals only, 4 products')
        expect(isNew.closest('label')).toHaveTextContent('New arrivals only4')
      }
      expectCounts()

      fireEvent.click(getCheckbox('In stock only'))
      await screen.findByText('21 of 24 products')
      expectCounts()
    })

    it('leaves the counts out when the summary fails to load', async () => {
      mockApi({
        '/api/product-filters?category=keramika': () =>
          Response.json({}, { status: 500 }),
      })
      renderAt('/categories/keramika')
      await screen.findByText('24 products')

      expect(getCheckbox('In stock only')).toHaveAccessibleName('In stock only')
      expect(getCheckbox('New arrivals only')).toHaveAccessibleName(
        'New arrivals only',
      )
    })

    it('updates the URL and the results straight away', async () => {
      mockApi({
        '/api/products?category=keramika&in_stock=true&page_size=9': () =>
          productList(makeProducts(9, ceramics), 21),
        '/api/products?category=keramika&in_stock=true&new=true&page_size=9':
          () => productList(makeProducts(4, ceramics), 4),
      })
      const router = renderAt('/categories/keramika')
      await screen.findByText('24 products')
      expect(getCheckbox('In stock only')).not.toBeChecked()
      expect(getCheckbox('New arrivals only')).not.toBeChecked()

      fireEvent.click(getCheckbox('In stock only'))
      expect(await screen.findByText('21 of 24 products')).toBeInTheDocument()
      expect(getCheckbox('In stock only')).toBeChecked()
      expect(router.state.location.search).toBe('?in_stock=true')

      fireEvent.click(getCheckbox('New arrivals only'))
      expect(await screen.findByText('4 of 24 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?in_stock=true&new=true')

      fireEvent.click(getCheckbox('New arrivals only'))
      fireEvent.click(getCheckbox('In stock only'))
      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('')
    })

    it('fills the boxes from the URL and keeps the price filter', async () => {
      mockApi({
        '/api/products?price_min=300&new=true&page_size=9': () =>
          productList(makeProducts(2, ceramics), 2),
        '/api/products?price_min=300&page_size=9': () =>
          productList(makeProducts(5, ceramics), 5),
      })
      const router = renderAt('/products?new=true&price_min=300')

      expect(await screen.findByText('2 of 25 products')).toBeInTheDocument()
      expect(getCheckbox('New arrivals only')).toBeChecked()
      expect(getCheckbox('In stock only')).not.toBeChecked()

      fireEvent.click(getCheckbox('New arrivals only'))
      expect(await screen.findByText('5 of 25 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?price_min=300')
    })
  })

  describe('active filters', () => {
    const allFilters = 'price_min=300&price_max=1500&in_stock=true&new=true'

    it('shows one chip per filter in the URL', async () => {
      mockApi({
        [`/api/products?${allFilters}&page_size=9`]: () =>
          productList(makeProducts(2, ceramics), 2),
      })
      renderAt(`/products?${allFilters}`)
      await screen.findByText('2 of 25 products')

      const chips = within(
        screen.getByRole('group', { name: 'Active filters' }),
      ).getAllByRole('button')
      expect(chips.map((chip) => chip.textContent)).toEqual([
        'From 300 ₴',
        'Up to 1 500 ₴',
        'In stock only',
        'New arrivals only',
        'Clear all',
      ])
    })

    it('removes one filter and keeps focus on the page', async () => {
      mockApi({
        '/api/products?price_min=300&in_stock=true&page_size=9': () =>
          productList(makeProducts(2, ceramics), 2),
        '/api/products?in_stock=true&page_size=9': () =>
          productList(makeProducts(7, ceramics), 7),
      })
      const router = renderAt('/products?price_min=300&in_stock=true')
      await screen.findByText('2 of 25 products')

      fireEvent.click(
        screen.getByRole('button', { name: 'Remove filter: From 300 ₴' }),
      )

      expect(await screen.findByText('7 of 25 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?in_stock=true')
      expect(screen.getByRole('heading', { name: 'Products' })).toHaveFocus()
    })

    it('clears all filters but keeps the category and other parameters', async () => {
      mockApi({
        [`/api/products?category=keramika&${allFilters}&page_size=9`]: () =>
          productList(makeProducts(2, ceramics), 2),
      })
      const router = renderAt(`/categories/keramika?ref=mail&${allFilters}`)
      await screen.findByText('2 of 24 products')

      fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))

      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/categories/keramika')
      expect(router.state.location.search).toBe('?ref=mail')
      expect(
        screen.queryByRole('group', { name: 'Active filters' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('sorting', () => {
    const getSelect = () => screen.getByRole('combobox', { name: 'Sort by' })

    it('updates the URL and the results, and leaves the default out', async () => {
      mockApi({
        '/api/products?category=keramika&sort=price_asc&page_size=9': () =>
          productList(
            [{ ...makeProducts(1, ceramics)[0], name: 'Найдешевша чашка' }],
            24,
          ),
      })
      const router = renderAt('/categories/keramika')
      await screen.findByText('24 products')
      expect(getSelect()).toHaveDisplayValue('Newest first')

      fireEvent.change(getSelect(), { target: { value: 'price_asc' } })
      expect(await screen.findByText('Найдешевша чашка')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?sort=price_asc')

      fireEvent.change(getSelect(), { target: { value: 'newest' } })
      await waitFor(() => expect(getCards()).toHaveLength(9))
      expect(router.state.location.search).toBe('')
    })

    it('fills the select from the URL and survives "Clear all"', async () => {
      mockApi({
        '/api/products?in_stock=true&sort=name_asc&page_size=9': () =>
          productList(makeProducts(3, ceramics), 3),
        '/api/products?sort=name_asc&page_size=9': () =>
          productList(makeProducts(9, ceramics), 25),
      })
      const router = renderAt('/products?sort=name_asc&in_stock=true')
      await screen.findByText('3 of 25 products')
      expect(getSelect()).toHaveDisplayValue('Name: А to Я')

      fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
      expect(await screen.findByText('25 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?sort=name_asc')
    })

    it('falls back to newest for an unknown sort in the URL', async () => {
      mockApi()
      renderAt('/products?sort=cheapest')

      expect(await screen.findByText('25 products')).toBeInTheDocument()
      expect(getSelect()).toHaveDisplayValue('Newest first')
    })
  })

  describe('pagination', () => {
    const getNav = () => screen.getByRole('navigation', { name: 'Pagination' })
    const pageTwoApi = {
      '/api/products?category=keramika&page=2&page_size=9': () =>
        productList(makeProducts(9, ceramics), 24),
      '/api/products?category=keramika&page=3&page_size=9': () =>
        productList(makeProducts(6, ceramics), 24),
    }

    it('links to every page and marks the current one', async () => {
      mockApi(pageTwoApi)
      renderAt('/categories/keramika?page=2')

      expect(await screen.findByText('Showing 10–18 of 24')).toBeInTheDocument()
      const links = within(getNav()).getAllByRole('link')
      expect(
        links.map((link) => [link.textContent, link.getAttribute('href')]),
      ).toEqual([
        ['Previous', '/categories/keramika'],
        ['1', '/categories/keramika'],
        ['2', '/categories/keramika?page=2'],
        ['3', '/categories/keramika?page=3'],
        ['Next', '/categories/keramika?page=3'],
      ])
      expect(links[2]).toHaveAttribute('aria-current', 'page')
      expect(
        within(getNav()).getAllByRole('link', { current: 'page' }),
      ).toEqual([links[2]])
    })

    it('disables Previous on the first page and Next on the last', async () => {
      mockApi(pageTwoApi)
      const router = renderAt('/categories/keramika')
      expect(await screen.findByText('Showing 1–9 of 24')).toBeInTheDocument()

      const getLink = (name: string) =>
        within(getNav()).getByRole('link', { name })
      expect(getLink('Previous')).toHaveAttribute('aria-disabled', 'true')
      expect(getLink('Previous')).not.toHaveAttribute('href')
      expect(getLink('Next')).not.toHaveAttribute('aria-disabled')

      await act(() => router.navigate('/categories/keramika?page=3'))
      expect(await screen.findByText('Showing 19–24 of 24')).toBeInTheDocument()
      expect(getLink('Previous')).not.toHaveAttribute('aria-disabled')
      expect(getLink('Next')).toHaveAttribute('aria-disabled', 'true')
    })

    it('moves focus to the results after changing page', async () => {
      mockApi(pageTwoApi)
      renderAt('/categories/keramika')
      await screen.findByText('Showing 1–9 of 24')
      const resultsHeading = screen.getByRole('heading', { name: 'Products' })
      expect(resultsHeading).not.toHaveFocus()
      const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView)
      scrollIntoView.mockClear()

      fireEvent.click(within(getNav()).getByRole('link', { name: '2' }))
      await screen.findByText('Loading products…')
      expect(resultsHeading).toHaveFocus()
      expect(scrollIntoView).not.toHaveBeenCalled()

      expect(await screen.findByText('Showing 10–18 of 24')).toBeInTheDocument()
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce())
      expect(resultsHeading).toHaveFocus()
    })

    it('goes back to page 1 when a filter or the sort changes', async () => {
      mockApi({
        ...pageTwoApi,
        '/api/products?category=keramika&in_stock=true&page_size=9': () =>
          productList(makeProducts(9, ceramics), 21),
        '/api/products?category=keramika&sort=name_asc&page_size=9': () =>
          productList(makeProducts(9, ceramics), 24),
      })
      const router = renderAt('/categories/keramika?page=2')
      await screen.findByText('Showing 10–18 of 24')

      fireEvent.click(screen.getByRole('checkbox', { name: /^In stock only/ }))
      expect(await screen.findByText('Showing 1–9 of 21')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?in_stock=true')

      await act(() => router.navigate('/categories/keramika?page=2'))
      await screen.findByText('Showing 10–18 of 24')
      fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
        target: { value: 'name_asc' },
      })
      expect(await screen.findByText('Showing 1–9 of 24')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?sort=name_asc')
    })

    it('is hidden when there is only one page', async () => {
      mockApi()
      renderAt('/categories/tekstyl')

      expect(await screen.findByText('1 product')).toBeInTheDocument()
      expect(
        screen.queryByRole('navigation', { name: 'Pagination' }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText(/Showing/)).not.toBeInTheDocument()
    })

    it('opens the last page when the URL points past it', async () => {
      mockApi({
        ...pageTwoApi,
        '/api/products?category=keramika&page=50&page_size=9': () =>
          productList([], 24),
      })
      const router = renderAt('/categories/keramika?page=50')

      expect(await screen.findByText('Showing 19–24 of 24')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?page=3')
    })
  })

  describe('loading and empty states', () => {
    const getResults = () => screen.getByRole('region', { name: 'Products' })

    it('shows skeleton cards while the products load', async () => {
      mockApi()
      renderAt('/categories/keramika')

      expect(screen.getByText('Loading products…')).toBeInTheDocument()
      expect(getResults()).toHaveAttribute('aria-busy', 'true')
      const skeletons = getResults().querySelector('[aria-hidden="true"]')
      expect(skeletons?.children).toHaveLength(6)

      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(screen.queryByText('Loading products…')).not.toBeInTheDocument()
      expect(getResults()).toHaveAttribute('aria-busy', 'false')
      expect(getResults().querySelector('[aria-hidden="true"].grid')).toBeNull()
    })

    it('names the price range when a price filter matches nothing', async () => {
      mockApi({
        '/api/products?category=keramika&price_min=1500&page_size=9': () =>
          productList([], 0),
      })
      const router = renderAt('/categories/keramika?price_min=1500')

      expect(
        await screen.findByRole('heading', {
          name: 'No products match these filters',
        }),
      ).toBeInTheDocument()
      expect(screen.getByText('0 of 24 products')).toBeInTheDocument()
      expect(
        screen.getByText('Prices in Кераміка go from 290 to 960 ₴.'),
      ).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }))
      expect(await screen.findByText('24 products')).toBeInTheDocument()
      expect(router.state.location.search).toBe('')
    })

    it('suggests fewer filters when there is no price filter', async () => {
      mockApi({
        '/api/products?category=tekstyl&new=true&page_size=9': () =>
          productList([], 0),
      })
      renderAt('/categories/tekstyl?new=true')

      expect(
        await screen.findByText('Try fewer filters to see more products.'),
      ).toBeInTheDocument()
    })

    it('says when a category has no products at all', async () => {
      mockApi({
        '/api/products?category=tekstyl&page_size=9': () => productList([], 0),
        '/api/product-filters?category=tekstyl': () =>
          Response.json({
            total: 0,
            price_min: null,
            price_max: null,
            in_stock_count: 0,
            new_count: 0,
          }),
      })
      renderAt('/categories/tekstyl')

      expect(
        await screen.findByRole('heading', { name: 'No products here yet' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Clear all filters' }),
      ).not.toBeInTheDocument()
    })

    it('shows neither skeletons nor an empty state when loading fails', async () => {
      mockApi({
        '/api/products?page_size=9': () => Response.json({}, { status: 500 }),
      })
      renderAt('/products')

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't load products. Check your connection and try again.",
      )
      expect(getResults()).toHaveAttribute('aria-busy', 'false')
      expect(screen.queryByText('Loading products…')).not.toBeInTheDocument()
      expect(screen.queryByText(/No products/)).not.toBeInTheDocument()
    })
  })
})
