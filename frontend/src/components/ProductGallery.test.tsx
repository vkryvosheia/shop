import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductGallery } from './ProductGallery'

function renderGallery(count: number) {
  const photos = Array.from({ length: count }, (_, index) => ({
    id: index + 10,
    url: `/api/media/${index + 1}.jpg`,
    position: index + 1,
  }))
  render(<ProductGallery name="Ваза" photos={photos} isFaded={false} />)
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))

/** Checks the large photo, the counter and the marked thumbnail together. */
function expectPhoto(number: number, count: number) {
  expect(
    screen.getByRole('img', { name: `Ваза, photo ${number} of ${count}` }),
  ).toHaveAttribute('src', `/api/media/${number}.jpg`)
  expect(screen.getByText(`${number} / ${count}`)).toBeInTheDocument()
  const current = screen
    .getAllByRole('button', { name: /^Show photo/ })
    .filter((button) => button.getAttribute('aria-current') === 'true')
  expect(current).toHaveLength(1)
  expect(current[0]).toHaveAccessibleName(`Show photo ${number}`)
  expect(current[0]).toHaveClass('border-primary')
}

describe('ProductGallery', () => {
  it('goes to the next and the previous photo', () => {
    renderGallery(4)
    expectPhoto(1, 4)

    click('Next photo')
    expectPhoto(2, 4)
    click('Next photo')
    expectPhoto(3, 4)
    click('Previous photo')
    expectPhoto(2, 4)
  })

  it('goes round at both ends', () => {
    renderGallery(4)

    click('Previous photo')
    expectPhoto(4, 4)
    click('Next photo')
    expectPhoto(1, 4)
  })

  it('shows the photo of the clicked thumbnail', () => {
    renderGallery(4)

    click('Show photo 3')
    expectPhoto(3, 4)
  })

  it('has no controls for a single photo', () => {
    renderGallery(1)

    expect(
      screen.getByRole('img', { name: 'Ваза, photo 1 of 1' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText('1 / 1')).not.toBeInTheDocument()
  })

  it('shows a placeholder without photos', () => {
    renderGallery(0)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
