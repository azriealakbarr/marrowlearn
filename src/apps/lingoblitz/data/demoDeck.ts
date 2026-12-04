/** Dummy deck for the UI prototype. Real curated decks for 7 languages come in the Implementation stage. */

export interface DemoCard {
  id: string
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
    languageLabel: 'Jepang',
    topic: 'Core Essentials',
    term: '水',
    reading: 'mizu',
    meaning: 'air',
    example: '水を飲みます。',
    exampleMeaning: 'Saya minum air.',
    note: 'Partikel を (o) menandai objek langsung dari kata kerja.',
  },
  {
    id: 'es-manzana',
    locale: 'es-ES',
    languageLabel: 'Spanyol',
    topic: 'Travel & Daily',
    term: 'la manzana',
    meaning: 'apel',
    example: 'Quiero una manzana roja.',
    exampleMeaning: 'Saya mau sebuah apel merah.',
    note: 'Feminin: pakai artikel la / una, dan adjektiva ikut berakhiran -a.',
  },
  {
    id: 'de-hund',
    locale: 'de-DE',
    languageLabel: 'Jerman',
    topic: 'Core Essentials',
    term: 'der Hund',
    meaning: 'anjing',
    example: 'Der Hund schläft.',
    exampleMeaning: 'Anjing itu sedang tidur.',
    note: 'Maskulin (der). Bentuk jamak: die Hunde.',
  },
  {
    id: 'zh-xiexie',
    locale: 'zh-CN',
    languageLabel: 'Mandarin',
    topic: 'Core Essentials',
    term: '谢谢',
    reading: 'xièxie',
    meaning: 'terima kasih',
    example: '谢谢你！',
    exampleMeaning: 'Terima kasih (kepadamu)!',
    note: 'Suku kedua bernada netral: xiè (nada 4) + xie (netral).',
  },
]
