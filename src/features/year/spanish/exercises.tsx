import { useState, type ReactNode } from 'react'
import { Snail, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Exercise, Verdict } from '@/lib/spanish-lesson'
import { Ajo, type AjoMood } from './ajo'
import { playLessonSound } from './lesson-sound'

export type Say = (text: string, slow?: boolean) => void

export interface ExerciseProps<E extends Exercise = Exercise> {
  exercise: E
  /** The option chosen or the text typed so far. */
  value: string
  setValue: (value: string) => void
  /** Tiles placed, in order. */
  picks: number[]
  setPicks: (picks: number[]) => void
  verdict: Verdict | null
  say: Say | null
  soundOn: boolean
}

type Of<K extends Exercise['kind']> = Extract<Exercise, { kind: K }>

function Bubble({ mood, children }: { mood: AjoMood; children: ReactNode }) {
  return (
    <div className="esl-talk">
      <Ajo mood={mood} />
      <div className="esl-bubble">{children}</div>
    </div>
  )
}

function Hear({ say, text, big }: { say: Say; text: string; big?: boolean }) {
  return (
    <span className={cn('esl-hear', big && 'is-big')}>
      <button type="button" className="esl-key is-blue" onClick={() => say(text)} aria-label="Play">
        <Volume2 size={big ? 34 : 17} />
      </button>
      {big && (
        <button type="button" className="esl-key is-blue is-slow" onClick={() => say(text, true)} aria-label="Play slowly">
          <Snail size={20} />
        </button>
      )}
    </span>
  )
}

interface Option {
  id: string
  text: string
  lang?: string
}

function Options({ options, answer, value, setValue, verdict }: { options: Option[]; answer: string } & Pick<ExerciseProps, 'value' | 'setValue' | 'verdict'>) {
  return (
    <div className="esl-options" role="radiogroup" aria-label="Answers">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={verdict !== null}
          className={cn('esl-key esl-option', value === o.id && 'is-picked', verdict && o.id === answer && 'is-right', verdict === 'wrong' && value === o.id && 'is-wrong')}
          onClick={() => setValue(o.id)}
        >
          <kbd aria-hidden="true">{i + 1}</kbd>
          <span lang={o.lang}>{o.text}</span>
        </button>
      ))}
    </div>
  )
}

const moodFor = (verdict: Verdict | null, before: AjoMood): AjoMood => (verdict === null ? before : verdict === 'wrong' ? 'thinking' : 'happy')

export function MeetExercise({ exercise: { phrase }, say }: ExerciseProps<Of<'meet'>>) {
  return (
    <>
      <h2 className="esl-ask">New one. Say it with Ajo.</h2>
      <Bubble mood="happy">
        <b className="esl-es" lang="es">{phrase.es}</b>
        {say && <Hear say={say} text={phrase.es} />}
        <span className="esl-bubble-en">{phrase.en}</span>
      </Bubble>
    </>
  )
}

export function ChooseExercise(props: ExerciseProps<Of<'choose' | 'listen'>>) {
  const { exercise, say, verdict } = props
  const listening = exercise.kind === 'listen'
  return (
    <>
      <h2 className="esl-ask">{listening ? 'What did you hear?' : 'How do you say this?'}</h2>
      {listening && say ? (
        <div className="esl-listen">
          <Ajo mood={moodFor(verdict, 'listening')} />
          <Hear say={say} text={exercise.phrase.es} big />
        </div>
      ) : (
        <Bubble mood={moodFor(verdict, 'calm')}><b>{exercise.phrase.en}</b></Bubble>
      )}
      <Options {...props} answer={exercise.phrase.key} options={exercise.options.map((p) => (listening ? { id: p.key, text: p.en } : { id: p.key, text: p.es, lang: 'es' }))} />
    </>
  )
}

export function GapExercise(props: ExerciseProps<Of<'gap'>>) {
  const { exercise, value, verdict } = props
  return (
    <>
      <h2 className="esl-ask">Which word is missing?</h2>
      <Bubble mood={moodFor(verdict, 'thinking')}>
        <b className="esl-es" lang="es">
          {exercise.before}
          <span className="esl-hole">{value || '\u00a0'}</span>
          {exercise.after}
        </b>
        <span className="esl-bubble-en">{exercise.phrase.en}</span>
      </Bubble>
      <Options {...props} answer={exercise.answer} options={exercise.options.map((w) => ({ id: w, text: w, lang: 'es' }))} />
    </>
  )
}

export function BuildExercise({ exercise, picks, setPicks, verdict }: ExerciseProps<Of<'build'>>) {
  const locked = verdict !== null
  return (
    <>
      <h2 className="esl-ask">Build it in Spanish</h2>
      <Bubble mood={moodFor(verdict, 'calm')}><b>{exercise.phrase.en}</b></Bubble>
      <div className={cn('esl-line', verdict && (verdict === 'wrong' ? 'is-wrong' : 'is-right'))} aria-label="Your answer">
        {picks.map((tile, at) => (
          <button key={tile} type="button" lang="es" className="esl-key esl-tile" disabled={locked} aria-label={`Take out ${exercise.tiles[tile]}`} onClick={() => setPicks(picks.filter((_, i) => i !== at))}>
            {exercise.tiles[tile]}
          </button>
        ))}
      </div>
      <div className="esl-tiles" role="group" aria-label="Words">
        {exercise.tiles.map((word, i) => (
          <button key={i} type="button" lang="es" className={cn('esl-key esl-tile', picks.includes(i) && 'is-used')} disabled={locked || picks.includes(i)} onClick={() => setPicks([...picks, i])}>
            {word}
          </button>
        ))}
      </div>
    </>
  )
}

const ACCENTS = ['á', 'é', 'í', 'ó', 'ú', 'ñ']

export function TypeExercise({ exercise, value, setValue, verdict }: ExerciseProps<Of<'type'>>) {
  return (
    <>
      <h2 className="esl-ask">Write it in Spanish</h2>
      <Bubble mood={moodFor(verdict, 'thinking')}>
        <b>{exercise.phrase.en}</b>
        <span className="esl-mask" aria-label="First letters">{exercise.mask}</span>
      </Bubble>
      <input
        className={cn('esl-input', verdict && (verdict === 'wrong' ? 'is-wrong' : 'is-right'))}
        lang="es" autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
        aria-label="Your answer" placeholder="En español…" maxLength={140} value={value} readOnly={verdict !== null}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="esl-accents">
        {ACCENTS.map((c) => (
          <button key={c} type="button" className="esl-key" disabled={verdict !== null} aria-label={`Type ${c}`}
            onClick={(e) => { setValue(value + c); e.currentTarget.closest('.esl-body')?.querySelector('input')?.focus() }}>
            {c}
          </button>
        ))}
        <span>Accents don’t have to be right.</span>
      </div>
    </>
  )
}

export function SayExercise({ exercise: { phrase }, value, say }: ExerciseProps<Of<'say'>>) {
  return (
    <>
      <h2 className="esl-ask">Say it out loud, no help</h2>
      <Bubble mood={value ? 'happy' : 'listening'}>
        <b>{phrase.en}</b>
        {value && <span className="esl-shown" lang="es">{phrase.es}</span>}
        {value && say && <Hear say={say} text={phrase.es} />}
      </Bubble>
      {value && <p className="esl-meaning">Did you say it like that?</p>}
    </>
  )
}

export function ReplyExercise(props: ExerciseProps<Of<'reply'>>) {
  const { exercise, say, verdict } = props
  return (
    <>
      <h2 className="esl-ask">Ajo asks. What do you answer?</h2>
      <Bubble mood={moodFor(verdict, 'calm')}>
        <b className="esl-es" lang="es">{exercise.phrase.es}</b>
        {say && <Hear say={say} text={exercise.phrase.es} />}
      </Bubble>
      <Options {...props} answer={exercise.right} options={exercise.options.map((text) => ({ id: text, text, lang: 'es' }))} />
    </>
  )
}

/** Tap a phrase, then its meaning. A wrong pair only wobbles. */
export function MatchExercise({ exercise, say, soundOn, setValue }: ExerciseProps<Of<'match'>>) {
  const [held, setHeld] = useState<{ side: 'es' | 'en'; key: string } | null>(null)
  const [paired, setPaired] = useState<string[]>([])
  const [slip, setSlip] = useState<string[]>([])

  const tap = (side: 'es' | 'en', key: string, es: string) => {
    setSlip([])
    if (side === 'es' && soundOn) say?.(es)
    if (!held || held.side === side) {
      setHeld({ side, key })
      return
    }
    setHeld(null)
    if (held.key !== key) {
      setSlip([`${held.side}:${held.key}`, `${side}:${key}`])
      return
    }
    const next = [...paired, key]
    setPaired(next)
    if (soundOn) playLessonSound('tap')
    if (next.length === exercise.pairs.length) setValue('done')
  }

  const column = (side: 'es' | 'en') =>
    (side === 'es' ? exercise.left : exercise.right).map((p) => (
      <button
        key={p.key}
        type="button"
        lang={side}
        aria-pressed={held?.side === side && held.key === p.key}
        disabled={paired.includes(p.key)}
        className={cn('esl-key esl-pair', held?.side === side && held.key === p.key && 'is-picked', paired.includes(p.key) && 'is-right', slip.includes(`${side}:${p.key}`) && 'is-slip')}
        onClick={() => tap(side, p.key, p.es)}
      >
        {side === 'es' ? p.es : p.en}
      </button>
    ))

  return (
    <>
      <h2 className="esl-ask">Last one. Match the pairs.</h2>
      <div className="esl-match">
        <div>{column('es')}</div>
        <div>{column('en')}</div>
      </div>
    </>
  )
}
