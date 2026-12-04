export type SpeechRate = 0.75 | 1

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

/** Speaks `text` in `locale`. Returns false when Web Speech is unavailable. */
export function speak(text: string, locale: string, rate: SpeechRate, onEnd?: () => void): boolean {
  if (!isSpeechSupported()) return false
  const synth = window.speechSynthesis
  synth.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = locale
  utterance.rate = rate
  if (onEnd) {
    // `error` also fires when the utterance is interrupted by cancel().
    utterance.onend = onEnd
    utterance.onerror = onEnd
  }

  const base = locale.split('-')[0]
  const voice =
    synth.getVoices().find((v) => v.lang === locale) ??
    synth.getVoices().find((v) => v.lang.startsWith(base))
  if (voice) utterance.voice = voice

  synth.speak(utterance)
  return true
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel()
}
