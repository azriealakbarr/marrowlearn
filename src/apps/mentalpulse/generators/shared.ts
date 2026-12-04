import type { Rng } from '../rng'
import type { MathProblem, MathToken, Tier } from '../types'

/** What a module generator returns; identity fields are stamped by `generateProblem`. */
export type ProblemDraft = Omit<MathProblem, 'id' | 'moduleId' | 'tier' | 'seed'>

export type ModuleGenerator = (tier: Tier, rng: Rng) => ProblemDraft

type Content = string | number | readonly MathToken[]

const tokens = (content: Content): readonly MathToken[] =>
  typeof content === 'string' || typeof content === 'number' ? [t(String(content))] : content

export const t = (value: string): MathToken => ({ kind: 'text', value })
export const frac = (num: Content, den: Content): MathToken => ({ kind: 'frac', num: tokens(num), den: tokens(den) })
export const pow = (base: Content, exp: string | number): MathToken => ({ kind: 'pow', base: tokens(base), exp: String(exp) })
export const sqrt = (body: Content): MathToken => ({ kind: 'sqrt', body: tokens(body) })
export const sum = (lower: string, upper: string | number): MathToken => ({ kind: 'sum', lower, upper: String(upper) })

/** Fills the defaults shared by most problems (numeric keypad, plain number format). */
export function draft(fields: Omit<ProblemDraft, 'keypad' | 'format'> & Partial<Pick<ProblemDraft, 'keypad' | 'format'>>): ProblemDraft {
  return { keypad: 'numeric', format: 'number', ...fields }
}

/** Generator self-check: a failure here is a bug in the generator, caught by the unit tests. */
export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Generator invariant failed: ${message}`)
}

/** Safe integer guard for values that will be formatted as answers. */
export function safeInt(value: number, label: string): number {
  invariant(Number.isSafeInteger(value), `${label} is not a safe integer (${value})`)
  return value
}

/** Display formatting with a narrow no-break space as thousands separator (never confused with a decimal comma). */
export function fmt(value: number | bigint): string {
  const text = value.toString()
  const negative = text.startsWith('-')
  const digits = negative ? text.slice(1) : text
  const [whole, decimals] = digits.split('.')
  if (whole.length <= 4) return text
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')
  return `${negative ? '-' : ''}${grouped}${decimals ? `.${decimals}` : ''}`
}

/** Signed display of a term: "+ 7" / "− 7". */
export function signed(value: number): string {
  return value < 0 ? `− ${fmt(-value)}` : `+ ${fmt(value)}`
}

/** Wrap negatives in parentheses for products in hint text: (−3). */
export function paren(value: number): string {
  return value < 0 ? `(−${fmt(-value)})` : fmt(value)
}

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '−': '⁻', '+': '⁺', '/': 'ᐟ', '(': '⁽', ')': '⁾', '×': 'ˣ',
}

/** "2025" → "²⁰²⁵" for compact powers inside hint text. */
export function sup(value: number | string): string {
  return [...String(value)].map((ch) => SUPERSCRIPT[ch] ?? ch).join('')
}

export function gcdInt(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

/** Decimal text without floating-point noise for values that are exact at ≤ 6 decimals. */
export function decimalText(value: number): string {
  return String(Number(value.toFixed(6)))
}
