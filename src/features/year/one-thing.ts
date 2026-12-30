// The season's lead, turned into the one thing worth doing today.
import type { AppPath } from '@/app/routes'
import { longRunGuide, nextStep, spanishDay, formatKm } from '@/lib/year'
import type { FocusKey, YearState } from '@/types/year'
import { HELLO_STEPS, SPANISH_DECK } from './year-content'
import type { YearView } from './year-overview-dashboard'
import { plural } from './year-format'

export interface OneThing {
  text: string
  /** The version for a bad day. */
  small: string
  action: string
  to: { view: YearView } | { path: AppPath }
}

export function oneThing(lead: FocusKey, state: YearState, today: string): OneThing {
  switch (lead) {
    case 'run': {
      const { longest, next } = longRunGuide(state.runs, today)
      return {
        text: longest == null ? `An easy ${formatKm(next)} km, slow enough to talk.` : `An easy run. For your next long one, stay under ${formatKm(next)} km.`,
        small: 'Shoes on, ten minutes, any pace.',
        action: 'Race wall',
        to: { view: 'races' },
      }
    }
    case 'spanish': {
      const { queue } = spanishDay(state.kit, SPANISH_DECK, today)
      return {
        text: queue.length ? `${plural(queue.length, 'phrase')} to say out loud.` : 'You’re done for today. The phrases need the gap.',
        small: 'One phrase, said twice.',
        action: 'Practise',
        to: { view: 'spanish' },
      }
    }
    case 'hello':
      return { text: `${nextStep(HELLO_STEPS, state.moments).title}.`, small: 'Eye contact and a thank-you.', action: 'Hello', to: { view: 'hello' } }
    case 'english':
      return { text: 'Say one of your answers out loud, twice.', small: 'Read one paragraph aloud.', action: 'Your answers', to: { view: 'hello' } }
    case 'calm':
      return { text: 'One practice on the Quiet Path.', small: 'Ten slow breaths, wherever you are.', action: 'Goals', to: { path: '/goals' } }
    case 'food':
      return { text: 'Log what you eat today, whatever it is.', small: 'Log one meal.', action: 'Nutrition', to: { path: '/nutrition' } }
    case 'strength':
      return { text: 'Squat, push, pull. Twenty minutes is enough.', small: 'Two sets of push-ups and squats.', action: 'Workouts', to: { path: '/workouts' } }
  }
}
