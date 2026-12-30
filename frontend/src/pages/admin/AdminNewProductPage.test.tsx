import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../routes'
import { delayedReply, stubAdminApi } from '../../test/adminApi'

const POST = 'POST /api/admin/products'

async function renderPage(replies: Parameters<typeof stubAdminApi>[0] = {}) {
  const api = stubAdminApi({
    'GET /api/admin/categories': () =>
      Response.json([
        { id: 1, name: 'Кераміка' },
        { id: 4, name: 'Прикраси' },
      ]),
    'GET /api/admin/products/42': () => Response.json({}, { status: 500 }),
    ...replies,
  })
  const router = createMemoryRouter(routes, {
    initialEntries: ['/admin/products/new'],
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole('option', { name: 'Прикраси' })
  return { router, sentTo: api.sentTo }
}

const getField = (name: string) => screen.getByRole('textbox', { name })
const getCategory = () => screen.getByRole('combobox', { name: 'Category' })
const getButton = (name: string) => screen.getByRole('button', { name })
const fill = (name: string, value: string) =>
  fireEvent.change(getField(name), { target: { value } })

function fillRequired() {
  fill('Name', 'Глечик ручної роботи, 1 л')
  fill('Short description', 'Глечик з червоної глини.')
  fireEvent.change(getCategory(), { target: { value: '4' } })
  fill('Price, ₴', '550,10')
  fill('In stock', '3')
  fill('SKU', 'CER-0142')
}

const REQUIRED = {
  name: 'Глечик ручної роботи, 1 л',
  slug: null,
  short_description: 'Глечик з червоної глини.',
  description: null,
  category_id: 4,
  price: 550.1,
  stock: 3,
  sku: 'CER-0142',
  is_visible: false,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AdminNewProductPage', () => {
  it('starts with an empty form for a hidden product', async () => {
    await renderPage()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'New product',
    )
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toHaveTextContent('Products/New product')
    expect(getCategory()).toHaveDisplayValue('Choose a category')
    expect(
      screen.getByRole('switch', { name: 'Hidden from the store' }),
    ).toHaveAttribute('aria-checked', 'false')
    expect(
      screen.getByText('Save the product first, then add photos.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/admin/products',
    )
  })

  it('counts the characters of the short description', async () => {
    await renderPage()

    expect(screen.getByText('0 / 200')).toBeInTheDocument()
    fill('Short description', 'Ваза з білої глини')
    expect(screen.getByText('18 / 200')).toBeInTheDocument()
  })

  it('creates a product from the required fields', async () => {
    const { reply, send } = delayedReply()
    const { router, sentTo } = await renderPage({ [POST]: reply })

    fillRequired()
    fireEvent.click(getButton('Create product'))
    expect(getButton('Saving…')).toBeDisabled()
    expect(sentTo(POST)).toEqual([REQUIRED])

    send(Response.json({ id: 42 }, { status: 201 }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/admin/products/42'),
    )
    await waitFor(() =>
      expect(sentTo('GET /api/admin/summary')).toHaveLength(2),
    )
  })

  it('sends every field', async () => {
    const { sentTo } = await renderPage({
      [POST]: () => Response.json({ id: 42 }, { status: 201 }),
    })

    fillRequired()
    fill('URL', ' jug-1l ')
    fill('Full description (optional)', 'Перший абзац.\n\nДругий абзац.')
    fill('Price, ₴', '1450.5')
    fireEvent.click(screen.getByRole('switch'))
    fireEvent.click(getButton('Create product'))

    await waitFor(() =>
      expect(sentTo(POST)).toEqual([
        {
          ...REQUIRED,
          slug: 'jug-1l',
          description: 'Перший абзац.\n\nДругий абзац.',
          price: 1450.5,
          is_visible: true,
        },
      ]),
    )
  })

  it('keeps the form when saving fails', async () => {
    await renderPage({ [POST]: () => Response.json({}, { status: 500 }) })

    fillRequired()
    fireEvent.click(getButton('Create product'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save the product.",
    )
    expect(getField('Name')).toHaveValue('Глечик ручної роботи, 1 л')
    expect(getButton('Create product')).toBeEnabled()
  })

  describe('errors', () => {
    const submit = () => fireEvent.click(getButton('Create product'))
    const getErrorLinks = () =>
      within(screen.getByRole('alert'))
        .getAllByRole('link')
        .map((link) => link.textContent)

    it('lists the errors, focuses the list and leads to the fields', async () => {
      const { sentTo } = await renderPage()
      fillRequired()
      fill('Name', '')
      fireEvent.change(getCategory(), { target: { value: '' } })
      fill('Price, ₴', '0')
      submit()

      const summary = screen.getByRole('alert')
      expect(summary).toHaveFocus()
      expect(summary).toHaveTextContent('Fix 3 fields to create the product')
      expect(getErrorLinks()).toEqual([
        'Name is missing',
        'Category is not chosen',
        'Price must be above 0 ₴',
      ])
      expect(getField('Name')).toBeInvalid()
      expect(getField('Name')).toHaveAccessibleDescription(
        'Enter a product name',
      )
      expect(getCategory()).toHaveAccessibleDescription('Choose a category')
      expect(getField('Price, ₴')).toHaveClass('border-2', 'border-danger')
      expect(getField('SKU')).toBeValid()
      expect(sentTo(POST)).toEqual([])

      fireEvent.click(
        screen.getByRole('link', { name: 'Category is not chosen' }),
      )
      expect(getCategory()).toHaveFocus()
    })

    it('shows an error after leaving a field until it is fixed', async () => {
      await renderPage()

      fireEvent.blur(getField('Price, ₴'))
      expect(getField('Price, ₴')).toHaveAccessibleDescription('Enter a price')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()

      fill('Price, ₴', '0')
      expect(getField('Price, ₴')).toHaveAccessibleDescription(
        'Must be above 0 ₴',
      )
      fill('Price, ₴', '0,5')
      expect(getField('Price, ₴')).toBeValid()

      fireEvent.blur(getField('SKU'))
      expect(getField('SKU')).toHaveAccessibleDescription(/^Enter an SKU/)
    })

    it('waits for the end of a click before it shows an error', async () => {
      await renderPage()

      // The page must not move under the pointer.
      fireEvent.mouseDown(getButton('Create product'))
      fireEvent.blur(getField('SKU'))
      expect(getField('SKU')).toBeValid()

      fireEvent.mouseUp(getButton('Create product'))
      await waitFor(() => expect(getField('SKU')).toBeInvalid())
    })

    it('hides the list once everything in it is fixed', async () => {
      await renderPage()
      fillRequired()
      fill('Name', '')
      submit()
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Fix 1 field to create the product',
      )

      fill('Name', 'Ваза')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('shows the errors of the server on their fields', async () => {
      await renderPage({
        [POST]: () =>
          Response.json(
            {
              detail: [
                {
                  loc: ['body', 'sku'],
                  msg: 'This SKU is already used by another product',
                },
              ],
            },
            { status: 422 },
          ),
      })
      fillRequired()
      submit()

      await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
      expect(getErrorLinks()).toEqual([
        'SKU: This SKU is already used by another product',
      ])
      expect(getField('SKU')).toHaveAccessibleDescription(
        /^This SKU is already used by another product/,
      )
      expect(getButton('Create product')).toBeEnabled()

      fill('SKU', 'CER-0143')
      expect(getField('SKU')).toBeValid()
    })
  })
})
