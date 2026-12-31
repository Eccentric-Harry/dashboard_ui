const at = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** "14 Feb" */
export const dayMonth = (iso: string) => at(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
/** "Thursday" */
export const weekday = (iso: string) => at(iso).toLocaleDateString('en-GB', { weekday: 'long' })
/** "Sun 14 Feb 2027" */
export const fullDay = (iso: string) =>
  at(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '')

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function countdown(days: number): string {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return days < 21 ? `${days} days` : `${Math.floor(days / 7)} weeks`
}
