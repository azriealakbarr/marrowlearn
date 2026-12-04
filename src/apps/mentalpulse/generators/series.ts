import { add, formatRational, mul, rat, sub, type Rational } from '../math/rational'
import type { Rng } from '../rng'
import type { MathToken, Tier } from '../types'
import { draft, frac, invariant, sqrt, sum, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 5 — Series & Telescoping. */
export const generateSeries: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return middleTerm(rng)
    case 2:
      return rng.chance(0.7) ? pairing(rng) : oddNumbers(rng)
    case 3:
      return telescopingK1(rng)
    case 4:
      return rng.chance(0.5) ? telescopingOdd(rng) : telescopingK2(rng)
    case 5:
      return rng.chance(0.5) ? sqrtTelescoping(rng) : rationalizedTelescoping(rng)
  }
}

function arithmeticTerms(first: number, step: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => first + i * step)
}

function seriesPrompt(terms: readonly number[]): MathToken[] {
  return [t(`${terms[0]} + ${terms[1]} + ${terms[2]} + … + ${terms[terms.length - 1]}`)]
}

function middleTerm(rng: Rng): ProblemDraft {
  const count = rng.pick([5, 7, 9, 11, 13, 15])
  const first = rng.int(1, 20)
  const step = rng.int(2, 9)
  const terms = arithmeticTerms(first, step, count)
  const last = terms[count - 1]
  const middle = (first + last) / 2
  invariant(Number.isInteger(middle), 'odd count gives an integer middle term')
  return draft({
    variant: 'middle-term',
    instruction: 'Find the sum',
    prompt: seriesPrompt(terms),
    answer: String(count * middle),
    verification: terms.join('+'),
    hints: [
      'Odd number of equally spaced terms: sum = (number of terms) × (middle term).',
      `Terms: (${last} − ${first}) ÷ ${step} + 1 = ${count}; middle = (${first} + ${last}) ÷ 2 = ${middle}`,
    ],
  })
}

function pairing(rng: Rng): ProblemDraft {
  const count = 2 * rng.int(5, 20)
  const first = rng.int(1, 30)
  const step = rng.int(1, 7)
  const terms = arithmeticTerms(first, step, count)
  const last = terms[count - 1]
  return draft({
    variant: 'pairing',
    instruction: 'Find the sum',
    prompt: seriesPrompt(terms),
    answer: String(((first + last) * count) / 2),
    verification: terms.join('+'),
    hints: [
      'Pair the first term with the last, the second with the second-to-last, … — every pair has the same sum.',
      `${count} terms → ${count / 2} pairs, each ${first} + ${last} = ${first + last}`,
    ],
  })
}

function oddNumbers(rng: Rng): ProblemDraft {
  const n = rng.int(8, 60)
  const terms = arithmeticTerms(1, 2, n)
  return draft({
    variant: 'odd-numbers',
    instruction: 'Find the sum',
    prompt: seriesPrompt(terms),
    answer: String(n * n),
    verification: terms.join('+'),
    hints: ['The sum of the first n odd numbers is n².', `Last term ${2 * n - 1} = 2n − 1, so n = ${n}`],
  })
}

function sumRational(from: number, to: number, term: (k: number) => Rational): Rational {
  let total = rat(0)
  for (let k = from; k <= to; k++) total = add(total, term(k))
  return total
}

function telescopingK1(rng: Rng): ProblemDraft {
  const start = rng.chance(0.6) ? 1 : rng.int(2, 9)
  const end = rng.int(start + 4, 99)
  const value = sub(rat(1, start), rat(1, end + 1))
  invariant(formatRational(value) === formatRational(sumRational(start, end, (k) => rat(1, k * (k + 1)))), 'closed form')
  const explicit = rng.chance(0.4)
  const prompt: MathToken[] = explicit
    ? [frac('1', `${start}·${start + 1}`), t(' + '), frac('1', `${start + 1}·${start + 2}`), t(' + … + '), frac('1', `${end}·${end + 1}`)]
    : [sum(`k=${start}`, end), frac('1', 'k(k + 1)')]
  return draft({
    variant: explicit ? 'telescoping-k1-explicit' : 'telescoping-k1',
    instruction: 'Find the exact value (fractions allowed)',
    prompt,
    answer: formatRational(value),
    verification: Array.from({ length: end - start + 1 }, (_, i) => `1/(${start + i}*${start + i + 1})`).join('+'),
    hints: [
      'Split each term: 1/(k(k+1)) = 1/k − 1/(k+1). Neighbouring terms cancel (telescoping).',
      `(1/${start} − 1/${start + 1}) + (1/${start + 1} − 1/${start + 2}) + … + (1/${end} − 1/${end + 1}) = 1/${start} − 1/${end + 1}`,
    ],
  })
}

function telescopingOdd(rng: Rng): ProblemDraft {
  const n = rng.int(4, 50)
  const value = rat(n, 2 * n + 1)
  invariant(formatRational(value) === formatRational(sumRational(1, n, (k) => rat(1, (2 * k - 1) * (2 * k + 1)))), 'closed form')
  const explicit = rng.chance(0.5)
  const prompt: MathToken[] = explicit
    ? [frac('1', '1·3'), t(' + '), frac('1', '3·5'), t(' + … + '), frac('1', `${2 * n - 1}·${2 * n + 1}`)]
    : [sum('k=1', n), frac('1', '(2k − 1)(2k + 1)')]
  return draft({
    variant: explicit ? 'telescoping-odd-explicit' : 'telescoping-odd',
    instruction: 'Find the exact value (fractions allowed)',
    prompt,
    answer: formatRational(value),
    verification: Array.from({ length: n }, (_, i) => `1/(${2 * i + 1}*${2 * i + 3})`).join('+'),
    hints: [
      'Factors differ by 2: 1/((2k−1)(2k+1)) = ½ × (1/(2k−1) − 1/(2k+1)).',
      `½ × (1 − 1/3 + 1/3 − … − 1/${2 * n + 1}) = ½ × (1 − 1/${2 * n + 1})`,
    ],
  })
}

function telescopingK2(rng: Rng): ProblemDraft {
  const n = rng.int(4, 40)
  // ½ (1 + ½ − 1/(n+1) − 1/(n+2))
  const value = mul(rat(1, 2), sub(sub(rat(3, 2), rat(1, n + 1)), rat(1, n + 2)))
  invariant(formatRational(value) === formatRational(sumRational(1, n, (k) => rat(1, k * (k + 2)))), 'closed form')
  return draft({
    variant: 'telescoping-k2',
    instruction: 'Find the exact value (fractions allowed)',
    prompt: [sum('k=1', n), frac('1', 'k(k + 2)')],
    answer: formatRational(value),
    verification: Array.from({ length: n }, (_, i) => `1/(${i + 1}*${i + 3})`).join('+'),
    hints: [
      '1/(k(k+2)) = ½ × (1/k − 1/(k+2)). Terms cancel two apart, so two survive at each end.',
      `½ × (1 + ½ − 1/${n + 1} − 1/${n + 2})`,
    ],
  })
}

function sqrtTelescoping(rng: Rng): ProblemDraft {
  const top = rng.int(3, 20) // √(end + 1) = top
  const bottom = rng.chance(0.6) ? 1 : rng.int(2, top - 1) // start = bottom²
  const start = bottom * bottom
  const end = top * top - 1
  return draft({
    variant: 'sqrt-telescoping',
    instruction: 'Find the value',
    prompt: [sum(`k=${start}`, end), t('('), sqrt('k + 1'), t(' − '), sqrt('k'), t(')')],
    answer: String(top - bottom),
    verification: Array.from({ length: end - start + 1 }, (_, i) => `(√${start + i + 1}-√${start + i})`).join('+'),
    hints: [
      'Telescoping: each +√(k+1) cancels the −√(k+1) of the next term; only the last and first survive.',
      `(√${start + 1} − √${start}) + (√${start + 2} − √${start + 1}) + … + (√${end + 1} − √${end}) = √${end + 1} − √${start}`,
    ],
  })
}

function rationalizedTelescoping(rng: Rng): ProblemDraft {
  const top = rng.int(3, 20)
  const end = top * top - 1
  return draft({
    variant: 'rationalized-telescoping',
    instruction: 'Find the value',
    prompt: [sum('k=1', end), frac('1', [sqrt('k'), t(' + '), sqrt('k + 1')])],
    answer: String(top - 1),
    verification: Array.from({ length: end }, (_, i) => `1/(√${i + 1}+√${i + 2})`).join('+'),
    hints: [
      'Rationalize: multiply by (√(k+1) − √k)/(√(k+1) − √k) to get 1/(√k + √(k+1)) = √(k+1) − √k. Then it telescopes.',
      `(√2 − √1) + (√3 − √2) + … + (√${end + 1} − √${end}) = √${end + 1} − 1`,
    ],
  })
}
