import type { Node, VariableName } from './parser'
import {
  MathDomainError,
  MathLimitError,
  ONE,
  intRoot,
  isInteger,
  powInt,
  rat,
  toNumber,
  type Rational,
} from './rational'
import {
  addSurd,
  asRational,
  divSurd,
  eqSurd,
  mulSurd,
  negSurd,
  powSurd,
  sqrtRational,
  surdOf,
  surdToNumber,
  type Surd,
} from './surd'

const MAX_FACTORIAL = 200
const MAX_ROOT_INDEX = 64n

/** Marker for "cannot be evaluated exactly" (variables, nested radicals, size limits). */
class Unsupported extends Error {}

/**
 * Exact value of a variable-free expression as a canonical surd, or null when the expression
 * is outside the exact domain. Throws MathDomainError for undefined operations.
 */
export function evaluateExact(node: Node): Surd | null {
  try {
    return exact(node)
  } catch (error) {
    if (error instanceof Unsupported || error instanceof MathLimitError) return null
    throw error
  }
}

function exactRational(node: Node): Rational {
  const value = asRational(exact(node))
  if (!value) throw new Unsupported()
  return value
}

function exact(node: Node): Surd {
  switch (node.type) {
    case 'num':
      return surdOf(node.value)
    case 'var':
      throw new Unsupported()
    case 'neg':
      return negSurd(exact(node.arg))
    case 'pct':
      return mulSurd(exact(node.arg), surdOf(rat(1, 100)))
    case 'sqrt': {
      const inner = asRational(exact(node.arg))
      if (!inner) throw new Unsupported()
      const root = sqrtRational(inner)
      if (!root) throw new Unsupported()
      return root
    }
    case 'fact': {
      const n = exactRational(node.arg)
      if (!isInteger(n) || n.n < 0n) throw new MathDomainError('Factorial needs a non-negative integer')
      if (n.n > BigInt(MAX_FACTORIAL)) throw new Unsupported()
      let product = 1n
      for (let k = 2n; k <= n.n; k++) product *= k
      return surdOf(rat(product))
    }
    case 'bin': {
      const left = exact(node.left)
      if (node.op === '^') return exactPower(left, exactRational(node.right))
      const right = exact(node.right)
      switch (node.op) {
        case '+':
          return addSurd(left, right)
        case '-':
          return addSurd(left, negSurd(right))
        case '*':
          return mulSurd(left, right)
        case '/': {
          const quotient = divSurd(left, right)
          if (!quotient) throw new Unsupported()
          return quotient
        }
      }
    }
  }
}

function exactPower(base: Surd, exponent: Rational): Surd {
  const baseRat = asRational(base)
  if (isInteger(exponent)) {
    const k = exponent.n
    if (baseRat) return surdOf(powInt(baseRat, k))
    if (k > 4096n || k < -4096n) throw new MathLimitError('Power too large')
    const positive = powSurd(base, Number(k < 0n ? -k : k))
    if (k >= 0n) return positive
    const inverse = divSurd(surdOf(ONE), positive)
    if (!inverse) throw new Unsupported()
    return inverse
  }
  // Fractional exponent p/q (q > 1): only for rational bases.
  if (!baseRat) throw new Unsupported()
  const p = exponent.n
  const q = exponent.d
  if (q > MAX_ROOT_INDEX) throw new Unsupported()
  if (baseRat.n === 0n) {
    if (p < 0n) throw new MathDomainError('Division by zero')
    return surdOf(rat(0))
  }
  const negative = baseRat.n < 0n
  if (negative && q % 2n === 0n) throw new MathDomainError('Even root of a negative number')
  const magnitude = rat(negative ? -baseRat.n : baseRat.n, baseRat.d)
  const rootN = intRoot(magnitude.n, q)
  const rootD = intRoot(magnitude.d, q)
  if (rootN !== null && rootD !== null) {
    // (−a)^(p/q) with odd q = (−root)^p
    return surdOf(powInt(rat(negative ? -rootN : rootN, rootD), p))
  }
  if (q === 2n && !negative) {
    const powered = powInt(magnitude, p)
    const root = sqrtRational(powered)
    if (root) return root
  }
  throw new Unsupported()
}

export type SamplePoint = Readonly<Record<VariableName, number>>

/** Positive, non-integer sample points so fractional exponents and roots stay real. */
export const SAMPLE_POINTS: readonly SamplePoint[] = [
  { x: 1.37, y: 2.11, n: 1.73 },
  { x: 2.9, y: 1.21, n: 3.3 },
  { x: 0.61, y: 1.88, n: 2.47 },
]

/** Floating-point value at a sample point (NaN for undefined operations). */
export function evaluateFloat(node: Node, point: SamplePoint): number {
  switch (node.type) {
    case 'num':
      return toNumber(node.value)
    case 'var':
      return point[node.name]
    case 'neg':
      return -evaluateFloat(node.arg, point)
    case 'pct':
      return evaluateFloat(node.arg, point) / 100
    case 'sqrt':
      return Math.sqrt(evaluateFloat(node.arg, point))
    case 'fact': {
      const n = evaluateFloat(node.arg, point)
      if (!Number.isInteger(n) || n < 0 || n > 170) return Number.NaN
      let product = 1
      for (let k = 2; k <= n; k++) product *= k
      return product
    }
    case 'bin': {
      const a = evaluateFloat(node.left, point)
      const b = evaluateFloat(node.right, point)
      switch (node.op) {
        case '+':
          return a + b
        case '-':
          return a - b
        case '*':
          return a * b
        case '/':
          return b === 0 ? Number.NaN : a / b
        case '^':
          return Math.pow(a, b)
      }
    }
  }
}

function close(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return Math.abs(a - b) <= 1e-12 + 1e-9 * Math.max(Math.abs(a), Math.abs(b))
}

/**
 * Mathematical equivalence. Exact (BigInt surd arithmetic) whenever both sides are variable-free and
 * inside the exact domain; otherwise numeric comparison at fixed sample points.
 * Throws MathDomainError when either side is undefined.
 */
export function equivalent(a: Node, b: Node): boolean {
  const exactA = evaluateExact(a)
  const exactB = evaluateExact(b)
  if (exactA && exactB) return eqSurd(exactA, exactB)
  return SAMPLE_POINTS.every((point) => close(evaluateFloat(a, point), evaluateFloat(b, point)))
}

/** Exact value as a JS number (for display/tests); null when not exactly evaluable. */
export function exactToNumber(node: Node): number | null {
  const value = evaluateExact(node)
  return value ? surdToNumber(value) : null
}

/** Exact rational value, or null when irrational / not exactly evaluable. */
export function exactRationalValue(node: Node): Rational | null {
  const value = evaluateExact(node)
  return value ? asRational(value) : null
}

const isLiteral = (node: Node): boolean => node.type === 'num' || (node.type === 'neg' && node.arg.type === 'num')

/**
 * Number of operations. Literal fractions (3/8), percent literals (50%), unary minus
 * and grouping are free, so "0.5", "1/2" and "50%" all have complexity 0.
 */
export function complexity(node: Node): number {
  switch (node.type) {
    case 'num':
    case 'var':
      return 0
    case 'neg':
      return complexity(node.arg)
    case 'pct':
      return node.arg.type === 'num' ? 0 : 1 + complexity(node.arg)
    case 'sqrt':
    case 'fact':
      return 1 + complexity(node.arg)
    case 'bin':
      if (node.op === '/' && isLiteral(node.left) && isLiteral(node.right)) return 0
      return 1 + complexity(node.left) + complexity(node.right)
  }
}

export function containsVariable(node: Node): boolean {
  switch (node.type) {
    case 'num':
      return false
    case 'var':
      return true
    case 'neg':
    case 'pct':
    case 'sqrt':
    case 'fact':
      return containsVariable(node.arg)
    case 'bin':
      return containsVariable(node.left) || containsVariable(node.right)
  }
}

function productFactors(node: Node): Node[] {
  if (node.type === 'bin' && node.op === '*') return [...productFactors(node.left), ...productFactors(node.right)]
  return [node]
}

/** A product with at least two non-constant factors, e.g. (x+7)(x-7), 2(x-1)(x+1) or (x+3)^2. */
export function isFactoredForm(node: Node): boolean {
  const body = node.type === 'neg' ? node.arg : node
  let weight = 0
  for (const factor of productFactors(body)) {
    if (!containsVariable(factor)) continue
    if (factor.type === 'bin' && factor.op === '^' && !containsVariable(factor.right)) {
      const exponent = exactRationalValue(factor.right)
      weight += exponent && isInteger(exponent) && exponent.n >= 2n ? 2 : 1
    } else {
      weight += 1
    }
  }
  return weight >= 2
}
