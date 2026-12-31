import { cn } from '@/lib/utils'
import { formatKm, type LadderWeek } from '@/lib/year'
import { dayMonth } from '../year-format'

const NOTE: Record<LadderWeek['kind'], string> = {
  past: 'longest run', now: 'this week, up to', build: 'up to', easy: 'easy week, up to', taper: 'rest up, up to', race: 'race day,',
}

/** Each week's longest run: what happened, then a way up to race day. */
export function LongRunLadder({ weeks }: { weeks: LadderWeek[] }) {
  const top = Math.max(...weeks.map((w) => Math.max(w.km ?? 0, w.done ?? 0)))
  return (
    <ol className="yr-ladder" aria-label="Longest run each week">
      {weeks.map((w) => {
        const km = w.kind === 'past' ? w.done : w.km
        return (
          <li key={w.monday} className={`is-${w.kind}`} aria-label={`Week of ${dayMonth(w.monday)}: ${km == null ? 'no runs logged' : `${NOTE[w.kind]} ${formatKm(km)} km`}${w.kind === 'now' && w.done ? `, ${formatKm(w.done)} km so far` : ''}`}>
            <b>{km == null ? '–' : formatKm(km)}</b>
            <span className="yr-ladder-bar" style={{ height: `${((km ?? 0) / top) * 100}%` }}>
              {w.kind === 'now' && w.done != null && <i style={{ height: `${Math.min(100, (w.done / (km ?? w.done)) * 100)}%` }} />}
            </span>
            <small className={cn(w.kind === 'now' && 'is-now')}>{w.kind === 'race' ? 'Race' : w.kind === 'now' ? 'Now' : dayMonth(w.monday)}</small>
          </li>
        )
      })}
    </ol>
  )
}
