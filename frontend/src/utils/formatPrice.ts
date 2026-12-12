export function formatPrice(value: number): string {
  const [whole, fraction] = value.toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

  return `${grouped}${fraction === '00' ? '' : `,${fraction}`} ₴`
}
