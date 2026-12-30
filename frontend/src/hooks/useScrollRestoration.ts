import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const STORAGE_KEY = 'scroll-positions'
const RESTORE_TIMEOUT_MS = 5000
const USER_INPUT_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown']

/** The last scroll position of every history entry in this tab. */
const positions = new Map<string, number>(readSavedPositions())

function readSavedPositions(): [string, number][] {
  let saved: [string, number][]
  try {
    saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }

  // The first page of a visit always has the key "default". Only a reload or
  // the Back button may return to its position. A new visit to the same
  // address in the same tab opens at the top.
  const [visit] = performance.getEntriesByType(
    'navigation',
  ) as PerformanceNavigationTiming[]
  if (visit?.type === 'reload' || visit?.type === 'back_forward') {
    return saved
  }
  const { pathname, search, hash } = window.location
  const firstEntry = `default ${pathname}${search}${hash}`
  return saved.filter(([entry]) => entry !== firstEntry)
}

function savePositions() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...positions]))
  } catch {
    // Storage can be blocked or full. Then only a reload loses the positions.
  }
}

/**
 * Opens new pages at the top, and returns to the old position with the Back
 * and Forward buttons. The browser can't do the latter on its own: it scrolls
 * straight away, while the page is still loading and too short.
 */
export function useScrollRestoration() {
  const { key, pathname, search, hash } = useLocation()
  const navigationType = useNavigationType()
  const entry = `${key} ${pathname}${search}${hash}`
  const previous = useRef({ entry: '', pathname: '' })

  useEffect(() => {
    window.history.scrollRestoration = 'manual'
    window.addEventListener('pagehide', savePositions)
    return () => window.removeEventListener('pagehide', savePositions)
  }, [])

  useLayoutEffect(() => {
    const isSameEntry = previous.current.entry === entry
    const isSamePath = previous.current.pathname === pathname
    previous.current = { entry, pathname }

    // The router reports a click on a link like "#new-arrivals" as "POP" too.
    // The browser handles those. (In development, Strict Mode runs this effect
    // twice for the same entry.)
    const isAnchorClick = hash !== '' && isSamePath && !isSameEntry
    const target =
      navigationType === 'POP' && !isAnchorClick
        ? positions.get(entry)
        : undefined

    const record = () => positions.set(entry, window.scrollY)
    const startRecording = () => {
      record()
      window.addEventListener('scroll', record, { passive: true })
    }
    const stopRecording = () => window.removeEventListener('scroll', record)

    if (target === undefined) {
      // Filters, sorting and pagination change only the query, and the listing
      // decides itself where to scroll.
      if (navigationType === 'PUSH' && !isSamePath) {
        window.scrollTo(0, 0)
      }
      startRecording()
      return stopRecording
    }

    // Scrolls again each time the page grows, until its content has loaded or
    // the shopper takes over.
    const restore = () => window.scrollTo(0, target)
    restore()
    const observer = new ResizeObserver(restore)
    observer.observe(document.body)

    const stopRestoring = () => {
      observer.disconnect()
      window.clearTimeout(timeout)
      for (const name of USER_INPUT_EVENTS) {
        window.removeEventListener(name, finish)
      }
    }
    const finish = () => {
      stopRestoring()
      startRecording()
    }
    const timeout = window.setTimeout(finish, RESTORE_TIMEOUT_MS)
    for (const name of USER_INPUT_EVENTS) {
      window.addEventListener(name, finish, { passive: true })
    }

    return () => {
      stopRestoring()
      stopRecording()
    }
  }, [entry, pathname, hash, navigationType])
}
