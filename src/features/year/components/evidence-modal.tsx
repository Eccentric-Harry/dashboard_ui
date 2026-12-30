import { useState } from 'react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { PillarKey } from '@/types/year'
import { PILLARS } from '../year-content'
import { YearModal } from './year-modal'

/** One line of proof for something no other page records. */
export function EvidenceModal({ pillar: initial, today, onClose }: { pillar: PillarKey; today: string; onClose: () => void }) {
  const [pillar, setPillar] = useState(initial)
  const [text, setText] = useState('')
  const [date, setDate] = useState(today)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    const res = await yearService.addMoment({ kind: 'EVIDENCE', pillar, text, date })
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that'))
      return
    }
    yearActions.applyMoment(res.data)
    onClose()
  }

  return (
    <YearModal title="Add evidence" sub="Something you did that the app can’t see. Small counts." canSave={text.trim() !== '' && date !== '' && date <= today} busy={busy} onSave={() => void save()} onClose={onClose}>
      <div className="yr-form">
        <div className="yr-chip-row" role="group" aria-label="What it’s evidence for">
          {PILLARS.map((p) => (
            <button key={p.key} type="button" aria-pressed={pillar === p.key} className={cn('yr-chip', pillar === p.key && 'is-active')} onClick={() => setPillar(p.key)}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="shopping-field-row yr-row-wide">
          <label className="shopping-field">
            <span>What you did</span>
            <input value={text} maxLength={200} autoFocus onChange={(e) => setText(e.target.value)} placeholder="Called home and actually listened" />
          </label>
          <label className="shopping-field">
            <span>Day</span>
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
      </div>
    </YearModal>
  )
}
