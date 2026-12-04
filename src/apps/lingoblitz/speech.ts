import { useSyncExternalStore } from 'react'
import type { Locale } from './data/types'

export type SpeechRate = 1 | 0.75

export const SPEECH_RATES: readonly SpeechRate[] = [1, 0.75]

/**
 * `unsupported`: no Web Speech API. `loading`: waiting for the voice list.
 * `available`: a voice for the language exists. `fallback`: the API works but has no voice for it.
 */
export type VoiceStatus = 'unsupported' | 'loading' | 'available' | 'fallback'

/** Minimal voice shape, so voice picking stays testable without a browser. */
export interface VoiceLike {
  lang: string
  name: string
  localService: boolean
  default: boolean
}

/** Preferred tags per locale, best first (lowercase, `-` separated). */
const PREFERRED_TAGS: Readonly<Record<Locale, readonly string[]>> = {
  'en-US': ['en-us', 'en-gb', 'en-au', 'en-ca'],
  'es-ES': ['es-es', 'es-mx', 'es-us'],
  'fr-FR': ['fr-fr', 'fr-ca', 'fr-be', 'fr-ch'],
  'de-DE': ['de-de', 'de-at', 'de-ch'],
  'ja-JP': ['ja-jp'],
  'ko-KR': ['ko-kr'],
  'zh-CN': ['zh-cn', 'cmn-hans-cn', 'zh-hans-cn', 'zh-hans', 'zh-sg', 'cmn-cn', 'zh-tw', 'cmn-hant-tw', 'cmn'],
}

/** Tags that share the primary subtag but are a different spoken language (Cantonese for zh). */
const EXCLUDED_TAGS: readonly string[] = ['zh-hk', 'yue', 'zh-yue', 'yue-hk', 'zh-hant-hk']

export const normalizeTag = (tag: string) => tag.replace(/_/g, '-').toLowerCase()

const primary = (tag: string) => tag.split('-')[0]

const isExcluded = (tag: string) => EXCLUDED_TAGS.some((x) => tag === x || tag.startsWith(`${x}-`))

/** Best voice for `locale`: preferred tags in order, then any same-language voice. Local voices win ties. */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], locale: Locale): V | undefined {
  const tagged = voices.map((voice) => ({ voice, tag: normalizeTag(voice.lang) })).filter((v) => !isExcluded(v.tag))
  const rank = (v: { voice: V }) => (v.voice.localService ? 0 : 2) + (v.voice.default ? 0 : 1)
  const best = (list: typeof tagged) => list.sort((a, b) => rank(a) - rank(b))[0]?.voice

  for (const tag of PREFERRED_TAGS[locale]) {
    const match = best(tagged.filter((v) => v.tag === tag))
    if (match) return match
  }
  const base = primary(normalizeTag(locale))
  const sameLanguage = tagged.filter((v) => primary(v.tag) === base || (base === 'zh' && primary(v.tag) === 'cmn'))
  return best(sameLanguage)
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

/* ------------------------------------------------------------------ */
/* Voice list store (voices load asynchronously in most browsers)      */
/* ------------------------------------------------------------------ */

interface VoiceSnapshot {
  voices: readonly SpeechSynthesisVoice[]
  /** True once a non-empty list arrived or the wait timed out. */
  settled: boolean
}

const SETTLE_TIMEOUT_MS = 1_500
const EMPTY_SNAPSHOT: VoiceSnapshot = { voices: [], settled: true }

let snapshot: VoiceSnapshot = { voices: [], settled: false }
const listeners = new Set<() => void>()
let started = false

function publish(next: VoiceSnapshot) {
  snapshot = next
  for (const listener of listeners) listener()
}

function refreshVoices() {
  const voices = window.speechSynthesis.getVoices()
  if (voices.length !== snapshot.voices.length || (voices.length > 0 && !snapshot.settled)) {
    publish({ voices, settled: voices.length > 0 || snapshot.settled })
  }
}

function startVoiceTracking() {
  if (started || !isSpeechSupported()) return
  started = true
  window.speechSynthesis.addEventListener('voiceschanged', refreshVoices)
  refreshVoices()
  window.setTimeout(() => {
    if (!snapshot.settled) publish({ ...snapshot, settled: true })
  }, SETTLE_TIMEOUT_MS)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  startVoiceTracking()
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => (isSpeechSupported() ? snapshot : EMPTY_SNAPSHOT)

export function voiceStatusOf(state: VoiceSnapshot, locale: Locale, supported: boolean): VoiceStatus {
  if (!supported) return 'unsupported'
  if (pickVoice(state.voices, locale)) return 'available'
  return state.settled ? 'fallback' : 'loading'
}

/** Live voice availability for `locale`. */
export function useVoiceStatus(locale: Locale): VoiceStatus {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT)
  return voiceStatusOf(state, locale, isSpeechSupported())
}

/* ------------------------------------------------------------------ */
/* Playback                                                            */
/* ------------------------------------------------------------------ */

export interface SpeakHandlers {
  onStart?: () => void
  onEnd?: () => void
}

/** Speaks `text` in `locale` at `rate`. Returns false when Web Speech is unavailable. */
export function speak(text: string, locale: Locale, rate: SpeechRate, handlers: SpeakHandlers = {}): boolean {
  if (!isSpeechSupported()) return false
  const synth = window.speechSynthesis
  synth.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = locale
  utterance.rate = rate
  const voice = pickVoice(synth.getVoices(), locale)
  if (voice) utterance.voice = voice
  utterance.onstart = () => handlers.onStart?.()
  utterance.onend = () => handlers.onEnd?.()
  utterance.onerror = () => handlers.onEnd?.()

  synth.speak(utterance)
  return true
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel()
}
