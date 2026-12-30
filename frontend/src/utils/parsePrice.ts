/**
 * Turns "550,10" or "550.10" into "550.10", the form used in URLs.
 * Returns null for anything that isn't a price.
 */
export function parsePrice(text: string): string | null {
  const trimmed = text.trim()
  return /^\d+([.,]\d+)?$/.test(trimmed) ? trimmed.replace(',', '.') : null
}
