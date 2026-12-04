/** Exact rational numbers on BigInt. Always normalized: gcd(n, d) = 1 and d > 0. */
export interface Rational {
  readonly n: bigint
  readonly d: bigint
}

/** Thrown for mathematically undefined operations (division by zero, even root of a negative, …). */
export class MathDomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MathDomainError'
  }
}

/** Thrown when an exact result would be too large to compute safely; callers fall back to floats. */
export class MathLimitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MathLimitError'
  }
}

/** Upper bound on the bit size of any exact intermediate result. */
export const MAX_BITS = 200_000

export function abs(a: bigint): bigint {
  return a < 0n ? -a : a
}

export function gcd(a: bigint, b: bigint): bigint {
  a = abs(a)
  b = abs(b)
  while (b !== 0n) [a, b] = [b, a % b]
  return a
}

export function bitLength(a: bigint): number {
  return a === 0n ? 0 : abs(a).toString(2).length
}

export function rat(n: bigint | number, d: bigint | number = 1n): Rational {
  let num = BigInt(n)
  let den = BigInt(d)
  if (den === 0n) throw new MathDomainError('Division by zero')
  if (den < 0n) {
    num = -num
    den = -den
  }
  const g = gcd(num, den)
  return g > 1n ? { n: num / g, d: den / g } : { n: num, d: den }
}

export const ZERO = rat(0)
export const ONE = rat(1)

/** Parses an unsigned decimal literal such as "12", "0.375" or "3." exactly. */
export function ratFromDecimal(text: string): Rational {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(text)
  if (!match || text === '' || text === '.') throw new SyntaxError(`Bad number "${text}"`)
  const whole = match[1] || '0'
  const frac = match[2] ?? ''
  return rat(BigInt(whole + frac), 10n ** BigInt(frac.length))
}

export const add = (a: Rational, b: Rational): Rational => rat(a.n * b.d + b.n * a.d, a.d * b.d)
export const sub = (a: Rational, b: Rational): Rational => rat(a.n * b.d - b.n * a.d, a.d * b.d)
export const mul = (a: Rational, b: Rational): Rational => rat(a.n * b.n, a.d * b.d)
export const neg = (a: Rational): Rational => ({ n: -a.n, d: a.d })
export const eq = (a: Rational, b: Rational): boolean => a.n === b.n && a.d === b.d
export const isZero = (a: Rational): boolean => a.n === 0n
export const isInteger = (a: Rational): boolean => a.d === 1n
export const cmp = (a: Rational, b: Rational): number => {
  const diff = a.n * b.d - b.n * a.d
  return diff === 0n ? 0 : diff < 0n ? -1 : 1
}

export function div(a: Rational, b: Rational): Rational {
  if (b.n === 0n) throw new MathDomainError('Division by zero')
  return rat(a.n * b.d, a.d * b.n)
}

/** a^k for an integer k, with a size guard. 0^negative is a domain error; 0^0 = 1. */
export function powInt(a: Rational, k: bigint): Rational {
  if (k === 0n) return ONE
  if (a.n === 0n) {
    if (k < 0n) throw new MathDomainError('Division by zero')
    return ZERO
  }
  const e = abs(k)
  if (a.d === 1n && abs(a.n) === 1n) return a.n === 1n || e % 2n === 0n ? ONE : rat(-1)
  const size = BigInt(Math.max(bitLength(a.n), bitLength(a.d)))
  if ((size > 1n || abs(a.n) > 1n) && e * size > BigInt(MAX_BITS)) throw new MathLimitError('Power too large')
  const n = a.n ** e
  const d = a.d ** e
  return k > 0n ? rat(n, d) : rat(d, n)
}

/** Exact non-negative integer k-th root, or null when `a` is not a perfect k-th power. */
export function intRoot(a: bigint, k: bigint): bigint | null {
  if (a < 0n || k < 1n) return null
  if (a < 2n || k === 1n) return a
  // Newton iteration starting above the root.
  const bits = BigInt(bitLength(a))
  let x = 1n << (bits / k + 1n)
  for (;;) {
    const y = ((k - 1n) * x + a / x ** (k - 1n)) / k
    if (y >= x) break
    x = y
  }
  return x ** k === a ? x : null
}

export function toNumber(a: Rational): number {
  const value = Number(a.n) / Number(a.d)
  if (Number.isFinite(value)) return value
  // Huge numerator/denominator: scale both down by the same power of two first.
  const shift = BigInt(Math.max(bitLength(a.n), bitLength(a.d)) - 1000)
  return Number(a.n >> shift) / Number(a.d >> shift)
}

/** "3", "-3/8" */
export function formatRational(a: Rational): string {
  return a.d === 1n ? a.n.toString() : `${a.n}/${a.d}`
}
