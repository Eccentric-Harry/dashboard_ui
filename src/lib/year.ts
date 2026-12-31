// /year's maths — pure, and pinned by __tests__/year.test.ts. Everything here counts what
// happened; nothing scores, ranks or breaks. A day with nothing on it is unknown, not missed.
// Sources for the rules: design/YEAR_PLAN.md.

import type { FocusKey, PillarKey, Phrase, PromisePayload, Race, YearKit, YearMoment, YearPromise, YearRun, YearState } from '@/types/year'

// ── Dates (local 'YYYY-MM-DD' strings, compared as text) ────────────────

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const addDays = (iso: string, days: number): string => new Date(utc(iso) + days * 86_400_000).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / 86_400_000)

/** Monday to Sunday of the week holding `iso`. */
export function weekOf(iso: string): string[] {
  const monday = addDays(iso, -((new Date(utc(iso)).getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** Which season of `year` to show: before the year starts, its first; after it ends, its last. */
export function seasonOf(iso: string, year: number): number {
  const y = Number(iso.slice(0, 4))
  if (y < year) return 1
  if (y > year) return 4
  return Math.ceil(Number(iso.slice(5, 7)) / 3)
}

// ── The week's promise ─────────────────────────────────────────────────

const PILLAR_OF: Record<FocusKey, PillarKey> = {
  run: 'health', strength: 'health', food: 'food', calm: 'calm', hello: 'people', english: 'story', spanish: 'story',
}

/** Days Spanish was practised, out loud here or on Duolingo (the only source behind signals.story). */
export const spanishDays = (state: Pick<YearState, 'kit' | 'signals'>): string[] => [...(state.kit.practised ?? []), ...(state.signals.story ?? [])]

/** Days another page already recorded this focus, so it never has to be ticked twice. */
function autoDays(focus: FocusKey, state: YearState): string[] {
  switch (focus) {
    case 'run': return state.runs.map((r) => r.date)
    case 'spanish': return spanishDays(state)
    case 'hello': return state.moments.filter((m) => m.kind === 'HELLO').map((m) => m.date)
    case 'calm': return state.signals.calm ?? []
    // Logging food isn't the same as keeping a food promise; strength and speaking aren't recorded by day.
    default: return []
  }
}

export interface PromiseWeek {
  days: { date: string; planned: boolean; kept: boolean }[]
  /** Days it was done since it was promised, planned or not. */
  done: number
  planned: number
  keptToday: boolean
  plannedToday: boolean
  /** The next planned day after today. */
  next: string | null
  /** The latest planned day with nothing on it, when nothing has been done since. */
  slipped: string | null
}

export function promiseWeek(promise: YearPromise, state: YearState, today: string): PromiseWeek {
  const done = new Set([...Object.keys(promise.kept ?? {}), ...autoDays(promise.focus, state)])
  const days = weekOf(promise.weekStart).map((date, i) => ({ date, planned: date >= promise.madeOn && promise.days.includes(i + 1), kept: date <= today && done.has(date) }))
  const lastKept = days.filter((d) => d.kept).at(-1)?.date ?? ''
  const slipped = days.filter((d) => d.planned && !d.kept && d.date < today && d.date > lastKept).at(-1)?.date ?? null
  return {
    days,
    done: days.filter((d) => d.kept && d.date >= promise.madeOn).length,
    planned: days.filter((d) => d.planned).length,
    keptToday: days.some((d) => d.date === today && d.kept),
    plannedToday: days.some((d) => d.date === today && d.planned),
    next: days.find((d) => d.planned && d.date > today)?.date ?? null,
    slipped,
  }
}

/** One day fewer; when it's already down to two, the short version becomes the promise. */
export function smallerPromise(p: PromisePayload): PromisePayload {
  return p.days.length > 2 ? { ...p, days: p.days.slice(0, -1) } : { ...p, action: p.small }
}

// ── Evidence ────────────────────────────────────────────────────────────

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
export function evidenceLog(state: YearState, pillar: PillarKey, today: string, stepTitle: (key: string) => string | undefined): EvidenceEntry[] {
  const from = addDays(today, -27)
  const own: EvidenceEntry[] = []
  for (const m of state.moments) {
    if (m.pillar !== pillar) continue
    const text = m.kind === 'HELLO' ? [stepTitle(m.step ?? '') ?? 'A small hello', m.person].filter(Boolean).join(', ') : m.text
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

// ── Running ─────────────────────────────────────────────────────────────

const floor1 = (n: number) => Math.floor(n * 10 + 1e-6) / 10
/** Where someone with no recent run starts. */
const FIRST_RUN_KM = 2

/** One step up from a longest run: 10%, or half a kilometre while runs are short. */
const stepUp = (km: number) => (km < 5 ? Math.min(km + 0.5, 5.5) : floor1(km * 1.1))

export interface LongRunGuide {
  /** Longest run in the last 30 days; null when there is none. */
  longest: number | null
  /** How far the next long run can go. */
  next: number
}

/** The injury risk that shows up in the data is one run much longer than the last month's longest. */
export function longRunGuide(runs: YearRun[], today: string): LongRunGuide {
  const from = addDays(today, -30)
  const recent = runs.filter((r) => r.date >= from && r.date <= today).map((r) => r.km)
  if (recent.length === 0) return { longest: null, next: FIRST_RUN_KM }
  const longest = Math.max(...recent)
  return { longest: Math.round(longest * 10) / 10, next: stepUp(longest) }
}

export interface RacePath {
  days: number
  weeks: number
  /** Longest run reachable by race week, one step a week with every fourth week easy. */
  reach: number
  /** The longest training run worth having before this distance. */
  needed: number
  verdict: 'ready' | 'on-path' | 'stretch'
}

export function racePath(race: Pick<Race, 'date' | 'distanceKm'>, runs: YearRun[], today: string): RacePath {
  const days = Math.max(0, daysBetween(today, race.date))
  const weeks = Math.floor(days / 7)
  const { longest } = longRunGuide(runs, today)
  // Up to 5 km, cover the distance first; past that, most plans top out short of it.
  const needed = floor1(race.distanceKm <= 5 ? race.distanceKm : race.distanceKm * 0.8)
  let reach = longest ?? FIRST_RUN_KM
  // The last week is for resting, so it adds nothing.
  for (let week = 1; week < weeks; week++) if (week % 4 !== 0) reach = stepUp(reach)
  reach = Math.round(reach * 10) / 10
  const verdict = longest != null && longest >= needed ? 'ready' : reach >= needed ? 'on-path' : 'stretch'
  return { days, weeks, reach, needed, verdict }
}

export interface LadderWeek {
  monday: string
  kind: 'past' | 'now' | 'build' | 'easy' | 'taper' | 'race'
  /** How far the long run can go; null for past weeks. */
  km: number | null
  /** The longest run logged that week. */
  done: number | null
}

const LADDER_PAST = 3
const LADDER_AHEAD = 7

/**
 * The long run week by week: three weeks back, then up to race day. Same steps as racePath, every
 * fourth week easy, a short one the week before the race, and never past what the distance needs.
 */
export function longRunLadder(race: Pick<Race, 'date' | 'distanceKm'>, runs: YearRun[], today: string): LadderWeek[] {
  const thisMonday = weekOf(today)[0]
  const raceMonday = weekOf(race.date)[0]
  const longestIn = (monday: string) => {
    const end = addDays(monday, 6)
    const kms = runs.filter((r) => r.date >= monday && r.date <= end && r.date <= today).map((r) => r.km)
    return kms.length ? Math.round(Math.max(...kms) * 10) / 10 : null
  }
  const { longest, next } = longRunGuide(runs, today)
  const cap = Math.max(racePath(race, runs, today).needed, longest ?? 0)
  const weeks: LadderWeek[] = []
  for (let i = -LADDER_PAST; i < 0; i++) {
    const monday = addDays(thisMonday, i * 7)
    weeks.push({ monday, kind: 'past', km: null, done: longestIn(monday) })
  }
  let step = Math.min(next, cap)
  for (let i = 0; i <= LADDER_AHEAD; i++) {
    const monday = addDays(thisMonday, i * 7)
    if (monday > raceMonday) break
    if (monday === raceMonday) {
      weeks.push({ monday, kind: 'race', km: race.distanceKm, done: null })
      break
    }
    const taper = addDays(monday, 7) === raceMonday
    const easy = i > 0 && i % 4 === 3
    if (i > 0 && !taper && !easy) step = Math.min(stepUp(step), cap)
    weeks.push({
      monday,
      kind: i === 0 ? 'now' : taper ? 'taper' : easy ? 'easy' : 'build',
      km: taper ? floor1(step * 0.6) : easy ? floor1(step * 0.7) : step,
      done: i === 0 ? longestIn(monday) : null,
    })
  }
  return weeks
}

/** The run logged on race day that looks like the race: the closest distance, within a tenth. */
export function runForRace(date: string, km: number, runs: YearRun[]): YearRun | null {
  return (
    runs
      .filter((r) => r.date === date && r.seconds != null && Math.abs(r.km - km) <= km * 0.1)
      .sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km))[0] ?? null
  )
}

export type RaceClass = '5K' | '10K' | 'Half' | 'Marathon' | 'Other'
/** The hooks on the wall, shortest first. */
export const RACE_CLASSES: Exclude<RaceClass, 'Other'>[] = ['5K', '10K', 'Half', 'Marathon']

export function raceClass(km: number): RaceClass {
  if (Math.abs(km - 5) <= 0.2) return '5K'
  if (Math.abs(km - 10) <= 0.3) return '10K'
  if (Math.abs(km - 21.1) <= 0.3) return 'Half'
  if (Math.abs(km - 42.2) <= 0.4) return 'Marathon'
  return 'Other'
}

export const formatKm = (km: number): string => String(Math.round(km * 10) / 10)
export const raceLabel = (km: number): string => {
  const c = raceClass(km)
  return c === 'Other' ? `${formatKm(km)}K` : c
}

export interface RaceWall {
  next: Race | null
  upcoming: Race[]
  /** Planned, but the day has passed: waiting to be told how it went. */
  waiting: Race[]
  finished: Race[]
  raceKm: number
  /** Ids of the fastest finish at each standard distance. */
  bests: Set<string>
  /** Standard distances with no medal yet. */
  open: Exclude<RaceClass, 'Other'>[]
}

export function raceWall(races: Race[], today: string): RaceWall {
  const byDate = [...races].sort((a, b) => a.date.localeCompare(b.date))
  const planned = byDate.filter((r) => r.status === 'PLANNED')
  const upcoming = planned.filter((r) => r.date >= today)
  const finished = byDate.filter((r) => r.status === 'FINISHED').reverse()
  const bests = new Set<string>()
  for (const c of RACE_CLASSES) {
    const timed = finished.filter((r) => raceClass(r.distanceKm) === c && r.finishSeconds)
    // One finish has nothing to beat, so it isn't called a best.
    if (timed.length > 1) bests.add(timed.reduce((a, b) => (b.finishSeconds! < a.finishSeconds! ? b : a)).id)
  }
  return {
    next: upcoming[0] ?? null,
    upcoming,
    waiting: planned.filter((r) => r.date < today),
    finished,
    raceKm: Math.round(finished.reduce((n, r) => n + r.distanceKm, 0) * 10) / 10,
    bests,
    open: RACE_CLASSES.filter((c) => !finished.some((r) => raceClass(r.distanceKm) === c)),
  }
}

/** 4215 → "1:10:15"; 1830 → "30:30". */
export function formatFinish(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

/** "1:10:15" or "30:30" → seconds; null for anything else. */
export function parseFinish(text: string): number | null {
  const match = text.trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/)
  if (!match) return null
  const [, h, m, s] = match
  if (h && Number(m) > 59) return null
  const total = Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s)
  return total >= 60 && total <= 172_800 ? total : null
}

// ── Hellos ──────────────────────────────────────────────────────────────

/** Before this many guesses the average says more about one afternoon than about people. */
export const MIN_GUESSES = 3

export interface HelloGap {
  hellos: number
  /** Hellos with a guess made before. */
  guessed: number
  expected: number
  actual: number
  /** How many went at least as well as guessed. */
  asGoodOrBetter: number
}

export function helloGap(moments: YearMoment[]): HelloGap {
  const hellos = moments.filter((m) => m.kind === 'HELLO')
  const guessed = hellos.filter((m) => m.expected != null && m.actual != null)
  const mean = (pick: (m: YearMoment) => number) =>
    guessed.length === 0 ? 0 : Math.round((guessed.reduce((n, m) => n + pick(m), 0) / guessed.length) * 10) / 10
  return {
    hellos: hellos.length,
    guessed: guessed.length,
    expected: mean((m) => m.expected!),
    actual: mean((m) => m.actual!),
    asGoodOrBetter: guessed.filter((m) => m.actual! >= m.expected!).length,
  }
}

/** The next small dare: the first never tried, then whichever was tried longest ago. */
export function nextStep<T extends { key: string }>(steps: T[], moments: YearMoment[]): T {
  const last = new Map<string, string>()
  for (const m of moments) {
    if (m.step && m.date > (last.get(m.step) ?? '')) last.set(m.step, m.date)
  }
  return (
    steps.find((s) => !last.has(s.key)) ??
    [...steps].sort((a, b) => last.get(a.key)!.localeCompare(last.get(b.key)!))[0]
  )
}

/** Questions waiting to be asked, newest first. */
export const openFollowUps = (moments: YearMoment[]): YearMoment[] =>
  moments.filter((m) => m.kind === 'HELLO' && m.followUp && !m.followedUp).sort((a, b) => b.date.localeCompare(a.date))

// ── Spanish ─────────────────────────────────────────────────────────────

export const NEW_PER_DAY = 5
export const SESSION_MAX = 12
/** A phrase at this box has survived a week's gap. */
export const KNOWN_BOX = 2

export interface SpanishDay {
  /** Due phrases first, then today's new ones. */
  queue: Phrase[]
  due: number
  fresh: number
  known: number
  started: number
  total: number
}

export function spanishDay(kit: YearKit, starter: Phrase[], today: string): SpanishDay {
  const cards = kit.cards ?? {}
  // The user's own phrases come before the starter deck: they were added for a reason.
  const deck = [...(kit.custom ?? []), ...starter]
  const due = deck
    .filter((p) => cards[p.key] && cards[p.key].due <= today)
    .sort((a, b) => cards[a.key].due.localeCompare(cards[b.key].due))
    .slice(0, SESSION_MAX)
  // A phrase first seen today sits in box 0 with today's date; so do ones restarted today,
  // which only makes the day lighter.
  const metToday = deck.filter((p) => cards[p.key]?.last === today && cards[p.key].box === 0).length
  const fresh = deck
    .filter((p) => !cards[p.key])
    .slice(0, Math.max(0, Math.min(NEW_PER_DAY - metToday, SESSION_MAX - due.length)))
  const started = deck.filter((p) => cards[p.key])
  return {
    queue: [...due, ...fresh],
    due: due.length,
    fresh: fresh.length,
    known: started.filter((p) => cards[p.key].box >= KNOWN_BOX).length,
    started: started.length,
    total: deck.length,
  }
}
