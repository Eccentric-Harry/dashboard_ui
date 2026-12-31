import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { answer, buildLesson, judge, progressOf, startLesson, type Exercise, type LessonState, type Verdict } from '@/lib/spanish-lesson'
import { cn } from '@/lib/utils'
import { yearService } from '@/services/year-service'
import { celebrationActions } from '@/store/celebration-store'
import { yearActions } from '@/store/year-store'
import type { Phrase, YearKit } from '@/types/year'
import { useSpanishVoice } from '../use-speech'
import { plural } from '../year-format'
import { Ajo } from './ajo'
import { ALSO_RIGHT, REPLIES, SPANISH_DECK } from './course'
import {
  BuildExercise, ChooseExercise, GapExercise, MatchExercise, MeetExercise, ReplyExercise, SayExercise, TypeExercise, type ExerciseProps,
} from './exercises'
import { lessonSoundOn, playLessonSound, setLessonSound, type LessonSound } from './lesson-sound'
import './spanish.css'

const CHEERS = ['¡Bien!', '¡Eso es!', '¡Muy bien!', '¡Perfecto!', '¡Así se dice!']

interface LessonScreenProps {
  phrases: Phrase[]
  kit: YearKit
  today: string
  onClose: () => void
  /** Another round, when there's one to offer. */
  onAgain: (() => void) | null
}

function Body(props: ExerciseProps) {
  const { exercise } = props
  switch (exercise.kind) {
    case 'meet': return <MeetExercise {...props} exercise={exercise} />
    case 'choose':
    case 'listen': return <ChooseExercise {...props} exercise={exercise} />
    case 'gap': return <GapExercise {...props} exercise={exercise} />
    case 'build': return <BuildExercise {...props} exercise={exercise} />
    case 'type': return <TypeExercise {...props} exercise={exercise} />
    case 'say': return <SayExercise {...props} exercise={exercise} />
    case 'reply': return <ReplyExercise {...props} exercise={exercise} />
    case 'match': return <MatchExercise {...props} exercise={exercise} />
  }
}

function verdictOf(exercise: Exercise, value: string, picks: number[]): Verdict {
  const { phrase } = exercise
  switch (exercise.kind) {
    case 'choose':
    case 'listen': return value === phrase.key ? 'right' : 'wrong'
    case 'gap': return value === exercise.answer ? 'right' : 'wrong'
    case 'reply': return value === exercise.right ? 'right' : 'wrong'
    case 'type': return judge(value, phrase.es, ALSO_RIGHT[phrase.key])
    case 'build': return judge(picks.map((i) => exercise.tiles[i]).join(' '), phrase.es, ALSO_RIGHT[phrase.key])
    default: return 'right'
  }
}

/** One lesson, full screen: one thing at a time, an answer at once, and what you missed comes back. */
export function LessonScreen({ phrases, kit, today, onClose, onAgain }: LessonScreenProps) {
  const voice = useSpanishVoice()
  const [soundOn, setSoundOn] = useState(lessonSoundOn)
  const [lesson, setLesson] = useState<LessonState>(() =>
    startLesson(buildLesson({ phrases, kit, deck: [...SPANISH_DECK, ...(kit.custom ?? [])], replies: REPLIES, canListen: voice !== null && lessonSoundOn() })),
  )
  const [value, setValue] = useState('')
  const [picks, setPicks] = useState<number[]>([])
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [unsaved, setUnsaved] = useState<LessonState['finished']>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLButtonElement>(null)
  const saving = useRef<Promise<void>>(Promise.resolve())

  const exercise = lesson.queue[0]
  const over = !exercise
  const play = (name: LessonSound) => {
    if (soundOn) playLessonSound(name)
  }

  // One at a time, so an older answer from the server never overwrites a newer one.
  const save = (items: LessonState['finished']) => {
    for (const item of items) {
      saving.current = saving.current.then(async () => {
        const res = await yearService.reviewPhrase(item.phrase.key, item.result)
        if (res.data && !res.error) yearActions.applyKit(res.data)
        else {
          setUnsaved((list) => [...list, item])
          toast.error('That one didn’t save. You can try again at the end.', { id: 'spanish-save' })
        }
      })
    }
  }

  const next = (right: boolean) => {
    const after = answer(lesson, right)
    save(after.finished.slice(lesson.finished.length))
    setLesson(after)
    setValue('')
    setPicks([])
    setVerdict(null)
    if (after.queue.length === 0) {
      play('done')
      celebrationActions.celebrate({ anchor: rootRef.current, label: 'Spanish done for today', once: { key: 'year-spanish', scope: today } })
    }
  }

  const reveal = (result: Verdict) => {
    setVerdict(result)
    play(result === 'wrong' ? 'wrong' : 'right')
    if (soundOn && exercise && exercise.kind !== 'listen') voice?.(exercise.kind === 'reply' ? exercise.right : exercise.phrase.es)
  }

  const kind = exercise?.kind
  const ready = verdict !== null || kind === 'meet' || kind === 'say' || (kind === 'build' ? picks.length > 0 : value.trim() !== '')
  const main = () => {
    if (!exercise) onClose()
    else if (kind === 'meet' || kind === 'match' || verdict) next(verdict !== 'wrong')
    else if (kind === 'say') {
      if (value) next(true)
      else {
        setValue('shown')
        if (soundOn) voice?.(exercise.phrase.es)
      }
    } else reveal(verdictOf(exercise, value, picks))
  }

  // A new phrase and a listening one speak for themselves.
  const spoken = kind === 'meet' || kind === 'listen' || kind === 'reply' ? `${lesson.done}:${exercise.phrase.es}` : null
  const speak = useRef<(text: string) => void>(() => undefined)
  useEffect(() => {
    speak.current = (text) => {
      if (soundOn) voice?.(text)
    }
  })
  useEffect(() => {
    if (!spoken) return
    const timer = window.setTimeout(() => speak.current(spoken.slice(spoken.indexOf(':') + 1)), 250)
    return () => window.clearTimeout(timer)
  }, [spoken])

  // Focus: in when it opens, on the next button once there's an answer, back out when it closes.
  useEffect(() => {
    const opener = document.activeElement
    rootRef.current?.focus()
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])
  useEffect(() => {
    if (verdict || over) mainRef.current?.focus()
    else if (!rootRef.current?.querySelector('input')) rootRef.current?.focus()
  }, [verdict, over, lesson.done])

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement
    if (event.key === 'Escape') onClose()
    else if (event.key === 'Tab') {
      const stops = [...(rootRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input') ?? [])]
      const edge = event.shiftKey ? stops[0] : stops.at(-1)
      if (target === edge || target === rootRef.current) {
        event.preventDefault()
        ;(event.shiftKey ? stops.at(-1) : stops[0])?.focus()
      }
    } else if (event.key === 'Enter') {
      // Enter moves on, except on the bar's own buttons, or while there's nothing to check yet.
      if (event.repeat) event.preventDefault()
      else if (ready && !target.closest('.esl-top, .esl-foot')) {
        event.preventDefault()
        main()
      }
    } else if (!verdict && target.tagName !== 'INPUT') {
      if (event.key === 'Backspace' && picks.length > 0) setPicks(picks.slice(0, -1))
      const option = /^[1-9]$/.test(event.key) ? rootRef.current?.querySelectorAll<HTMLButtonElement>('.esl-option')[Number(event.key) - 1] : null
      option?.click()
    }
  }

  const toggleSound = () => {
    setLessonSound(!soundOn)
    setSoundOn(!soundOn)
    if (soundOn && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  const giveUp = !verdict && (kind === 'type' || kind === 'build')
  const comesBack = exercise && kind !== 'reply' && (lesson.misses[exercise.phrase.key] ?? 0) < 2
  const label = over ? 'Done' : verdict || kind === 'meet' || kind === 'match' ? 'Continue' : kind === 'say' ? (value ? 'Yes, I had it' : 'Show me') : 'Check'

  return createPortal(
    <div className="esl-lesson" role="dialog" aria-modal="true" aria-label="Spanish lesson" ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown}>
      <header className="esl-top">
        <button type="button" className="esl-round" onClick={onClose} aria-label="Leave the lesson">
          <X size={19} />
        </button>
        <div className="esl-bar" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressOf(lesson) * 100)}>
          <i style={{ width: `${Math.max(4, progressOf(lesson) * 100)}%` }} />
        </div>
        <button type="button" className="esl-round" onClick={toggleSound} aria-pressed={soundOn} aria-label="Sound">
          {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </header>

      <main className="esl-body" key={over ? 'over' : `${lesson.done}:${exercise.id}`}>
        {exercise ? (
          <Body exercise={exercise} value={value} setValue={setValue} picks={picks} setPicks={setPicks} verdict={verdict} say={voice} soundOn={soundOn} />
        ) : (
          <div className="esl-end">
            <Ajo mood="happy" />
            <h2>¡Hecho!</h2>
            <p>{plural(lesson.finished.length, 'phrase')} practised. The gap before you see them again is what makes them stick.</p>
            <ul>
              {lesson.finished.map(({ phrase, result }) => (
                <li key={phrase.key}>
                  <b lang="es">{phrase.es}</b>
                  <span className={cn(result === 'GOT' && 'is-got')}>
                    {result === 'GOT' ? <><Check size={13} /> Got it</> : <><RotateCcw size={12} /> Tomorrow</>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>

      <footer className={cn('esl-foot', verdict && (verdict === 'wrong' ? 'is-wrong' : 'is-right'))}>
        <div>
          <div className="esl-feedback" aria-live="polite">
            {verdict && exercise && (
              <>
                <strong lang={verdict === 'wrong' ? undefined : 'es'}>{verdict === 'wrong' ? 'Not quite' : CHEERS[lesson.done % CHEERS.length]}</strong>
                <p>
                  {verdict === 'accents' && 'Mind the accents: '}
                  {verdict === 'spelling' && 'Small typo: '}
                  <b lang="es">{exercise.kind === 'reply' ? exercise.right : exercise.phrase.es}</b>{' '}
                  {exercise.kind === 'reply' ? exercise.en : exercise.phrase.en}
                  {verdict === 'wrong' && comesBack && <em>You’ll see it again in a moment.</em>}
                </p>
              </>
            )}
          </div>
          <div className="esl-go">
            {giveUp && <button type="button" className="esl-key is-plain" onClick={() => reveal('wrong')}>Show me</button>}
            {kind === 'say' && value && <button type="button" className="esl-key is-plain" onClick={() => next(false)}>Not yet</button>}
            {over && unsaved.length > 0 && (
              <button type="button" className="esl-key is-plain" onClick={() => { setUnsaved([]); save(unsaved) }}>Save {unsaved.length} again</button>
            )}
            {over && unsaved.length === 0 && onAgain && <button type="button" className="esl-key is-plain" onClick={onAgain}>One more</button>}
            <button type="button" className={cn('esl-key is-main', verdict === 'wrong' && 'is-coral')} ref={mainRef} disabled={!over && !ready} onClick={main}>{label}</button>
          </div>
        </div>
      </footer>
    </div>,
    document.body,
  )
}
