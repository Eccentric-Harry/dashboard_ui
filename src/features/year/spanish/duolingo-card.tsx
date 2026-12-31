import { ConnectionButton } from '@/features/connections/connection-button'
import { cn } from '@/lib/utils'
import { weekOf } from '@/lib/year'
import { useConnectionsStore } from '@/store/connections-store'
import { yearActions } from '@/store/year-store'
import { plural } from '../year-format'
import { streakLine } from './streak-line'

/** What Duolingo knows, beside the days practised anywhere. An empty day is unknown, never missed. */
export function DuolingoCard({ practised, today }: { practised: Set<string>; today: string }) {
  const duolingo = useConnectionsStore.use.connections().data.find((c) => c.provider === 'DUOLINGO')?.duolingo
  const week = weekOf(today)
  const days = duolingo?.recentDays ?? {}
  const counted = Object.keys(days).length > 0

  return (
    <article className="yr-card esl-duo">
      <p className="yr-kicker">{duolingo ? 'On Duolingo' : 'This week'}</p>
      {duolingo && duolingo.streak > 0 && (
        <div className="esl-duo-hero">
          <b>{duolingo.streak.toLocaleString()}</b>
          <span>{streakLine(duolingo)}</span>
        </div>
      )}
      {duolingo && (
        <p className="yr-sub">
          {duolingo.spanishXp == null
            ? 'There’s no Spanish course on this profile yet.'
            : `${duolingo.spanishXp.toLocaleString()} XP in Spanish${duolingo.spanishXpThisWeek > 0 ? `, ${duolingo.spanishXpThisWeek.toLocaleString()} of it this week` : ''}.`}
          {duolingo.spanishXp != null && !counted && ' Your next lesson there will show up below.'}
        </p>
      )}
      <div className="esl-week" role="img" aria-label={`Spanish on ${plural(week.filter((d) => practised.has(d)).length, 'day')} this week`}>
        {week.map((d, i) => (
          <span key={d} className={cn(practised.has(d) && 'is-on', d > today && 'is-ahead', d === today && 'is-today')}>
            <i />
            {'MTWTFSS'[i]}
            {counted && <small>{days[d] ? `+${days[d]}` : ''}</small>}
          </span>
        ))}
      </div>
      <div className="yr-actions">
        <ConnectionButton provider="DUOLINGO" returnTo="/year?view=spanish" onChanged={() => void yearActions.load()} />
      </div>
    </article>
  )
}
