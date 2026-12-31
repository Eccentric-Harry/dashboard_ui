import { Plus } from 'lucide-react'
import { ConnectionButton } from '@/features/connections/connection-button'

type WorkoutsHeaderProps = {
  onAddClick: () => void
  onSynced: () => void
}

function WorkoutsHeader({ onAddClick, onSynced }: WorkoutsHeaderProps) {
  return (
    <header className="workouts-header">
      <div>
        <p>Strava Activity Tracker</p>
        <h1>Workouts</h1>
      </div>
      <ConnectionButton provider="STRAVA" returnTo="/workouts" onChanged={onSynced} />
      <div className="workouts-header-actions">
        <button className="workouts-add-btn add-pill" onClick={onAddClick} type="button">
          <span className="add-pill-ic"><Plus size={16} strokeWidth={2.75} /></span>
          <span>Add activity</span>
        </button>
      </div>
    </header>
  )
}

export { WorkoutsHeader }
