// /year's words: the pillars, what can lead a season, the small hellos, the questions people
// always ask, and the starter Spanish deck. Content only — the counting is in lib/year.ts and
// the reasons are in design/YEAR_PLAN.md. Every key is stored on the server, so keys are forever.

import type { LucideIcon } from 'lucide-react'
import { BookHeart, Dumbbell, Footprints, HandHeart, HeartPulse, Languages, Leaf, MessageCircle, Mic, Salad, Wind } from 'lucide-react'
import type { FocusKey, PillarKey, Phrase, PromisePayload, Season } from '@/types/year'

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
  { key: 'food', name: 'Clean food', icon: Salad, hue: '#a3b45a', statement: 'I’m someone who knows what’s on my plate.', source: 'Days with meals logged' },
  { key: 'people', name: 'Good relationships', icon: HandHeart, hue: '#d58a94', statement: 'I’m someone who starts the conversation.', source: 'Hellos' },
  { key: 'story', name: 'A life to talk about', icon: BookHeart, hue: '#d9a066', statement: 'I’m a runner who’s learning Spanish.', source: 'Races and Spanish' },
]

export interface Focus {
  key: FocusKey
  name: string
  icon: LucideIcon
  /** "{headline}" — the season card's serif line. */
  headline: string
  why: string
}

export const FOCUSES: Focus[] = [
  { key: 'run', name: 'Running', icon: Footprints, headline: 'Running leads.', why: 'You already like it, so it’s the easiest place to start keeping promises.' },
  { key: 'strength', name: 'Strength', icon: Dumbbell, headline: 'Strength leads.', why: 'Two or three short sessions a week, and running gets easier too.' },
  { key: 'food', name: 'Food', icon: Leaf, headline: 'Food leads.', why: 'Seeing what’s on the plate comes before changing it.' },
  { key: 'calm', name: 'Mindfulness', icon: Wind, headline: 'Quiet leads.', why: 'A few slow minutes a day, before anything else gets louder.' },
  { key: 'hello', name: 'Hellos', icon: MessageCircle, headline: 'Hellos lead.', why: 'Starting conversations gets easier by starting small ones, often.' },
  { key: 'english', name: 'Speaking English', icon: Mic, headline: 'Speaking leads.', why: 'Minutes spoken out loud are the ones that count.' },
  { key: 'spanish', name: 'Spanish', icon: Languages, headline: 'Spanish leads.', why: 'A few phrases said out loud every day beats an hour on Sunday.' },
]
export const focusOf = (key: FocusKey): Focus => FOCUSES.find((f) => f.key === key) ?? FOCUSES[0]

/** Offered until the user makes it theirs: start with what's already enjoyable. */
export const SUGGESTED_SEASONS: Season[] = [
  { quarter: 1, lead: 'run', keep: ['spanish'] },
  { quarter: 2, lead: 'hello', keep: ['run', 'spanish'] },
  { quarter: 3, lead: 'spanish', keep: ['run', 'hello'] },
  { quarter: 4, lead: 'run', keep: ['calm', 'hello'] },
]
export const SEASON_MONTHS = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec']

/** Where a week's promise starts: a moment that already happens, and a version for a hard day. */
export const PROMISE_STARTERS: Record<FocusKey, Pick<PromisePayload, 'cue' | 'action' | 'small' | 'days'>> = {
  run: { cue: 'I finish work', action: 'run 20 easy minutes', small: 'walk for ten minutes', days: [2, 4, 6] },
  strength: { cue: 'I get home', action: 'do squats, push-ups and rows for 20 minutes', small: 'do one set of each', days: [1, 3, 5] },
  food: { cue: 'I finish a meal', action: 'log it before I get up', small: 'log just dinner', days: [1, 2, 3, 4, 5] },
  calm: { cue: 'I sit down with my morning tea', action: 'breathe slowly for five minutes', small: 'take ten slow breaths', days: [1, 3, 5] },
  hello: { cue: 'I’m waiting in a queue', action: 'start one small conversation', small: 'look up and say thank you', days: [2, 4, 6] },
  english: { cue: 'I finish dinner', action: 'say one of my answers out loud, twice', small: 'read one paragraph aloud', days: [1, 3, 5] },
  spanish: { cue: 'I pour my first coffee', action: 'say today’s phrases out loud', small: 'say one phrase twice', days: [1, 2, 3, 4, 5] },
}

// ── Hellos ──────────────────────────────────────────────────────────────

export interface HelloStep {
  key: string
  title: string
  how: string
  /** Something to say, ready to use. */
  line: string
}

/** Smallest first. Each takes under two minutes and can be done anywhere. */
export const HELLO_STEPS: HelloStep[] = [
  { key: 'thank-by-name', title: 'Thank someone and mean it', how: 'The guard, the driver, the person at the counter. Look up, then say it.', line: 'Thanks a lot. Has it been a long day?' },
  { key: 'ask-pick', title: 'Ask someone what they’d pick', how: 'At a café or a shop. People like being asked for their opinion.', line: 'I can’t decide. What would you go for?' },
  { key: 'comment-shared', title: 'Say something about what you’re both seeing', how: 'The queue, the weather, the lift that never comes.', line: 'Is it always this busy here?' },
  { key: 'colleague-weekend', title: 'Ask a colleague one thing that isn’t work', how: 'Then ask one more question about the answer.', line: 'Did you get up to anything good this weekend?' },
  { key: 'runner-nod', title: 'Talk to another runner', how: 'After the run, not during. Runners love this question.', line: 'Are you training for something?' },
  { key: 'follow-up', title: 'Follow up on something from last time', how: 'Pick a question from “Ask next time”.', line: 'You mentioned your trip. How did it go?' },
  { key: 'compliment-choice', title: 'Compliment something they chose', how: 'A book, a bag, a playlist. A choice, not their looks.', line: 'That’s a great book. How are you finding it?' },
  { key: 'message-old-friend', title: 'Message someone you’ve lost touch with', how: 'Two lines. No apology for the gap.', line: 'This reminded me of you. How have you been?' },
  { key: 'share-first', title: 'Share one small thing about you first', how: 'Then hand it over with a question.', line: 'I’ve been learning Spanish, badly. Have you ever picked up a language?' },
  { key: 'speak-early', title: 'Say something in the first five minutes of a meeting', how: 'A question counts.', line: 'Can I check I’ve understood that right?' },
  { key: 'join-group', title: 'Join a conversation that’s already going', how: 'Listen for a minute, then ask about the last thing someone said.', line: 'Wait, how did that happen?' },
  { key: 'invite', title: 'Invite someone to something small', how: 'Tea, a walk, a run. Name a day.', line: 'I’m going for an easy run on Sunday. Want to come?' },
]

export const HOW_IT_WENT = ['Rough', 'Awkward', 'Fine', 'Good', 'Great'] as const

/** For the moment a conversation goes quiet. All follow-ups: they’re what people like being asked. */
export const KEEP_GOING = [
  'What was the best part of that?',
  'How did you get into it?',
  'What surprised you about it?',
  'Would you do it again?',
  'What happened next?',
  'Is it what you expected?',
  'Who got you started?',
  'What are you looking forward to about it?',
]

export interface StoryQuestion {
  key: string
  question: string
  hint: string
}

/** Everyone gets asked these. Two or three true lines each, said out loud a few times. */
export const STORY_QUESTIONS: StoryQuestion[] = [
  { key: 'for-fun', question: 'What do you do for fun?', hint: 'What it is, one detail, then ask them back.' },
  { key: 'why-running', question: 'Why do you run?', hint: 'The first run, the worst run, or the next race.' },
  { key: 'why-spanish', question: 'Why Spanish?', hint: 'What started it, and a phrase you like.' },
  { key: 'your-work', question: 'What do you do?', hint: 'Say it for someone outside your field.' },
  { key: 'your-weekend', question: 'How was your weekend?', hint: 'One small thing that happened beats “it was good”.' },
  { key: 'your-town', question: 'Where are you from?', hint: 'One thing you’d take a visitor to.' },
]

// ── Spanish ─────────────────────────────────────────────────────────────

const p = (key: string, es: string, en: string): Phrase => ({ key, es, en })

/** Phrases for actually talking to someone, in the order they're most useful. */
export const SPANISH_DECK: Phrase[] = [
  p('hola-que-tal', 'Hola, ¿qué tal?', 'Hi, how’s it going?'),
  p('como-te-llamas', '¿Cómo te llamas?', 'What’s your name?'),
  p('me-llamo', 'Me llamo…', 'My name is…'),
  p('mucho-gusto', 'Mucho gusto.', 'Nice to meet you.'),
  p('de-donde-eres', '¿De dónde eres?', 'Where are you from?'),
  p('soy-de-la-india', 'Soy de la India.', 'I’m from India.'),
  p('estoy-aprendiendo', 'Estoy aprendiendo español.', 'I’m learning Spanish.'),
  p('hablo-un-poco', 'Hablo un poco de español.', 'I speak a little Spanish.'),
  p('mas-despacio', '¿Puedes hablar más despacio?', 'Can you speak more slowly?'),
  p('no-entiendo', 'No entiendo.', 'I don’t understand.'),
  p('como-se-dice', '¿Cómo se dice esto en español?', 'How do you say this in Spanish?'),
  p('otra-vez', '¿Otra vez, por favor?', 'Again, please?'),
  p('y-tu', '¿Y tú?', 'And you?'),
  p('a-que-te-dedicas', '¿A qué te dedicas?', 'What do you do for work?'),
  p('trabajo-en', 'Trabajo en tecnología.', 'I work in tech.'),
  p('tiempo-libre', '¿Qué haces en tu tiempo libre?', 'What do you do in your free time?'),
  p('me-gusta-correr', 'Me gusta correr.', 'I like running.'),
  p('corro-mananas', 'Corro por las mañanas.', 'I run in the mornings.'),
  p('hoy-corri', 'Hoy corrí cinco kilómetros.', 'Today I ran five kilometres.'),
  p('proxima-carrera', 'Mi próxima carrera es en febrero.', 'My next race is in February.'),
  p('me-duelen-las-piernas', 'Me duelen las piernas.', 'My legs hurt.'),
  p('vale-la-pena', 'Vale la pena.', 'It’s worth it.'),
  p('poco-a-poco', 'Poco a poco.', 'Little by little.'),
  p('quieres-correr', '¿Quieres correr conmigo?', 'Do you want to run with me?'),
  p('no-como-carne', 'No como carne ni pescado.', 'I don’t eat meat or fish.'),
  p('sin-carne', '¿Tiene algo sin carne?', 'Do you have anything without meat?'),
  p('para-mi', 'Para mí, un café con leche.', 'For me, a coffee with milk.'),
  p('la-cuenta', 'La cuenta, por favor.', 'The bill, please.'),
  p('esta-rico', '¡Está muy rico!', 'It’s delicious!'),
  p('que-recomiendas', '¿Qué me recomiendas?', 'What do you recommend?'),
  p('que-tal-finde', '¿Qué tal el fin de semana?', 'How was the weekend?'),
  p('que-hiciste', '¿Qué hiciste ayer?', 'What did you do yesterday?'),
  p('cuentame-mas', 'Cuéntame más.', 'Tell me more.'),
  p('de-verdad', '¿De verdad?', 'Really?'),
  p('que-interesante', '¡Qué interesante!', 'How interesting!'),
  p('y-luego', '¿Y luego qué pasó?', 'And then what happened?'),
  p('por-que', '¿Por qué te gusta?', 'Why do you like it?'),
  p('desde-cuando', '¿Desde cuándo?', 'Since when?'),
  p('estoy-de-acuerdo', 'Estoy de acuerdo.', 'I agree.'),
  p('creo-que-si', 'Creo que sí, pero puede que no.', 'I think so, but maybe not.'),
  p('depende', 'Depende.', 'It depends.'),
  p('no-pasa-nada', 'No pasa nada.', 'It’s no problem.'),
  p('lo-siento', 'Lo siento, me equivoqué.', 'Sorry, I made a mistake.'),
  p('un-poco-de-verguenza', 'Tengo un poco de vergüenza.', 'I feel a bit shy.'),
  p('necesito-un-momento', 'Necesito un momento.', 'I need a moment.'),
  p('respira', 'Respira hondo.', 'Take a deep breath.'),
  p('hace-buen-tiempo', 'Hoy hace buen tiempo.', 'The weather’s nice today.'),
  p('tengo-que-irme', 'Tengo que irme.', 'I have to go.'),
  p('me-alegro', 'Me alegro de verte.', 'I’m glad to see you.'),
  p('hasta-luego', '¡Hasta luego!', 'See you later!'),
]
