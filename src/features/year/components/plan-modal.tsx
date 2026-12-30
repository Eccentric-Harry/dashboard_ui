import { useState } from 'react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { FocusKey, PillarKey, Season, YearPlan } from '@/types/year'
import { FOCUSES, PILLARS, SEASON_MONTHS, SUGGESTED_SEASONS } from '../year-content'
import { YearModal } from './year-modal'

interface PlanModalProps {
  plan: YearPlan | null
  year: number
  onClose: () => void
}

/** Who you're becoming, and what leads each season. */
export function PlanModal({ plan, year, onClose }: PlanModalProps) {
  const [statements, setStatements] = useState<Record<PillarKey, string>>(
    () => Object.fromEntries(PILLARS.map((p) => [p.key, plan?.statements[p.key] ?? p.statement])) as Record<PillarKey, string>,
  )
  const [seasons, setSeasons] = useState<Season[]>(() =>
    SUGGESTED_SEASONS.map((s) => plan?.seasons.find((x) => x.quarter === s.quarter) ?? s),
  )
  const [busy, setBusy] = useState(false)

  const change = (quarter: number, edit: (season: Season) => Season) =>
    setSeasons((all) => all.map((s) => (s.quarter === quarter ? edit(s) : s)))
  const setKeep = (quarter: number, slot: number, value: string) =>
    change(quarter, (s) => {
      const keep: (FocusKey | '')[] = [s.keep[0] ?? '', s.keep[1] ?? '']
      keep[slot] = value as FocusKey | ''
      return { ...s, keep: [...new Set(keep.filter((k): k is FocusKey => k !== ''))] }
    })

  const save = async () => {
    setBusy(true)
    const res = await yearService.savePlan({ statements, seasons })
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save your year'))
      return
    }
    yearActions.applyPlan(res.data)
    onClose()
  }

  return (
    <YearModal title={`Your ${year}`} sub="Write it as if it’s already true. One thing leads each season; up to two others just stay warm." wide canSave busy={busy} onSave={() => void save()} onClose={onClose}>
      <div className="yr-plan-form">
        <div className="yr-form">
          {PILLARS.map((p) => (
            <label key={p.key} className="shopping-field">
              <span>{p.name}</span>
              <input value={statements[p.key]} maxLength={160} onChange={(e) => setStatements((s) => ({ ...s, [p.key]: e.target.value }))} />
            </label>
          ))}
        </div>
        <div className="yr-form">
          {seasons.map((s) => (
            <fieldset key={s.quarter} className="yr-season-field">
              <legend>{SEASON_MONTHS[s.quarter - 1]}</legend>
              <div className="shopping-field">
                <select aria-label="Leads" value={s.lead} onChange={(e) => change(s.quarter, (x) => ({ ...x, lead: e.target.value as FocusKey, keep: x.keep.filter((k) => k !== e.target.value) }))}>
                  {FOCUSES.map((f) => (
                    <option key={f.key} value={f.key}>Lead: {f.name}</option>
                  ))}
                </select>
              </div>
              <div className="shopping-field-row is-even">
                {[0, 1].map((slot) => (
                  <div key={slot} className="shopping-field">
                    <select aria-label={`Keep warm ${slot + 1}`} value={s.keep[slot] ?? ''} onChange={(e) => setKeep(s.quarter, slot, e.target.value)}>
                      <option value="">Nothing else</option>
                      {FOCUSES.filter((f) => f.key !== s.lead && f.key !== s.keep[1 - slot]).map((f) => (
                        <option key={f.key} value={f.key}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
    </YearModal>
  )
}
