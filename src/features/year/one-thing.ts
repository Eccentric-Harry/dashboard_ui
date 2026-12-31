// The season's lead, turned into the one thing worth doing today.
import { todaysPhrases } from '@/lib/spanish-lesson'
import { longRunGuide, nextStep, formatKm } from '@/lib/year'
import type { FocusKey, YearState } from '@/types/year'
import { UNITS } from './spanish/course'
import { HELLO_STEPS } from './year-content'
import { plural } from './year-format'

export interface OneThing {
  text: string
  /** The version for a bad day. */
  small: string
}

export function oneThing(lead: FocusKey, state: YearState, today: string): OneThing {
  switch (lead) {
    case 'run': {
      const { longest, next } = longRunGuide(state.runs, today)
      return {
        text: longest == null ? `An easy ${formatKm(next)} km, slow enough to talk.` : `An easy run. For your next long one, stay under ${formatKm(next)} km.`,
        small: 'Shoes on, ten minutes, any pace.',
      }
    }
    case 'spanish': {
      const queue = todaysPhrases(state.kit, UNITS, today)
      return {
        text: queue.length ? `${plural(queue.length, 'phrase')} to say out loud.` : 'You’re done for today. The phrases need the gap.',
        small: 'One phrase, said twice.',
      }
    }
    case 'hello':
      return { text: `${nextStep(HELLO_STEPS, state.moments).title}.`, small: 'Eye contact and a thank-you.' }
    case 'english':
      return { text: 'Say one of your answers out loud, twice.', small: 'Read one paragraph aloud.' }
    case 'calm':
      return { text: 'One practice on the Quiet Path.', small: 'Ten slow breaths, wherever you are.' }
    case 'food':
      return { text: 'Log what you eat today, whatever it is.', small: 'Log one meal.' }
    case 'strength':
      return { text: 'Squat, push, pull. Twenty minutes is enough.', small: 'Two sets of push-ups and squats.' }
  }
}
