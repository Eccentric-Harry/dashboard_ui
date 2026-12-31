import { useEffect, useState } from 'react'
import { Flag, Languages, MessageCircle, Sprout, type LucideIcon } from 'lucide-react'
import type { AppPath } from '@/app/routes'
import { useConnectionSync } from '@/features/connections/use-connection-sync'
import { localToday } from '@/lib/finance-ledger'
import { cn } from '@/lib/utils'
import { useYearStore, yearActions } from '@/store/year-store'
import { HelloView } from './components/hello-view'
import { OverviewView } from './components/overview-view'
import { RacesView } from './components/races-view'
import { SpanishView } from './components/spanish-view'

export type YearView = 'overview' | 'races' | 'hello' | 'spanish'

const VIEWS: { key: YearView; label: string; icon: LucideIcon }[] = [
  { key: 'overview', label: 'Becoming', icon: Sprout },
  { key: 'races', label: 'Race wall', icon: Flag },
  { key: 'hello', label: 'Hello', icon: MessageCircle },
  { key: 'spanish', label: 'Spanish', icon: Languages },
]

const REFRESH_AFTER_MS = 5 * 60_000

interface YearOverviewDashboardProps {
  onNavigate: (pathname: AppPath, search?: string) => void
  searchParams: URLSearchParams
}

/**
 * /year — who you're becoming, and the evidence for it. Reads what the rest of Life OS already
 * records and adds only what nothing else has: races, conversations, spoken Spanish. Facts and
 * counts only; no score, no streak, and a blank day is never called a miss (design/YEAR_PLAN.md).
 */
export function YearOverviewDashboard({ onNavigate, searchParams }: YearOverviewDashboardProps) {
  const { data, hasErrors } = useYearStore.use.state()
  const [today, setToday] = useState(localToday)
  const view = VIEWS.find((v) => v.key === searchParams.get('view'))?.key ?? 'overview'

  useEffect(() => {
    void yearActions.load()
  }, [])

  useConnectionSync(() => void yearActions.load())

  // An installed app can stay open for days: coming back to it brings the day and the runs up to date.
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

  const openView = (next: YearView) => onNavigate('/year', next === 'overview' ? undefined : `?view=${next}`)

  return (
    <section className="year-dashboard route-scroll" aria-label="My year">
      <header className="yr-header">
        <div>
          <p className="yr-eyebrow">My year</p>
          <h1 className="yr-title">
            <em>Becoming,</em> {data?.year ?? today.slice(0, 4)}
          </h1>
        </div>
        <nav className="yr-tabs" aria-label="My year views">
          {VIEWS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className={cn('yr-tab', view === key && 'is-active')}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => openView(key)}
            >
              <Icon size={14} strokeWidth={2.2} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      {data ? (
        <>
          {view === 'overview' && <OverviewView state={data} today={today} openView={openView} />}
          {view === 'races' && <RacesView state={data} today={today} />}
          {view === 'hello' && <HelloView state={data} today={today} />}
          {view === 'spanish' && <SpanishView key={today} kit={data.kit} duolingoDays={data.signals.story ?? []} today={today} />}
        </>
      ) : hasErrors ? (
        <div className="yr-card yr-empty" role="alert">
          <p>Your year didn’t load.</p>
          <button type="button" className="yr-soft-btn" onClick={() => void yearActions.load()}>
            Try again
          </button>
        </div>
      ) : (
        <div className="yr-grid" aria-hidden="true">
          <div className="yr-card yr-skeleton" />
          <div className="yr-card yr-skeleton" />
        </div>
      )}
    </section>
  )
}
