import type { CjkCode, LanguageCode, Locale, PackId } from './types'

export interface LanguageInfo {
  code: LanguageCode
  label: string
  /** BCP-47 locale for Web Speech. */
  locale: Locale
  flag: string
  /** Name of the native script, e.g. "Hangul". */
  script: string
  /** Name of the romanization system, for CJK languages. */
  romanization?: string
}

export const LANGUAGES: Readonly<Record<LanguageCode, LanguageInfo>> = {
  en: { code: 'en', label: 'English', locale: 'en-US', flag: '🇺🇸', script: 'Latin' },
  es: { code: 'es', label: 'Spanish', locale: 'es-ES', flag: '🇪🇸', script: 'Latin' },
  fr: { code: 'fr', label: 'French', locale: 'fr-FR', flag: '🇫🇷', script: 'Latin' },
  de: { code: 'de', label: 'German', locale: 'de-DE', flag: '🇩🇪', script: 'Latin' },
  ja: { code: 'ja', label: 'Japanese', locale: 'ja-JP', flag: '🇯🇵', script: 'Kanji & Kana', romanization: 'Romaji' },
  ko: { code: 'ko', label: 'Korean', locale: 'ko-KR', flag: '🇰🇷', script: 'Hangul', romanization: 'Romanization' },
  zh: { code: 'zh', label: 'Mandarin', locale: 'zh-CN', flag: '🇨🇳', script: 'Hanzi', romanization: 'Pinyin' },
}

export const LANGUAGE_CODES: readonly LanguageCode[] = ['en', 'es', 'fr', 'de', 'ja', 'ko', 'zh']

export function isCjk(code: LanguageCode): code is CjkCode {
  return code === 'ja' || code === 'ko' || code === 'zh'
}

export interface PackInfo {
  id: PackId
  label: string
}

export const PACKS: readonly PackInfo[] = [
  { id: 'core', label: 'Core Essentials' },
  { id: 'verbs', label: 'Verbs & Action' },
  { id: 'travel', label: 'Travel & Daily' },
  { id: 'numbers', label: 'Numbers & Time' },
]

export const PACK_IDS: readonly PackId[] = PACKS.map((p) => p.id)

export function packLabel(id: PackId): string {
  return PACKS.find((p) => p.id === id)?.label ?? id
}
