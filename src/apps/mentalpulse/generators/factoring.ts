import type { Rng } from '../rng'
import type { Tier } from '../types'
import { draft, fmt, gcdInt, invariant, safeInt, sqrt, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 4 — Special Algebraic Factoring (fast numeric evaluation + symbolic factoring at Tier 5). */
export const generateFactoring: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return differenceOfSquares(rng)
    case 2:
      return symmetricProduct(rng)
    case 3:
      return rng.chance(0.5) ? squareNearRound(rng) : perfectSquareTrinomial(rng)
    case 4:
      return rng.pick([yearDifferenceOfSquares, yearPerfectSquare, yearQuotient])(rng)
    case 5:
      return rng.pick([factorDifferenceOfSquares, factorPerfectSquare, consecutiveRoot, fourConsecutiveRoot])(rng)
  }
}

function differenceOfSquares(rng: Rng): ProblemDraft {
  const s = 10 * rng.int(4, 15)
  // a = (s + δ)/2, b = (s − δ)/2 with δ even so both are integers; keep b ≥ 11.
  const delta = 2 * rng.int(1, Math.floor((s - 22) / 2))
  const a = (s + delta) / 2
  const b = (s - delta) / 2
  invariant(b >= 11 && a > b, 'need a > b ≥ 11')
  return draft({
    variant: 'difference-of-squares',
    instruction: 'Calculate without squaring',
    prompt: [t(`${a}² − ${b}²`)],
    answer: String(s * delta),
    verification: `${a}^2-${b}^2`,
    hints: ['a² − b² = (a + b)(a − b).', `(${a} + ${b})(${a} − ${b}) = ${s} × ${delta}`],
  })
}

function symmetricProduct(rng: Rng): ProblemDraft {
  const m = 10 * rng.int(2, 20)
  const d = rng.int(1, 9)
  const [x, y] = rng.shuffle([m - d, m + d])
  return draft({
    variant: 'symmetric-product',
    instruction: 'Multiply mentally',
    prompt: [t(`${x} × ${y}`)],
    answer: String(m * m - d * d),
    verification: `${x}*${y}`,
    hints: [
      `Both numbers are ${d} away from ${m}: (m − d)(m + d) = m² − d².`,
      `${m}² − ${d}² = ${fmt(m * m)} − ${d * d}`,
    ],
  })
}

function squareNearRound(rng: Rng): ProblemDraft {
  const round = rng.chance(0.3) ? 1000 : 10 * rng.int(2, 10)
  const e = rng.int(1, 4)
  const plus = rng.chance(0.5)
  const n = plus ? round + e : round - e
  const op = plus ? '+' : '−'
  return draft({
    variant: 'square-near-round',
    instruction: 'Square mentally',
    prompt: [t(`${fmt(n)}²`)],
    answer: String(safeInt(n * n, 'square')),
    verification: `${n}^2`,
    hints: [
      `(R ${op} e)² = R² ${op} 2·R·e + e² with R = ${fmt(round)}, e = ${e}.`,
      `${fmt(round * round)} ${op} ${fmt(2 * round * e)} + ${e * e}`,
    ],
  })
}

function perfectSquareTrinomial(rng: Rng): ProblemDraft {
  const plus = rng.chance(0.6)
  let a: number
  let b: number
  if (plus) {
    const total = 10 * rng.int(5, 10)
    b = rng.int(11, total / 2 - 1)
    a = total - b
  } else {
    b = rng.int(11, 60)
    a = b + rng.int(2, 12)
  }
  const op = plus ? '+' : '−'
  const base = plus ? a + b : a - b
  return draft({
    variant: plus ? 'perfect-square-sum' : 'perfect-square-difference',
    instruction: 'Calculate using an identity',
    prompt: [t(`${a}² ${op} 2·${a}·${b} + ${b}²`)],
    answer: String(base * base),
    verification: `${a}^2${plus ? '+' : '-'}2*${a}*${b}+${b}^2`,
    hints: [`a² ${op} 2ab + b² = (a ${op} b)².`, `(${a} ${op} ${b})² = ${base}²`],
  })
}

function yearPair(rng: Rng, minGap: number, maxGap: number): [number, number] {
  const b = rng.int(1990, 2025)
  return [b + rng.int(minGap, maxGap), b]
}

function yearDifferenceOfSquares(rng: Rng): ProblemDraft {
  const [a, b] = yearPair(rng, 1, 9)
  return draft({
    variant: 'year-difference-of-squares',
    instruction: 'Calculate using an identity',
    prompt: [t(`${a}² − ${b}²`)],
    answer: String(safeInt((a + b) * (a - b), 'difference')),
    verification: `${a}^2-${b}^2`,
    hints: ['Never square 4-digit numbers: a² − b² = (a + b)(a − b).', `(${a} + ${b})(${a} − ${b}) = ${fmt(a + b)} × ${a - b}`],
  })
}

function yearPerfectSquare(rng: Rng): ProblemDraft {
  const [a, b] = yearPair(rng, 2, 15)
  return draft({
    variant: 'year-perfect-square',
    instruction: 'Calculate using an identity',
    prompt: [t(`${a}² − 2·${a}·${b} + ${b}²`)],
    answer: String((a - b) ** 2),
    verification: `${a}^2-2*${a}*${b}+${b}^2`,
    hints: ['a² − 2ab + b² = (a − b)².', `(${a} − ${b})² = ${a - b}²`],
  })
}

function yearQuotient(rng: Rng): ProblemDraft {
  const [a, b] = yearPair(rng, 1, 12)
  return draft({
    variant: 'year-quotient',
    instruction: 'Calculate using an identity',
    prompt: [t(`(${a}² − ${b}²) ÷ ${a - b}`)],
    answer: String(a + b),
    verification: `(${a}^2-${b}^2)/${a - b}`,
    hints: [`${a - b} = ${a} − ${b}, and a² − b² = (a + b)(a − b).`, `(${a} + ${b})(${a} − ${b}) ÷ (${a} − ${b}) = ${a} + ${b}`],
  })
}

/** "3x", "x", "7y" */
function term(coef: number, v: string): string {
  return coef === 1 ? v : `${coef}${v}`
}

function factorDifferenceOfSquares(rng: Rng): ProblemDraft {
  const withY = rng.chance(0.5)
  let p: number
  let q: number
  do {
    p = withY ? rng.int(1, 5) : 1
    q = rng.int(withY ? 1 : 2, 9)
  } while (gcdInt(p, q) !== 1)
  const left = term(p, 'x')
  const right = withY ? term(q, 'y') : String(q)
  const leftSquare = p === 1 ? 'x²' : `${p * p}x²`
  const rightSquare = withY ? (q === 1 ? 'y²' : `${q * q}y²`) : String(q * q)
  return draft({
    variant: 'factor-difference-of-squares',
    instruction: 'Factor completely, e.g. (x+3)(x-3)',
    keypad: 'algebraic',
    prompt: [t(`${leftSquare} − ${rightSquare}`)],
    answer: `(${left}+${right})(${left}-${right})`,
    requireFactored: true,
    verification: `${p * p}x^2-${q * q}${withY ? 'y^2' : ''}`,
    hints: [
      'Difference of two squares: A² − B² = (A + B)(A − B).',
      `${leftSquare} = (${left})² and ${rightSquare} = (${right})²`,
    ],
  })
}

function factorPerfectSquare(rng: Rng): ProblemDraft {
  const k = rng.int(2, 12)
  const plus = rng.chance(0.5)
  const op = plus ? '+' : '−'
  const sign = plus ? '+' : '-'
  return draft({
    variant: 'factor-perfect-square',
    instruction: 'Factor completely, e.g. (x+3)^2',
    keypad: 'algebraic',
    prompt: [t(`x² ${op} ${2 * k}x + ${k * k}`)],
    answer: `(x${sign}${k})^2`,
    requireFactored: true,
    verification: `x^2${sign}${2 * k}x+${k * k}`,
    hints: [
      `Perfect square: x² ${op} 2kx + k² = (x ${op} k)². Check that the last term is a square.`,
      `${k * k} = ${k}² and ${2 * k} = 2 × ${k}`,
    ],
  })
}

function consecutiveRoot(rng: Rng): ProblemDraft {
  const n = rng.int(1990, 2030)
  return draft({
    variant: 'consecutive-root',
    instruction: 'Evaluate',
    prompt: [sqrt(`${n} × ${n + 2} + 1`)],
    answer: String(n + 1),
    verification: `√(${n}*${n + 2}+1)`,
    hints: ['n(n + 2) + 1 = n² + 2n + 1 = (n + 1)².', `${n} × ${n + 2} + 1 = (${n} + 1)²`],
  })
}

function fourConsecutiveRoot(rng: Rng): ProblemDraft {
  const n = rng.int(5, 40)
  const value = n * n + 3 * n + 1
  return draft({
    variant: 'four-consecutive-root',
    instruction: 'Evaluate',
    prompt: [sqrt(`${n} × ${n + 1} × ${n + 2} × ${n + 3} + 1`)],
    answer: String(value),
    verification: `√(${n}*${n + 1}*${n + 2}*${n + 3}+1)`,
    hints: [
      'Pair the outer and inner factors: n(n+3) = m and (n+1)(n+2) = m + 2, so the radicand is m(m+2) + 1 = (m + 1)².',
      `m = ${n} × ${n + 3} = ${n * (n + 3)}, so the root is ${n * (n + 3)} + 1`,
    ],
  })
}
