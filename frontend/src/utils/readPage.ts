/** Reads the page number from the URL. Anything that isn't one means page 1. */
export function readPage(searchParams: URLSearchParams): number {
  const value = searchParams.get('page') ?? ''
  return /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1
}
