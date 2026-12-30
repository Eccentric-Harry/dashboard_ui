import { SideRail } from '@/components/layout/side-rail'
import { TopChip } from '@/components/layout/top-chip'
import type { AppPath } from '@/app/routes'
import { YearOverviewDashboard } from './year-overview-dashboard'
import '../shopping/shopping-overview.css' // the shared modal grammar (.shopping-modal-*)
import './year-overview.css'

type YearOverviewProps = {
  activePath: AppPath
  onNavigate: (pathname: AppPath, search?: string) => void
  searchParams: URLSearchParams
}

function YearOverview({ activePath, onNavigate, searchParams }: YearOverviewProps) {
  return (
    <main className="dashboard-shell">
      <div className="dashboard-stage" aria-label="My year">
        <SideRail activePath={activePath} onNavigate={onNavigate} />
        <TopChip />
        <YearOverviewDashboard onNavigate={onNavigate} searchParams={searchParams} />
      </div>
    </main>
  )
}

export { YearOverview }
