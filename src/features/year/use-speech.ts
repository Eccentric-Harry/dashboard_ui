import { useCallback, useEffect } from 'react'

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Says Spanish out loud with the device's own voice; null where the browser can't. */
export function useSpanishVoice(): ((text: string, slow?: boolean) => void) | null {
  useEffect(() => {
    if (!supported) return
    // Chrome loads voices lazily: the first call starts it, so a voice is ready by the first tap.
    window.speechSynthesis.getVoices()
    return () => window.speechSynthesis.cancel()
  }, [])

  const say = useCallback((text: string, slow = false) => {
    const line = new SpeechSynthesisUtterance(text.replace('…', ''))
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'))
    line.voice = voices.find((v) => v.localService) ?? voices[0] ?? null
    line.lang = line.voice?.lang ?? 'es-ES'
    line.rate = slow ? 0.55 : 0.88
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(line)
  }, [])

  return supported ? say : null
}
