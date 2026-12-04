import type { AnswerValidator } from '../../core/types'
import type { AnswerFormat, DemoProblem } from './data/demoProblems'

const DECIMAL = /^-?\d+(\.\d+)?$/
const FRACTION = /^(-?\d+)\/(\d+)$/
const PERCENT = /^(-?\d+(\.\d+)?)%$/
const EPSILON = 1e-9

/**
 * Parses keypad input into a number in the problem's unit.
 * Returns null for malformed input (e.g. "1/0", "3..2", "%").
 * - number format: "0.9", "9/10" and "90%" all resolve to 0.9.
 * - percent format: a bare number is already a percent, so "37.5", "37.5%" and "3/8" all resolve to 37.5.
 */
export function parseAnswer(raw: string, format: AnswerFormat): number | null {
  const input = raw.trim()
  const scale = format === 'percent' ? 100 : 1

  const pct = PERCENT.exec(input)
  if (pct) return format === 'percent' ? Number(pct[1]) : Number(pct[1]) / 100

  const frac = FRACTION.exec(input)
  if (frac) {
    const den = Number(frac[2])
    return den === 0 ? null : (Number(frac[1]) / den) * scale
  }

  if (DECIMAL.test(input)) return Number(input)
  return null
}

export type CheckResult = 'correct' | 'wrong' | 'invalid'

/** Equivalence check: any fraction/decimal/percent form with the same value is accepted. */
export function checkAnswer(raw: string, format: AnswerFormat, expected: number): CheckResult {
  const value = parseAnswer(raw, format)
  if (value === null) return 'invalid'
  return Math.abs(value - expected) < EPSILON * Math.max(1, Math.abs(expected)) ? 'correct' : 'wrong'
}

/** Contract adapter: keypad input (string) → ValidationResult. */
export const mentalPulseValidator: AnswerValidator<DemoProblem, string> = {
  validate(problem, raw) {
    switch (checkAnswer(raw, problem.format, problem.answer)) {
      case 'correct':
        return { status: 'correct', accuracy: 1, correction: problem.answerLabel }
      case 'wrong':
        return { status: 'incorrect', accuracy: 0, correction: problem.answerLabel, feedback: 'Not quite, try again.' }
      case 'invalid':
        return { status: 'invalid', accuracy: 0, feedback: 'Invalid format (e.g. 12, 0.5, 3/4, 25%).' }
    }
  },
}
