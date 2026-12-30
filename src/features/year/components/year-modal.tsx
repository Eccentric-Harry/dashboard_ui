import { useEffect, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface YearModalProps {
  title: string
  sub?: string
  wide?: boolean
  saveLabel?: string
  canSave: boolean
  busy: boolean
  onSave: () => void
  onClose: () => void
  onDelete?: () => void
  children: ReactNode
}

/** One form dialog for the route, in the app's shared modal grammar (a bottom sheet on phones). */
export function YearModal({ title, sub, wide, saveLabel = 'Save', canSave, busy, onSave, onClose, onDelete, children }: YearModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (canSave && !busy) onSave()
  }

  return createPortal(
    <div className="shopping-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className={cn('shopping-edit-modal yr-modal', wide && 'is-wide')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="shopping-modal-close" onClick={onClose} aria-label="Close">
          <X size={15} />
        </button>
        <h2 className="shopping-modal-title">{title}</h2>
        {sub && <p className="shopping-modal-sub">{sub}</p>}
        <form className="shopping-modal-form" onSubmit={submit}>
          {children}
          <div className={cn('shopping-modal-actions', !onDelete && 'is-end')}>
            {onDelete && (
              <button type="button" className="shopping-modal-delete" onClick={onDelete} disabled={busy}>
                <Trash2 size={14} /> Remove
              </button>
            )}
            <button type="submit" className="shopping-modal-save" disabled={!canSave || busy}>
              {busy ? <Loader2 className="spinner" size={16} /> : saveLabel}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}

interface ScaleProps {
  label: string
  words: readonly string[]
  value: number | null
  onChange: (value: number) => void
}

/** Five labelled choices, worst to best. */
export function Scale({ label, words, value, onChange }: ScaleProps) {
  return (
    <div className="yr-scale" role="radiogroup" aria-label={label}>
      {words.map((word, i) => (
        <button
          key={word}
          type="button"
          role="radio"
          aria-checked={value === i + 1}
          className={cn('yr-scale-option', value === i + 1 && 'is-active')}
          onClick={() => onChange(i + 1)}
        >
          {word}
        </button>
      ))}
    </div>
  )
}
