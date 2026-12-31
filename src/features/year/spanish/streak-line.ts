import type { DuolingoStats } from '@/types/connections'

/** "days of practice, since January 2024" */
export function streakLine({ streak, streakSince }: DuolingoStats): string {
  const days = streak === 1 ? 'day of practice' : 'days of practice'
  if (!streakSince) return days
  return `${days}, since ${new Date(`${streakSince}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
}
