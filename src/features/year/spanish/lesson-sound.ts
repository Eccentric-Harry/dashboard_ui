// Four short effects for lessons, from the camp's sample bank (credits in public/sounds/camp).
// Decoded up front, so an answer sounds the instant it's checked.

const FILES = { tap: 'tap-1', right: 'chime', wrong: 'soft-no', done: 'day-done' } as const
export type LessonSound = keyof typeof FILES

const KEY = 'spanish.sound'
let context: AudioContext | null = null
const buffers = new Map<LessonSound, AudioBuffer>()

export function lessonSoundOn(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function setLessonSound(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Blocked storage: the choice lasts for this lesson only.
  }
}

/** Call from a tap: browsers only allow sound to start from one. */
export function warmLessonSound() {
  if (typeof AudioContext === 'undefined') return
  if (context) {
    void context.resume()
    return
  }
  const ctx = new AudioContext()
  context = ctx
  for (const [name, file] of Object.entries(FILES) as [LessonSound, string][]) {
    void fetch(`/sounds/camp/${file}.wav`)
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(name, buffer))
      .catch(() => undefined) // A lesson works fine without its sounds.
  }
}

export function playLessonSound(name: LessonSound) {
  const buffer = buffers.get(name)
  if (!context || !buffer) return
  const source = context.createBufferSource()
  const gain = context.createGain()
  gain.gain.value = 0.55
  source.buffer = buffer
  source.connect(gain).connect(context.destination)
  source.start()
}
