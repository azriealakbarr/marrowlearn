import type { AnswerValidator, ValidationResult } from '../../core/types'
import { isCjk, LANGUAGES } from './data/languages'
import type { LingoItem } from './items'
import {
  normalizeLoose,
  normalizeReadingBare,
  normalizeReadingMarked,
  normalizeScript,
  normalizeStrict,
} from './text'

/** What the LingoBlitz renderer submits. */
export type LingoAnswer =
  | { kind: 'choice'; value: string }
  | { kind: 'chips'; tokens: readonly string[] }
  | { kind: 'text'; text: string }
  | { kind: 'skip' }

/** Accuracy for answers that are right but not perfect. */
export const ACCURACY = {
  spellingSlip: 0.8,
  romanizedWithMarks: 0.85,
  romanizedBare: 0.7,
} as const

const LEADING_ARTICLES = /^(?:(?:der|die|das|el|la|los|las|le|les)\s+|l')/

function incorrect(item: LingoItem, accuracy = 0, feedback?: string): ValidationResult {
  return { status: 'incorrect', accuracy, correction: item.answer, feedback }
}

function correct(item: LingoItem, accuracy = 1, feedback?: string): ValidationResult {
  return { status: 'correct', accuracy, correction: item.answer, feedback }
}

/** Typed Recall answer in a Latin-script language. */
function validateLatinText(item: LingoItem, text: string): ValidationResult {
  const targets = [item.entry.term, ...(item.entry.alt ?? [])]
  const strict = normalizeStrict(text)
  if (targets.some((t) => normalizeStrict(t) === strict)) return correct(item)

  const loose = normalizeLoose(text)
  if (targets.some((t) => normalizeLoose(t) === loose)) {
    return correct(item, ACCURACY.spellingSlip, `Watch the spelling: ${item.entry.term}`)
  }

  const term = normalizeStrict(item.entry.term)
  const article = term.match(LEADING_ARTICLES)
  if (article && normalizeLoose(term.slice(article[0].length)) === loose) {
    return incorrect(item, 0.5, `Include the article: ${item.entry.term}`)
  }
  return incorrect(item)
}

/** Typed Recall answer in Japanese, Korean or Mandarin: native script, or romanization for partial credit. */
function validateCjkText(item: LingoItem, text: string): ValidationResult {
  const { entry, lang } = item
  const info = LANGUAGES[lang]
  const scripts = [entry.term, ...(entry.alt ?? [])].map(normalizeScript)
  if (scripts.includes(normalizeScript(text))) return correct(item)

  const reading = entry.reading ?? ''
  if (reading && normalizeReadingMarked(text) === normalizeReadingMarked(reading)) {
    return correct(item, ACCURACY.romanizedWithMarks, `Correct ${info.romanization}. Next time try it in ${info.script}: ${entry.term}`)
  }
  if (reading && normalizeReadingBare(text, lang) === normalizeReadingBare(reading, lang)) {
    const hint = lang === 'zh' ? `Right sounds; check the tones: ${reading}` : `Close. The exact ${info.romanization} is ${reading}`
    return correct(item, ACCURACY.romanizedBare, hint)
  }
  return incorrect(item)
}

function validateChips(item: LingoItem, tokens: readonly string[]): ValidationResult {
  const expected = item.answerTokens.map(normalizeStrict)
  const given = tokens.map(normalizeStrict)
  const matches = expected.filter((t, i) => given[i] === t).length
  if (matches === expected.length && given.length === expected.length) return correct(item)
  const accuracy = matches / Math.max(expected.length, given.length)
  return incorrect(item, accuracy, matches > 0 ? `${matches} of ${expected.length} chips in the right place.` : undefined)
}

export const lingoBlitzValidator: AnswerValidator<LingoItem, LingoAnswer> = {
  validate(item, answer) {
    switch (answer.kind) {
      case 'skip':
        return incorrect(item)
      case 'choice':
        return answer.value === item.answer ? correct(item) : incorrect(item)
      case 'chips':
        if (answer.tokens.length === 0) {
          return { status: 'invalid', accuracy: 0, feedback: 'Tap the chips to build your answer first.' }
        }
        return validateChips(item, answer.tokens)
      case 'text':
        if (answer.text.trim().length === 0) {
          return { status: 'invalid', accuracy: 0, feedback: 'Type your answer first.' }
        }
        return isCjk(item.lang) ? validateCjkText(item, answer.text) : validateLatinText(item, answer.text)
    }
  },
}
