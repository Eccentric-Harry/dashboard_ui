import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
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
  /** The remove button, then what it says when asked to be sure. */
  deleteLabel?: [string, string]
  children: ReactNode
}

/** One form dialog for the route, in the app's shared modal grammar (a bottom sheet on phones). */
export function YearModal({ title, sub, wide, saveLabel = 'Save', canSave, busy, onSave, onClose, onDelete, deleteLabel = ['Remove', 'Remove for good'], children }: YearModalProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [sure, setSure] = useState(false)

  // Focus starts inside, stays inside, and goes back to whatever opened the dialog.
  useEffect(() => {
    const opener = document.activeElement
    const box = boxRef.current
    if (box && !box.contains(opener)) box.focus()
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])
  const trap = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Tab' || !boxRef.current) return
    const stops = [...boxRef.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter((el) => !el.matches(':disabled'))
    const edge = event.shiftKey ? stops[0] : stops.at(-1)
    if (document.activeElement === edge || document.activeElement === boxRef.current) {
      event.preventDefault()
      ;(event.shiftKey ? stops.at(-1) : stops[0])?.focus()
    }
  }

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
        ref={boxRef}
        tabIndex={-1}
        onKeyDown={trap}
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
              <button type="button" className="shopping-modal-delete" onClick={() => (sure ? onDelete() : setSure(true))} onBlur={() => setSure(false)} disabled={busy}>
                <Trash2 size={14} /> {deleteLabel[sure ? 1 : 0]}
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
