import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { promiseWeek, smallerPromise, weekOf, addDays, type PromiseWeek } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { celebrationActions } from '@/store/celebration-store'
import { yearActions } from '@/store/year-store'
import type { KeepSize, PromisePayload, Season, YearState } from '@/types/year'
import { oneThing } from '../one-thing'
import { PROMISE_STARTERS } from '../year-content'
import { plural, weekday } from '../year-format'
import { PromiseModal } from './promise-modal'

const LETTERS = 'MTWTFSS'

function statusLine(w: PromiseWeek): string {
  if (w.planned > 0 && w.done >= w.planned) return 'That’s the week you promised. Anything more is extra.'
  if (w.keptToday) return w.next ? `Done for today. Next one: ${weekday(w.next)}.` : 'Done for today.'
  if (w.slipped) return `Nothing down for ${weekday(w.slipped)}, and that’s fine. The short one today gets you back.`
  if (w.plannedToday) return 'Today’s one of your days.'
  return w.next ? `Next one: ${weekday(w.next)}.` : 'None of your days are left. A short one still counts.'
}

/** The week's one if-then plan. Coming back after a gap is the moment it's built for. */
export function PromiseWell({ state, season, today }: { state: YearState; season: Season; today: string }) {
  const [draft, setDraft] = useState<PromisePayload | null>(null)
  const [busy, setBusy] = useState(false)

  const monday = weekOf(today)[0]
  const promise = state.promises.find((p) => p.weekStart === monday) ?? null
  const last = state.promises.find((p) => p.weekStart === addDays(monday, -7)) ?? null
  const starter: PromisePayload = { focus: season.lead, ...PROMISE_STARTERS[season.lead], remindAt: null }
  const modal = draft && (
    <PromiseModal initial={draft} focuses={[...new Set([season.lead, ...season.keep, draft.focus])]} today={today} editing={promise != null} onClose={() => setDraft(null)} />
  )

  if (!promise) {
    const thing = oneThing(season.lead, state, today)
    const lastWeek = last && promiseWeek(last, state, addDays(monday, -1))
    return (
      <div className="yr-well yr-promise">
        <p className="yr-kicker">{lastWeek ? 'A new week' : 'Today’s one thing'}</p>
        {last && lastWeek ? (
          <>
            <p className="yr-thing-text">
              {lastWeek.done} of {plural(lastWeek.planned, 'day')} last week.
            </p>
            <p className="yr-thing-small">{lastWeek.done >= lastWeek.planned ? 'It fits your life. Keep it going?' : 'If it felt big, make it smaller. Small and kept wins.'}</p>
            <div className="yr-actions">
              <button type="button" className={cn('yr-soft-btn', lastWeek.done >= lastWeek.planned && 'is-accent')} onClick={() => setDraft(last)}>Same again</button>
              <button type="button" className={cn('yr-soft-btn', lastWeek.done < lastWeek.planned && 'is-accent')} onClick={() => setDraft(smallerPromise(last))}>Smaller</button>
              <button type="button" className="yr-soft-btn" onClick={() => setDraft(starter)}>New plan</button>
            </div>
          </>
        ) : (
          <>
            <p className="yr-thing-text">{thing.text}</p>
            <p className="yr-thing-small">Hard day? {thing.small}</p>
            <div className="yr-actions">
              <button type="button" className="yr-soft-btn is-accent" onClick={() => setDraft(starter)}>Plan this week</button>
            </div>
          </>
        )}
        {modal}
      </div>
    )
  }

  const week = promiseWeek(promise, state, today)
  const manual = promise.kept?.[today]

  const keep = async (size: KeepSize | null) => {
    setBusy(true)
    const res = await yearService.keepPromise(size)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that'))
      return
    }
    yearActions.applyPromise(res.data)
    if (size && !week.keptToday) {
      const finished = week.done + 1 >= week.planned
      celebrationActions.celebrate({ intensity: finished ? undefined : 'echo', label: finished ? 'You kept this week’s promise' : undefined, once: { key: 'year-promise', scope: today } })
    }
  }

  return (
    <div className="yr-well yr-promise">
      <header className="yr-card-head">
        <p className="yr-kicker">This week</p>
        <button type="button" className="yr-link-btn" onClick={() => setDraft(promise)}>
          <Pencil size={11} /> Change
        </button>
      </header>
      <p className="yr-thing-text">
        When {promise.cue}, I’ll {promise.action}.
      </p>
      <div className="yr-days is-promise" role="img" aria-label={`${week.done} of ${plural(week.planned, 'day')} done this week`}>
        {week.days.map((d, i) => (
          <span key={d.date} className={cn(d.kept && 'is-on', d.planned && 'is-planned', d.date === today && 'is-today')}>
            <i>{d.kept && <Check size={10} strokeWidth={3.5} />}</i>
            {LETTERS[i]}
          </span>
        ))}
      </div>
      <p className="yr-thing-small" aria-live="polite">{statusLine(week)}</p>
      <div className="yr-actions">
        {manual ? (
          <button type="button" className="yr-soft-btn" disabled={busy} onClick={() => void keep(null)}>Undo today</button>
        ) : (
          !week.keptToday && (
            <>
              <button type="button" className={cn('yr-soft-btn', !week.slipped && 'is-accent')} disabled={busy} onClick={() => void keep('FULL')}>
                <Check size={13} /> Did it
              </button>
              <button type="button" className={cn('yr-soft-btn is-wrapping', week.slipped && 'is-accent')} disabled={busy} onClick={() => void keep('SMALL')}>
                Short one: {promise.small}
              </button>
            </>
          )
        )}
      </div>
      {modal}
    </div>
  )
}
