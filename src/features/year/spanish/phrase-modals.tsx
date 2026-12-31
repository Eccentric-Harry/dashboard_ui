import { useState } from 'react'
import { Volume2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { KNOWN_BOX } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { Phrase, YearKit } from '@/types/year'
import { YearModal } from '../components/year-modal'
import { useSpanishVoice } from '../use-speech'
import type { Unit } from './course'

/** What a stop holds, to look through or practise. */
export function UnitModal({ unit, kit, onStart, onClose }: { unit: Unit; kit: YearKit; onStart: () => void; onClose: () => void }) {
  const say = useSpanishVoice()
  const box = (key: string) => kit.cards?.[key]?.box
  const sticking = unit.phrases.filter((p) => (box(p.key) ?? 0) >= KNOWN_BOX).length
  return (
    <YearModal title={unit.title} sub={`${sticking} of ${unit.phrases.length} sticking`} saveLabel="Practise these" canSave busy={false} onSave={onStart} onClose={onClose}>
      <ul className="yr-list is-tight esl-phrases">
        {unit.phrases.map((p) => {
          const at = box(p.key)
          const state = at === undefined ? 'New' : at >= KNOWN_BOX ? 'Sticking' : 'Learning'
          return (
            <li key={p.key}>
              <i className={cn('esl-dot', at !== undefined && (at >= KNOWN_BOX ? 'is-known' : 'is-learning'))} role="img" aria-label={state} title={state} />
              <div>
                <b lang="es">{p.es}</b>
                <span>{p.en}</span>
              </div>
              {say && (
                <button type="button" className="yr-icon-btn" aria-label={`Hear ${p.es}`} onClick={() => say(p.es)}>
                  <Volume2 size={15} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </YearModal>
  )
}

/** The user's own phrases: add one, or take one out. They come first in the next lesson. */
export function MyPhrasesModal({ custom, onClose }: { custom: Phrase[]; onClose: () => void }) {
  const [es, setEs] = useState('')
  const [en, setEn] = useState('')
  const [busy, setBusy] = useState(false)

  const add = async (phrase: { es: string; en: string }) => {
    setBusy(true)
    const res = await yearService.addPhrase(phrase.es, phrase.en)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not add that'))
      return false
    }
    yearActions.applyKit(res.data)
    return true
  }
  const save = async () => {
    if (!(await add({ es, en }))) return
    setEs('')
    setEn('')
  }
  const remove = async (gone: Phrase) => {
    const res = await yearService.deletePhrase(gone.key)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not remove that'))
      return
    }
    yearActions.applyKit(res.data)
    toast((t) => (
      <span className="yr-undo">
        Phrase removed
        <button type="button" onClick={() => { toast.dismiss(t.id); void add(gone) }}>Undo</button>
      </span>
    ))
  }

  return (
    <YearModal title="Your phrases" sub="What you wished you could say. These come first in your next lesson." canSave={es.trim() !== '' && en.trim() !== ''} busy={busy} onSave={() => void save()} onClose={onClose} saveLabel="Add">
      {custom.length > 0 && (
        <ul className="yr-list is-tight esl-phrases is-mine">
          {custom.map((p) => (
            <li key={p.key}>
              <div>
                <b lang="es">{p.es}</b>
                <span>{p.en}</span>
              </div>
              <button type="button" className="yr-icon-btn" aria-label={`Remove ${p.es}`} onClick={() => void remove(p)}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="yr-form">
        <label className="shopping-field">
          <span>In Spanish</span>
          <input lang="es" value={es} maxLength={120} onChange={(e) => setEs(e.target.value)} />
        </label>
        <label className="shopping-field">
          <span>What it means</span>
          <input value={en} maxLength={120} onChange={(e) => setEn(e.target.value)} />
        </label>
      </div>
    </YearModal>
  )
}
