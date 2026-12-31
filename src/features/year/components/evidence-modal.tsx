import { useState } from 'react'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { evidenceLog } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { PillarKey, YearState } from '@/types/year'
import { HELLO_STEPS, PILLARS } from '../year-content'
import { dayMonth, plural } from '../year-format'
import { YearModal } from './year-modal'

/** Recent lines shown; the dialog has to fit the window without scrolling. */
const SHOWN = 4

/** One line of proof for something no other page records. */
export function EvidenceModal({ state, pillar: initial, today, onClose }: { state: YearState; pillar: PillarKey; today: string; onClose: () => void }) {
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

  const removeMoment = async (id: string) => {
    setBusy(true)
    const res = await yearService.deleteMoment(id)
    setBusy(false)
    if (res.error) toast.error(getErrorMessage(res.error, 'Could not remove that'))
    else yearActions.removeMoment(id)
  }

  const source = PILLARS.find((p) => p.key === pillar)!.source
  const log = evidenceLog(state, pillar, today, (key) => HELLO_STEPS.find((s) => s.key === key)?.title)

  return (
    <YearModal title="Evidence" sub="Something you did that the app can’t see. Small counts." canSave={text.trim() !== '' && date !== '' && date <= today} busy={busy} onSave={() => void save()} onClose={onClose}>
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
        {log.length > 0 && (
          <div>
            <p className="yr-kicker">Last four weeks</p>
            <ul className="yr-list is-tight">
              {log.slice(0, SHOWN).map((e, i) => (
                <li key={e.momentId ?? `${e.date}-${i}`}>
                  <div>
                    <b>{e.text ?? source}</b>
                    <span>{dayMonth(e.date)}</span>
                  </div>
                  {e.momentId && (
                    <button type="button" className="yr-icon-btn" disabled={busy} aria-label={`Remove: ${e.text}`} onClick={() => void removeMoment(e.momentId!)}>
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {log.length > SHOWN && <p className="yr-form-hint">And {plural(log.length - SHOWN, 'more', 'more')}.</p>}
          </div>
        )}
      </div>
    </YearModal>
  )
}
