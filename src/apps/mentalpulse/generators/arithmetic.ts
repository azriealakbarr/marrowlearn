import type { Rng } from '../rng'
import type { Tier } from '../types'
import { decimalText, draft, fmt, gcdInt, invariant, safeInt, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 1 — Tactical Arithmetic. */
export const generateArithmetic: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return rng.chance(0.6) ? pairsToTen(rng) : nearRoundSubtract(rng)
    case 2:
      return rng.chance(0.5) ? squareEndingFive(rng) : timesEleven(rng, 10, 99)
    case 3:
      return rng.chance(0.7) ? nearHundred(rng) : timesEleven(rng, 100, 999)
    case 4:
      return rng.chance(0.5) ? percentOf(rng) : singleDiscount(rng)
    case 5:
      return rng.chance(0.5) ? stackedDiscountPrice(rng) : equivalentDiscount(rng)
  }
}

function pairsToTen(rng: Rng): ProblemDraft {
  const u = rng.int(1, 9)
  const v = rng.int(1, 9)
  const a = 10 * rng.int(1, 8) + u
  const b = 10 * rng.int(1, 8) + (10 - u)
  const c = 10 * rng.int(1, 8) + v
  const d = 10 * rng.int(1, 8) + (10 - v)
  const order = rng.shuffle([a, b, c, d])
  const total = a + b + c + d
  return draft({
    variant: 'pairs-to-ten',
    instruction: 'Add mentally',
    prompt: [t(order.join(' + '))],
    answer: String(total),
    verification: order.join('+'),
    hints: [
      'Pair the numbers whose units digits add up to 10 — each pair gives a round number.',
      `(${a} + ${b}) + (${c} + ${d}) = ${a + b} + ${c + d}`,
    ],
  })
}

function nearRoundSubtract(rng: Rng): ProblemDraft {
  const round = 100 * rng.int(1, 7)
  const gap = rng.int(1, 6)
  const subtrahend = round - gap
  const minuend = rng.int(round + 50, 999)
  invariant(minuend > subtrahend, 'minuend must exceed subtrahend')
  return draft({
    variant: 'near-round-subtract',
    instruction: 'Subtract mentally',
    prompt: [t(`${minuend} − ${subtrahend}`)],
    answer: String(minuend - subtrahend),
    verification: `${minuend}-${subtrahend}`,
    hints: [
      `${subtrahend} is just below ${round}: subtract the round number, then add back the difference (compensation).`,
      `${minuend} − ${subtrahend} = (${minuend} − ${round}) + ${gap} = ${minuend - round} + ${gap}`,
    ],
  })
}

function squareEndingFive(rng: Rng): ProblemDraft {
  const n = rng.int(1, 19)
  const value = 10 * n + 5
  const head = n * (n + 1)
  return draft({
    variant: 'square-ending-5',
    instruction: 'Square mentally',
    prompt: [t(`${value}²`)],
    answer: String(safeInt(value * value, 'square')),
    verification: `${value}^2`,
    hints: [
      'A number ending in 5: (10n + 5)² = n × (n + 1), followed by the digits 25.',
      `n = ${n}: ${n} × ${n + 1} = ${head}, then append 25.`,
    ],
  })
}

function timesEleven(rng: Rng, min: number, max: number): ProblemDraft {
  const value = rng.int(min, max)
  const digits = String(value).split('').map(Number)
  const steps =
    digits.length === 2
      ? `${digits[0]} _ ${digits[1]} with middle ${digits[0]} + ${digits[1]} = ${digits[0] + digits[1]} (carry if ≥ 10)`
      : `${digits[0]} _ _ ${digits[2]} with middles ${digits[0]} + ${digits[1]} = ${digits[0] + digits[1]} and ${digits[1]} + ${digits[2]} = ${digits[1] + digits[2]} (carry from the right if ≥ 10)`
  return draft({
    variant: digits.length === 2 ? 'times-11' : 'times-11-three-digit',
    instruction: 'Multiply mentally',
    prompt: [t(`${value} × 11`)],
    answer: String(value * 11),
    verification: `${value}*11`,
    hints: ['×11: keep the outer digits and write the sums of neighbouring digits in between.', steps],
  })
}

function nearHundred(rng: Rng): ProblemDraft {
  const deviation = () => rng.pick([-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  const d1 = deviation()
  const d2 = deviation()
  const a = 100 + d1
  const b = 100 + d2
  const cross = a + d2
  const tail = d1 * d2
  const show = (d: number) => (d < 0 ? `−${-d}` : `+${d}`)
  return draft({
    variant: 'near-100',
    instruction: 'Multiply mentally',
    prompt: [t(`${a} × ${b}`)],
    answer: String(a * b),
    verification: `${a}*${b}`,
    hints: [
      'Both numbers are near 100: (100 + d₁)(100 + d₂) = 100 × (100 + d₁ + d₂) + d₁ × d₂.',
      `Deviations ${show(d1)} and ${show(d2)}: ${a} ${d2 < 0 ? '−' : '+'} ${Math.abs(d2)} = ${cross} → ${fmt(cross * 100)}, and (${show(d1)}) × (${show(d2)}) = ${tail}.`,
    ],
  })
}

/** Percents with a friendly fraction form; 12.5 is handled through doubled integers. */
const PERCENTS: readonly { p: number; hint: string }[] = [
  { p: 5, hint: '5% = half of 10%' },
  { p: 12.5, hint: '12.5% = 1/8' },
  { p: 15, hint: '15% = 10% + 5%' },
  { p: 20, hint: '20% = 1/5' },
  { p: 25, hint: '25% = 1/4' },
  { p: 35, hint: '35% = 25% + 10%' },
  { p: 40, hint: '40% = 2/5' },
  { p: 45, hint: '45% = 50% − 5%' },
  { p: 60, hint: '60% = 3/5' },
  { p: 75, hint: '75% = 3/4' },
  { p: 120, hint: '120% = 1 + 1/5' },
  { p: 150, hint: '150% = 1 + 1/2' },
]

function percentOf(rng: Rng): ProblemDraft {
  const { p, hint } = rng.pick(PERCENTS)
  const doubled = p * 2 // integer
  const unit = 200 / gcdInt(doubled, 200) // smallest N with p% × N integral
  const n = unit * rng.int(Math.max(1, Math.ceil(40 / unit)), Math.max(2, Math.floor(1600 / unit)))
  const value = (doubled * n) / 200
  safeInt(value, 'percent result')
  return draft({
    variant: 'percent-of',
    instruction: 'Calculate',
    prompt: [t(`${decimalText(p)}% of ${fmt(n)}`)],
    answer: String(value),
    verification: `${decimalText(p)}%*${n}`,
    hints: [`Turn the percent into an easy fraction or split it: ${hint}.`, `${hint} → apply it to ${fmt(n)} piece by piece.`],
  })
}

function singleDiscount(rng: Rng): ProblemDraft {
  const discount = 5 * rng.int(1, 15) // 5..75
  const price = 20 * rng.int(3, 60)
  const keep = 100 - discount
  const value = (price / 20) * (keep / 5)
  return draft({
    variant: 'single-discount',
    instruction: `A price of ${fmt(price)} is cut by ${discount}%. What is the new price?`,
    prompt: [t(`${fmt(price)} − ${discount}%`)],
    answer: String(safeInt(value, 'discounted price')),
    verification: `${price}*(100-${discount})/100`,
    hints: [
      `After a ${discount}% discount you pay ${keep}% of the price — compute that directly.`,
      `${fmt(price)} × ${keep}/100 = (${fmt(price)} ÷ 20) × (${keep} ÷ 5) = ${price / 20} × ${keep / 5}`,
    ],
  })
}

const DISCOUNTS = [10, 15, 20, 25, 30, 40, 50] as const

function stackedDiscountPrice(rng: Rng): ProblemDraft {
  const a = rng.pick(DISCOUNTS)
  const b = rng.pick(DISCOUNTS)
  const price = 400 * rng.int(1, 25)
  const afterFirst = (price * (100 - a)) / 100
  const final = (price * (100 - a) * (100 - b)) / 10000
  invariant(Number.isInteger(afterFirst) && Number.isInteger(final), 'discounted prices must be integers')
  return draft({
    variant: 'stacked-discount-price',
    instruction: `A price of ${fmt(price)} gets ${a}% off, then an extra ${b}% off the new price. Final price?`,
    prompt: [t(`${fmt(price)} − ${a}% − ${b}%`)],
    answer: String(final),
    verification: `${price}*(1-${a}/100)*(1-${b}/100)`,
    hints: [
      `Stacked discounts multiply, they do not add: pay ${100 - a}% of the price, then ${100 - b}% of that.`,
      `${fmt(price)} × ${100 - a}% = ${fmt(afterFirst)}, then ${fmt(afterFirst)} × ${100 - b}%`,
    ],
  })
}

function equivalentDiscount(rng: Rng): ProblemDraft {
  const a = rng.pick(DISCOUNTS)
  const b = rng.pick(DISCOUNTS)
  const overlap = (a * b) / 100
  const single = a + b - overlap
  return draft({
    variant: 'equivalent-discount',
    instruction: `A ${a}% discount followed by a ${b}% discount equals one single discount of…`,
    prompt: [t(`${a}% then ${b}%`)],
    format: 'percent',
    answerForm: 'percent',
    suffix: '%',
    answer: `${decimalText(single)}%`,
    verification: `(1-(1-${a}/100)*(1-${b}/100))`,
    hints: [
      'Two discounts a% and b% equal one discount of a + b − (a × b)/100 percent.',
      `${a} + ${b} = ${a + b}, and ${a} × ${b} / 100 = ${decimalText(overlap)}`,
    ],
  })
}
