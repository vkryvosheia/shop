import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminCategory } from '../../api/admin'
import { routes } from '../../routes'
import { delayedReply, stubAdminApi } from '../../test/adminApi'

const makeCategory = (
  id: number,
  name: string,
  slug: string,
  changes: Partial<AdminCategory> = {},
): AdminCategory => ({
  id,
  name,
  slug,
  image_url: null,
  position: id,
  is_visible: true,
  product_count: 0,
  ...changes,
})

const ceramics = makeCategory(1, 'Кераміка', 'keramika', { product_count: 24 })
const textiles = makeCategory(2, 'Текстиль', 'tekstyl', { product_count: 1 })
const jewellery = makeCategory(3, 'Прикраси', 'prykrasy', { is_visible: false })

const LIST = 'GET /api/admin/categories'
const ORDER = 'PUT /api/admin/categories/order'

const failure = () => Response.json({}, { status: 500 })

async function renderPage(
  replies: Parameters<typeof stubAdminApi>[0] = {},
  categories = [ceramics, textiles, jewellery],
) {
  const api = stubAdminApi({
    [LIST]: () => Response.json(categories),
    ...replies,
  })
  const router = createMemoryRouter(routes, {
    initialEntries: ['/admin/categories'],
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole('table', { name: 'Categories' })
  return api
}

const getNames = () =>
  screen
    .getAllByRole('switch')
    .map((element) =>
      element.getAttribute('aria-label')?.replace('Visible in store: ', ''),
    )
const getButton = (name: string) => screen.getByRole('button', { name })
const getSwitch = (name: string) =>
  screen.getByRole('switch', { name: `Visible in store: ${name}` })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AdminCategoriesPage', () => {
  it('lists the categories in their order', async () => {
    await renderPage()

    expect(getNames()).toEqual(['Кераміка', 'Текстиль', 'Прикраси'])
    expect(screen.getByText('/categories/keramika')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '24 products' })).toHaveAttribute(
      'href',
      '/admin/products?category=1',
    )
    expect(screen.getByRole('link', { name: '1 product' })).toBeInTheDocument()
    expect(getSwitch('Кераміка')).toHaveAttribute('aria-checked', 'true')
    expect(getSwitch('Прикраси')).toHaveAttribute('aria-checked', 'false')
  })

  it('shows an error when the categories fail to load', async () => {
    stubAdminApi({ [LIST]: failure })
    const router = createMemoryRouter(routes, {
      initialEntries: ['/admin/categories'],
    })
    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load categories.",
    )
  })

  describe('order', () => {
    it('moves a row, saves the new order and keeps the focus', async () => {
      const api = await renderPage({ [ORDER]: () => Response.json([]) })

      fireEvent.click(getButton('Move Кераміка down'))

      expect(getNames()).toEqual(['Текстиль', 'Кераміка', 'Прикраси'])
      expect(getButton('Move Кераміка down')).toHaveFocus()
      expect(screen.getByText('Кераміка is now 2 of 3')).toBeInTheDocument()
      await waitFor(() =>
        expect(api.sentTo(ORDER)).toEqual([{ ids: [2, 1, 3] }]),
      )
    })

    it('disables the buttons that lead out of the table', async () => {
      const api = await renderPage({ [ORDER]: () => Response.json([]) })
      const isDisabled = (name: string) =>
        getButton(name).getAttribute('aria-disabled')

      expect(isDisabled('Move Кераміка up')).toBe('true')
      expect(isDisabled('Move Кераміка down')).toBe('false')
      expect(isDisabled('Move Прикраси up')).toBe('false')
      expect(isDisabled('Move Прикраси down')).toBe('true')

      fireEvent.click(getButton('Move Кераміка up'))
      expect(getNames()).toEqual(['Кераміка', 'Текстиль', 'Прикраси'])

      // The button keeps the focus when it becomes disabled.
      fireEvent.click(getButton('Move Текстиль up'))
      expect(isDisabled('Move Текстиль up')).toBe('true')
      expect(getButton('Move Текстиль up')).toHaveFocus()
      await waitFor(() => expect(api.sentTo(ORDER)).toHaveLength(1))
    })

    it('sends quick moves one after another, ending with the last', async () => {
      const first = delayedReply()
      const replies = [first.reply, () => Response.json([])]
      const api = await renderPage({ [ORDER]: () => replies.shift()!() })

      fireEvent.click(getButton('Move Прикраси up'))
      await waitFor(() => expect(api.sentTo(ORDER)).toHaveLength(1))
      fireEvent.click(getButton('Move Прикраси up'))
      fireEvent.click(getButton('Move Прикраси down'))
      fireEvent.click(getButton('Move Прикраси down'))
      expect(api.sentTo(ORDER)).toHaveLength(1)

      first.send(Response.json([]))
      await waitFor(() =>
        expect(api.sentTo(ORDER)).toEqual([
          { ids: [1, 3, 2] },
          { ids: [1, 2, 3] },
        ]),
      )
    })

    it('goes back to the saved order when saving fails', async () => {
      await renderPage({ [ORDER]: failure })

      fireEvent.click(getButton('Move Кераміка down'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't save the new order.",
      )
      await waitFor(() =>
        expect(getNames()).toEqual(['Кераміка', 'Текстиль', 'Прикраси']),
      )
    })
  })

  describe('visibility', () => {
    const PATCH = 'PATCH /api/admin/categories/3'

    it('saves a switch right away', async () => {
      const { reply, send } = delayedReply()
      const api = await renderPage({ [PATCH]: reply })

      fireEvent.click(getSwitch('Прикраси'))
      expect(getSwitch('Прикраси')).toHaveAttribute('aria-checked', 'true')
      expect(getSwitch('Прикраси')).toHaveAttribute('aria-disabled', 'true')
      // A second click while saving does nothing.
      fireEvent.click(getSwitch('Прикраси'))

      send(Response.json({ ...jewellery, is_visible: true }))
      await waitFor(() =>
        expect(getSwitch('Прикраси')).toHaveAttribute('aria-disabled', 'false'),
      )
      expect(getSwitch('Прикраси')).toHaveAttribute('aria-checked', 'true')
      expect(api.sentTo(PATCH)).toEqual([{ is_visible: true }])
    })

    it('switches back when saving fails', async () => {
      await renderPage({ [PATCH]: failure })

      fireEvent.click(getSwitch('Прикраси'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't show Прикраси.",
      )
      expect(getSwitch('Прикраси')).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('panel', () => {
    const PATCH = 'PATCH /api/admin/categories/2'
    const POST = 'POST /api/admin/categories'
    const getField = (name: string) => screen.getByRole('textbox', { name })
    const getPanel = (name: string) => screen.getByRole('region', { name })
    const queryPanel = () => screen.queryByRole('region')
    const type = (name: string, value: string) =>
      fireEvent.change(getField(name), { target: { value } })

    it('edits a category and refreshes the list', async () => {
      const { reply, send } = delayedReply()
      let saved = textiles
      const api = await renderPage({
        [PATCH]: reply,
        [LIST]: () => Response.json([ceramics, saved, jewellery]),
      })

      fireEvent.click(getButton('Edit Текстиль'))
      expect(getPanel('Edit category')).toHaveTextContent(
        'Текстиль · 1 product',
      )
      expect(getField('Name')).toHaveValue('Текстиль')
      expect(getField('Name')).toHaveFocus()
      expect(getField('URL')).toHaveValue('tekstyl')
      expect(getField('URL')).toHaveAccessibleDescription(
        'Changing it breaks old links to this category.',
      )
      expect(screen.getAllByRole('row')[2]).toHaveAttribute(
        'aria-current',
        'true',
      )

      type('Name', 'Тканини')
      fireEvent.click(screen.getByRole('switch', { name: /in the store/ }))
      fireEvent.click(getButton('Save changes'))
      expect(getButton('Saving…')).toBeDisabled()

      saved = { ...textiles, name: 'Тканини', is_visible: false }
      send(Response.json(saved))
      expect(
        await screen.findByRole('button', { name: 'Edit Тканини' }),
      ).toHaveFocus()
      expect(queryPanel()).not.toBeInTheDocument()
      expect(api.sentTo(PATCH)).toEqual([
        { name: 'Тканини', is_visible: false },
      ])
      expect(api.sentTo('GET /api/admin/summary')).toHaveLength(2)
    })

    it('creates a category, leaving the URL to the server', async () => {
      const api = await renderPage({
        [POST]: () => Response.json(jewellery, { status: 201 }),
      })

      fireEvent.click(getButton('New category'))
      expect(getPanel('New category')).toBeInTheDocument()
      expect(getField('URL')).toHaveAccessibleDescription(
        'Filled in from the name. Latin letters, numbers and hyphens only.',
      )
      type('Name', 'Дерево')
      fireEvent.click(getButton('Create category'))

      await waitFor(() => expect(queryPanel()).not.toBeInTheDocument())
      expect(api.sentTo(POST)).toEqual([
        { name: 'Дерево', slug: null, is_visible: false },
      ])
      await waitFor(() => expect(api.sentTo(LIST)).toHaveLength(2))
      expect(getButton('New category')).toHaveFocus()
    })

    it('shows errors under their fields until they are changed', async () => {
      const api = await renderPage({
        [PATCH]: () =>
          Response.json(
            { detail: [{ loc: ['body', 'slug'], msg: 'Already used' }] },
            { status: 422 },
          ),
      })
      fireEvent.click(getButton('Edit Текстиль'))

      type('Name', ' ')
      fireEvent.click(getButton('Save changes'))
      expect(getField('Name')).toHaveAccessibleDescription(
        'Enter a category name',
      )
      expect(api.sentTo(PATCH)).toEqual([])

      type('Name', 'Текстиль')
      expect(getField('Name')).toBeValid()
      type('URL', 'keramika')
      fireEvent.click(getButton('Save changes'))
      await waitFor(() => expect(getField('URL')).toBeInvalid())
      expect(getField('URL')).toHaveAccessibleDescription(/^Already used/)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(getButton('Save changes')).toBeEnabled()

      type('URL', 'tkanyny')
      expect(getField('URL')).toBeValid()
    })

    it('keeps the panel open when saving fails', async () => {
      await renderPage({ [PATCH]: failure })
      fireEvent.click(getButton('Edit Текстиль'))
      type('Name', 'Тканини')
      fireEvent.click(getButton('Save changes'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Couldn't save the category.",
      )
      expect(getField('Name')).toHaveValue('Тканини')
    })

    it('starts over for another category and closes on Cancel', async () => {
      await renderPage()
      fireEvent.click(getButton('Edit Текстиль'))
      type('Name', 'Тканини')
      fireEvent.click(getButton('Edit Кераміка'))
      expect(getField('Name')).toHaveValue('Кераміка')

      fireEvent.click(getButton('Cancel'))
      expect(queryPanel()).not.toBeInTheDocument()
      expect(getButton('Edit Кераміка')).toHaveFocus()
    })
  })

  describe('deleting', () => {
    const DELETE = 'DELETE /api/admin/categories/3'
    const openDialog = async () => {
      fireEvent.click(getButton('Delete Прикраси'))
      return screen.findByRole('dialog', { name: 'Delete this category?' })
    }
    const confirm = () => fireEvent.click(getButton('Delete category'))
    const getRow = (name: string) =>
      screen
        .getByRole('switch', { name: `Visible in store: ${name}` })
        .closest('tr')

    it('deletes an empty category after a confirmation', async () => {
      let list = [ceramics, textiles, jewellery]
      const api = await renderPage({
        [LIST]: () => Response.json(list),
        [DELETE]: () => new Response(null, { status: 204 }),
      })
      fireEvent.click(getButton('Edit Прикраси'))

      const dialog = await openDialog()
      expect(dialog).toHaveTextContent('Прикраси and its image will be deleted')
      list = [ceramics, textiles]
      confirm()

      await waitFor(() => expect(getNames()).toEqual(['Кераміка', 'Текстиль']))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      // Its panel is gone too, and hasn't turned into one for a new category.
      expect(screen.queryByRole('region')).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
      expect(api.sentTo(DELETE)).toHaveLength(1)
      expect(api.sentTo('GET /api/admin/summary')).toHaveLength(2)
    })

    it('explains why a category with products stays', async () => {
      await renderPage()
      fireEvent.click(getButton('Delete Кераміка'))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent(
        "Can't delete Кераміка: it still has 24 products. Move them to another category or delete them first.",
      )
      expect(
        within(alert).getByRole('link', { name: 'Show products in Кераміка' }),
      ).toHaveAttribute('href', '/admin/products?category=1')
      expect(getRow('Кераміка')).toHaveClass('bg-danger-tint')
      expect(getRow('Текстиль')).not.toHaveClass('bg-danger-tint')

      fireEvent.click(getButton('Delete Текстиль'))
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Can't delete Текстиль: it still has 1 product. Move it to another category or delete it first.",
      )

      // The next delete that is possible clears the message.
      await openDialog()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('treats a 409 of the server the same way', async () => {
      let list = [ceramics, textiles, jewellery]
      await renderPage({
        [LIST]: () => Response.json(list),
        [DELETE]: () =>
          Response.json(
            { detail: 'Category still has products', product_count: 30 },
            { status: 409 },
          ),
      })
      await openDialog()
      list = [ceramics, textiles, { ...jewellery, product_count: 30 }]
      confirm()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Can't delete Прикраси: it still has 30 products.",
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(getRow('Прикраси')).toHaveClass('bg-danger-tint')
      expect(
        await screen.findByRole('link', { name: '30 products' }),
      ).toBeInTheDocument()
    })

    it('keeps the dialog open when deleting fails', async () => {
      await renderPage({ [DELETE]: failure })
      const dialog = await openDialog()
      confirm()

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        "Couldn't delete the category.",
      )
    })
  })

  describe('image', () => {
    const PUT = 'PUT /api/admin/categories/2/image'
    const getInput = () => screen.getByLabelText('Image file')
    const choose = (name: string, type = 'image/jpeg') => {
      const file = new File(['x'], name, { type })
      fireEvent.change(getInput(), { target: { files: [file] } })
      return file
    }
    const getImages = () =>
      [...document.querySelectorAll('img')].map((image) =>
        image.getAttribute('src'),
      )

    it('uploads a chosen file and updates the preview', async () => {
      const { reply, send } = delayedReply()
      const api = await renderPage({ [PUT]: reply })
      fireEvent.click(getButton('Edit Текстиль'))
      fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
        target: { value: 'Тканини' },
      })
      expect(getImages()).toEqual([])

      const openFiles = vi.spyOn(HTMLInputElement.prototype, 'click')
      fireEvent.click(getButton('Add image'))
      expect(openFiles).toHaveBeenCalledTimes(1)
      const file = choose('a.jpg')
      expect(getButton('Uploading…')).toHaveAttribute('aria-disabled', 'true')
      fireEvent.click(getButton('Uploading…'))
      expect(openFiles).toHaveBeenCalledTimes(1)
      openFiles.mockRestore()

      const [body] = api.sentTo(PUT) as FormData[]
      expect(body.get('file')).toEqual(file)

      const url = '/api/media/categories/2/a.jpg'
      send(Response.json({ ...textiles, image_url: url }))
      expect(
        await screen.findByRole('button', { name: 'Replace image' }),
      ).toBeInTheDocument()
      // In the row and in the panel, where unsaved changes are kept.
      expect(getImages()).toEqual([url, url])
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
        'Тканини',
      )
    })

    it('shows errors under the block', async () => {
      const api = await renderPage({
        [PUT]: () =>
          Response.json(
            {
              detail: [
                {
                  loc: ['body', 'file'],
                  msg: 'a.jpg: not a JPG or PNG image',
                },
              ],
            },
            { status: 422 },
          ),
      })
      fireEvent.click(getButton('Edit Текстиль'))
      const getBlock = () =>
        within(screen.getByRole('group', { name: 'Image on the home page' }))

      choose('notes.txt', 'text/plain')
      expect(getBlock().getByRole('alert')).toHaveTextContent(
        'notes.txt: not a JPG or PNG image',
      )
      expect(api.sentTo(PUT)).toEqual([])

      choose('a.jpg')
      await waitFor(() =>
        expect(getBlock().getByRole('alert')).toHaveTextContent(
          'a.jpg: not a JPG or PNG image',
        ),
      )
      expect(getButton('Add image')).toBeInTheDocument()
    })

    it('waits until a new category is saved', async () => {
      await renderPage()
      fireEvent.click(getButton('New category'))

      expect(
        screen.getByText('Save the category first, then add an image.'),
      ).toBeInTheDocument()
      expect(screen.queryByLabelText('Image file')).not.toBeInTheDocument()
    })
  })
})
