import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { delayedReply, stubAdminApi } from '../test/adminApi'
import { ProductPhotos } from './ProductPhotos'

const URL = '/api/admin/products/42/photos'
const POST = `POST ${URL}`
const ORDER = `PUT ${URL}/order`

const makePhotos = (...ids: number[]) =>
  ids.map((id, index) => ({
    id,
    url: `/api/media/${id}.jpg`,
    position: index + 1,
  }))

const makeFile = (name: string, type = 'image/jpeg', size = 10) => {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

function renderPhotos(
  ids: number[],
  replies: Parameters<typeof stubAdminApi>[0] = {},
) {
  function Page() {
    const [photos, setPhotos] = useState(makePhotos(...ids))
    return <ProductPhotos productId={42} photos={photos} onChange={setPhotos} />
  }
  const api = stubAdminApi(replies)
  render(<Page />)
  return api
}

const getIds = () =>
  screen
    .queryAllByRole('img')
    .map((image) => Number(image.getAttribute('src')?.match(/\d+/)?.[0]))
const getButton = (name: string) => screen.getByRole('button', { name })
const queryInput = () => screen.queryByLabelText<HTMLInputElement>('Add photos')
const choose = (...files: File[]) =>
  fireEvent.change(queryInput()!, { target: { files } })
const failure = () => Response.json({}, { status: 500 })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ProductPhotos', () => {
  it('marks the first photo as the main one', () => {
    renderPhotos([5, 6])

    const [first, second] = screen.getAllByRole('listitem')
    expect(first).toHaveTextContent('Main')
    expect(second).not.toHaveTextContent('Main')
  })

  it('uploads several files at once', async () => {
    const { reply, send } = delayedReply()
    const api = renderPhotos([5], { [POST]: reply })
    const files = [makeFile('a.jpg'), makeFile('b.png', 'image/png')]

    choose(...files)
    expect(screen.getByRole('status')).toHaveTextContent('Uploading…')
    expect(queryInput()).toBeDisabled()
    const [body] = api.sentTo(POST) as FormData[]
    expect(body.getAll('files')).toEqual(files)

    send(Response.json(makePhotos(5, 6, 7), { status: 201 }))
    await waitFor(() => expect(getIds()).toEqual([5, 6, 7]))
    expect(queryInput()).toBeEnabled()
    expect(screen.getByRole('status')).toHaveTextContent('Add photos')
  })

  it('checks the files before uploading', () => {
    const api = renderPhotos([1, 2, 3, 4, 5, 6])

    choose(
      makeFile('notes.txt', 'text/plain'),
      makeFile('huge.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1),
      makeFile('good.jpg', 'image/jpeg', 5 * 1024 * 1024),
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('notes.txt: not a JPG or PNG image')
    expect(alert).toHaveTextContent('huge.jpg: larger than 5 MB')
    expect(alert).toHaveTextContent(
      'A product can have at most 8 photos. You can add 2 more.',
    )
    expect(alert).not.toHaveTextContent('good.jpg')
    expect(api.sentTo(POST)).toEqual([])
  })

  it('hides "Add photos" once there are 8', () => {
    renderPhotos([1, 2, 3, 4, 5, 6, 7, 8])
    expect(queryInput()).not.toBeInTheDocument()
  })

  it('shows what the server says about the files', async () => {
    renderPhotos([], {
      [POST]: () =>
        Response.json(
          {
            detail: ['a.jpg', 'b.jpg'].map((name) => ({
              loc: ['body', 'files'],
              msg: `${name}: not a JPG or PNG image`,
            })),
          },
          { status: 422 },
        ),
    })
    choose(makeFile('a.jpg'), makeFile('b.jpg'))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('a.jpg: not a JPG or PNG image')
    expect(alert).toHaveTextContent('b.jpg: not a JPG or PNG image')
  })

  it('moves a photo and keeps the focus on the button', async () => {
    const api = renderPhotos([5, 6, 7], {
      [ORDER]: () => Response.json(makePhotos(6, 5, 7)),
    })
    const isDisabled = (name: string) =>
      getButton(name).getAttribute('aria-disabled')
    expect(isDisabled('Move photo 1 left')).toBe('true')
    expect(isDisabled('Move photo 3 right')).toBe('true')

    fireEvent.click(getButton('Move photo 2 left'))

    expect(getIds()).toEqual([6, 5, 7])
    expect(getButton('Move photo 1 left')).toHaveFocus()
    await waitFor(() => expect(isDisabled('Move photo 2 left')).toBe('false'))
    expect(api.sentTo(ORDER)).toEqual([{ ids: [6, 5, 7] }])
  })

  it('goes back to the saved order when saving fails', async () => {
    renderPhotos([5, 6], { [ORDER]: failure })
    fireEvent.click(getButton('Move photo 1 right'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save the new order.",
    )
    expect(getIds()).toEqual([5, 6])
  })

  it('removes a photo without asking', async () => {
    const api = renderPhotos([5, 6], {
      [`DELETE ${URL}/5`]: () => new Response(null, { status: 204 }),
      [`DELETE ${URL}/6`]: failure,
    })

    fireEvent.click(getButton('Remove photo 1'))
    await waitFor(() => expect(getIds()).toEqual([6]))
    expect(getButton('Remove photo 1')).toHaveFocus()
    expect(api.sentTo(`DELETE ${URL}/5`)).toHaveLength(1)

    await waitFor(() =>
      expect(getButton('Remove photo 1')).toHaveAttribute(
        'aria-disabled',
        'false',
      ),
    )
    fireEvent.click(getButton('Remove photo 1'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't remove the photo.",
    )
    expect(getIds()).toEqual([6])
  })
})
