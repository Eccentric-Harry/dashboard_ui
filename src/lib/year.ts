// /year's maths — pure, and pinned by __tests__/year.test.ts. Everything here counts what
// happened; nothing scores, ranks or breaks. A day with nothing on it is unknown, not missed.
// Sources for the rules: design/YEAR_PLAN.md.

import type { FocusKey, PillarKey, YearState } from '@/types/year'

// ── Dates (local 'YYYY-MM-DD' strings, compared as text) ────────────────

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const addDays = (iso: string, days: number): string => new Date(utc(iso) + days * 86_400_000).toISOString().slice(0, 10)

/** Monday to Sunday of the week holding `iso`. */
export function weekOf(iso: string): string[] {
  const monday = addDays(iso, -((new Date(utc(iso)).getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

// ── Evidence ────────────────────────────────────────────────────────────

/** Which pillar a week's promise counted for. */
const PILLAR_OF: Record<FocusKey, PillarKey> = {
  run: 'health', strength: 'health', food: 'food', calm: 'calm', hello: 'people', english: 'story', spanish: 'story',
}

/** Every day there is something to show for a pillar, whoever recorded it. */
export function evidenceDays(state: YearState, pillar: PillarKey): Set<string> {
  const days = new Set(state.signals[pillar] ?? [])
  for (const m of state.moments) if (m.pillar === pillar) days.add(m.date)
  for (const p of state.promises) if (PILLAR_OF[p.focus] === pillar) for (const day of Object.keys(p.kept ?? {})) days.add(day)
  if (pillar === 'story') for (const day of state.kit.practised ?? []) days.add(day)
  if (pillar === 'story' || pillar === 'health') {
    for (const race of state.races) if (race.status === 'FINISHED') days.add(race.date)
  }
  return days
}

export interface PillarEvidence {
  week: { date: string; on: boolean; ahead: boolean }[]
  thisWeek: number
  /** Days in the last four weeks, today included. */
  last28: number
}

export function pillarEvidence(state: YearState, pillar: PillarKey, today: string): PillarEvidence {
  const days = evidenceDays(state, pillar)
  const week = weekOf(today).map((date) => ({ date, on: days.has(date), ahead: date > today }))
  const from = addDays(today, -27)
  return {
    week,
    thisWeek: week.filter((d) => d.on).length,
    last28: [...days].filter((d) => d >= from && d <= today).length,
  }
}

export interface EvidenceEntry {
  date: string
  /** What happened, or null for a day another page recorded. */
  text: string | null
  /** Set when it was added on /year and can be taken back. */
  momentId: string | null
}

/** What's behind a pillar's dots over the last four weeks, newest first. */
export function evidenceLog(state: YearState, pillar: PillarKey, today: string): EvidenceEntry[] {
  const from = addDays(today, -27)
  const own: EvidenceEntry[] = []
  for (const m of state.moments) {
    if (m.pillar !== pillar) continue
    const text = m.kind === 'HELLO' ? m.person ? `A small hello, ${m.person}` : 'A small hello' : m.text
    own.push({ date: m.date, text, momentId: m.id })
  }
  for (const p of state.promises) {
    if (PILLAR_OF[p.focus] !== pillar) continue
    for (const [date, size] of Object.entries(p.kept ?? {})) own.push({ date, text: size === 'SMALL' ? p.small : p.action, momentId: null })
  }
  if (pillar === 'health' || pillar === 'story') {
    for (const r of state.races) if (r.status === 'FINISHED') own.push({ date: r.date, text: r.name, momentId: null })
  }
  const told = new Set(own.map((e) => e.date))
  const seen = [...evidenceDays(state, pillar)].filter((d) => !told.has(d)).map((date) => ({ date, text: null, momentId: null }))
  return [...own, ...seen].filter((e) => e.date >= from && e.date <= today).sort((a, b) => b.date.localeCompare(a.date))
}
