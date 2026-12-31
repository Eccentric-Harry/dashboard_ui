// A Spanish lesson, as pure functions: which phrases, which exercises, and what counts as right.
// Recognise it, build it, then say it without help: a phrase gets harder exercises as it sticks.

import type { Phrase, PhraseResult, YearKit } from '@/types/year'
import { NEW_PER_DAY, spanishDay } from './year'

export const LESSON_SIZE = 5
const PAIRS = 4
/** After this many misses a phrase is left for tomorrow instead of asked again. */
const MAX_MISSES = 2

interface Base {
  id: string
  phrase: Phrase
}
export type Exercise =
  | (Base & { kind: 'meet' })
  /** English → pick the Spanish; `listen` plays the Spanish → pick the meaning. */
  | (Base & { kind: 'choose' | 'listen'; options: Phrase[] })
  | (Base & { kind: 'build'; tiles: string[] })
  | (Base & { kind: 'gap'; before: string; answer: string; after: string; options: string[] })
  | (Base & { kind: 'type'; mask: string })
  | (Base & { kind: 'say' })
  | (Base & { kind: 'reply'; right: string; en: string; options: string[] })
  | (Base & { kind: 'match'; pairs: Phrase[]; left: Phrase[]; right: Phrase[] })

export interface UnitLike {
  key: string
  phrases: Phrase[]
}
export type Replies = Record<string, { right: string; wrong: readonly string[]; en: string }>

// ── Words ───────────────────────────────────────────────────────────────

const clean = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
const plain = (text: string) => clean(text).normalize('NFD').replace(/\p{M}/gu, '')

/** The words of a phrase, without punctuation; the first loses its capital so it gives nothing away. */
export function wordsOf(es: string): string[] {
  const words = es.replace(/[¿?¡!.,;:…"“”]/g, ' ').split(/\s+/).filter(Boolean)
  return words.map((w, i) => (i === 0 ? w.toLowerCase() : w))
}

/** "E____ a_________": first letters, so there's one phrase to aim for among many good translations. */
export const maskOf = (es: string) => es.replace(/(\p{L})(\p{L}*)/gu, (_, first: string, rest: string) => first + '_'.repeat(rest.length))

function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  let j = 0
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
  return Math.max(a.length, b.length) - i - j <= 1
}

/** `accents` and `spelling` are right, with something worth pointing out. */
export type Verdict = 'right' | 'accents' | 'spelling' | 'wrong'

export function judge(answer: string, es: string, also: readonly string[] = []): Verdict {
  const accepted = [es, ...also]
  if (!clean(answer)) return 'wrong'
  if (accepted.some((a) => clean(a) === clean(answer))) return 'right'
  if (accepted.some((a) => plain(a) === plain(answer))) return 'accents'
  // One slip in a longer phrase is a typo; in a short one it can be another word.
  if (accepted.some((a) => plain(a).length >= 10 && oneEditApart(plain(a), plain(answer)))) return 'spelling'
  return 'wrong'
}

// ── Which phrases ───────────────────────────────────────────────────────

/** Where the user is on the path: the topic they practised last while it still has new phrases, else the first that does. */
export function currentUnit<U extends UnitLike>(kit: YearKit, units: readonly U[]): U | null {
  const cards = kit.cards ?? {}
  const open = units.filter((u) => u.phrases.some((p) => !cards[p.key]))
  const lastSeen = (u: U) => u.phrases.reduce((last, p) => (cards[p.key] && cards[p.key].last > last ? cards[p.key].last : last), '')
  return open.reduce<U | null>((best, u) => (best && lastSeen(best) >= lastSeen(u) ? best : u), null)
}

/** Today's lesson: what's due, then the user's own new phrases, then new ones from where they are. Empty when today is done. */
export function todaysPhrases(kit: YearKit, units: readonly UnitLike[], today: string): Phrase[] {
  const cards = kit.cards ?? {}
  const deck = units.flatMap((u) => u.phrases)
  const due = spanishDay(kit, deck, today).queue.filter((p) => cards[p.key]).slice(0, LESSON_SIZE)
  const metToday = [...(kit.custom ?? []), ...deck].filter((p) => cards[p.key]?.last === today && cards[p.key].box === 0).length
  const room = Math.max(0, Math.min(NEW_PER_DAY - metToday, LESSON_SIZE - due.length))
  const here = currentUnit(kit, units)
  const ahead = here ? [here, ...units.slice(units.findIndex((u) => u.key === here.key) + 1), ...units].flatMap((u) => u.phrases) : []
  const fresh = [...new Map([...(kit.custom ?? []), ...ahead].map((p) => [p.key, p])).values()].filter((p) => !cards[p.key])
  return [...due, ...fresh.slice(0, room)]
}

/** A lesson the user asked for: new phrases first, then the ones that have waited longest. */
export function pickedPhrases(kit: YearKit, phrases: readonly Phrase[]): Phrase[] {
  const cards = kit.cards ?? {}
  return [...phrases]
    .sort((a, b) => (cards[a.key]?.last ?? '').localeCompare(cards[b.key]?.last ?? '') || (cards[a.key]?.box ?? 0) - (cards[b.key]?.box ?? 0))
    .slice(0, LESSON_SIZE)
}

// ── Which exercises ─────────────────────────────────────────────────────

interface LessonInput {
  phrases: readonly Phrase[]
  kit: YearKit
  /** Where wrong options come from. */
  deck: readonly Phrase[]
  replies: Replies
  /** Listening needs a voice on this device. */
  canListen: boolean
  random?: () => number
}

export function buildLesson({ phrases, kit, deck, replies, canListen, random = Math.random }: LessonInput): Exercise[] {
  const shuffle = <T,>(list: readonly T[]): T[] => {
    const out = [...list]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  const others = (phrase: Phrase) =>
    shuffle(deck).filter((p) => p.key !== phrase.key && plain(p.es) !== plain(phrase.es) && plain(p.en) !== plain(phrase.en))
  const strangers = (phrase: Phrase, count: number): string[] => {
    const own = new Set(wordsOf(phrase.es).map(plain))
    const words = new Map(others(phrase).flatMap((p) => wordsOf(p.es)).filter((w) => w.length > 2 && !own.has(plain(w))).map((w) => [plain(w), w]))
    return shuffle([...words.values()]).slice(0, count)
  }

  const choose = (phrase: Phrase, kind: 'choose' | 'listen'): Exercise => ({ id: `${phrase.key}:${kind}`, kind, phrase, options: shuffle([phrase, ...others(phrase).slice(0, 2)]) })
  const type = (phrase: Phrase): Exercise => ({ id: `${phrase.key}:type`, kind: 'type', phrase, mask: maskOf(phrase.es) })
  const build = (phrase: Phrase): Exercise => {
    const words = wordsOf(phrase.es)
    // One or two words make no puzzle, so those are typed.
    if (words.length < 3) return type(phrase)
    return { id: `${phrase.key}:build`, kind: 'build', phrase, tiles: shuffle([...words, ...strangers(phrase, words.length > 5 ? 2 : 3)]) }
  }
  const gap = (phrase: Phrase): Exercise => {
    const words = [...phrase.es.matchAll(/\p{L}+/gu)]
    if (words.length < 3) return choose(phrase, 'choose')
    const hole = words.slice(1).reduce((a, b) => (b[0].length > a[0].length ? b : a))
    return {
      id: `${phrase.key}:gap`, kind: 'gap', phrase, answer: hole[0],
      before: phrase.es.slice(0, hole.index), after: phrase.es.slice(hole.index + hole[0].length),
      options: shuffle([hole[0], ...strangers(phrase, 2)]),
    }
  }

  const steps: { at: number; exercise: Exercise }[] = []
  phrases.forEach((phrase, i) => {
    const box = kit.cards?.[phrase.key]?.box
    const recognise = choose(phrase, canListen && i % 2 === 1 ? 'listen' : 'choose')
    const sequence: Exercise[] =
      box === undefined ? [{ id: `${phrase.key}:meet`, kind: 'meet', phrase }, recognise, build(phrase)]
      : box === 0 ? [recognise, build(phrase)]
      : box === 1 ? [gap(phrase), wordsOf(phrase.es).length > 6 ? build(phrase) : type(phrase)]
      : [wordsOf(phrase.es).length > 6 ? build(phrase) : type(phrase), { id: `${phrase.key}:say`, kind: 'say', phrase }]
    // Every lesson has the user speak from memory at least once.
    if (i === 0 && box !== undefined && box < 2) sequence.push({ id: `${phrase.key}:say`, kind: 'say', phrase })
    // Staggered, so two other phrases come between one and its next turn.
    sequence.forEach((exercise, n) => steps.push({ at: i + n * 2.5, exercise }))
  })
  const lesson = steps.sort((a, b) => a.at - b.at).map((s) => s.exercise)

  const asked = shuffle(phrases.filter((p) => replies[p.key]))[0]
  if (asked) {
    const { right, wrong, en } = replies[asked.key]
    lesson.push({ id: `${asked.key}:reply`, kind: 'reply', phrase: asked, right, en, options: shuffle([right, ...wrong]) })
  }
  // An easy round to end on.
  const pairs = shuffle(phrases).slice(0, PAIRS)
  if (pairs.length >= 3) lesson.push({ id: 'match', kind: 'match', phrase: pairs[0], pairs, left: shuffle(pairs), right: shuffle(pairs) })
  return lesson
}

// ── Going through it ────────────────────────────────────────────────────

export interface LessonState {
  queue: Exercise[]
  done: number
  misses: Record<string, number>
  /** Phrases with every exercise behind them, in order. */
  finished: { phrase: Phrase; result: PhraseResult }[]
}

const isGraded = (e: Exercise) => e.kind !== 'meet' && e.kind !== 'match' && e.kind !== 'reply'

export const startLesson = (queue: Exercise[]): LessonState => ({ queue, done: 0, misses: {}, finished: [] })

/** The bar moves after a miss too: the question returns later, but nobody goes backwards. */
export const progressOf = (s: LessonState) => (s.queue.length === 0 ? 1 : s.done / (s.done + s.queue.length))

export function answer(state: LessonState, right: boolean): LessonState {
  const [current, ...rest] = state.queue
  if (!current) return state
  const { key } = current.phrase
  let { misses, finished } = state
  let queue = rest
  if (isGraded(current)) {
    if (!right) {
      misses = { ...misses, [key]: (misses[key] ?? 0) + 1 }
      if (misses[key] <= MAX_MISSES) {
        const end = rest.findIndex((e) => e.kind === 'reply' || e.kind === 'match')
        queue = end < 0 ? [...rest, current] : [...rest.slice(0, end), current, ...rest.slice(end)]
      }
    }
    if (!queue.some((e) => isGraded(e) && e.phrase.key === key)) {
      const missed = misses[key] ?? 0
      finished = [...finished, { phrase: current.phrase, result: missed === 0 ? 'GOT' : missed === 1 ? 'NEARLY' : 'AGAIN' }]
    }
  }
  return { queue, done: state.done + 1, misses, finished }
}
