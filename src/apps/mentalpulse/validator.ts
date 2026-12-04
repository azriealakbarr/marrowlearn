import type { AnswerValidator, ValidationResult } from '../../core/types/plugin'
import { SAMPLE_POINTS, complexity, equivalent, evaluateExact, evaluateFloat, isFactoredForm } from './math/evaluate'
import { normalizeInput, parseExpression, type Node } from './math/parser'
import { MathDomainError } from './math/rational'
import type { AnswerForm, AnswerFormat, KeypadMode, MathProblem } from './types'

/** Literals the numeric keypad can produce: 12, -0.5, 3/8, 37.5% (a trailing "." is tolerated). */
const NUMERIC_LITERAL = /^-?(\d+(\.\d*)?|\.\d+)(\/\d+|%)?$/

const ANSWER_FORMS: Record<AnswerForm, { pattern: RegExp; message: string }> = {
  percent: { pattern: /^-?(\d+(\.\d*)?|\.\d+)%?$/, message: 'Equivalent, but give it as a percent.' },
  fraction: { pattern: /^-?\d+(\/\d+)?$/, message: 'Equivalent, but give it as a fraction (a/b).' },
}

export const FORMAT_MESSAGE: Record<KeypadMode, string> = {
  numeric: 'Invalid format (e.g. 12, 0.5, 3/4, 25%).',
  algebraic: 'Invalid expression (e.g. 2^10, √5+√3, x^(5/6), (x+3)(x-3)).',
}

/** Detailed outcome of the math check; `toValidationResult` maps it onto the core contract. */
export type MathCheckStatus = 'correct' | 'wrong' | 'invalid' | 'unsimplified'

export interface MathCheck {
  status: MathCheckStatus
  /** Short, user-facing explanation for invalid/unsimplified answers. */
  message?: string
}

/** The subset of a problem the validator needs (keeps tests and callers light). */
export type ValidationTarget = Pick<MathProblem, 'answer' | 'format' | 'keypad' | 'requireFactored' | 'answerForm'>

/** Percent format: a bare number means a percent, so "37.5" is read as 37.5%. */
function applyFormat(node: Node, format: AnswerFormat): Node {
  if (format !== 'percent') return node
  const bare = node.type === 'neg' ? node.arg : node
  if (bare.type !== 'num') return node
  const scaled: Node = { type: 'pct', arg: bare }
  return node.type === 'neg' ? { type: 'neg', arg: scaled } : scaled
}

/** Exactly evaluable, or finite at every sample point (throws MathDomainError when undefined). */
function isEvaluable(node: Node): boolean {
  if (evaluateExact(node)) return true
  return SAMPLE_POINTS.every((point) => Number.isFinite(evaluateFloat(node, point)))
}

const canonicalCache = new Map<string, Node>()

function parseCanonical(answer: string): Node {
  let node = canonicalCache.get(answer)
  if (!node) {
    node = parseExpression(answer)
    if (canonicalCache.size >= 256) canonicalCache.clear()
    canonicalCache.set(answer, node)
  }
  return node
}

/**
 * Checks a learner's answer by mathematical value. Never throws.
 * - correct: equivalent and at least as simplified as the canonical answer
 * - unsimplified: equivalent, but not in the required/simplest form
 * - wrong: a valid value that differs
 * - invalid: unparseable or undefined (division by zero, √ of a negative, too large)
 */
export function validateAnswer(target: ValidationTarget, raw: string): MathCheck {
  const text = normalizeInput(raw)
  const invalid: MathCheck = { status: 'invalid', message: FORMAT_MESSAGE[target.keypad] }
  if (text === '') return invalid
  if (target.keypad === 'numeric' && !NUMERIC_LITERAL.test(text)) return invalid

  let input: Node
  try {
    input = parseExpression(text.endsWith('.') ? text.slice(0, -1) : text)
  } catch {
    return invalid
  }

  const canonical = parseCanonical(target.answer)
  // The canonical answer of a percent problem is written with "%", so it is never a bare number.
  const value = applyFormat(input, target.format)

  let same: boolean
  try {
    if (!isEvaluable(value)) return { status: 'invalid', message: 'Too large or undefined to evaluate.' }
    same = equivalent(value, canonical)
  } catch (error) {
    if (error instanceof MathDomainError) {
      return { status: 'invalid', message: 'Undefined: division by zero or root of a negative number.' }
    }
    return invalid
  }
  if (!same) return { status: 'wrong' }

  if (target.answerForm && !ANSWER_FORMS[target.answerForm].pattern.test(text)) {
    return { status: 'unsimplified', message: ANSWER_FORMS[target.answerForm].message }
  }
  if (target.requireFactored) {
    // Factored form is the required shape, so (x+7)(x+7) is as good as (x+7)^2.
    return isFactoredForm(input)
      ? { status: 'correct' }
      : { status: 'unsimplified', message: 'Equivalent, but write it in factored form.' }
  }
  if (complexity(input) > complexity(canonical)) {
    return { status: 'unsimplified', message: 'Equivalent, but simplify further.' }
  }
  return { status: 'correct' }
}

/**
 * Maps the math check onto the core ValidationResult. `unsimplified` becomes `invalid`: the value is
 * right but the form is not, so it is shown to the learner without consuming an attempt.
 */
function toValidationResult(check: MathCheck, answer: string): ValidationResult {
  switch (check.status) {
    case 'correct':
      return { status: 'correct', accuracy: 1, correction: answer }
    case 'wrong':
      return { status: 'incorrect', accuracy: 0, correction: answer, feedback: 'Not quite, try again.' }
    case 'invalid':
    case 'unsimplified':
      return { status: 'invalid', accuracy: 0, feedback: check.message }
  }
}

/** Contract adapter: keypad input (string) → ValidationResult. */
export const mentalPulseValidator: AnswerValidator<MathProblem, string> = {
  validate: (problem, raw) => toValidationResult(validateAnswer(problem, raw), problem.answer),
}
