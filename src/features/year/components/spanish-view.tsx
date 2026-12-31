import { useState } from 'react'
import { currentUnit, pickedPhrases, todaysPhrases } from '@/lib/spanish-lesson'
import type { Phrase, YearKit } from '@/types/year'
import { Ajo } from '../spanish/ajo'
import { SPANISH_DECK, UNITS, type Unit } from '../spanish/course'
import { DuolingoCard } from '../spanish/duolingo-card'
import { warmLessonSound } from '../spanish/lesson-sound'
import { LessonScreen } from '../spanish/lesson-screen'
import { PathCard } from '../spanish/path-card'
import { MyPhrasesModal, UnitModal } from '../spanish/phrase-modals'
import { plural } from '../year-format'

/** A short lesson a day along a path of topics, beside what Duolingo already counted. */
export function SpanishView({ kit, duolingoDays, today }: { kit: YearKit; duolingoDays: string[]; today: string }) {
  const [lesson, setLesson] = useState<{ id: number; phrases: Phrase[] } | null>(null)
  const [unit, setUnit] = useState<Unit | null>(null)
  const [mine, setMine] = useState(false)

  const queue = todaysPhrases(kit, UNITS, today)
  const here = currentUnit(kit, UNITS)
  const review = queue.filter((p) => kit.cards?.[p.key]).length
  const fresh = queue.length - review
  const practisedToday = (kit.practised ?? []).includes(today)

  const start = (phrases: Phrase[]) => {
    warmLessonSound()
    setUnit(null)
    setLesson((was) => ({ id: (was?.id ?? 0) + 1, phrases }))
  }
  // Past today's share: whatever is waiting, else more from where the path is now.
  const more = () => start(queue.length > 0 ? queue : pickedPhrases(kit, here?.phrases ?? SPANISH_DECK))

  const mix = [
    review > 0 && `${review} to remember`,
    fresh > 0 && (queue.some((p) => !kit.cards?.[p.key] && p.key.startsWith('own-')) || !here ? `${fresh} new` : `${fresh} new from “${here.title}”`),
  ].filter(Boolean).join(', ')

  return (
    <>
      <div className="yr-grid esl-grid">
        <PathCard kit={kit} today={today} onOpen={setUnit} onMine={() => setMine(true)} />
        <div className="esl-side">
          <article className="yr-card esl-today">
            <div className="esl-today-top">
              <div>
                <p className="yr-kicker">Today</p>
                <h2 className="yr-headline">{queue.length > 0 ? `${plural(queue.length, 'phrase')}, a few minutes` : 'Hecho. Done for today.'}</h2>
                <p className="yr-sub">{queue.length > 0 ? `${mix}.` : 'They need a night’s sleep before the next round. Any stop on the path is open if you want more.'}</p>
              </div>
              <Ajo mood={practisedToday ? 'happy' : 'calm'} />
            </div>
            <button type="button" className={queue.length > 0 ? 'esl-key is-main' : 'esl-key is-plain'} onClick={more}>
              {queue.length > 0 ? (practisedToday ? 'Keep going' : 'Start') : 'One more round'}
            </button>
          </article>
          <DuolingoCard practised={new Set([...(kit.practised ?? []), ...duolingoDays])} today={today} />
        </div>
      </div>

      {unit && <UnitModal unit={unit} kit={kit} onStart={() => start(pickedPhrases(kit, unit.phrases))} onClose={() => setUnit(null)} />}
      {mine && <MyPhrasesModal custom={kit.custom ?? []} onClose={() => setMine(false)} />}
      {lesson && <LessonScreen key={lesson.id} phrases={lesson.phrases} kit={kit} today={today} onClose={() => setLesson(null)} onAgain={more} />}
    </>
  )
}
