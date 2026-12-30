export function formatPrice(value: number): string {
  const [whole, fraction] = value.toFixed(2).split('.')

  return `${groupThousands(whole)}${fraction === '00' ? '' : `,${fraction}`} ₴`
}

/** Rounds outwards to whole hryvnias, so every price fits in the range. */
export function formatPriceRange(
  min: number,
  max: number,
  separator = '–',
): string {
  return `${groupThousands(String(Math.floor(min)))}${separator}${formatPrice(Math.ceil(max))}`
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
