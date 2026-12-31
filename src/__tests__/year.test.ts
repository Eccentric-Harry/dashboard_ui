import { describe, expect, it } from 'vitest'
import { evidenceDays, evidenceLog, pillarEvidence, weekOf } from '@/lib/year'
import { planningYear, resolveGuestYear } from '@/mocks/guest-year'
import type { YearMoment, YearState } from '@/types/year'

const TODAY = '2027-01-06' // a Wednesday
const race = (over: Partial<YearState['races'][number]>): YearState['races'][number] => ({ name: 'Race', date: '2027-02-14', status: 'PLANNED', ...over })
const promise = (over: Partial<YearState['promises'][number]> = {}): YearState['promises'][number] => ({ focus: 'strength', action: 'lift', small: 'one set', kept: null, ...over })
const moment = (over: Partial<YearMoment>): YearMoment => ({ id: 'm', kind: 'HELLO', pillar: 'people', date: TODAY, text: null, person: null, ...over })
const state = (over: Partial<YearState> = {}): YearState => ({
  year: 2027, plan: null, races: [], moments: [], promises: [], signals: {}, kit: { practised: null }, ...over,
})

describe('the year', () => {
  it('plans next year from mid-December', () => {
    expect(planningYear('2026-12-14')).toBe(2026)
    expect(planningYear('2026-12-15')).toBe(2027)
  })
  it('runs weeks Monday to Sunday, across a new year', () => {
    expect(weekOf('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect(weekOf('2027-01-03')[0]).toBe('2026-12-28')
  })
})

describe('evidence', () => {
  it('lists what’s behind the dots, and only own lines can be removed', () => {
    const log = evidenceLog(state({
      signals: { health: ['2027-01-04', '2027-01-05'] }, promises: [promise({ kept: { '2027-01-05': 'SMALL' } })],
      moments: [moment({ id: 'm1', kind: 'EVIDENCE', pillar: 'health', text: 'Took the stairs' }), moment({ pillar: 'health', date: '2026-11-01' })],
    }), 'health', TODAY)
    expect(log).toEqual([
      { date: TODAY, text: 'Took the stairs', momentId: 'm1' },
      { date: '2027-01-05', text: 'one set', momentId: null },
      { date: '2027-01-04', text: null, momentId: null },
    ])
  })
  it('counts a day once however many things happened on it', () => {
    const e = pillarEvidence(
      state({ signals: { health: ['2027-01-04', '2027-01-05'] }, moments: [moment({ kind: 'EVIDENCE', pillar: 'health', date: '2027-01-05' })] }),
      'health', TODAY,
    )
    expect(e.thisWeek).toBe(2)
    expect(e.last28).toBe(2)
    expect(e.week[3].ahead).toBe(true)
  })
  it('counts a finished race for health and the story, but not a planned one', () => {
    const s = state({ races: [race({ status: 'FINISHED', date: '2027-01-03' }), race({ date: TODAY })] })
    expect(pillarEvidence(s, 'health', TODAY).last28).toBe(1)
    expect(pillarEvidence(s, 'story', TODAY).last28).toBe(1)
  })
  it('keeps the days older logs left behind', () => {
    const s = state({ moments: [moment({ person: 'Maya' })], kit: { practised: ['2027-01-04'] }, signals: { story: [TODAY] } })
    expect(evidenceLog(s, 'people', TODAY)).toEqual([{ date: TODAY, text: 'A small hello, Maya', momentId: 'm' }])
    expect([...evidenceDays(s, 'story')].sort()).toEqual(['2027-01-04', TODAY])
  })
})

describe('guest API', () => {
  const call = (path: string, method = 'GET', body?: unknown) =>
    resolveGuestYear(new URL(`http://x/api/v1/year${path}`), method, body === undefined ? undefined : JSON.stringify(body))
  const read = () => (call('')!.body as { data: YearState }).data
  it('leaves other routes alone', () => {
    expect(resolveGuestYear(new URL('http://x/api/v1/yearly'), 'GET')).toBeNull()
  })
  it('keeps the words, and falls back to the default for an empty one', () => {
    const seasons = [{ quarter: 1, lead: 'run', keep: ['calm'] }]
    call('/plan', 'PUT', { statements: { health: 'I run', calm: ' ' }, seasons })
    expect(read().plan).toMatchObject({ statements: { health: 'I run' }, seasons })
  })
  it('adds and takes back a line of evidence', () => {
    expect(call('/moments', 'POST', { kind: 'EVIDENCE', pillar: 'calm', date: TODAY, text: ' ' })?.status).toBe(400)
    const { id } = (call('/moments', 'POST', { kind: 'EVIDENCE', pillar: 'calm', date: TODAY, text: 'Sat still' })!.body as { data: YearMoment }).data
    expect(read().moments.some((m) => m.id === id)).toBe(true)
    call(`/moments/${id}`, 'DELETE')
    expect(read().moments.some((m) => m.id === id)).toBe(false)
  })
})
