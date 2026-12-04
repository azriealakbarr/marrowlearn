import { shuffle } from '../../core/lib/random'
import type { DrillItem } from '../../core/types'
import { DECKS } from './data'
import { LANGUAGE_CODES } from './data/languages'
import type { DeckEntry, EntryKind, LanguageCode, PackId } from './data/types'
import { hashString, normalizeStrict, splitCloze, tokenize, type ClozeParts } from './text'

export type Modality = 'recognition' | 'listening' | 'cloze' | 'recall'

export const MODALITIES: readonly Modality[] = ['recognition', 'listening', 'cloze', 'recall']

export const MODALITY_LABELS: Readonly<Record<Modality, string>> = {
  recognition: 'Recognition',
  listening: 'Listening',
  cloze: 'Cloze',
  recall: 'Recall',
}

export interface ReadingCloze {
  before: string
  after: string
}

export interface LingoItem extends DrillItem {
  /** `<lang>-<entryId>:<modality>`; also the SM-2+ card id. */
  id: string
  /** `<lang>:<pack>`. */
  topic: string
  targetLatencyMs: number
  lang: LanguageCode
  pack: PackId
  modality: Modality
  entry: DeckEntry
  /** Meaning (recognition, listening), cloze blank (cloze) or term (recall). */
  answer: string
  /** Choice modalities: the answer followed by up to 3 distractors (display order is shuffled by the renderer). */
  options: readonly string[]
  /** Recall: chips of the correct answer, in order. */
  answerTokens: readonly string[]
  /** Recall: answer chips plus distractor chips. */
  chipPool: readonly string[]
  /** Cloze: the example split around the blank. */
  cloze: ClozeParts | null
  /** Cloze, CJK: the example reading split around the blank reading. */
  readingCloze: ReadingCloze | null
}

export const topicId = (lang: LanguageCode, pack: PackId) => `${lang}:${pack}`
export const itemId = (lang: LanguageCode, entryId: string, modality: Modality) => `${lang}-${entryId}:${modality}`

const TIER: Readonly<Record<EntryKind, number>> = { word: 1, phrase: 2, sentence: 3 }
const DISTRACTORS = 3
const CHIP_DISTRACTORS = 3
/** An entry's next modality is introduced this many entries later (source order feeds new cards). */
const MODALITY_STAGGER = 3

export function entryTokens(entry: DeckEntry, lang: LanguageCode): string[] {
  return entry.tokens ? [...entry.tokens] : tokenize(entry.term, lang)
}

function latencyTarget(modality: Modality, chips: number): number {
  switch (modality) {
    case 'recognition':
      return 6_000
    case 'listening':
    case 'cloze':
      return 9_000
    case 'recall':
      return Math.min(20_000, 9_000 + 1_500 * Math.max(0, chips - 1))
  }
}

/**
 * Up to `count` distinct values from `candidates`, excluding anything equal to `exclude`
 * (after normalization). Same-pack candidates come first; order is seeded by `seedKey`.
 */
function pickDistinct(
  candidates: readonly { value: string; samePack: boolean }[],
  exclude: readonly string[],
  count: number,
  seedKey: string,
): string[] {
  const seen = new Set(exclude.map(normalizeStrict))
  const { items } = shuffle(candidates, hashString(seedKey))
  const ordered = [...items.filter((c) => c.samePack), ...items.filter((c) => !c.samePack)]
  const out: string[] = []
  for (const { value } of ordered) {
    const key = normalizeStrict(value)
    if (seen.has(key) || key.length === 0) continue
    seen.add(key)
    out.push(value)
    if (out.length === count) break
  }
  return out
}

function buildItem(lang: LanguageCode, entry: DeckEntry, deck: readonly DeckEntry[], modality: Modality): LingoItem {
  const id = itemId(lang, entry.id, modality)
  const others = deck.filter((e) => e.id !== entry.id)
  const cloze = modality === 'cloze' ? splitCloze(entry.example, entry.blank) : null
  const readingParts =
    modality === 'cloze' && entry.exampleReading && entry.blankReading
      ? splitCloze(entry.exampleReading, entry.blankReading)
      : null

  let answer: string
  let options: string[] = []
  let answerTokens: string[] = []
  let chipPool: string[] = []

  switch (modality) {
    case 'recognition':
    case 'listening': {
      answer = entry.meaning
      const pool = others.map((e) => ({ value: e.meaning, samePack: e.pack === entry.pack }))
      options = [answer, ...pickDistinct(pool, [answer], DISTRACTORS, id)]
      break
    }
    case 'cloze': {
      answer = cloze?.answer ?? entry.blank
      const pool = others.map((e) => ({ value: e.blank, samePack: e.pack === entry.pack }))
      options = [answer, ...pickDistinct(pool, [answer], DISTRACTORS, id)]
      break
    }
    case 'recall': {
      answer = entry.term
      answerTokens = entryTokens(entry, lang)
      const pool = others.flatMap((e) =>
        entryTokens(e, lang).map((value) => ({ value, samePack: e.pack === entry.pack })),
      )
      chipPool = [...answerTokens, ...pickDistinct(pool, answerTokens, CHIP_DISTRACTORS, id)]
      break
    }
  }

  return {
    id,
    topic: topicId(lang, entry.pack),
    tier: TIER[entry.kind],
    targetLatencyMs: latencyTarget(modality, answerTokens.length),
    lang,
    pack: entry.pack,
    modality,
    entry,
    answer,
    options,
    answerTokens,
    chipPool,
    cloze,
    readingCloze: readingParts ? { before: readingParts.before, after: readingParts.after } : null,
  }
}

/** All items of one language, staggered so an entry's Recognition card precedes its harder modalities. */
function buildLanguage(lang: LanguageCode): LingoItem[] {
  const deck: readonly DeckEntry[] = DECKS[lang]
  const keyed = deck.flatMap((entry, index) =>
    MODALITIES.map((modality, m) => ({
      key: index + MODALITY_STAGGER * m,
      index,
      item: buildItem(lang, entry, deck, modality),
    })),
  )
  keyed.sort((a, b) => a.key - b.key || a.index - b.index)
  return keyed.map((k) => k.item)
}

/** Items per language, in staggered source order. Built once at module load (≈ 800 items). */
export const ITEMS_BY_LANGUAGE: Readonly<Record<LanguageCode, readonly LingoItem[]>> = {
  en: buildLanguage('en'),
  es: buildLanguage('es'),
  fr: buildLanguage('fr'),
  de: buildLanguage('de'),
  ja: buildLanguage('ja'),
  ko: buildLanguage('ko'),
  zh: buildLanguage('zh'),
}

export const ITEM_BY_ID: ReadonlyMap<string, LingoItem> = new Map(
  LANGUAGE_CODES.flatMap((lang) => ITEMS_BY_LANGUAGE[lang].map((item) => [item.id, item] as const)),
)

/** Language of a card id (`<lang>-…`), or null if unknown. */
export function languageOfCard(cardId: string): LanguageCode | null {
  return ITEM_BY_ID.get(cardId)?.lang ?? null
}
