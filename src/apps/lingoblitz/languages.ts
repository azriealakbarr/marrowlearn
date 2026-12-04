import type { DemoCard } from './data/demoDeck'

export type Locale = DemoCard['locale']
export type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'zh'

const LOCALE_TO_CODE: Readonly<Record<Locale, LanguageCode>> = {
  'en-US': 'en',
  'es-ES': 'es',
  'fr-FR': 'fr',
  'de-DE': 'de',
  'ja-JP': 'ja',
  'ko-KR': 'ko',
  'zh-CN': 'zh',
}

export const LANGUAGE_NAMES: Readonly<Record<LanguageCode, string>> = {
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Mandarin',
}

/** Name of the Latin reading aid for the CJK scripts. */
export const READING_LABELS: Readonly<Partial<Record<LanguageCode, string>>> = {
  ja: 'Romaji',
  ko: 'Romanization',
  zh: 'Pinyin',
}

export function languageCodeOf(locale: Locale): LanguageCode {
  return LOCALE_TO_CODE[locale]
}

export function isCjk(code: LanguageCode): boolean {
  return code === 'ja' || code === 'ko' || code === 'zh'
}
