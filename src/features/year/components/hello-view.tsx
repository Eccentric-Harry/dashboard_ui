import { useState } from 'react'
import { Check, MessageCircle, Pencil, Shuffle } from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { helloGap, MIN_GUESSES, nextStep, openFollowUps } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { celebrationActions } from '@/store/celebration-store'
import { yearActions } from '@/store/year-store'
import type { YearState } from '@/types/year'
import { HELLO_STEPS, HOW_IT_WENT, KEEP_GOING, STORY_QUESTIONS, type StoryQuestion } from '../year-content'
import { dayMonth, plural } from '../year-format'
import { Scale, YearModal } from './year-modal'

/** The guess made before a hello, kept on this device until it's logged. */
const GUESS_KEY = 'year_hello_guess'
interface Guess {
  step: string
  expected: number
}

function readGuess(): Guess | null {
  try {
    const guess = JSON.parse(localStorage.getItem(GUESS_KEY) ?? 'null') as Guess | null
    return guess && HELLO_STEPS.some((s) => s.key === guess.step) && guess.expected >= 1 && guess.expected <= 5 ? guess : null
  } catch {
    return null
  }
}

function keepGuess(guess: Guess | null) {
  try {
    if (guess) localStorage.setItem(GUESS_KEY, JSON.stringify(guess))
    else localStorage.removeItem(GUESS_KEY)
  } catch {
    // storage blocked — the guess lasts until the page closes
  }
}

export function HelloView({ state, today }: { state: YearState; today: string }) {
  const [guess, setGuess] = useState(readGuess)
  const [stepKey, setStepKey] = useState(() => guess?.step ?? nextStep(HELLO_STEPS, state.moments).key)
  const [logging, setLogging] = useState(false)
  const [story, setStory] = useState<StoryQuestion | null>(null)
  const [lineIndex, setLineIndex] = useState(() => Number(today.slice(8)) % KEEP_GOING.length)

  const index = HELLO_STEPS.findIndex((s) => s.key === stepKey)
  const step = HELLO_STEPS[index]
  const expected = guess?.step === stepKey ? guess.expected : null
  const gap = helloGap(state.moments)
  const followUps = openFollowUps(state.moments)
  const stories = state.kit.stories ?? {}

  const choose = (value: number) => {
    const next = { step: stepKey, expected: value }
    setGuess(next)
    keepGuess(next)
  }
  const swap = () => {
    setGuess(null)
    keepGuess(null)
    setStepKey(HELLO_STEPS[(index + 1) % HELLO_STEPS.length].key)
  }
  const logged = () => {
    setGuess(null)
    keepGuess(null)
    setLogging(false)
    // The store already holds the new hello by now.
    setStepKey(HELLO_STEPS[(index + 1) % HELLO_STEPS.length].key)
  }
  const asked = async (id: string) => {
    const res = await yearService.markFollowedUp(id)
    if (res.error || !res.data) toast.error(getErrorMessage(res.error, 'Could not save that'))
    else yearActions.applyMoment(res.data)
  }

  return (
    <>
      <div className="yr-grid">
        <article className="yr-card yr-hello">
          <header className="yr-card-head">
            <p className="yr-kicker">A small hello</p>
            <button type="button" className="yr-icon-btn" aria-label="Show a different one" onClick={swap}>
              <Shuffle size={14} />
            </button>
          </header>
          <h2 className="yr-headline">{step.title}</h2>
          <p className="yr-sub">{step.how}</p>
          <p className="yr-well yr-line">“{step.line}”</p>

          <p className="yr-question">{expected ? 'Your guess is in. Go and find out.' : 'Before you go: how will it go?'}</p>
          <Scale label="How you think it will go" words={HOW_IT_WENT} value={expected} onChange={choose} />
          <div className="yr-actions">
            <button type="button" className={cn('yr-soft-btn', expected && 'is-accent')} onClick={() => setLogging(true)}>
              <MessageCircle size={13} /> I did it
            </button>
          </div>
        </article>

        <article className="yr-card">
          <p className="yr-kicker">Guess and reality</p>
          {gap.guessed >= MIN_GUESSES ? (
            <>
              <h2 className="yr-headline">
                {gap.asGoodOrBetter} of {gap.guessed} went as well as you guessed, or better.
              </h2>
              <dl className="yr-gap">
                <GapBar label="You guessed" value={gap.expected} />
                <GapBar label="It went" value={gap.actual} actual />
              </dl>
            </>
          ) : (
            <>
              <h2 className="yr-headline">People usually like talking to you more than you expect.</h2>
              <p className="yr-sub">
                Don’t take that on trust. Guess before {plural(MIN_GUESSES - gap.guessed, 'more hello', 'more hellos')} and you’ll have your own numbers.
              </p>
            </>
          )}
          <div className="yr-well yr-keep-going">
            <div>
              <p className="yr-kicker">When it goes quiet</p>
              <p className="yr-line">“{KEEP_GOING[lineIndex]}”</p>
            </div>
            <button type="button" className="yr-icon-btn" aria-label="Another question" onClick={() => setLineIndex((i) => (i + 1) % KEEP_GOING.length)}>
              <Shuffle size={14} />
            </button>
          </div>
        </article>
      </div>

      <div className="yr-grid is-top">
        <article className="yr-card">
          <h2 className="yr-headline is-small">Ask next time</h2>
          {followUps.length === 0 ? (
            <p className="yr-sub">After a hello, note one thing to ask about later. Remembering is most of being good with people.</p>
          ) : (
            <ul className="yr-list">
              {followUps.slice(0, 6).map((m) => (
                <li key={m.id}>
                  <div>
                    <b>{m.followUp}</b>
                    <span>
                      {m.person ?? 'Someone you met'}, {dayMonth(m.date)}
                      {m.text ? ` · ${m.text}` : ''}
                    </span>
                  </div>
                  <button type="button" className="yr-soft-btn" onClick={() => void asked(m.id)}>
                    <Check size={13} /> Asked
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="yr-card">
          <h2 className="yr-headline is-small">Your answers</h2>
          <p className="yr-sub">Everyone gets asked these. Write yours, then say it out loud twice.</p>
          <ul className="yr-list">
            {STORY_QUESTIONS.map((q) => (
              <li key={q.key}>
                <div>
                  <b>{q.question}</b>
                  <span>{stories[q.key] ?? q.hint}</span>
                </div>
                <button type="button" className="yr-icon-btn" aria-label={`${stories[q.key] ? 'Edit' : 'Write'} your answer to: ${q.question}`} onClick={() => setStory(q)}>
                  <Pencil size={14} />
                </button>
              </li>
            ))}
          </ul>
        </article>
      </div>

      {logging && <HelloModal step={step.key} title={step.title} expected={expected} today={today} onClose={() => setLogging(false)} onLogged={logged} />}
      {story && <StoryModal key={story.key} question={story} initial={stories[story.key] ?? ''} onClose={() => setStory(null)} />}
    </>
  )
}

function GapBar({ label, value, actual = false }: { label: string; value: number; actual?: boolean }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span className="yr-gap-track" aria-hidden="true">
          <i className={cn(actual && 'is-actual')} style={{ width: `${(value / 5) * 100}%` }} />
        </span>
        <b>{value.toFixed(1)}</b>
      </dd>
    </div>
  )
}

interface HelloModalProps {
  step: string
  title: string
  expected: number | null
  today: string
  onClose: () => void
  onLogged: () => void
}

function HelloModal({ step, title, expected, today, onClose, onLogged }: HelloModalProps) {
  const [actual, setActual] = useState<number | null>(null)
  const [person, setPerson] = useState('')
  const [text, setText] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    const res = await yearService.addMoment({ kind: 'HELLO', date: today, step, expected, actual, person, text, followUp })
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that'))
      return
    }
    yearActions.applyMoment(res.data)
    celebrationActions.celebrate({ intensity: 'echo' })
    onLogged()
  }

  return (
    <YearModal title="How did it go?" sub={title} canSave={actual != null} busy={busy} onSave={() => void save()} onClose={onClose}>
      <div className="yr-form">
        <Scale label="How it went" words={HOW_IT_WENT} value={actual} onChange={setActual} />
        <div className="shopping-field-row">
          <label className="shopping-field">
            <span>Their name <small>optional</small></span>
            <input value={person} maxLength={40} onChange={(e) => setPerson(e.target.value)} />
          </label>
          <label className="shopping-field">
            <span>One thing about them <small>optional</small></span>
            <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
          </label>
        </div>
        <label className="shopping-field">
          <span>Ask next time <small>optional</small></span>
          <input value={followUp} maxLength={200} onChange={(e) => setFollowUp(e.target.value)} placeholder="How did the move go?" />
        </label>
      </div>
    </YearModal>
  )
}

function StoryModal({ question, initial, onClose }: { question: StoryQuestion; initial: string; onClose: () => void }) {
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    const res = await yearService.saveStory(question.key, text)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not save that'))
      return
    }
    yearActions.applyKit(res.data)
    onClose()
  }
  return (
    <YearModal title={question.question} sub={question.hint} canSave={text.trim() !== initial.trim()} busy={busy} onSave={() => void save()} onClose={onClose}>
      <label className="shopping-field">
        <span>Two or three lines, the way you’d say it</span>
        <textarea value={text} maxLength={500} rows={5} autoFocus onChange={(e) => setText(e.target.value)} />
      </label>
    </YearModal>
  )
}
