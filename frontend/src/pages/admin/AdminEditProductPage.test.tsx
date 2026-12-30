import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminProduct } from '../../api/admin'
import { routes } from '../../routes'
import { stubAdminApi } from '../../test/adminApi'

const GET = 'GET /api/admin/products/42'
const PATCH = 'PATCH /api/admin/products/42'

const jug: AdminProduct = {
  id: 42,
  name: 'Глечик ручної роботи, 1 л',
  slug: 'jug-1l',
  short_description: 'Глечик з червоної глини.',
  description: 'Перший абзац.\n\nДругий абзац.',
  category_id: 4,
  price: 780.5,
  stock: 3,
  sku: 'CER-0142',
  is_visible: true,
  photos: [],
  created_at: '2026-12-01T10:00:00',
  updated_at: '2026-12-01T10:00:00',
}

function renderPage(
  replies: Parameters<typeof stubAdminApi>[0] = {},
  path = '/admin/products/42',
) {
  const api = stubAdminApi({
    'GET /api/admin/categories': () =>
      Response.json([
        { id: 1, name: 'Кераміка' },
        { id: 4, name: 'Прикраси' },
      ]),
    'GET /api/admin/products?page=1&page_size=20': () =>
      Response.json({ items: [], total: 0, page: 1, page_size: 20, pages: 0 }),
    [GET]: () => Response.json(jug),
    ...replies,
  })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { router, sentTo: api.sentTo }
}

const findField = (name: string) => screen.findByRole('textbox', { name })
const getField = (name: string) => screen.getByRole('textbox', { name })
const getButton = (name: string) => screen.getByRole('button', { name })
const fill = (name: string, value: string) =>
  fireEvent.change(getField(name), { target: { value } })
const querySaved = () => screen.queryByText('Product saved')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AdminEditProductPage', () => {
  it('loads the product into the form', async () => {
    renderPage()

    expect(await findField('Name')).toHaveValue(jug.name)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Edit product',
    )
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toHaveTextContent('Products/Глечик ручної роботи, 1 л')
    expect(getField('URL')).toHaveValue('jug-1l')
    expect(getField('Short description')).toHaveValue(jug.short_description)
    expect(getField('Full description (optional)')).toHaveValue(jug.description)
    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: 'Category' }),
      ).toHaveDisplayValue('Прикраси'),
    )
    expect(getField('Price, ₴')).toHaveValue('780,50')
    expect(getField('In stock')).toHaveValue('3')
    expect(getField('SKU')).toHaveValue('CER-0142')
    expect(
      screen.getByRole('switch', { name: 'Visible in the store' }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(
      screen.getByRole('link', { name: /^View in store/ }),
    ).toHaveAttribute('href', '/products/jug-1l')
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/admin/products',
    )
    expect(querySaved()).not.toBeInTheDocument()
  })

  it('saves the changes and says so until the next edit', async () => {
    const { router, sentTo } = renderPage({
      [PATCH]: () =>
        Response.json({ ...jug, name: 'Великий глечик', slug: 'big-jug' }),
    })
    await findField('Name')

    fill('Name', '  Великий глечик ')
    fill('URL', '')
    fireEvent.click(getButton('Save changes'))

    await waitFor(() => expect(querySaved()).toBeInTheDocument())
    expect(querySaved()!.closest('[role=status]')?.parentElement).toHaveFocus()
    expect(sentTo(PATCH)).toEqual([
      {
        name: 'Великий глечик',
        slug: null,
        short_description: jug.short_description,
        description: jug.description,
        category_id: 4,
        price: 780.5,
        stock: 3,
        sku: 'CER-0142',
        is_visible: true,
      },
    ])
    // The form shows what the server has saved.
    expect(getField('Name')).toHaveValue('Великий глечик')
    expect(getField('URL')).toHaveValue('big-jug')
    expect(router.state.location.pathname).toBe('/admin/products/42')

    fill('Name', 'Глечик')
    expect(querySaved()).not.toBeInTheDocument()
  })

  it('keeps unsaved changes when the photos change', async () => {
    renderPage({
      'POST /api/admin/products/42/photos': () =>
        Response.json([{ id: 9, url: '/api/media/9.jpg', position: 1 }], {
          status: 201,
        }),
    })
    await findField('Name')
    fill('Name', 'Великий глечик')
    fireEvent.change(screen.getByLabelText('Add photos'), {
      target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] },
    })

    expect(await screen.findByRole('img', { name: 'Photo 1' })).toHaveAttribute(
      'src',
      '/api/media/9.jpg',
    )
    expect(getField('Name')).toHaveValue('Великий глечик')
  })

  it('shows errors like the form for a new product', async () => {
    const { sentTo } = renderPage()
    await findField('Name')

    fill('Name', '')
    fireEvent.click(getButton('Save changes'))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Fix 1 field to save the product',
    )
    expect(sentTo(PATCH)).toEqual([])
  })

  it('opens after creating a product, with the message', async () => {
    const { router } = renderPage(
      { 'POST /api/admin/products': () => Response.json(jug, { status: 201 }) },
      '/admin/products/new',
    )
    await screen.findByRole('option', { name: 'Прикраси' })
    fill('Name', jug.name)
    fill('Short description', jug.short_description)
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
      target: { value: '4' },
    })
    fill('Price, ₴', '780,5')
    fill('In stock', '3')
    fill('SKU', jug.sku)
    fireEvent.click(getButton('Create product'))

    expect(await screen.findByText('Product saved')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/products/42')
    expect(getField('URL')).toHaveValue('jug-1l')
    // Reloading the page mustn't show the message again.
    expect(router.state.location.state).toBeNull()
  })

  it('deletes the product after a confirmation', async () => {
    const { router, sentTo } = renderPage({
      'DELETE /api/admin/products/42': () =>
        new Response(null, { status: 204 }),
    })
    await findField('Name')

    fireEvent.click(getButton('Delete product'))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Delete product',
      }),
    )

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/admin/products'),
    )
    expect(sentTo('DELETE /api/admin/products/42')).toHaveLength(1)
  })

  it.each([
    ['42', 404],
    ['abc', 422],
  ])('says that /admin/products/%s does not exist', async (id, status) => {
    renderPage(
      {
        [`GET /api/admin/products/${id}`]: () => Response.json({}, { status }),
      },
      `/admin/products/${id}`,
    )

    expect(
      await screen.findByRole('heading', {
        name: "This product doesn't exist",
      }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows an error when the product fails to load', async () => {
    renderPage({ [GET]: () => Response.json({}, { status: 500 }) })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load this product.",
    )
  })
})
