// /year's words: the five things you're becoming, and where each one's days come from.
// Keys are stored on the server, so keys are forever.

import type { LucideIcon } from 'lucide-react'
import { BookHeart, HandHeart, HeartPulse, Salad, Wind } from 'lucide-react'
import type { PillarKey } from '@/types/year'

export interface Pillar {
  key: PillarKey
  name: string
  icon: LucideIcon
  hue: string
  /** Shown until the user writes their own. */
  statement: string
  /** Where its days come from, in words. */
  source: string
}

export const PILLARS: Pillar[] = [
  { key: 'health', name: 'Good health', icon: HeartPulse, hue: '#6fae8a', statement: 'I’m someone who moves most days.', source: 'Workouts and training' },
  { key: 'calm', name: 'Calm mind', icon: Wind, hue: '#7f89d6', statement: 'I’m someone who takes quiet minutes on purpose.', source: 'Quiet Path practices' },
  { key: 'food', name: 'Clean food', icon: Salad, hue: '#a3b45a', statement: 'I’m someone who knows what’s on my plate.', source: 'Meals logged' },
  { key: 'people', name: 'Good relationships', icon: HandHeart, hue: '#d58a94', statement: 'I’m someone who starts the conversation.', source: 'What you add yourself' },
  { key: 'story', name: 'A life to talk about', icon: BookHeart, hue: '#d9a066', statement: 'I’m a runner who’s learning Spanish.', source: 'Spanish practice' },
]
