import type { Rng } from '../rng'
import type { MathToken, Tier } from '../types'
import { draft, frac, gcdInt, invariant, pow, safeInt, sqrt, sup, t, type ModuleGenerator, type ProblemDraft } from './shared'

/** Module 2 — Exponents & Roots. */
export const generateExponents: ModuleGenerator = (tier: Tier, rng: Rng): ProblemDraft => {
  switch (tier) {
    case 1:
      return rng.chance(0.5) ? exponentLaws(rng) : powerOfPower(rng)
    case 2:
      return factorRatio(rng)
    case 3:
      return rng.pick([differenceSameBase, repeatedSum, changeOfBase])(rng)
    case 4:
      return nestedRadical(rng)
    case 5:
      return rng.chance(0.5) ? fractionalNumeric(rng) : fractionalVariable(rng)
  }
}

/** A large exponent that feels like a UTBK year problem or a random big number. */
function bigExponent(rng: Rng): number {
  return rng.chance(0.5) ? rng.int(2000, 2030) : rng.int(50, 999)
}

function maxResultExponent(base: number): number {
  return base === 2 ? 6 : base === 3 ? 4 : 3
}

function exponentLaws(rng: Rng): ProblemDraft {
  const a = rng.pick([2, 3, 5])
  const m = rng.int(4, 12)
  const n = rng.int(2, 9)
  const r = rng.int(2, Math.min(maxResultExponent(a), m + n - 1))
  const k = m + n - r
  invariant(k >= 1, 'divisor exponent must be positive')
  return draft({
    variant: 'exponent-laws',
    instruction: 'Evaluate',
    prompt: [pow(a, m), t(' × '), pow(a, n), t(' ÷ '), pow(a, k)],
    answer: String(a ** r),
    verification: `${a}^${m}*${a}^${n}/${a}^${k}`,
    hints: [
      'Same base: add exponents when multiplying, subtract when dividing.',
      `${a}${sup(`${m}+${n}−${k}`)} = ${a}${sup(r)}`,
    ],
  })
}

function powerOfPower(rng: Rng): ProblemDraft {
  const a = rng.pick([2, 3, 5])
  const m = rng.int(2, 4)
  const n = rng.int(2, 4)
  const r = rng.int(2, Math.min(maxResultExponent(a), m * n - 1))
  const k = m * n - r
  invariant(k >= 1, 'divisor exponent must be positive')
  return draft({
    variant: 'power-of-power',
    instruction: 'Evaluate',
    prompt: [pow([t('('), pow(a, m), t(')')], n), t(' ÷ '), pow(a, k)],
    answer: String(a ** r),
    verification: `(${a}^${m})^${n}/${a}^${k}`,
    hints: ['A power of a power multiplies the exponents; dividing subtracts them.', `${a}${sup(`${m}×${n}−${k}`)} = ${a}${sup(r)}`],
  })
}

function factorRatio(rng: Rng): ProblemDraft {
  const a = rng.pick([2, 3])
  const N = bigExponent(rng)
  const p = rng.int(1, a === 2 ? 4 : 3)
  const q = rng.int(0, p - 1)
  const plus = rng.chance(0.5)
  const op = plus ? '+' : '−'
  const value = plus ? a ** p + a ** q : a ** p - a ** q
  const term = (e: number): MathToken => pow(a, e)
  return draft({
    variant: 'factor-ratio',
    instruction: 'Evaluate',
    prompt: [frac([term(N + p), t(` ${op} `), term(N + q)], [term(N)])],
    answer: String(safeInt(value, 'ratio')),
    verification: `(${a}^${N + p}${plus ? '+' : '-'}${a}^${N + q})/${a}^${N}`,
    hints: [
      `Factor out the smallest power ${a}${sup(N)} from the numerator — it cancels with the denominator.`,
      `${a}${sup(N)}(${a}${sup(p)} ${op} ${a}${sup(q)}) / ${a}${sup(N)} = ${a}${sup(p)} ${op} ${a}${sup(q)}`,
    ],
  })
}

const POWER_FORM = 'Simplify to a single power, e.g. 2^2025 (use × for a coefficient: 2×3^100)'

function differenceSameBase(rng: Rng): ProblemDraft {
  const a = rng.pick([2, 3])
  const N = bigExponent(rng)
  const answer = a === 2 ? `2^${N}` : `2*3^${N}`
  return draft({
    variant: 'difference-same-base',
    instruction: POWER_FORM,
    keypad: 'algebraic',
    prompt: [pow(a, N + 1), t(' − '), pow(a, N)],
    answer,
    verification: `${a}^${N + 1}-${a}^${N}`,
    hints: [
      `Factor out the smaller power: ${a}ᴺ⁺¹ − ${a}ᴺ = ${a}ᴺ × (${a} − 1).`,
      `${a}${sup(N + 1)} − ${a}${sup(N)} = ${a}${sup(N)} × (${a} − 1)`,
    ],
  })
}

function repeatedSum(rng: Rng): ProblemDraft {
  const a = rng.pick([2, 3, 4])
  const N = bigExponent(rng)
  const prompt: MathToken[] = []
  for (let i = 0; i < a; i++) {
    if (i > 0) prompt.push(t(' + '))
    prompt.push(pow(a, N))
  }
  return draft({
    variant: 'repeated-sum',
    instruction: POWER_FORM,
    keypad: 'algebraic',
    prompt,
    answer: `${a}^${N + 1}`,
    verification: Array.from({ length: a }, () => `${a}^${N}`).join('+'),
    hints: [`Adding ${a} copies of the same term means multiplying it by ${a}.`, `${a} × ${a}${sup(N)} = ${a}¹ × ${a}${sup(N)}`],
  })
}

function changeOfBase(rng: Rng): ProblemDraft {
  const useTwo = rng.chance(0.6)
  const base = useTwo ? 2 : 3
  const [b2, b3] = useTwo ? [4, 8] : [9, 27]
  const m = rng.int(10, 500)
  const k = rng.int(10, 500)
  return draft({
    variant: 'change-of-base',
    instruction: POWER_FORM,
    keypad: 'algebraic',
    prompt: [pow(b2, m), t(' × '), pow(b3, k)],
    answer: `${base}^${2 * m + 3 * k}`,
    verification: `${b2}^${m}*${b3}^${k}`,
    hints: [
      `Rewrite both bases as powers of ${base}: ${b2} = ${base}², ${b3} = ${base}³.`,
      `(${base}²)${sup(m)} × (${base}³)${sup(k)} = ${base}${sup(2 * m)} × ${base}${sup(3 * k)}`,
    ],
  })
}

const SQUARE_FREE = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23] as const
const PERFECT_SQUARES = [4, 9, 16, 25] as const

function nestedRadical(rng: Rng): ProblemDraft {
  // √((a+b) ± 2√(ab)) = √a ± √b, with a > b > 0 and ab not a perfect square.
  let a: number
  let b: number
  if (rng.chance(0.25)) {
    a = rng.pick(PERFECT_SQUARES)
    b = rng.pick(SQUARE_FREE.filter((v) => v < a))
  } else {
    ;[a, b] = rng.shuffle(SQUARE_FREE).slice(0, 2).sort((x, y) => y - x)
  }
  invariant(a > b && b > 0, 'nested radical needs a > b > 0')
  const plus = rng.chance(0.5)
  const op = plus ? '+' : '−'
  const s = a + b
  const product = a * b
  const hots = rng.chance(0.4)
  const rootA = Math.sqrt(a)
  const aText = Number.isInteger(rootA) ? String(rootA) : `√${a}`
  const answer = `${aText}${plus ? '+' : '-'}√${b}`
  const inner: MathToken[] = hots ? [t(`${s} ${op} `), sqrt(String(4 * product))] : [t(`${s} ${op} 2`), sqrt(String(product))]
  return draft({
    variant: hots ? 'nested-radical-4ab' : 'nested-radical',
    instruction: 'Denest the radical (e.g. √5+√3)',
    keypad: 'algebraic',
    prompt: [sqrt(inner)],
    answer,
    verification: hots ? `√(${s}${plus ? '+' : '-'}√${4 * product})` : `√(${s}${plus ? '+' : '-'}2√${product})`,
    hints: [
      `Match (√a ${op} √b)² = (a + b) ${op} 2√(ab): find a, b with a + b = ${s} and a × b = ${product}.`,
      `${hots ? `First √${4 * product} = 2√${product}. ` : ''}Try a = ${a}, b = ${b}: ${a} + ${b} = ${s} ✓ and ${a} × ${b} = ${product} ✓ (keep a > b).`,
    ],
  })
}

/** c = root^q, so c^(p/q) = root^p exactly. */
const PERFECT_POWERS: readonly { c: number; q: number; root: number }[] = [
  { c: 4, q: 2, root: 2 },
  { c: 9, q: 2, root: 3 },
  { c: 16, q: 2, root: 4 },
  { c: 25, q: 2, root: 5 },
  { c: 8, q: 3, root: 2 },
  { c: 27, q: 3, root: 3 },
  { c: 64, q: 3, root: 4 },
  { c: 125, q: 3, root: 5 },
  { c: 16, q: 4, root: 2 },
  { c: 81, q: 4, root: 3 },
  { c: 32, q: 5, root: 2 },
]

function fractionalNumeric(rng: Rng): ProblemDraft {
  const term = () => {
    const entry = rng.pick(PERFECT_POWERS)
    const choices = [1, 2, 3].filter((p) => p % entry.q !== 0 && entry.root ** p <= 125)
    const p = rng.pick(choices)
    return { ...entry, p, value: entry.root ** p }
  }
  const f1 = term()
  const f2 = term()
  const f3 = term()
  const product = f1.value * f2.value
  const divide = product % f3.value === 0 && product / f3.value > 1
  const value = divide ? product / f3.value : product
  const tok = (f: typeof f1) => pow(f.c, `${f.p}/${f.q}`)
  const expr = (f: typeof f1) => `${f.c}^(${f.p}/${f.q})`
  const used = divide ? [f1, f2, f3] : [f1, f2]
  return draft({
    variant: 'fractional-numeric',
    instruction: 'Evaluate',
    prompt: divide ? [tok(f1), t(' × '), tok(f2), t(' ÷ '), tok(f3)] : [tok(f1), t(' × '), tok(f2)],
    answer: String(safeInt(value, 'fractional power value')),
    verification: divide ? `${expr(f1)}*${expr(f2)}/${expr(f3)}` : `${expr(f1)}*${expr(f2)}`,
    hints: [
      'c^(p/q) = (q-th root of c)^p: take the root first, then the power.',
      used.map((f) => `${f.c}${sup(`${f.p}/${f.q}`)} = ${f.root}${sup(f.p)}`).join(', '),
    ],
  })
}

const SMALL_FRACTIONS: readonly [number, number][] = [
  [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [5, 6], [3, 2], [4, 3], [5, 4],
]

function fractionText(n: number, d: number): string {
  return d === 1 ? String(n) : `${n}/${d}`
}

function fractionalVariable(rng: Rng): ProblemDraft {
  const v = rng.pick(['x', 'y'] as const)
  const [a, b] = rng.pick(SMALL_FRACTIONS)
  let [c, d] = rng.pick(SMALL_FRACTIONS)
  const mode = rng.pick(['product', 'quotient', 'power'] as const)
  if (mode === 'quotient' && a * d === c * b) [c, d] = c === 1 && d === 2 ? [1, 3] : [1, 2]
  let num: number
  let den: number
  let steps: string
  let prompt: MathToken[]
  let verification: string
  if (mode === 'product') {
    num = a * d + c * b
    den = b * d
    prompt = [pow(v, `${a}/${b}`), t(' · '), pow(v, `${c}/${d}`)]
    verification = `${v}^(${a}/${b})*${v}^(${c}/${d})`
    steps = `${a}/${b} + ${c}/${d} = (${a}·${d} + ${c}·${b})/(${b}·${d}) = ${num}/${den}`
  } else if (mode === 'quotient') {
    num = a * d - c * b
    den = b * d
    prompt = [pow(v, `${a}/${b}`), t(' ÷ '), pow(v, `${c}/${d}`)]
    verification = `${v}^(${a}/${b})/${v}^(${c}/${d})`
    steps = `${a}/${b} − ${c}/${d} = (${a}·${d} − ${c}·${b})/(${b}·${d}) = ${num}/${den}`
  } else {
    num = a * c
    den = b * d
    prompt = [pow([t('('), pow(v, `${a}/${b}`), t(')')], `${c}/${d}`)]
    verification = `(${v}^(${a}/${b}))^(${c}/${d})`
    steps = `${a}/${b} × ${c}/${d} = ${num}/${den}`
  }
  invariant(num !== 0 && den !== 0, 'resulting exponent must be non-zero')
  const g = gcdInt(num, den)
  const p = num / g
  const q = den / g
  const exponent = fractionText(Math.abs(p), q)
  let answer: string
  if (p === 1 && q === 1) answer = v
  else if (p < 0) answer = q === 1 ? `${v}^(-${-p})` : `${v}^(-${exponent})`
  else answer = q === 1 ? `${v}^${p}` : `${v}^(${exponent})`
  return draft({
    variant: `fractional-variable-${mode}`,
    instruction: 'Simplify to one power. Put fractional exponents in parentheses, e.g. x^(5/6)',
    keypad: 'algebraic',
    prompt,
    answer,
    verification,
    hints: [
      mode === 'power'
        ? 'A power raised to a power: multiply the exponents.'
        : mode === 'product'
          ? 'Same base multiplied: add the exponents.'
          : 'Same base divided: subtract the exponents.',
      `${steps}, then reduce the fraction.`,
    ],
  })
}
