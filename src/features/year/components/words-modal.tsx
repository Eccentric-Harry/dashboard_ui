import { useState } from 'react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { PillarKey, YearPlan } from '@/types/year'
import { PILLARS } from '../year-content'
import { YearModal } from './year-modal'

/** The five statements, in the user's own words. */
export function WordsModal({ plan, onClose }: { plan: YearPlan | null; onClose: () => void }) {
  const [statements, setStatements] = useState<Record<PillarKey, string>>(
    () => Object.fromEntries(PILLARS.map((p) => [p.key, plan?.statements[p.key] ?? p.statement])) as Record<PillarKey, string>,
  )
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    // Saving replaces the whole plan, so seasons saved before go back untouched.
    const res = await yearService.savePlan({ statements, seasons: plan?.seasons ?? [] })
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save your words'))
      return
    }
    yearActions.applyPlan(res.data)
    onClose()
  }

  return (
    <YearModal title="In your words" sub="Write it as if it’s already true." canSave busy={busy} onSave={() => void save()} onClose={onClose}>
      <div className="yr-form">
        {PILLARS.map((p) => (
          <label key={p.key} className="shopping-field">
            <span>{p.name}</span>
            <input value={statements[p.key]} maxLength={160} onChange={(e) => setStatements((s) => ({ ...s, [p.key]: e.target.value }))} />
          </label>
        ))}
      </div>
    </YearModal>
  )
}
