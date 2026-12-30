import { describe, expect, it } from 'vitest'
import {
  formatFinish, helloGap, longRunGuide, nextStep, openFollowUps, parseFinish, pillarEvidence, racePath, raceWall, seasonOf, spanishDay, weekOf,
} from '@/lib/year'
import { planningYear, resolveGuestYear, reviewCard } from '@/mocks/guest-year'
import type { Race, YearMoment, YearState } from '@/types/year'
import { FOCUSES, HELLO_STEPS, SPANISH_DECK, STORY_QUESTIONS, SUGGESTED_SEASONS } from '@/features/year/year-content'

const TODAY = '2027-01-06' // a Wednesday
const race = (over: Partial<Race>): Race => ({
  id: 'r', name: 'Race', date: '2027-02-14', distanceKm: 10, city: null, url: null, bib: null,
  status: 'PLANNED', finishSeconds: null, memory: null, ...over,
})
const moment = (over: Partial<YearMoment>): YearMoment => ({
  id: 'm', kind: 'HELLO', pillar: 'people', date: TODAY, text: null, step: null, person: null,
  expected: null, actual: null, followUp: null, followedUp: false, ...over,
})
const state = (over: Partial<YearState> = {}): YearState => ({
  year: 2027, plan: null, races: [], moments: [], runs: [], signals: {}, program: null,
  kit: { stories: null, cards: null, custom: null, practised: null }, ...over,
})

describe('the year', () => {
  it('shows the first season before the year starts, and the last after it ends', () => {
    expect(seasonOf('2026-12-30', 2027)).toBe(1)
    expect(seasonOf('2027-03-31', 2027)).toBe(1)
    expect(seasonOf('2027-04-01', 2027)).toBe(2)
    expect(seasonOf('2028-01-01', 2027)).toBe(4)
  })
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
    const s = state({ races: [race({ status: 'FINISHED', date: '2027-01-03' }), race({ id: 'b', date: TODAY })] })
    expect(pillarEvidence(s, 'health', TODAY).last28).toBe(1)
    expect(pillarEvidence(s, 'story', TODAY).last28).toBe(1)
  })
})

describe('running', () => {
  it('never suggests more than 10% over the last 30 days’ longest', () => {
    const guide = longRunGuide([{ date: '2027-01-02', km: 8.3 }, { date: '2026-11-01', km: 15 }], TODAY)
    expect(guide).toEqual({ longest: 8.3, next: 9.1 })
  })
  it('starts at 2 km, and steps by half a kilometre while runs are short', () => {
    expect(longRunGuide([], TODAY)).toEqual({ longest: null, next: 2 })
    expect(longRunGuide([{ date: TODAY, km: 3 }], TODAY).next).toBe(3.5)
  })
  it('says honestly whether there is time', () => {
    const runs = [{ date: '2027-01-02', km: 5 }]
    expect(racePath(race({ distanceKm: 5 }), runs, TODAY).verdict).toBe('ready')
    expect(racePath(race({ date: '2027-03-21' }), runs, TODAY).verdict).toBe('on-path')
    expect(racePath(race({ date: '2027-01-24', distanceKm: 21.1 }), runs, TODAY).verdict).toBe('stretch')
  })
  it('sorts the wall: next, waiting, medals, bests and empty hooks', () => {
    const wall = raceWall([
      race({ id: 'later', date: '2027-08-28', distanceKm: 21.1 }),
      race({ id: 'next' }),
      race({ id: 'waiting', date: '2027-01-03' }),
      race({ id: 'slow', status: 'FINISHED', date: '2026-10-01', distanceKm: 5, finishSeconds: 1935 }),
      race({ id: 'fast', status: 'FINISHED', date: '2026-12-01', distanceKm: 5, finishSeconds: 1842 }),
      race({ id: 'only', status: 'FINISHED', date: '2026-12-10', distanceKm: 10, finishSeconds: 4000 }),
      race({ id: 'skipped', status: 'SKIPPED', date: '2026-12-20' }),
    ], TODAY)
    expect(wall.next?.id).toBe('next')
    expect(wall.waiting.map((r) => r.id)).toEqual(['waiting'])
    expect(wall.finished.map((r) => r.id)).toEqual(['only', 'fast', 'slow'])
    expect([...wall.bests]).toEqual(['fast'])
    expect(wall.open).toEqual(['Half', 'Marathon'])
    expect(wall.raceKm).toBe(20)
  })
  it('reads and writes finish times', () => {
    expect(parseFinish('1:10:15')).toBe(4215)
    expect(parseFinish('32:15')).toBe(1935)
    expect(parseFinish('1:75:00')).toBeNull()
    expect(parseFinish('fast')).toBeNull()
    expect(formatFinish(4215)).toBe('1:10:15')
    expect(formatFinish(1935)).toBe('32:15')
  })
})

describe('hellos', () => {
  it('compares guesses only with hellos that had one', () => {
    const gap = helloGap([moment({ expected: 2, actual: 4 }), moment({ expected: 3, actual: 2 }), moment({ actual: 5 })])
    expect(gap).toEqual({ hellos: 3, guessed: 2, expected: 2.5, actual: 3, asGoodOrBetter: 1 })
  })
  it('offers what hasn’t been tried, then what was tried longest ago', () => {
    const steps = [{ key: 'a' }, { key: 'b' }]
    expect(nextStep(steps, [moment({ step: 'a' })]).key).toBe('b')
    expect(nextStep(steps, [moment({ step: 'a', date: '2027-01-05' }), moment({ step: 'b', date: '2027-01-02' })]).key).toBe('b')
  })
  it('drops a question once asked', () => {
    expect(openFollowUps([moment({ id: '1', followUp: 'x' }), moment({ id: '2', followUp: 'y', followedUp: true })]).map((m) => m.id)).toEqual(['1'])
  })
})

describe('Spanish', () => {
  it('spaces reviews out, climbing at most once a day', () => {
    const first = reviewCard(undefined, 'GOT', TODAY)
    expect(first).toEqual({ box: 0, due: '2027-01-07', last: TODAY })
    expect(reviewCard(first, 'GOT', TODAY)).toEqual(first)
    expect(reviewCard(first, 'GOT', '2027-01-07')).toEqual({ box: 1, due: '2027-01-10', last: '2027-01-07' })
    expect(reviewCard({ box: 4, due: TODAY, last: '2026-12-02' }, 'AGAIN', TODAY).box).toBe(0)
  })
  it('puts due phrases first and stops at five new ones a day', () => {
    const kit = {
      stories: null, custom: [{ key: 'own-1', es: 'Mía', en: 'Mine' }], practised: null,
      cards: {
        'hola-que-tal': { box: 1, due: '2027-01-05', last: '2027-01-02' },
        'mucho-gusto': { box: 0, due: '2027-01-07', last: TODAY },
      },
    }
    const day = spanishDay(kit, SPANISH_DECK, TODAY)
    expect(day.queue[0].key).toBe('hola-que-tal')
    expect(day.queue[1].key).toBe('own-1')
    expect(day).toMatchObject({ due: 1, fresh: 4, known: 0, started: 2 })
  })
})

describe('content', () => {
  it('uses keys the server accepts, each once', () => {
    for (const list of [HELLO_STEPS, STORY_QUESTIONS, SPANISH_DECK]) {
      const keys = list.map((x) => x.key)
      expect(new Set(keys).size).toBe(keys.length)
      for (const key of keys) expect(key).toMatch(/^[a-z0-9-]{1,40}$/)
    }
  })
  it('suggests one lead and at most two others a season', () => {
    const known = new Set(FOCUSES.map((f) => f.key))
    for (const s of SUGGESTED_SEASONS) {
      expect(s.keep.length).toBeLessThanOrEqual(2)
      expect(s.keep).not.toContain(s.lead)
      expect([s.lead, ...s.keep].every((k) => known.has(k))).toBe(true)
    }
  })
})

describe('guest API', () => {
  const call = (path: string, method = 'GET', body?: unknown) =>
    resolveGuestYear(new URL(`http://x/api/v1/year${path}`), method, body === undefined ? undefined : JSON.stringify(body))
  it('refuses to finish a race that hasn’t happened, and leaves other routes alone', () => {
    expect(call('/races', 'POST', race({ date: '2099-01-01', status: 'FINISHED' }))?.status).toBe(400)
    expect(resolveGuestYear(new URL('http://x/api/v1/yearly'), 'GET')).toBeNull()
  })
  it('keeps a saved plan', () => {
    call('/plan', 'PUT', { statements: { health: 'I run', calm: ' ' }, seasons: [{ quarter: 1, lead: 'run', keep: ['run', 'calm'] }] })
    const { plan } = (call('')!.body as { data: YearState }).data
    expect(plan?.statements).toEqual({ health: 'I run' })
    expect(plan?.seasons[0].keep).toEqual(['calm'])
  })
})
