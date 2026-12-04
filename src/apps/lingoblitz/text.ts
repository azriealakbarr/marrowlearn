import type { LanguageCode } from './data/types'

/** Punctuation stripped from the edges of chips and answers. Internal apostrophes are kept. */
const EDGE_PUNCTUATION = /^[\s.,!?;:¿¡。、！？，．「」『』“”"«»…]+|[\s.,!?;:¿¡。、！？，．「」『』“”"«»…]+$/gu

/** Typographic apostrophes → ASCII. */
function unifyApostrophes(text: string): string {
  return text.replace(/[’‘ʼ`´]/g, "'")
}

export function stripEdgePunctuation(text: string): string {
  return text.replace(EDGE_PUNCTUATION, '')
}

export function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
}

/** Strict comparison form: NFC, lowercase, unified apostrophes, no edge punctuation, single spaces. */
export function normalizeStrict(text: string): string {
  return stripEdgePunctuation(unifyApostrophes(text.normalize('NFC').toLowerCase()))
    .replace(/\s*([,.!?;:¿¡，。、！？])\s*/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Forgiving Latin comparison form: also drops accents, apostrophes and hyphens, and folds ß to ss. */
export function normalizeLoose(text: string): string {
  return stripDiacritics(normalizeStrict(text).replace(/ß/g, 'ss'))
    .replace(/['-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Romanization keeping tone marks / macrons: lowercase, no spaces, hyphens, apostrophes or punctuation. */
export function normalizeReadingMarked(text: string): string {
  return normalizeStrict(text).replace(/[\s'\-,.!?]/g, '')
}

/** Romanization without tone marks, tone numbers or macrons. JA long vowels fold to one letter (ou, oo, ō → o). */
export function normalizeReadingBare(text: string, lang: LanguageCode): string {
  let out = stripDiacritics(normalizeReadingMarked(text)).replace(/[1-5]/g, '')
  if (lang === 'ja') out = out.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').replace(/ei/g, 'e')
  return out
}

/** Native-script comparison form (CJK): no whitespace and no punctuation at all. */
export function normalizeScript(text: string): string {
  return normalizeStrict(text).replace(/[\s.,!?;:¿¡。、！？，．「」『』]/gu, '')
}

/**
 * Recall chips for a term when the entry has no explicit `tokens`:
 * whitespace split for Latin languages and Korean, one chip per Hanzi for Mandarin,
 * the whole term for Japanese.
 */
export function tokenize(term: string, lang: LanguageCode): string[] {
  const clean = stripEdgePunctuation(term)
  if (lang === 'zh') return [...clean.replace(/[\s。、！？，]/gu, '')]
  if (lang === 'ja') return [clean]
  return clean
    .split(/\s+/)
    .map(stripEdgePunctuation)
    .filter((t) => t.length > 0)
}

export interface ClozeParts {
  before: string
  /** The blank exactly as it appears in the sentence. */
  answer: string
  after: string
}

/** Splits `sentence` around the first case-insensitive occurrence of `blank`; null if absent. */
export function splitCloze(sentence: string, blank: string): ClozeParts | null {
  const at = sentence.toLowerCase().indexOf(blank.toLowerCase())
  if (at < 0 || blank.length === 0) return null
  return {
    before: sentence.slice(0, at),
    answer: sentence.slice(at, at + blank.length),
    after: sentence.slice(at + blank.length),
  }
}

/** 32-bit FNV-1a hash, used to seed deterministic distractor picks. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
