import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

export function SearchForm() {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  // The box shows what the results page is about, and is empty elsewhere.
  const applied =
    pathname === '/search' ? (searchParams.get('q') ?? '').trim() : ''
  const [text, setText] = useState(applied)
  const [previous, setPrevious] = useState(applied)
  if (previous !== applied) {
    setPrevious(applied)
    setText(applied)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const query = text.trim()
    if (query !== '') {
      navigate(`/search?${new URLSearchParams({ q: query })}`)
    }
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex max-w-2xl min-w-0 flex-1"
    >
      <label htmlFor="store-search" className="sr-only">
        Search products
      </label>
      <input
        id="store-search"
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        placeholder="Search products"
        maxLength={200}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="h-11 w-full min-w-0 rounded-l-control border border-r-0 border-border bg-surface px-4 text-body text-ink placeholder:text-muted focus-visible:z-10"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-11 w-12 shrink-0 cursor-pointer items-center justify-center rounded-r-control bg-primary text-primary-contrast transition-colors hover:bg-primary-hover focus-visible:z-10"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="h-5 w-5"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M16 16l4 4" />
        </svg>
      </button>
    </form>
  )
}
