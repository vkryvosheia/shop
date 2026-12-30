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
import type { AdminProductListItem } from '../../api/admin'
import { routes } from '../../routes'
import { delayedReply, stubAdminApi } from '../../test/adminApi'

const listUrl = (page: number) =>
  `/api/admin/products?page=${page}&page_size=20`

function makeProduct(
  changes: Partial<AdminProductListItem> = {},
): AdminProductListItem {
  return {
    id: 42,
    name: 'Глечик ручної роботи, 1 л',
    sku: 'CER-0142',
    price: 1450,
    stock: 24,
    is_visible: true,
    main_photo_url: null,
    category: { id: 1, name: 'Кераміка' },
    ...changes,
  }
}

const list =
  (items: AdminProductListItem[], total = items.length) =>
  () =>
    Response.json({
      items,
      total,
      page: 1,
      page_size: 20,
      pages: Math.ceil(total / 20),
    })

type Replies = Parameters<typeof stubAdminApi>[0]

/** The keys of the replies are "METHOD url", or just the url for GET. */
function renderAt(path: string, replies: Replies) {
  const api = stubAdminApi({
    'GET /api/admin/categories': () => Response.json([]),
    ...Object.fromEntries(
      Object.entries(replies).map(([key, reply]) => [
        key.startsWith('/') ? `GET ${key}` : key,
        reply,
      ]),
    ),
  })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { router, sentTo: api.sentTo }
}

const getRows = () => screen.getAllByRole('row').slice(1)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AdminProductsPage', () => {
  it('shows a row per product, with links to edit it', async () => {
    renderAt('/admin/products', {
      [listUrl(1)]: list([
        makeProduct(),
        makeProduct({
          id: 7,
          name: 'Чашка',
          is_visible: false,
          main_photo_url: '/api/media/a.jpg',
        }),
      ]),
    })

    await screen.findByRole('table', { name: 'Products' })
    expect(screen.getByText('93 products · 6 hidden')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New product' })).toHaveAttribute(
      'href',
      '/admin/products/new',
    )

    const [jug, cup] = getRows()
    const cells = within(jug).getAllByRole('cell')
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '',
      'Глечик ручної роботи, 1 лCER-0142',
      'Кераміка',
      '1 450 ₴',
      '24 in stock',
      '',
      'Edit',
    ])
    for (const name of [
      'Глечик ручної роботи, 1 л',
      'Edit Глечик ручної роботи, 1 л',
    ]) {
      expect(within(jug).getByRole('link', { name })).toHaveAttribute(
        'href',
        '/admin/products/42',
      )
    }
    expect(jug.querySelector('img')).toBeNull()

    expect(within(jug).getByRole('switch')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(cup).getByRole('switch')).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(cup.querySelector('img')).toHaveAttribute('src', '/api/media/a.jpg')
  })

  it.each([
    [0, 'Out of stock', 'text-danger'],
    [1, '1 left', 'text-warning'],
    [3, '3 left', 'text-warning'],
    [4, '4 in stock', 'text-ink'],
  ])('shows a stock of %i as "%s"', async (stock, text, color) => {
    renderAt('/admin/products', {
      [listUrl(1)]: list([makeProduct({ stock })]),
    })

    const table = await screen.findByRole('table')
    expect(within(table).getByText(text)).toHaveClass(color)
  })

  it('moves between pages and keeps the page in the URL', async () => {
    const items = (count: number) =>
      Array.from({ length: count }, (_, id) => makeProduct({ id }))
    const { router } = renderAt('/admin/products', {
      [listUrl(1)]: list(items(20), 33),
      [listUrl(2)]: list(items(13), 33),
    })
    const getStep = (name: string) => screen.getByRole('link', { name })

    expect(await screen.findByText('Showing 1–20 of 33')).toBeInTheDocument()
    expect(getStep('Previous')).toHaveAttribute('aria-disabled', 'true')

    fireEvent.click(getStep('Next'))
    expect(await screen.findByText('Showing 21–33 of 33')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=2')
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(getStep('Next')).toHaveAttribute('aria-disabled', 'true')
    expect(getStep('Previous')).toHaveAttribute('href', '/admin/products')
  })

  it('opens the last page when the URL points past it', async () => {
    const { router } = renderAt('/admin/products?page=9', {
      [listUrl(9)]: list([], 21),
      [listUrl(2)]: list([makeProduct()], 21),
    })

    expect(await screen.findByText('Showing 21–21 of 21')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=2')
  })

  it('invites to add the first product', async () => {
    renderAt('/admin/products', {
      '/api/admin/summary': () =>
        Response.json({ products: 0, hidden_products: 0, categories: 6 }),
      [listUrl(1)]: list([]),
    })

    expect(
      await screen.findByRole('heading', { name: 'No products yet' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Nothing here yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add a product' })).toHaveAttribute(
      'href',
      '/admin/products/new',
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows an error when the products fail to load', async () => {
    renderAt('/admin/products', {
      [listUrl(1)]: () => Response.json({}, { status: 500 }),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load products. Check your connection and try again.",
    )
  })

  describe('filters', () => {
    const categories = () =>
      Response.json([
        { id: 1, name: 'Кераміка', is_visible: true },
        { id: 4, name: 'Прикраси', is_visible: false },
      ])
    const url = (query: string, page = 1) =>
      `/api/admin/products?${query}&page=${page}&page_size=20`
    const getSelect = (name: string) => screen.getByRole('combobox', { name })
    const getSearch = () => screen.getByRole('textbox', { name: 'Search' })
    const type = (value: string) =>
      fireEvent.change(getSearch(), { target: { value } })

    it('puts the selects in the URL and goes back to page 1', async () => {
      const { router } = renderAt('/admin/products?page=2', {
        '/api/admin/categories': categories,
        [listUrl(2)]: list([makeProduct()], 21),
        [url('category_id=4')]: list([makeProduct({ name: 'Каблучка' })]),
        [url('category_id=4&stock=low&visibility=hidden')]: list([
          makeProduct({ name: 'Брошка' }),
        ]),
        [url('category_id=4&stock=low')]: list([makeProduct()]),
      })
      await screen.findByText('Showing 21–21 of 21')
      await screen.findByRole('option', { name: 'Прикраси' })

      fireEvent.change(getSelect('Category'), { target: { value: '4' } })
      expect(await screen.findByText('Каблучка')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?category=4')

      fireEvent.change(getSelect('Stock'), { target: { value: 'low' } })
      fireEvent.change(getSelect('Visibility'), { target: { value: 'hidden' } })
      expect(await screen.findByText('Брошка')).toBeInTheDocument()
      expect(router.state.location.search).toBe(
        '?category=4&stock=low&visibility=hidden',
      )
    })

    it('fills the controls from the URL', async () => {
      renderAt(
        '/admin/products?q=CER&category=4&stock=out&visibility=visible',
        {
          '/api/admin/categories': categories,
          [url('q=CER&category_id=4&stock=out&visibility=visible')]: list([
            makeProduct(),
          ]),
        },
      )

      expect(await screen.findByText('Showing 1–1 of 1')).toBeInTheDocument()
      expect(getSearch()).toHaveValue('CER')
      await waitFor(() =>
        expect(getSelect('Category')).toHaveDisplayValue('Прикраси'),
      )
      expect(getSelect('Stock')).toHaveDisplayValue('Out of stock')
      expect(getSelect('Visibility')).toHaveDisplayValue('Visible')
    })

    it('ignores values in the URL that are not filters', async () => {
      renderAt('/admin/products?category=abc&stock=some&visibility=all', {
        '/api/admin/categories': categories,
        [listUrl(1)]: list([makeProduct()]),
      })

      expect(await screen.findByText('Showing 1–1 of 1')).toBeInTheDocument()
      expect(getSelect('Category')).toHaveDisplayValue('All categories')
      expect(getSelect('Stock')).toHaveDisplayValue('Any')
    })

    it('searches once typing stops, and keeps what is being typed', async () => {
      const { router } = renderAt('/admin/products', {
        '/api/admin/categories': categories,
        [listUrl(1)]: list([makeProduct()]),
        [url('q=cer')]: list([makeProduct({ name: 'Чашка' })]),
      })
      await screen.findByText('Showing 1–1 of 1')

      type('c')
      type('cer ')
      expect(router.state.location.search).toBe('')

      expect(await screen.findByText('Чашка')).toBeInTheDocument()
      expect(router.state.location.search).toBe('?q=cer')
      // The space stays, so the next word can follow.
      expect(getSearch()).toHaveValue('cer ')
      expect(fetch).not.toHaveBeenCalledWith(url('q=c'), expect.anything())
    })

    it('searches straight away on Enter and follows the Back button', async () => {
      const { router } = renderAt('/admin/products', {
        '/api/admin/categories': categories,
        [listUrl(1)]: list([makeProduct()]),
        [url('q=cer')]: list([makeProduct({ name: 'Чашка' })]),
      })
      await screen.findByText('Showing 1–1 of 1')
      await act(() => router.navigate('/admin/products?q=cer'))
      expect(getSearch()).toHaveValue('cer')
      await act(() => router.navigate(-1))
      expect(getSearch()).toHaveValue('')

      type('cer')
      fireEvent.submit(screen.getByRole('search'))
      await waitFor(() => expect(router.state.location.search).toBe('?q=cer'), {
        timeout: 200,
      })
    })

    it('offers to clear the filters when nothing matches', async () => {
      const { router } = renderAt('/admin/products?q=cer&stock=out', {
        '/api/admin/categories': categories,
        [url('q=cer&stock=out')]: list([]),
        [listUrl(1)]: list([makeProduct()]),
      })

      expect(
        await screen.findByRole('heading', {
          name: 'No products match these filters',
        }),
      ).toBeInTheDocument()
      expect(screen.queryByText('No products yet')).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('link', { name: 'Clear filters' }))
      expect(await screen.findByText('Showing 1–1 of 1')).toBeInTheDocument()
      expect(router.state.location.search).toBe('')
      expect(getSearch()).toHaveValue('')
      expect(getSelect('Stock')).toHaveDisplayValue('Any')
    })
  })

  describe('visibility', () => {
    const PATCH = 'PATCH /api/admin/products/42'
    const getSwitch = () =>
      screen.getByRole('switch', {
        name: 'Visible in store: Глечик ручної роботи, 1 л',
      })

    it('saves a switch right away and refreshes the summary', async () => {
      let hidden = 6
      const { reply, send } = delayedReply()
      const { sentTo } = renderAt('/admin/products', {
        '/api/admin/summary': () =>
          Response.json({
            products: 93,
            hidden_products: hidden,
            categories: 6,
          }),
        [listUrl(1)]: list([makeProduct()]),
        [PATCH]: reply,
      })
      await screen.findByText('93 products · 6 hidden')
      await screen.findByRole('table')

      fireEvent.click(getSwitch())
      expect(getSwitch()).toHaveAttribute('aria-checked', 'false')
      expect(getSwitch()).toHaveAttribute('aria-disabled', 'true')

      hidden = 7
      send(Response.json({ ...makeProduct(), is_visible: false }))
      expect(
        await screen.findByText('93 products · 7 hidden'),
      ).toBeInTheDocument()
      expect(getSwitch()).toHaveAttribute('aria-checked', 'false')
      expect(getSwitch()).toHaveAttribute('aria-disabled', 'false')
      expect(sentTo(PATCH)).toEqual([{ is_visible: false }])
    })

    it('switches back when saving fails', async () => {
      renderAt('/admin/products', {
        [listUrl(1)]: list([makeProduct()]),
        [PATCH]: () => Response.json({}, { status: 500 }),
      })
      await screen.findByRole('table')

      fireEvent.click(getSwitch())

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't hide Глечик ручної роботи, 1 л.",
      )
      expect(getSwitch()).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('selection', () => {
    const POST = 'POST /api/admin/products/visibility'
    const items = [1, 2, 3].map((id) =>
      makeProduct({ id, name: `Чашка ${id}` }),
    )
    const getCheckbox = (name: string) =>
      screen.getByRole<HTMLInputElement>('checkbox', { name })
    const getAll = () => getCheckbox('Select all on this page')
    const queryBar = () =>
      screen.queryByRole('region', { name: 'Bulk actions' })
    const getSelected = () =>
      getRows().map((row) => row.getAttribute('aria-selected'))

    it('selects rows one by one and all at once', async () => {
      renderAt('/admin/products', { [listUrl(1)]: list(items) })
      await screen.findByRole('table')
      expect(queryBar()).not.toBeInTheDocument()

      fireEvent.click(getCheckbox('Select Чашка 2'))
      expect(queryBar()).toHaveTextContent('1 selected')
      expect(getSelected()).toEqual(['false', 'true', 'false'])
      expect(getAll()).toBePartiallyChecked()

      fireEvent.click(getAll())
      expect(queryBar()).toHaveTextContent('3 selected')
      expect(getAll()).toBeChecked()
      expect(getAll()).not.toBePartiallyChecked()

      fireEvent.click(getAll())
      expect(queryBar()).not.toBeInTheDocument()
      expect(getAll()).not.toBeChecked()

      fireEvent.click(getAll())
      fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
      expect(queryBar()).not.toBeInTheDocument()
      expect(getSelected()).toEqual(['false', 'false', 'false'])
    })

    it.each([
      ['Show in store', true],
      ['Hide from store', false],
    ])('"%s" changes the selected products', async (name, isVisible) => {
      let isDone = false
      const { sentTo } = renderAt('/admin/products', {
        [listUrl(1)]: () =>
          list(
            items.map((item) => ({
              ...item,
              is_visible: isDone ? isVisible : !isVisible,
            })),
          )(),
        [POST]: () => {
          isDone = true
          return Response.json({ updated: 2 })
        },
      })
      await screen.findByRole('table')

      fireEvent.click(getCheckbox('Select Чашка 1'))
      fireEvent.click(getCheckbox('Select Чашка 3'))
      fireEvent.click(screen.getByRole('button', { name }))

      await waitFor(() => expect(queryBar()).not.toBeInTheDocument())
      expect(sentTo(POST)).toEqual([{ ids: [1, 3], is_visible: isVisible }])
      await waitFor(() =>
        expect(screen.getAllByRole('switch')[0]).toHaveAttribute(
          'aria-checked',
          String(isVisible),
        ),
      )
      expect(sentTo('GET /api/admin/summary')).toHaveLength(2)
    })

    it('keeps the selection when the change fails', async () => {
      renderAt('/admin/products', {
        [listUrl(1)]: list(items),
        [POST]: () => Response.json({}, { status: 500 }),
      })
      await screen.findByRole('table')
      fireEvent.click(getAll())
      fireEvent.click(screen.getByRole('button', { name: 'Hide from store' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't hide the selected products.",
      )
      expect(queryBar()).toHaveTextContent('3 selected')
    })

    it('is cleared by another page or filter', async () => {
      const { router } = renderAt('/admin/products', {
        [listUrl(1)]: list(items, 23),
        [listUrl(2)]: list(items, 23),
      })
      await screen.findByRole('table')
      fireEvent.click(getAll())
      fireEvent.click(screen.getByRole('link', { name: 'Next' }))

      await screen.findByText('Showing 21–23 of 23')
      expect(queryBar()).not.toBeInTheDocument()
      expect(getAll()).not.toBeChecked()

      // Coming back doesn't bring it back.
      await act(() => router.navigate(-1))
      await screen.findByText('Showing 1–3 of 23')
      expect(queryBar()).not.toBeInTheDocument()
    })
  })

  describe('deleting', () => {
    const DELETE = 'DELETE /api/admin/products/42'
    const noContent = () => new Response(null, { status: 204 })
    const getOpener = () =>
      screen.getByRole('button', { name: 'Delete Глечик ручної роботи, 1 л' })
    const getInDialog = (name: string) =>
      within(screen.getByRole('dialog')).getByRole('button', { name })
    const openDialog = async () => {
      await screen.findByRole('table')
      getOpener().focus()
      fireEvent.click(getOpener())
    }

    it('asks first, and does nothing on Cancel or Esc', async () => {
      const { sentTo } = renderAt('/admin/products', {
        [listUrl(1)]: list([makeProduct()]),
      })
      await openDialog()

      const dialog = screen.getByRole('dialog', {
        name: 'Delete this product?',
      })
      expect(dialog).toHaveAccessibleDescription(
        'Глечик ручної роботи, 1 л and its photos will be deleted for good. To take it out of the store but keep it, switch it to hidden instead.',
      )
      expect(getInDialog('Cancel')).toHaveFocus()
      fireEvent.click(getInDialog('Cancel'))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(getOpener()).toHaveFocus()

      fireEvent.click(getOpener())
      fireEvent(
        screen.getByRole('dialog'),
        new Event('cancel', { cancelable: true }),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(sentTo(DELETE)).toEqual([])
    })

    it('deletes the product and refreshes the list', async () => {
      let items = [makeProduct(), makeProduct({ id: 7, name: 'Чашка' })]
      const { reply, send } = delayedReply()
      const { sentTo } = renderAt('/admin/products', {
        [listUrl(1)]: () => list(items)(),
        [DELETE]: reply,
      })
      await openDialog()
      fireEvent.click(getInDialog('Delete product'))
      expect(getInDialog('Deleting…')).toBeDisabled()

      items = items.slice(1)
      send(noContent())
      expect(await screen.findByText('Showing 1–1 of 1')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(getRows()).toHaveLength(1)
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
      expect(sentTo(DELETE)).toHaveLength(1)
      expect(sentTo('GET /api/admin/summary')).toHaveLength(2)
    })

    it('shows an error in the dialog', async () => {
      renderAt('/admin/products', {
        [listUrl(1)]: list([makeProduct()]),
        [DELETE]: () => Response.json({}, { status: 500 }),
      })
      await openDialog()
      fireEvent.click(getInDialog('Delete product'))

      expect(
        await within(screen.getByRole('dialog')).findByRole('alert'),
      ).toHaveTextContent("Couldn't delete the product.")
      expect(getInDialog('Delete product')).toBeEnabled()
    })
  })
})
