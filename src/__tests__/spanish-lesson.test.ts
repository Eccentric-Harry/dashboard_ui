import { describe, expect, it } from 'vitest'
import { ALSO_RIGHT, REPLIES, SPANISH_DECK, UNITS } from '@/features/year/spanish/course'
import { streakLine } from '@/features/year/spanish/streak-line'
import {
  answer, buildLesson, currentUnit, judge, LESSON_SIZE, maskOf, pickedPhrases, progressOf, startLesson, todaysPhrases, wordsOf, type Exercise,
} from '@/lib/spanish-lesson'
import type { PhraseCard, YearKit } from '@/types/year'

const TODAY = '2027-01-06'
const kit = (cards: Record<string, PhraseCard> = {}, custom: YearKit['custom'] = null): YearKit => ({ stories: null, cards, custom, practised: null })
const card = (box: number, over: Partial<PhraseCard> = {}): PhraseCard => ({ box, due: '2027-01-20', last: '2027-01-01', ...over })
const phrase = (key: string) => SPANISH_DECK.find((p) => p.key === key)!

/** A repeatable stand-in for Math.random. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const lessonFor = (phrases = SPANISH_DECK.slice(0, 5), k = kit(), seed = 7, canListen = true) =>
  buildLesson({ phrases, kit: k, deck: SPANISH_DECK, replies: REPLIES, canListen, random: seeded(seed) })

describe('judging an answer', () => {
  const es = '¿Puedes hablar más despacio?'
  it('ignores case and punctuation, and forgives accents out loud', () => {
    expect(judge('puedes hablar más despacio', es)).toBe('right')
    expect(judge('Puedes hablar mas despacio', es)).toBe('accents')
    expect(judge('puedes hablar más despasio', es)).toBe('spelling')
    expect(judge('puedes correr más despacio', es)).toBe('wrong')
    expect(judge('  ', es)).toBe('wrong')
  })
  it('never calls another short word a typo', () => {
    expect(judge('y yo', '¿Y tú?')).toBe('wrong')
    expect(judge('mi llamo', 'Me llamo…')).toBe('wrong')
  })
  it('takes other right answers', () => {
    expect(judge('me tengo que ir', 'Tengo que irme.', ALSO_RIGHT['tengo-que-irme'])).toBe('right')
  })
})

describe('what a lesson holds', () => {
  it('starts with what’s due, then the user’s own, then the next topic', () => {
    const k = kit({ 'mucho-gusto': card(1, { due: TODAY }) }, [{ key: 'own-1', es: 'Mía', en: 'Mine' }])
    const keys = todaysPhrases(k, UNITS, TODAY).map((p) => p.key)
    expect(keys.slice(0, 2)).toEqual(['mucho-gusto', 'own-1'])
    expect(keys).toHaveLength(LESSON_SIZE)
  })
  it('is empty once today’s five are met', () => {
    const met = Object.fromEntries(SPANISH_DECK.slice(0, 5).map((p) => [p.key, card(0, { last: TODAY, due: '2027-01-07' })]))
    expect(todaysPhrases(kit(met), UNITS, TODAY)).toEqual([])
  })
  it('follows the user when they jump ahead on the path', () => {
    expect(currentUnit(kit(), UNITS)?.key).toBe('hello')
    const jumped = kit({ 'hola-que-tal': card(0), 'algo-curioso': card(0, { last: '2027-01-05' }) })
    expect(currentUnit(jumped, UNITS)?.key).toBe('story')
    expect(todaysPhrases(jumped, UNITS, TODAY)[0].key).toBe('no-me-lo-creia')
  })
  it('gives a chosen topic’s new phrases first', () => {
    const unit = UNITS[0]
    expect(pickedPhrases(kit({ [unit.phrases[0].key]: card(2) }), unit.phrases).map((p) => p.key)).not.toContain(unit.phrases[0].key)
  })
})

describe('exercises', () => {
  it('introduces a new phrase before asking about it', () => {
    const lesson = lessonFor()
    for (const p of SPANISH_DECK.slice(0, 5)) {
      const mine = lesson.filter((e) => e.phrase.key === p.key && e.kind !== 'reply' && e.kind !== 'match')
      expect(mine[0].kind).toBe('meet')
      expect(mine.length).toBeGreaterThan(1)
    }
    expect(lesson.at(-1)?.kind).toBe('match')
  })
  it('asks for more as a phrase sticks, and always has a spoken one', () => {
    const phrases = [phrase('hoy-corri'), phrase('no-como-carne'), phrase('proxima-carrera')]
    const lesson = lessonFor(phrases, kit({ 'hoy-corri': card(0), 'no-como-carne': card(1), 'proxima-carrera': card(3) }))
    const kinds = (key: string) => lesson.filter((e) => e.phrase.key === key && e.kind !== 'match').map((e) => e.kind)
    expect(kinds('hoy-corri')).toEqual(['choose', 'build', 'say'])
    expect(kinds('no-como-carne')).toEqual(['gap', 'type'])
    expect(kinds('proxima-carrera')).toEqual(['type', 'say'])
  })
  it('doesn’t ask anyone to listen on a silent device', () => {
    expect(lessonFor(undefined, undefined, 3, false).some((e) => e.kind === 'listen')).toBe(false)
  })
  it('can be answered, for every phrase at every stage', () => {
    for (let i = 0; i < SPANISH_DECK.length; i++) {
      const p = SPANISH_DECK[i]
      for (const box of [undefined, 0, 1, 3]) {
        for (const e of lessonFor([p], kit(box === undefined ? {} : { [p.key]: card(box) }), i + 1)) check(e)
      }
    }
    function check(e: Exercise) {
      if (e.kind === 'choose' || e.kind === 'listen') {
        expect(e.options.filter((o) => o.key === e.phrase.key)).toHaveLength(1)
        expect(new Set(e.options.map((o) => (e.kind === 'listen' ? o.en : o.es))).size).toBe(3)
      }
      if (e.kind === 'build') {
        const left = [...e.tiles]
        for (const w of wordsOf(e.phrase.es)) {
          expect(left).toContain(w)
          left.splice(left.indexOf(w), 1)
        }
        expect(judge(wordsOf(e.phrase.es).join(' '), e.phrase.es)).toBe('right')
      }
      if (e.kind === 'gap') {
        expect(e.before + e.answer + e.after).toBe(e.phrase.es)
        expect(new Set(e.options).size).toBe(3)
        expect(e.options).toContain(e.answer)
      }
      if (e.kind === 'type') expect(e.mask).toBe(maskOf(e.phrase.es))
      if (e.kind === 'reply') expect(e.options).toContain(e.right)
    }
  })
  it('has replies and alternatives only for real phrases', () => {
    const keys = new Set(SPANISH_DECK.map((p) => p.key))
    for (const key of [...Object.keys(REPLIES), ...Object.keys(ALSO_RIGHT)]) expect(keys).toContain(key)
  })
})

describe('going through it', () => {
  const run = (rightFor: (e: Exercise, seen: number) => boolean) => {
    let state = startLesson(lessonFor())
    const seen: Record<string, number> = {}
    let last = 0
    for (let turn = 0; state.queue.length > 0; turn++) {
      expect(turn).toBeLessThan(100)
      const e = state.queue[0]
      seen[e.id] = (seen[e.id] ?? 0) + 1
      state = answer(state, rightFor(e, seen[e.id]))
      expect(progressOf(state)).toBeGreaterThanOrEqual(last)
      last = progressOf(state)
    }
    return state
  }
  it('gets every phrase right once', () => {
    const { finished } = run(() => true)
    expect(finished.map((f) => f.phrase.key).sort()).toEqual(SPANISH_DECK.slice(0, 5).map((p) => p.key).sort())
    expect(finished.every((f) => f.result === 'GOT')).toBe(true)
  })
  it('brings a miss back before the last round, and calls it nearly', () => {
    const missed = SPANISH_DECK[1].key
    const { finished } = run((e, seen) => !(e.phrase.key === missed && (e.kind === 'choose' || e.kind === 'listen') && seen === 1))
    expect(finished.find((f) => f.phrase.key === missed)?.result).toBe('NEARLY')
  })
  it('lets go of a phrase that won’t come, and ends', () => {
    const { finished } = run((e) => e.kind === 'meet' || e.kind === 'match')
    expect(finished).toHaveLength(5)
    expect(finished.every((f) => f.result === 'AGAIN')).toBe(true)
  })
})

it('says how long Duolingo has been going', () => {
  const stats = { streak: 1050, streakSince: '2024-01-01', totalXp: 0, spanishXp: 0, spanishXpThisWeek: 0, recentDays: {} }
  expect(streakLine(stats)).toBe('days of practice, since January 2024')
  expect(streakLine({ ...stats, streakSince: null })).toBe('days of practice')
})
