import type { CSSProperties } from 'react'
import { Check, MessageSquarePlus } from 'lucide-react'
import { currentUnit } from '@/lib/spanish-lesson'
import { cn } from '@/lib/utils'
import { KNOWN_BOX } from '@/lib/year'
import type { YearKit } from '@/types/year'
import { SPANISH_DECK, UNITS, type Unit } from './course'

/** Which way the path leaves a stop when it snakes over `columns`. */
const wayOut = (i: number, columns: number) => ((i + 1) % columns === 0 ? 'down' : Math.floor(i / columns) % 2 === 0 ? 'right' : 'left')
const columnOf = (i: number, columns: number) => (Math.floor(i / columns) % 2 === 0 ? i % columns : columns - 1 - (i % columns)) + 1

const RING = 2 * Math.PI * 36

interface PathCardProps {
  kit: YearKit
  today: string
  onOpen: (unit: Unit) => void
  onMine: () => void
}

/** Twelve topics on one winding path. Any stop can be opened; the ring fills as phrases stick. */
export function PathCard({ kit, today, onOpen, onMine }: PathCardProps) {
  const cards = kit.cards ?? {}
  const known = (keys: { key: string }[]) => keys.filter((p) => (cards[p.key]?.box ?? 0) >= KNOWN_BOX).length
  const here = currentUnit(kit, UNITS)?.key
  const mine = kit.custom ?? []

  return (
    <article className="yr-card esl-path-card">
      <header className="yr-card-head">
        <div>
          <p className="yr-kicker">Your path</p>
          <h2 className="yr-headline is-small">{known([...SPANISH_DECK, ...mine])} of {SPANISH_DECK.length + mine.length} phrases sticking</h2>
        </div>
        <button type="button" className="yr-soft-btn" onClick={onMine}>
          <MessageSquarePlus size={13} /> Your phrases{mine.length > 0 && ` · ${mine.length}`}
        </button>
      </header>
      <ol className="esl-path">
        {UNITS.map((unit, i) => {
          const { title, icon: Icon, phrases } = unit
          const sticking = known(phrases)
          const done = sticking === phrases.length
          const met = phrases.every((p) => cards[p.key])
          const due = phrases.filter((p) => cards[p.key] && cards[p.key].due <= today).length
          return (
            <li
              key={unit.key}
              className={cn('esl-stop', done && 'is-done', phrases.some((p) => cards[p.key]) && 'is-begun', met && 'is-met', unit.key === here && 'is-here')}
              data-wide={wayOut(i, 4)}
              data-narrow={wayOut(i, 3)}
              style={{ '--col-wide': columnOf(i, 4), '--row-wide': Math.floor(i / 4) + 1, '--col-narrow': columnOf(i, 3), '--row-narrow': Math.floor(i / 3) + 1 } as CSSProperties}
            >
              <button
                type="button"
                onClick={() => onOpen(unit)}
                aria-current={unit.key === here ? 'step' : undefined}
                aria-label={`${title}, ${sticking} of ${phrases.length} sticking${due > 0 ? `, ${due} ready to practise` : ''}`}
              >
                <span className="esl-node">
                  <svg viewBox="0 0 80 80" aria-hidden="true">
                    <circle cx="40" cy="40" r="36" />
                    {sticking > 0 && <circle className="is-fill" cx="40" cy="40" r="36" strokeDasharray={`${(sticking / phrases.length) * RING} ${RING}`} />}
                  </svg>
                  <i><Icon size={24} strokeWidth={2.2} /></i>
                  {done ? <em className="is-tick"><Check size={12} strokeWidth={3.5} /></em> : due > 0 && <em>{due}</em>}
                </span>
                <span className="esl-stop-name">{title}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </article>
  )
}
