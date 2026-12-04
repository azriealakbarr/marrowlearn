import type { Rng } from '../rng'
import type { Tier } from '../types'
import { draft, frac, invariant, safeInt, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 6 — Factorials, Permutations & Combinations. */
export const generateFactorials: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return rng.chance(0.35) ? smallFactorial(rng) : smallRatio(rng)
    case 2:
      return rng.chance(0.6) ? largeRatio(rng) : factorialDifference(rng)
    case 3:
      return permutation(rng)
    case 4:
      return combination(rng)
    case 5:
      return rng.chance(0.5) ? pascal(rng) : trailingZeros(rng)
  }
}

export function factorial(n: number): bigint {
  invariant(Number.isInteger(n) && n >= 0, 'factorial needs a non-negative integer')
  let product = 1n
  for (let k = 2n; k <= BigInt(n); k++) product *= k
  return product
}

/** n × (n−1) × … (r factors) */
export function fallingProduct(n: number, r: number): number {
  let product = 1
  for (let i = 0; i < r; i++) product *= n - i
  return safeInt(product, 'falling product')
}

export function choose(n: number, r: number): number {
  invariant(r >= 0 && r <= n, 'C(n, r) needs 0 ≤ r ≤ n')
  const k = Math.min(r, n - r)
  return safeInt(Math.round(fallingProduct(n, k) / Number(factorial(k))), 'combination')
}

const factors = (n: number, r: number) => Array.from({ length: r }, (_, i) => n - i).join(' × ')

function smallFactorial(rng: Rng): ProblemDraft {
  const n = rng.int(0, 7)
  return draft({
    variant: 'small-factorial',
    instruction: 'Evaluate',
    prompt: [t(`${n}!`)],
    answer: factorial(n).toString(),
    verification: `${n}!`,
    hints: [
      'n! = n × (n − 1) × … × 1, and 0! = 1 by definition (the empty product).',
      n <= 1 ? `${n}! is the product of no numbers greater than 1.` : `${n}! = ${factors(n, n)}`,
    ],
  })
}

function smallRatio(rng: Rng): ProblemDraft {
  const n = rng.int(5, 10)
  // k ≥ 2 so the cancelled form (stage 2 hint) is never the answer itself.
  const k = rng.int(2, 3)
  return draft({
    variant: 'small-ratio',
    instruction: 'Evaluate',
    prompt: [frac(`${n}!`, `${n - k}!`)],
    answer: String(fallingProduct(n, k)),
    verification: `${n}!/${n - k}!`,
    hints: [`Cancel ${n - k}! from top and bottom: only the top ${k} factor${k > 1 ? 's' : ''} of ${n}! remain.`, `${n}!/${n - k}! = ${factors(n, k)}`],
  })
}

function largeRatio(rng: Rng): ProblemDraft {
  const n = rng.int(12, 30)
  const k = rng.int(2, 3)
  return draft({
    variant: 'large-ratio',
    instruction: 'Evaluate',
    prompt: [frac(`${n}!`, `${n - k}!`)],
    answer: String(fallingProduct(n, k)),
    verification: `${n}!/${n - k}!`,
    hints: ['Never expand big factorials: n!/(n − k)! = n × (n − 1) × … (k factors).', `${n}!/${n - k}! = ${factors(n, k)}`],
  })
}

function factorialDifference(rng: Rng): ProblemDraft {
  const n = rng.int(4, 15)
  return draft({
    variant: 'factorial-difference',
    instruction: 'Evaluate',
    prompt: [frac(`${n + 1}! − ${n}!`, `${n - 1}!`)],
    answer: String(n * n),
    verification: `(${n + 1}!-${n}!)/${n - 1}!`,
    hints: [
      `Factor out ${n}!: (n + 1)! − n! = n! × ((n + 1) − 1) = n! × n.`,
      `${n}! × ${n} ÷ ${n - 1}! = ${n} × ${n}`,
    ],
  })
}

function permutation(rng: Rng): ProblemDraft {
  const n = rng.int(5, 12)
  const r = rng.int(2, 4)
  const word = rng.chance(0.4)
  return draft({
    variant: word ? 'permutation-word' : 'permutation',
    instruction: word ? `${n} runners race. In how many ways can the top ${r} places be filled?` : 'Evaluate',
    prompt: [t(`P(${n}, ${r})`)],
    answer: String(fallingProduct(n, r)),
    verification: `${n}!/${n - r}!`,
    hints: [`Order matters → P(n, r) = n!/(n − r)! = n × (n − 1) × … (${r} factors).`, `P(${n}, ${r}) = ${factors(n, r)}`],
  })
}

function combination(rng: Rng): ProblemDraft {
  const n = rng.int(8, 20)
  const s = rng.int(2, 3)
  const word = rng.chance(0.3)
  const r = word ? s : n - s
  return draft({
    variant: word ? 'combination-word' : 'combination-symmetry',
    instruction: word ? `How many ways can a team of ${r} be chosen from ${n} students?` : 'Evaluate',
    prompt: [t(`C(${n}, ${r})`)],
    answer: String(choose(n, r)),
    verification: `${n}!/(${r}!*${n - r}!)`,
    hints: [
      word
        ? 'Order does not matter → C(n, r) = n!/(r!(n − r)!).'
        : `Symmetry: C(n, r) = C(n, n − r), so C(${n}, ${r}) = C(${n}, ${s}) — far fewer factors.`,
      `C(${n}, ${s}) = (${factors(n, s)}) ÷ ${s}!`,
    ],
  })
}

function pascal(rng: Rng): ProblemDraft {
  const n = rng.int(6, 14)
  const r = rng.int(1, 4)
  const value = choose(n, r) + choose(n, r + 1)
  invariant(value === choose(n + 1, r + 1), "Pascal's rule")
  return draft({
    variant: 'pascal',
    instruction: 'Evaluate',
    prompt: [t(`C(${n}, ${r}) + C(${n}, ${r + 1})`)],
    answer: String(value),
    verification: `${n}!/(${r}!*${n - r}!)+${n}!/(${r + 1}!*${n - r - 1}!)`,
    hints: [
      "Pascal's rule: C(n, r) + C(n, r + 1) = C(n + 1, r + 1) — one combination instead of two.",
      `C(${n + 1}, ${r + 1}) = (${factors(n + 1, r + 1)}) ÷ ${r + 1}!`,
    ],
  })
}

export function trailingZeroCount(n: number): number {
  let count = 0
  for (let p = 5; p <= n; p *= 5) count += Math.floor(n / p)
  return count
}

function trailingZeros(rng: Rng): ProblemDraft {
  const n = rng.int(25, 300)
  const parts: string[] = []
  const values: number[] = []
  for (let p = 5; p <= n; p *= 5) {
    parts.push(`⌊${n}/${p}⌋`)
    values.push(Math.floor(n / p))
  }
  return draft({
    variant: 'trailing-zeros',
    instruction: `How many zeros does ${n}! end with?`,
    prompt: [t(`${n}!`)],
    answer: String(trailingZeroCount(n)),
    hints: [
      'Each trailing zero needs a factor 10 = 2 × 5, and 2s are plentiful — so count the factors of 5 (Legendre).',
      `${parts.join(' + ')} = ${values.join(' + ')}`,
    ],
  })
}
