import { useEffect, useState, type CSSProperties } from 'react'
import { Check, Pencil, Plus } from 'lucide-react'
import { ConnectionButton } from '@/features/connections/connection-button'
import { useConnectionSync } from '@/features/connections/use-connection-sync'
import { localToday } from '@/lib/finance-ledger'
import { cn } from '@/lib/utils'
import { pillarEvidence } from '@/lib/year'
import { useYearStore, yearActions } from '@/store/year-store'
import type { PillarKey } from '@/types/year'
import { EvidenceModal } from './components/evidence-modal'
import { WordsModal } from './components/words-modal'
import { PILLARS } from './year-content'
import { plural } from './year-format'

const REFRESH_AFTER_MS = 5 * 60_000
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/**
 * /year — who you're becoming, and the evidence for it. One card, on purpose. It reads what the
 * rest of Life OS already records. No score, no streak, and a blank day is never called a miss
 * (design/YEAR_PLAN.md).
 */
export function YearOverviewDashboard() {
  const { data, hasErrors } = useYearStore.use.state()
  const [today, setToday] = useState(localToday)
  const [adding, setAdding] = useState<PillarKey | null>(null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    void yearActions.load()
  }, [])

  useConnectionSync(() => void yearActions.load())

  // An installed app can stay open for days: coming back to it brings the day up to date.
  useEffect(() => {
    let leftAt = Date.now()
    const onVisible = () => {
      if (document.visibilityState === 'hidden') {
        leftAt = Date.now()
        return
      }
      const day = localToday()
      if (day === today && Date.now() - leftAt < REFRESH_AFTER_MS) return
      setToday(day)
      void yearActions.load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [today])

  return (
    <section className="year-dashboard route-scroll" aria-label="My year">
      {data ? (
        <div className="yr-column">
          <article className="yr-card">
            <header className="yr-card-head">
              <div>
                <h1 className="yr-headline">Who you’re becoming</h1>
                <p className="yr-sub">Filled in from what you already log.</p>
              </div>
              <button type="button" className="yr-soft-btn yr-add" aria-label="Add evidence" onClick={() => setAdding('people')}>
                <Plus size={14} aria-hidden="true" /> <span>Add evidence</span>
              </button>
            </header>
            <ul className="yr-pillars">
              {PILLARS.map((p) => {
                const e = pillarEvidence(data, p.key, today)
                return (
                  <li key={p.key} style={{ '--hue': p.hue } as CSSProperties}>
                    <span className="yr-pillar-icon" aria-hidden="true">
                      <p.icon size={18} strokeWidth={2.1} />
                    </span>
                    <button type="button" className="yr-pillar-text" aria-label={`${p.name}: see and add evidence`} onClick={() => setAdding(p.key)}>
                      <b>{data.plan?.statements[p.key] ?? p.statement}</b>
                      <span title={p.source}>
                        {p.name} · {e.last28 === 0 ? 'nothing here yet' : `${plural(e.last28, 'day')} in 4 weeks`}
                      </span>
                    </button>
                    <div className="yr-days" role="img" aria-label={`${plural(e.thisWeek, 'day')} this week`}>
                      {e.week.map((d, i) => (
                        <span key={d.date} className={cn(d.on && 'is-on', d.ahead && 'is-ahead', d.date === today && 'is-today')}>
                          <i>{d.on && <Check size={10} strokeWidth={3.5} />}</i>
                          {DAY_LETTERS[i]}
                        </span>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
          </article>
          <footer className="yr-foot">
            <button type="button" className="yr-soft-btn" onClick={() => setEditing(true)}>
              <Pencil size={12} aria-hidden="true" /> Edit the words
            </button>
            <ConnectionButton provider="DUOLINGO" returnTo="/year" onChanged={() => void yearActions.load()} />
          </footer>
        </div>
      ) : hasErrors ? (
        <div className="yr-column">
          <div className="yr-card yr-empty" role="alert">
            <p>Your year didn’t load.</p>
            <button type="button" className="yr-soft-btn" onClick={() => void yearActions.load()}>
              Try again
            </button>
          </div>
        </div>
      ) : (
        <div className="yr-column" aria-hidden="true">
          <div className="yr-card yr-skeleton" />
        </div>
      )}

      {data && editing && <WordsModal plan={data.plan} onClose={() => setEditing(false)} />}
      {data && adding && <EvidenceModal state={data} pillar={adding} today={today} onClose={() => setAdding(null)} />}
    </section>
  )
}
