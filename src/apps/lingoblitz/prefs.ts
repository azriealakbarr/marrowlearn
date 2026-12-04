import { LANGUAGE_CODES, PACK_IDS } from './data/languages'
import type { LanguageCode, PackId } from './data/types'
import { MODALITIES, type Modality } from './items'
import type { RomanizationMode } from './scaffold'
import type { SpeechRate } from './speech'

export const BLITZ_DURATIONS_SEC = [60, 120, 180] as const

/** Setup choices saved in the app's IndexedDB `meta` store. */
export interface LingoPrefs {
  focusLang: LanguageCode
  /** Two or more languages are needed to start a Polyglot Mix. */
  polyglotLangs: LanguageCode[]
  packs: PackId[]
  modalities: Modality[]
  romanization: RomanizationMode
  blitzSec: number
  speechRate: SpeechRate
}

function availableModalities(speechSupported: boolean): Modality[] {
  return MODALITIES.filter((m) => speechSupported || m !== 'listening')
}

export function defaultPrefs(speechSupported: boolean): LingoPrefs {
  return {
    focusLang: 'ja',
    polyglotLangs: ['es', 'ja', 'ko'],
    packs: [...PACK_IDS],
    modalities: availableModalities(speechSupported),
    romanization: 'auto',
    blitzSec: BLITZ_DURATIONS_SEC[0],
    speechRate: 1,
  }
}

function pickList<T extends string>(value: unknown, allowed: readonly T[], fallback: T[], min: number): T[] {
  if (!Array.isArray(value)) return fallback
  const list = allowed.filter((a) => value.includes(a))
  return list.length >= min ? list : fallback
}

function pickOne<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((a) => a === value) ?? fallback
}

/** Validates stored preferences field by field; anything unknown falls back to the default. */
export function sanitizePrefs(raw: unknown, speechSupported: boolean): LingoPrefs {
  const d = defaultPrefs(speechSupported)
  if (typeof raw !== 'object' || raw === null) return d
  const r = raw as Record<string, unknown>
  return {
    focusLang: pickOne(r.focusLang, LANGUAGE_CODES, d.focusLang),
    polyglotLangs: pickList(r.polyglotLangs, LANGUAGE_CODES, d.polyglotLangs, 0),
    packs: pickList(r.packs, PACK_IDS, d.packs, 1),
    // Listening is dropped when the browser cannot speak.
    modalities: pickList(r.modalities, availableModalities(speechSupported), d.modalities, 1),
    romanization: pickOne<RomanizationMode>(r.romanization, ['auto', 'always', 'off'], d.romanization),
    blitzSec: pickOne<number>(r.blitzSec, BLITZ_DURATIONS_SEC, d.blitzSec),
    speechRate: pickOne<SpeechRate>(r.speechRate, [1, 0.75], d.speechRate),
  }
}
