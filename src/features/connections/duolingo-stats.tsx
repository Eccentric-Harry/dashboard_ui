import { addDaysIso } from '@/lib/insights/engine'
import { cn } from '@/lib/utils'
import { useConnectionsStore } from '@/store/connections-store'
import { ConnectionButton } from './connection-button'

const DAYS = 14
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`)
const longDate = (iso: string) => dateOf(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = (iso: string) => dateOf(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

interface DuolingoStatsProps {
  today: string
  returnTo: string
  onChanged: () => void
}

/** What the Duolingo profile says, at a glance. A day without a bar is unknown, never missed. */
export function DuolingoStats({ today, returnTo, onChanged }: DuolingoStatsProps) {
  const stats = useConnectionsStore.use.connections().data.find((c) => c.provider === 'DUOLINGO')?.duolingo
  const connect = <ConnectionButton provider="DUOLINGO" returnTo={returnTo} onChanged={onChanged} />

  if (!stats) {
    return (
      <article className="yr-card duo-card is-empty">
        <div>
          <p className="yr-kicker">Duolingo</p>
          <p className="yr-sub">Connect it to see your streak and XP here.</p>
        </div>
        {connect}
      </article>
    )
  }

  // `recentDays` may be missing for a moment while an older server is still running.
  const byDay = stats.recentDays ?? {}
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = addDaysIso(today, i - DAYS + 1)
    return { date, xp: byDay[date] ?? 0 }
  })
  const best = Math.max(...days.map((d) => d.xp))
  const elsewhere = stats.spanishXp == null ? 0 : stats.totalXp - stats.spanishXp
  const tiles = [
    { label: 'Spanish XP', value: stats.spanishXp == null ? 'No course' : stats.spanishXp.toLocaleString() },
    { label: 'Other courses', value: elsewhere > 0 ? elsewhere.toLocaleString() : '–' },
    { label: 'This week', value: best > 0 ? stats.spanishXpThisWeek.toLocaleString() : '–' },
    { label: 'Best recent day', value: best > 0 ? best.toLocaleString() : '–' },
  ]

  return (
    <article className="yr-card duo-card">
      <header className="yr-card-head">
        <p className="yr-kicker">Duolingo</p>
        {connect}
      </header>
      <div className="duo-body">
        <div className="duo-numbers">
          <p className="duo-hero">
            <b>{stats.streak.toLocaleString()}</b>
            <span>
              day streak
              {stats.streak > 0 && stats.streakSince && <small>since {longDate(stats.streakSince)}</small>}
            </span>
          </p>
          <dl className="duo-tiles">
            {tiles.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="duo-chart">
          <figcaption>Spanish XP per day, last two weeks</figcaption>
          <ul>
            {days.map(({ date, xp }, i) => (
              <li key={date} tabIndex={xp > 0 ? 0 : undefined} className={cn(date === today && 'is-today', xp > 0 && xp === best && 'is-best')}>
                <span className="duo-track">
                  {xp > 0 && (
                    <i style={{ height: `${Math.max(6, (xp / best) * 100)}%` }}>
                      <b>{xp}</b>
                    </i>
                  )}
                </span>
                <span className="duo-day" aria-hidden="true">{(DAYS - 1 - i) % 2 === 0 || date === today ? dateOf(date).getDate() : ''}</span>
                <span className="duo-tip">{shortDate(date)}: {xp > 0 ? `${xp} XP` : 'nothing seen'}</span>
              </li>
            ))}
          </ul>
          {best === 0 && <p>Duolingo doesn’t share past days, so this fills in from your next Spanish lesson.</p>}
        </figure>
      </div>
    </article>
  )
}
