import { add, formatRational, rat, type Rational } from '../math/rational'
import type { Rng } from '../rng'
import type { MathToken, Tier } from '../types'
import { decimalText, draft, frac, gcdInt, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 3 — Special Fractions, Decimals & Percents. */
export const generateFractions: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return rng.chance(0.5) ? fractionToPercent(rng) : percentToFraction(rng)
    case 2:
      return repeatingDecimal(rng)
    case 3:
      return specialPercentOf(rng)
    case 4:
      return specialSum(rng)
    case 5:
      return compareFractions(rng)
  }
}

const TERMINATING_DENOMINATORS = [4, 5, 8, 20, 25] as const
const SPECIAL_DENOMINATORS = [6, 7, 8, 9, 11, 12] as const

/** Numerators 1..d−1 that are coprime with d. */
function coprimeNumerators(d: number, max = d - 1): number[] {
  const out: number[] = []
  for (let k = 1; k <= Math.min(max, d - 1); k++) if (gcdInt(k, d) === 1) out.push(k)
  return out
}

/** First `count` decimal digits of k/d (0 < k < d). */
function decimalDigits(k: number, d: number, count: number): string {
  let rem = k
  let digits = ''
  for (let i = 0; i < count; i++) {
    rem *= 10
    digits += Math.floor(rem / d)
    rem %= d
  }
  return digits
}

function terminates(d: number): boolean {
  let x = d
  while (x % 2 === 0) x /= 2
  while (x % 5 === 0) x /= 5
  return x === 1
}

/** "0.375" for terminating fractions, "0.142857142857…" for repeating ones. */
function decimalForm(k: number, d: number): string {
  if (terminates(d)) return decimalText(k / d)
  const whole = Math.floor(k / d)
  const digits = decimalDigits(k % d, d, d === 7 ? 12 : 6)
  return `${whole}.${digits}…`
}

/** 100k/d% as tokens: "37.5%" or a mixed number "16⅔%" rendered as 16 + stacked 2/3. */
function percentTokens(k: number, d: number): MathToken[] {
  const scaled = 100 * k
  if (scaled % d === 0 || terminates(d)) return [t(`${decimalText(scaled / d)}%`)]
  const whole = Math.floor(scaled / d)
  const rem = scaled % d
  const g = gcdInt(rem, d)
  return [t(String(whole)), frac(String(rem / g), String(d / g)), t('%')]
}

function percentText(k: number, d: number): string {
  const scaled = 100 * k
  if (scaled % d === 0 || terminates(d)) return `${decimalText(scaled / d)}%`
  const whole = Math.floor(scaled / d)
  const rem = scaled % d
  const g = gcdInt(rem, d)
  return `${whole} ${rem / g}/${d / g}%`
}

function fractionToPercent(rng: Rng): ProblemDraft {
  const d = rng.pick(TERMINATING_DENOMINATORS)
  const k = rng.pick(coprimeNumerators(d))
  const unit = decimalText(100 / d)
  return draft({
    variant: 'fraction-to-percent',
    instruction: 'Convert to a percent',
    prompt: [frac(String(k), String(d))],
    format: 'percent',
    answerForm: 'percent',
    suffix: '%',
    answer: `${decimalText((100 * k) / d)}%`,
    verification: `${k}/${d}`,
    hints: [`Memorize 1/${d} = ${unit}%, then multiply by the numerator.`, `${k}/${d} = ${k} × ${unit}%`],
  })
}

function percentToFraction(rng: Rng): ProblemDraft {
  const d = rng.pick(TERMINATING_DENOMINATORS)
  const k = rng.pick(coprimeNumerators(d))
  const percent = decimalText((100 * k) / d)
  return draft({
    variant: 'percent-to-fraction',
    instruction: 'Write as a fraction in lowest terms',
    prompt: [t(`${percent}%`)],
    answerForm: 'fraction',
    answer: `${k}/${d}`,
    verification: `${percent}%`,
    hints: [
      `Recall the anchor 1/${d} = ${decimalText(100 / d)}%.`,
      `${percent}% ÷ ${decimalText(100 / d)}% = ${k}, so it is ${k} × (1/${d}).`,
    ],
  })
}

const ANCHORS: Record<number, string> = {
  6: '1/6 = 0.1666…',
  7: '1/7 = 0.142857…',
  8: '1/8 = 0.125',
  9: '1/9 = 0.111…',
  11: '1/11 = 0.0909…',
  12: '1/12 = 0.08333…',
}

function repeatingDecimal(rng: Rng): ProblemDraft {
  const d = rng.pick([6, 7, 9, 11, 12] as const)
  const k = rng.pick(coprimeNumerators(d))
  const shown = decimalForm(k, d)
  return draft({
    variant: 'repeating-decimal',
    instruction: 'Write the repeating decimal as a fraction',
    prompt: [t(shown)],
    answerForm: 'fraction',
    answer: `${k}/${d}`,
    verification: `${k}/${d}`,
    hints: [
      `The repeating pattern points to a special denominator: ${ANCHORS[d]}`,
      `${shown} = ${k} × ${ANCHORS[d].split(' = ')[1]}`,
    ],
  })
}

function specialPercentOf(rng: Rng): ProblemDraft {
  const d = rng.pick(SPECIAL_DENOMINATORS)
  const k = rng.pick(coprimeNumerators(d, 5))
  const m = rng.int(3, 30)
  const n = d * m
  return draft({
    variant: 'special-percent-of',
    instruction: 'Calculate',
    prompt: [...percentTokens(k, d), t(` of ${n}`)],
    answer: String(k * m),
    verification: `${k}/${d}*${n}`,
    hints: [`${percentText(k, d)} is exactly the fraction ${k}/${d}.`, `${k}/${d} × ${n} = ${k} × (${n} ÷ ${d}) = ${k} × ${m}`],
  })
}

type Form = 'fraction' | 'decimal' | 'percent'

function termTokens(k: number, d: number, form: Form): MathToken[] {
  if (form === 'fraction') return [frac(String(k), String(d))]
  if (form === 'decimal') return [t(decimalForm(k, d))]
  return percentTokens(k, d)
}

function termText(k: number, d: number, form: Form): string {
  if (form === 'fraction') return `${k}/${d}`
  if (form === 'decimal') return decimalForm(k, d)
  return percentText(k, d)
}

function lcm(a: number, b: number): number {
  return (a / gcdInt(a, b)) * b
}

function specialSum(rng: Rng): ProblemDraft {
  const count = rng.chance(0.5) ? 2 : 3
  // Keep the common denominator small enough for mental work (≤ 72).
  let denominators = rng.shuffle([4, 5, 6, 8, 9, 11, 12]).slice(0, count)
  for (let attempt = 0; denominators.reduce(lcm, 1) > 72 && attempt < 50; attempt++) {
    denominators = rng.shuffle([4, 5, 6, 8, 9, 11, 12]).slice(0, count)
  }
  if (denominators.reduce(lcm, 1) > 72) denominators = [6, 8, 12].slice(0, count)
  const terms = denominators.map((d) => ({ d, k: rng.pick(coprimeNumerators(d, 3)) }))
  // Make sure at least one term is not already a plain fraction.
  const forms = terms.map((_, i): Form => (i === 0 ? rng.pick(['decimal', 'percent'] as const) : rng.pick(['fraction', 'decimal', 'percent'] as const)))
  const order = rng.shuffle(terms.map((term, i) => ({ ...term, form: forms[i] })))
  let total: Rational = rat(0)
  for (const { k, d } of order) total = add(total, rat(k, d))
  const lcd = order.reduce((acc, { d }) => lcm(acc, d), 1)
  const prompt: MathToken[] = []
  order.forEach((term, i) => {
    if (i > 0) prompt.push(t(' + '))
    prompt.push(...termTokens(term.k, term.d, term.form))
  })
  const converted = order.filter((term) => term.form !== 'fraction')
  return draft({
    variant: 'special-sum',
    instruction: 'Add and give the exact fraction',
    prompt,
    answer: formatRational(total),
    verification: order.map(({ k, d }) => `${k}/${d}`).join('+'),
    hints: [
      `Convert every term to a fraction first: ${converted.map((term) => `${termText(term.k, term.d, term.form)} = ${term.k}/${term.d}`).join(', ')}.`,
      `Common denominator ${lcd}: ${order.map(({ k, d }) => `${(k * lcd) / d}/${lcd}`).join(' + ')}`,
    ],
  })
}

function compareFractions(rng: Rng): ProblemDraft {
  for (let attempt = 0; attempt < 50; attempt++) {
    const v = rng.int(55, 90) / 100
    const dens = rng.shuffle([7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19]).slice(0, 3)
    const fractions = dens.map((b) => {
      let a = Math.min(b - 1, Math.max(1, Math.round(v * b) + rng.int(-1, 1)))
      while (gcdInt(a, b) !== 1) a = a > 1 ? a - 1 : a + 1
      return { a, b }
    })
    const distinct = fractions.every((f, i) => fractions.every((g, j) => i === j || f.a * g.b !== g.a * f.b))
    if (!distinct) continue
    const best = fractions.reduce((m, f) => (f.a * m.b > m.a * f.b ? f : m))
    const pairs = [
      [0, 1],
      [0, 2],
      [1, 2],
    ].map(([i, j]) => {
      const f = fractions[i]
      const g = fractions[j]
      return `${f.a}/${f.b} vs ${g.a}/${g.b}: ${f.a}×${g.b} = ${f.a * g.b}, ${g.a}×${f.b} = ${g.a * f.b}`
    })
    const prompt: MathToken[] = []
    fractions.forEach((f, i) => {
      if (i > 0) prompt.push(t(' , '))
      prompt.push(frac(String(f.a), String(f.b)))
    })
    return draft({
      variant: 'compare-fractions',
      instruction: 'Which fraction is the largest? Type it',
      prompt,
      answerForm: 'fraction',
      answer: `${best.a}/${best.b}`,
      hints: [
        'Cross-multiply pairs: a/b > c/d exactly when a × d > c × b. Near 1, you can compare the gaps 1 − a/b instead.',
        `${pairs.join('; ')}.`,
      ],
    })
  }
  throw new Error('Generator invariant failed: could not build three distinct fractions')
}
