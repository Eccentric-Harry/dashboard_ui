import { useState } from 'react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { weekOf } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { FocusKey, PromisePayload } from '@/types/year'
import { focusOf, PROMISE_STARTERS } from '../year-content'
import { weekday } from '../year-format'
import { YearModal } from './year-modal'

interface PromiseModalProps {
  initial: PromisePayload
  focuses: FocusKey[]
  today: string
  editing: boolean
  onClose: () => void
}

/** "When…, I'll…" — naming the moment is what makes a plan more than a wish. */
export function PromiseModal({ initial, focuses, today, editing, onClose }: PromiseModalProps) {
  const [form, setForm] = useState<PromisePayload>({
    focus: initial.focus, cue: initial.cue, action: initial.action, small: initial.small, days: initial.days, remindAt: initial.remindAt,
  })
  const [busy, setBusy] = useState(false)
  const week = weekOf(today)
  const set = (change: Partial<PromisePayload>) => setForm((f) => ({ ...f, ...change }))
  const left = form.days.filter((d) => week[d - 1] >= today).length

  const save = async () => {
    setBusy(true)
    const res = await yearService.savePromise(form)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save your week'))
      return
    }
    yearActions.applyPromise(res.data)
    // Reminders live on the calendar, so the pages showing it need a fresh read.
    if (form.remindAt || initial.remindAt) window.dispatchEvent(new CustomEvent('calendar-updated'))
    onClose()
  }

  return (
    <YearModal
      title={editing ? 'Change this week' : 'Plan this week'}
      sub="Tie it to something that already happens. Make it small enough for a bad week."
      canSave={[form.cue, form.action, form.small].every((t) => t.trim() !== '') && form.days.length > 0 && (editing || left > 0)}
      busy={busy}
      onSave={() => void save()}
      onClose={onClose}
    >
      <div className="yr-form">
        {focuses.length > 1 && (
          <div className="yr-chip-row" role="group" aria-label="What it’s for">
            {focuses.map((key) => (
              <button key={key} type="button" aria-pressed={form.focus === key} className={cn('yr-chip', form.focus === key && 'is-active')} onClick={() => form.focus !== key && set({ focus: key, ...PROMISE_STARTERS[key] })}>
                {focusOf(key).name}
              </button>
            ))}
          </div>
        )}
        <div className="shopping-field-row is-even yr-stack">
          <label className="shopping-field">
            <span>When</span>
            <input value={form.cue} maxLength={80} onChange={(e) => set({ cue: e.target.value })} placeholder="I finish work" />
          </label>
          <label className="shopping-field">
            <span>I’ll</span>
            <input value={form.action} maxLength={100} onChange={(e) => set({ action: e.target.value })} placeholder="run 20 easy minutes" />
          </label>
        </div>
        <label className="shopping-field">
          <span>If the day goes wrong, I’ll still</span>
          <input value={form.small} maxLength={100} onChange={(e) => set({ small: e.target.value })} placeholder="walk for ten minutes" />
        </label>
        <div className="shopping-field">
          <span id="promise-days">On</span>
          <div className="yr-day-row" role="group" aria-labelledby="promise-days">
            {week.map((date, i) => {
              const on = form.days.includes(i + 1)
              return (
                <button key={date} type="button" aria-pressed={on} aria-label={weekday(date)} className={cn('yr-chip', on && 'is-active')} onClick={() => set({ days: on ? form.days.filter((d) => d !== i + 1) : [...form.days, i + 1].sort() })}>
                  {weekday(date).slice(0, 3)}
                </button>
              )
            })}
          </div>
        </div>
        <label className="shopping-field yr-remind">
          <span>Remind me at <small>optional</small></span>
          <input type="time" value={form.remindAt ?? ''} onChange={(e) => set({ remindAt: e.target.value || null })} />
        </label>
        <p className="yr-form-hint">
          {form.days.length > 0 && left === 0
            ? 'Those days have passed this week. Pick one that’s still ahead, or do a short one any day.'
            : form.remindAt
              ? 'It goes on your calendar for each day left this week, and reminds you there.'
              : 'Two or three days is plenty to start.'}
        </p>
      </div>
    </YearModal>
  )
}
