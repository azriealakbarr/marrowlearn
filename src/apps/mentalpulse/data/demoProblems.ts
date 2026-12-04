/** Dummy problems for the UI prototype. Procedural generators replace these in the Implementation stage. */

export type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'frac'; num: string; den: string }
  | { kind: 'sum'; lower: string; upper: string }

/** How a bare number typed on the keypad is interpreted. */
export type AnswerFormat = 'number' | 'percent'

export interface DemoProblem {
  id: string
  module: string
  tier: number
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
    module: 'Aritmetika Cepat',
    tier: 2,
    instruction: 'Hitung tanpa kalkulator',
    prompt: [t('48 × 52')],
    format: 'number',
    answer: 2496,
    answerLabel: '2496',
    hints: [
      'Dua bilangan simetris di sekitar 50 → pakai selisih kuadrat (a−b)(a+b).',
      '48 × 52 = (50−2)(50+2) = 50² − 2² = 2500 − 4 = 2496',
    ],
  },
  {
    id: 'frac-to-percent',
    module: 'Pecahan · Desimal · Persen',
    tier: 1,
    instruction: 'Ubah ke persen',
    prompt: [{ kind: 'frac', num: '3', den: '8' }],
    suffix: '%',
    format: 'percent',
    answer: 37.5,
    answerLabel: '37.5%',
    hints: ['Hafalkan 1/8 = 12.5%, lalu kalikan pembilangnya.', '3/8 = 3 × 12.5% = 37.5%'],
  },
  {
    id: 'series-telescoping',
    module: 'Deret & Telescoping',
    tier: 3,
    instruction: 'Tentukan nilai deret (boleh pecahan)',
    prompt: [{ kind: 'sum', lower: 'k=1', upper: '9' }, { kind: 'frac', num: '1', den: 'k(k+1)' }],
    format: 'number',
    answer: 9 / 10,
    answerLabel: '9/10',
    hints: [
      'Pecah suku: 1/(k(k+1)) = 1/k − 1/(k+1).',
      '(1 − ½) + (½ − ⅓) + … + (1/9 − 1/10) = 1 − 1/10 = 9/10',
    ],
  },
]
