export type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'zh'

/** Languages with a non-Latin script that carry a romanization layer. */
export type CjkCode = 'ja' | 'ko' | 'zh'

export type Locale = 'en-US' | 'es-ES' | 'fr-FR' | 'de-DE' | 'ja-JP' | 'ko-KR' | 'zh-CN'

export type PackId = 'core' | 'verbs' | 'travel' | 'numbers'

/** Vocabulary word, core phrase, or sentence pattern. Maps to the drill tier (1–3). */
export type EntryKind = 'word' | 'phrase' | 'sentence'

/** One curated item of a deck. Meanings, translations and notes are in English. */
export interface DeckEntry {
  /** Slug, unique within its language. */
  id: string
  pack: PackId
  kind: EntryKind
  /** Target-language text in its native script. */
  term: string
  /** English meaning (for the English deck: an English definition). */
  meaning: string
  /** Other typed answers accepted in Recall. */
  alt?: readonly string[]
  example: string
  exampleMeaning: string
  /** Part of `example` (matched case-insensitively) that the Cloze drill removes. */
  blank: string
  /** Short grammar or nuance note. */
  note: string
  /** Explicit Recall chips; otherwise derived from `term` (see `text.ts`). */
  tokens?: readonly string[]
  reading?: string
  exampleReading?: string
  blankReading?: string
}

/** Japanese, Korean and Mandarin entries: native script + romanization + English meaning. */
export interface ScriptEntry extends DeckEntry {
  /** Romaji (Hepburn), Revised Romanization, or Pinyin with tone marks. */
  reading: string
  exampleReading: string
  /** Part of `exampleReading` (matched case-insensitively) that matches `blank`. */
  blankReading: string
}

export type EntryOf<L extends LanguageCode> = L extends CjkCode ? ScriptEntry : DeckEntry

export type Decks = { readonly [L in LanguageCode]: readonly EntryOf<L>[] }
