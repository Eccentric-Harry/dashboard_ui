import { useRef, useState } from 'react'
import { Plus, Volume2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { spanishDay, weekOf } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { celebrationActions } from '@/store/celebration-store'
import { yearActions } from '@/store/year-store'
import type { Phrase, PhraseResult, YearKit } from '@/types/year'
import { useSpanishVoice } from '../use-speech'
import { SPANISH_DECK } from '../year-content'
import { plural } from '../year-format'
import { YearModal } from './year-modal'

/** English first, say it, then check: recalling a phrase is what makes it stick. */
export function SpanishView({ kit, today }: { kit: YearKit; today: string }) {
  const day = spanishDay(kit, SPANISH_DECK, today)
  // The session's own list: the kit changes under it with every answer.
  const [queue, setQueue] = useState<Phrase[]>(day.queue)
  const [said, setSaid] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const cardRef = useRef<HTMLElement>(null)
  const say = useSpanishVoice()

  const phrase = queue[0]
  const week = weekOf(today)
  const practised = new Set(kit.practised ?? [])
  const custom = kit.custom ?? []

  const reveal = () => {
    setRevealed(true)
    say?.(phrase.es)
  }

  const answer = async (result: PhraseResult) => {
    setBusy(true)
    const res = await yearService.reviewPhrase(phrase.key, result)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that'))
      return
    }
    yearActions.applyKit(res.data)
    const rest = queue.slice(1)
    const next = result === 'AGAIN' ? [...rest, phrase] : rest
    setQueue(next)
    setSaid((n) => n + 1)
    setRevealed(false)
    if (next.length === 0) {
      celebrationActions.celebrate({
        anchor: cardRef.current,
        label: 'Spanish done for today',
        once: { key: 'year-spanish', scope: today },
      })
    }
  }

  const addMore = (added: YearKit) => {
    yearActions.applyKit(added)
    setQueue((q) => {
      const known = new Set(q.map((p) => p.key))
      return [...q, ...spanishDay(added, SPANISH_DECK, today).queue.filter((p) => p.key.startsWith('own-') && !known.has(p.key))]
    })
    setAdding(false)
  }

  const remove = async (key: string) => {
    const res = await yearService.deletePhrase(key)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not remove that'))
      return
    }
    yearActions.applyKit(res.data)
    if (phrase?.key === key) setRevealed(false)
    setQueue((q) => q.filter((p) => p.key !== key))
  }

  return (
    <>
      <div className="yr-grid is-top">
        <article className="yr-card yr-phrase-card" ref={cardRef}>
          {phrase ? (
            <>
              <p className="yr-kicker">{plural(queue.length, 'phrase')} to go</p>
              <p className="yr-prompt">Say this in Spanish, out loud</p>
              <h2 className="yr-headline">{phrase.en}</h2>
              <div className="yr-reveal" aria-live="polite">
                {revealed && (
                  <>
                    <p className="yr-es" lang="es">{phrase.es}</p>
                    {say && (
                      <button type="button" className="yr-icon-btn" aria-label="Hear it again" onClick={() => say(phrase.es)}>
                        <Volume2 size={16} />
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className="yr-actions">
                {revealed ? (
                  <>
                    <button type="button" className="yr-soft-btn" disabled={busy} onClick={() => void answer('AGAIN')}>Not yet</button>
                    <button type="button" className="yr-soft-btn" disabled={busy} onClick={() => void answer('NEARLY')}>Nearly</button>
                    <button type="button" className="yr-soft-btn is-accent" disabled={busy} onClick={() => void answer('GOT')}>Got it</button>
                  </>
                ) : (
                  <button type="button" className="yr-soft-btn is-accent" onClick={reveal}>Check</button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="yr-kicker">Spanish</p>
              <h2 className="yr-headline">Hecho. Done for today.</h2>
              <p className="yr-sub">
                {said > 0 ? `You spoke ${plural(said, 'time')}. ` : ''}The gap before the next round is what makes them stick, so there’s nothing to catch up on.
              </p>
            </>
          )}
        </article>

        <article className="yr-card">
          <p className="yr-kicker">So far</p>
          <h2 className="yr-headline">{plural(day.known, 'phrase')} sticking</h2>
          <p className="yr-sub">{day.started} of {day.total} started. A phrase counts once you’ve remembered it days apart.</p>
          <div className="yr-days is-large" role="img" aria-label={`Practised ${plural(week.filter((d) => practised.has(d)).length, 'day')} this week`}>
            {week.map((d, i) => (
              <span key={d} className={cn(practised.has(d) && 'is-on', d > today && 'is-ahead', d === today && 'is-today')}>
                <i />
                {'MTWTFSS'[i]}
              </span>
            ))}
          </div>

          <header className="yr-card-head yr-own-head">
            <h3>Your phrases</h3>
            <button type="button" className="yr-soft-btn" onClick={() => setAdding(true)}>
              <Plus size={13} /> Add one
            </button>
          </header>
          {custom.length === 0 ? (
            <p className="yr-sub">Add what you wished you could say today. Yours come up before the starter deck.</p>
          ) : (
            <ul className="yr-list">
              {custom.map((p) => (
                <li key={p.key}>
                  <div>
                    <b lang="es">{p.es}</b>
                    <span>{p.en}</span>
                  </div>
                  <button type="button" className="yr-icon-btn" aria-label={`Remove ${p.es}`} onClick={() => void remove(p.key)}>
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
      {adding && <PhraseModal onClose={() => setAdding(false)} onAdded={addMore} />}
    </>
  )
}

function PhraseModal({ onClose, onAdded }: { onClose: () => void; onAdded: (kit: YearKit) => void }) {
  const [es, setEs] = useState('')
  const [en, setEn] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    const res = await yearService.addPhrase(es, en)
    setBusy(false)
    if (res.error || !res.data) toast.error(getErrorMessage(res.error, 'Could not add that'))
    else onAdded(res.data)
  }
  return (
    <YearModal title="Add a phrase" canSave={es.trim() !== '' && en.trim() !== ''} busy={busy} onSave={() => void save()} onClose={onClose} saveLabel="Add">
      <div className="yr-form">
        <label className="shopping-field">
          <span>In Spanish</span>
          <input lang="es" value={es} maxLength={120} autoFocus onChange={(e) => setEs(e.target.value)} />
        </label>
        <label className="shopping-field">
          <span>What it means</span>
          <input value={en} maxLength={120} onChange={(e) => setEn(e.target.value)} />
        </label>
      </div>
    </YearModal>
  )
}
