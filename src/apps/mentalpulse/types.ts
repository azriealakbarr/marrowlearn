import type { DrillItem } from '../../core/types/plugin'

export type ModuleId = 'arithmetic' | 'exponents' | 'fractions' | 'factoring' | 'series' | 'factorials'

export type Tier = 1 | 2 | 3 | 4 | 5

export const TIERS: readonly Tier[] = [1, 2, 3, 4, 5]

/** Which keypad the problem needs. */
export type KeypadMode = 'numeric' | 'algebraic'

/** How a bare number typed by the learner is interpreted. */
export type AnswerFormat = 'number' | 'percent'

/**
 * Optional restriction on the written form of the answer, used when the prompt itself is
 * an equivalent form (e.g. "3/8 as a percent" must not accept "3/8").
 * - percent: a bare number or n% only
 * - fraction: an integer or a/b only
 */
export type AnswerForm = 'percent' | 'fraction'

export type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'frac'; num: readonly MathToken[]; den: readonly MathToken[] }
  | { kind: 'pow'; base: readonly MathToken[]; exp: string }
  | { kind: 'sqrt'; body: readonly MathToken[] }
  | { kind: 'sum'; lower: string; upper: string }

export interface MathProblem extends DrillItem {
  /** `${topic}:${tier}:${seed}` — enough to regenerate the problem. */
  id: string
  /** Module id; doubles as the core DrillSource topic. */
  topic: ModuleId
  tier: Tier
  seed: number
  /** Short id of the generator variant, e.g. "pairs-to-ten" or "nested-radical". */
  variant: string
  instruction: string
  prompt: readonly MathToken[]
  keypad: KeypadMode
  format: AnswerFormat
  /** Canonical answer in simplest form, parseable by the validator (e.g. "9/10", "2^2025", "(x+7)(x-7)"). */
  answer: string
  answerForm?: AnswerForm
  /** Only a product of non-constant factors (or a power of one) is accepted. */
  requireFactored?: boolean
  /** Unit shown after the answer slot (e.g. "%"). */
  suffix?: string
  /** Unsimplified machine-readable form of the prompt, used by tests to verify `answer`. */
  verification?: string
  /** [stage 1: pattern / shortcut, stage 2: key steps that stop before the final result]. */
  hints: readonly [pattern: string, steps: string]
}
