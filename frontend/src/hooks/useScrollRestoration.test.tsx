import { act, fireEvent, render } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollRestoration } from './useScrollRestoration'

let growPage: () => void

class FakeResizeObserver {
  constructor(callback: () => void) {
    growPage = callback
  }
  observe() {}
  disconnect() {
    growPage = () => {}
  }
}

function Layout() {
  useScrollRestoration()
  return <Outlet />
}

// Positions outlive a test, so each test starts at its own address.
let visitCount = 0

function renderApp() {
  visitCount += 1
  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          { path: '/products', element: null },
          { path: '/products/:slug', element: null },
        ],
      },
    ],
    { initialEntries: [`/products?visit=${visitCount}`] },
  )
  render(<RouterProvider router={router} />)
  return router
}

function scrollByHand(y: number) {
  vi.stubGlobal('scrollY', y)
  fireEvent.scroll(window)
}

const scrollTo = vi.mocked(window.scrollTo)

beforeEach(() => {
  growPage = () => {}
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  scrollTo.mockReset()
  scrollTo.mockImplementation(((_: number, y: number) => {
    vi.stubGlobal('scrollY', y)
  }) as typeof window.scrollTo)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useScrollRestoration', () => {
  it('opens a new page at the top', async () => {
    const router = renderApp()
    scrollByHand(600)

    await act(() => router.navigate('/products/jug'))

    expect(scrollTo.mock.calls).toEqual([[0, 0]])
  })

  it('does not scroll when only the query changes', async () => {
    const router = renderApp()
    scrollByHand(600)

    await act(() => router.navigate('/products?in_stock=true'))

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('goes back to the old position, again as the page grows', async () => {
    const router = renderApp()
    scrollByHand(600)
    await act(() => router.navigate('/products/jug'))
    scrollTo.mockClear()

    await act(() => router.navigate(-1))
    expect(scrollTo.mock.calls).toEqual([[0, 600]])

    // The page was too short, so the browser stopped early.
    scrollByHand(200)
    growPage()
    expect(scrollTo.mock.calls).toEqual([
      [0, 600],
      [0, 600],
    ])
  })

  it('stops restoring once the shopper scrolls', async () => {
    const router = renderApp()
    scrollByHand(600)
    await act(() => router.navigate('/products/jug'))
    await act(() => router.navigate(-1))
    scrollTo.mockClear()

    fireEvent.wheel(window)
    scrollByHand(150)
    growPage()
    expect(scrollTo).not.toHaveBeenCalled()

    // The new position counts from now on.
    await act(() => router.navigate('/products/jug'))
    await act(() => router.navigate(-1))
    expect(scrollTo).toHaveBeenLastCalledWith(0, 150)
  })
})
