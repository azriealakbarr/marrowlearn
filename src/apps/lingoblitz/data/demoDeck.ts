import type { DrillItem } from '../../../core/types'

/** Dummy deck for the UI prototype. Real curated decks for 7 languages come in the Implementation stage. */

export interface DemoCard extends DrillItem {
  /** BCP-47 locale used for Web Speech. */
  locale: 'en-US' | 'es-ES' | 'fr-FR' | 'de-DE' | 'ja-JP' | 'ko-KR' | 'zh-CN'
  languageLabel: string
  topic: string
  term: string
  /** Romaji / romanization / pinyin for CJK cards. */
  reading?: string
  meaning: string
  example: string
  exampleMeaning: string
  note: string
}

export const DEMO_DECK: readonly DemoCard[] = [
  {
    id: 'ja-mizu',
    locale: 'ja-JP',
    languageLabel: 'Japanese',
    topic: 'Core Essentials',
    tier: 1,
    term: '水',
    reading: 'mizu',
    meaning: 'water',
    example: '水を飲みます。',
    exampleMeaning: 'I drink water.',
    note: 'The particle を (o) marks the direct object of the verb.',
  },
  {
    id: 'es-manzana',
    locale: 'es-ES',
    languageLabel: 'Spanish',
    topic: 'Travel & Daily',
    tier: 1,
    term: 'la manzana',
    meaning: 'apple',
    example: 'Quiero una manzana roja.',
    exampleMeaning: 'I want a red apple.',
    note: 'Feminine: use the article la / una, and adjectives take the -a ending.',
  },
  {
    id: 'de-hund',
    locale: 'de-DE',
    languageLabel: 'German',
    topic: 'Core Essentials',
    tier: 1,
    term: 'der Hund',
    meaning: 'dog',
    example: 'Der Hund schläft.',
    exampleMeaning: 'The dog is sleeping.',
    note: 'Masculine (der). Plural: die Hunde.',
  },
  {
    id: 'zh-xiexie',
    locale: 'zh-CN',
    languageLabel: 'Mandarin',
    topic: 'Core Essentials',
    tier: 1,
    term: '谢谢',
    reading: 'xièxie',
    meaning: 'thank you',
    example: '谢谢你！',
    exampleMeaning: 'Thank you!',
    note: 'The second syllable is neutral tone: xiè (4th tone) + xie (neutral).',
  },
]
