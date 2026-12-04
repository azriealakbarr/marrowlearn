import type { DrillItem } from '../../../core/types'

/** Dummy problems for the UI prototype. Procedural generators replace these in the Implementation stage. */

export type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'frac'; num: string; den: string }
  | { kind: 'sum'; lower: string; upper: string }

/** How a bare number typed on the keypad is interpreted. */
export type AnswerFormat = 'number' | 'percent'

export interface DemoProblem extends DrillItem {
  /** Display label of the module (`topic` holds its id). */
  module: string
  instruction: string
  prompt: readonly MathToken[]
  /** Unit shown after the answer slot (e.g. "%"). */
  suffix?: string
  format: AnswerFormat
  /** Exact numeric value of the correct answer (percent problems store the percent, e.g. 37.5). */
  answer: number
  /** Canonical answer shown after solving. */
  answerLabel: string
  hints: readonly [pattern: string, steps: string]
}

const t = (value: string): MathToken => ({ kind: 'text', value })

export const DEMO_PROBLEMS: readonly DemoProblem[] = [
  {
    id: 'arith-diff-squares',
    topic: 'arithmetic',
    module: 'Fast Arithmetic',
    tier: 2,
    instruction: 'Calculate without a calculator',
    prompt: [t('48 × 52')],
    format: 'number',
    answer: 2496,
    answerLabel: '2496',
    hints: [
      'Two numbers symmetric around 50 → use the difference of squares (a−b)(a+b).',
      '48 × 52 = (50−2)(50+2) = 50² − 2² = 2500 − 4 = 2496',
    ],
  },
  {
    id: 'frac-to-percent',
    topic: 'fractions',
    module: 'Fractions · Decimals · Percents',
    tier: 1,
    instruction: 'Convert to a percent',
    prompt: [{ kind: 'frac', num: '3', den: '8' }],
    suffix: '%',
    format: 'percent',
    answer: 37.5,
    answerLabel: '37.5%',
    hints: ['Memorize 1/8 = 12.5%, then multiply by the numerator.', '3/8 = 3 × 12.5% = 37.5%'],
  },
  {
    id: 'series-telescoping',
    topic: 'series',
    module: 'Series & Telescoping',
    tier: 3,
    instruction: 'Find the value of the series (fractions allowed)',
    prompt: [{ kind: 'sum', lower: 'k=1', upper: '9' }, { kind: 'frac', num: '1', den: 'k(k+1)' }],
    format: 'number',
    answer: 9 / 10,
    answerLabel: '9/10',
    hints: [
      'Split each term: 1/(k(k+1)) = 1/k − 1/(k+1).',
      '(1 − ½) + (½ − ⅓) + … + (1/9 − 1/10) = 1 − 1/10 = 9/10',
    ],
  },
]
