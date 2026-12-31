import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { formatFinish, formatKm, parseFinish, runForRace } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { celebrationActions } from '@/store/celebration-store'
import { yearActions } from '@/store/year-store'
import type { Race, RaceStatus, YearRun } from '@/types/year'
import { YearModal } from './year-modal'

const DISTANCES = [
  { km: 5, label: '5K' },
  { km: 10, label: '10K' },
  { km: 21.1, label: 'Half' },
  { km: 42.2, label: 'Marathon' },
]

interface RaceModalProps {
  race: Race | null
  runs: YearRun[]
  today: string
  onClose: () => void
}

/** Add or edit a race. Once its day has come it can become a medal. */
export function RaceModal({ race, runs, today, onClose }: RaceModalProps) {
  const [name, setName] = useState(race?.name ?? '')
  const [date, setDate] = useState(race?.date ?? '')
  const [km, setKm] = useState(race ? String(race.distanceKm) : '')
  const [city, setCity] = useState(race?.city ?? '')
  const [bib, setBib] = useState(race?.bib ?? '')
  const [url, setUrl] = useState(race?.url ?? '')
  const [picked, setPicked] = useState<RaceStatus | null>(race && race.status !== 'PLANNED' ? race.status : null)
  const [finish, setFinish] = useState(race?.finishSeconds ? formatFinish(race.finishSeconds) : '')
  const [memory, setMemory] = useState(race?.memory ?? '')
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLDivElement>(null)

  const past = date !== '' && date <= today
  // A race dated in the past was run unless they say otherwise.
  const status: RaceStatus = past ? (picked ?? 'FINISHED') : 'PLANNED'
  const distance = Number(km)
  const finishSeconds = finish.trim() ? parseFinish(finish) : null
  const badTime = status === 'FINISHED' && finish.trim() !== '' && finishSeconds == null
  const badUrl = url.trim() !== '' && !/^https?:\/\/.+/.test(url.trim())
  const logged = status === 'FINISHED' && finish.trim() === '' ? runForRace(date, distance, runs) : null
  const valid = name.trim() !== '' && date !== '' && distance >= 0.5 && distance <= 250 && !badTime && !badUrl

  const save = async () => {
    setBusy(true)
    const payload = {
      name, date, distanceKm: distance, city, bib, url: url.trim(), status, memory,
      finishSeconds: status === 'FINISHED' ? finishSeconds : null,
    }
    const res = race ? await yearService.updateRace(race.id, payload) : await yearService.createRace(payload)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that race'))
      return
    }
    yearActions.applyRace(res.data)
    if (res.data.status === 'FINISHED' && race?.status !== 'FINISHED') {
      celebrationActions.celebrate({ anchor: formRef.current, label: 'Race finished', detail: res.data.name })
    }
    onClose()
  }

  const remove = async () => {
    if (!race) return
    setBusy(true)
    const res = await yearService.deleteRace(race.id)
    setBusy(false)
    if (res.error) {
      toast.error(getErrorMessage(res.error, 'Could not remove that race'))
      return
    }
    yearActions.removeRace(race.id)
    onClose()
  }

  return (
    <YearModal
      title={race ? race.name : 'Add a race'}
      canSave={valid}
      busy={busy}
      onSave={() => void save()}
      onClose={onClose}
      onDelete={race ? () => void remove() : undefined}
      saveLabel={status === 'FINISHED' && race?.status !== 'FINISHED' ? 'Hang the medal' : 'Save'}
    >
      <div className="yr-form" ref={formRef}>
        <div className="shopping-field-row yr-row-wide">
          <label className="shopping-field">
            <span>Race</span>
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="City 10K" autoFocus={!race} />
          </label>
          <label className="shopping-field">
            <span>Day</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <div className="shopping-field">
          <span id="race-distance">Distance</span>
          <div className="yr-chip-row" role="group" aria-labelledby="race-distance">
            {DISTANCES.map((d) => (
              <button key={d.label} type="button" aria-pressed={distance === d.km} className={cn('yr-chip', distance === d.km && 'is-active')} onClick={() => setKm(String(d.km))}>
                {d.label}
              </button>
            ))}
            <span className="yr-km-input">
              <input type="number" inputMode="decimal" step="0.1" min="0.5" max="250" value={km} onChange={(e) => setKm(e.target.value)} aria-label="Distance in kilometres" />
              km
            </span>
          </div>
        </div>
        <div className="shopping-field-row yr-row-wide">
          <label className="shopping-field">
            <span>Where <small>optional</small></span>
            <input value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label className="shopping-field">
            <span>Bib <small>optional</small></span>
            <input value={bib} maxLength={12} onChange={(e) => setBib(e.target.value)} />
          </label>
        </div>
        {past ? (
          <>
            <div className="yr-chip-row" role="group" aria-label="How it went">
              <button type="button" aria-pressed={status === 'FINISHED'} className={cn('yr-chip', status === 'FINISHED' && 'is-active')} onClick={() => setPicked('FINISHED')}>
                I finished it
              </button>
              <button type="button" aria-pressed={status === 'SKIPPED'} className={cn('yr-chip', status === 'SKIPPED' && 'is-active')} onClick={() => setPicked('SKIPPED')}>
                Didn’t run this one
              </button>
            </div>
            {status === 'FINISHED' && (
              <div className="shopping-field-row">
                <label className="shopping-field">
                  <span>Time <small>optional</small></span>
                  <input value={finish} onChange={(e) => setFinish(e.target.value)} placeholder="1:10:15" aria-invalid={badTime} />
                </label>
                <label className="shopping-field">
                  <span>Remember it by <small>optional</small></span>
                  <input value={memory} maxLength={200} onChange={(e) => setMemory(e.target.value)} />
                </label>
              </div>
            )}
            {logged?.seconds != null && (
              <button type="button" className="yr-soft-btn yr-use-run" onClick={() => setFinish(formatFinish(logged.seconds!))}>
                Use {formatFinish(logged.seconds)}, your moving time over {formatKm(logged.km)} km that day
              </button>
            )}
            {badTime && <p className="yr-form-note">Write the time as 32:15 or 1:10:15.</p>}
          </>
        ) : (
          <label className="shopping-field">
            <span>Registration link <small>optional</small></span>
            <input type="url" inputMode="url" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://" aria-invalid={badUrl} />
          </label>
        )}
      </div>
    </YearModal>
  )
}
