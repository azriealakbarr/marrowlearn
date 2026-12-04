import {
  MathDomainError,
  MathLimitError,
  ONE,
  add as addRat,
  div as divRat,
  eq as eqRat,
  gcd,
  intRoot,
  isZero,
  mul as mulRat,
  neg as negRat,
  rat,
  toNumber,
  type Rational,
} from './rational'

/**
 * Exact value Σ cᵢ·√rᵢ with rational cᵢ and distinct square-free integers rᵢ ≥ 1.
 * Square roots of distinct square-free integers are linearly independent over ℚ,
 * so this representation is canonical: two surds are equal iff their term maps are equal.
 * Keys are radicands as decimal strings; zero coefficients are never stored.
 */
export type Surd = ReadonlyMap<string, Rational>

const TRIAL_LIMIT = 1_000_000n

export function surdOf(r: Rational): Surd {
  return isZero(r) ? new Map() : new Map([['1', r]])
}

/** The rational value when the surd has no irrational part, else null. */
export function asRational(s: Surd): Rational | null {
  if (s.size === 0) return rat(0)
  if (s.size === 1 && s.has('1')) return s.get('1')!
  return null
}

function addTerm(map: Map<string, Rational>, radicand: bigint, coef: Rational) {
  const key = radicand.toString()
  const sum = addRat(map.get(key) ?? rat(0), coef)
  if (isZero(sum)) map.delete(key)
  else map.set(key, sum)
}

export function addSurd(a: Surd, b: Surd): Surd {
  const out = new Map(a)
  for (const [r, c] of b) addTerm(out, BigInt(r), c)
  return out
}

export function negSurd(a: Surd): Surd {
  return new Map([...a].map(([r, c]) => [r, negRat(c)]))
}

export function mulSurd(a: Surd, b: Surd): Surd {
  const out = new Map<string, Rational>()
  for (const [ra, ca] of a) {
    for (const [rb, cb] of b) {
      const x = BigInt(ra)
      const y = BigInt(rb)
      // √x·√y with x, y square-free: g = gcd(x, y) gives √(xy) = g·√((x/g)(y/g)), still square-free.
      const g = gcd(x, y)
      addTerm(out, (x / g) * (y / g), mulRat(mulRat(ca, cb), rat(g)))
    }
  }
  return out
}

/** Division is exact only by a single-term surd c·√r (rationalize by √r). Returns null otherwise. */
export function divSurd(a: Surd, b: Surd): Surd | null {
  if (b.size === 0) throw new MathDomainError('Division by zero')
  if (b.size !== 1) return null
  const [[rKey, c]] = [...b]
  const r = BigInt(rKey)
  // a / (c√r) = a·√r / (c·r)
  return mulSurd(a, new Map([[rKey, divRat(ONE, mulRat(c, rat(r)))]]))
}

export function eqSurd(a: Surd, b: Surd): boolean {
  if (a.size !== b.size) return false
  for (const [r, c] of a) {
    const other = b.get(r)
    if (!other || !eqRat(c, other)) return false
  }
  return true
}

/** m = outside² · inside with inside square-free. Null if m is too large to factor safely. */
export function squareFreeSplit(m: bigint): { outside: bigint; inside: bigint } | null {
  if (m < 0n) throw new MathDomainError('Square root of a negative number')
  if (m < 2n) return { outside: 1n, inside: m === 0n ? 0n : 1n }
  let rest = m
  let outside = 1n
  let inside = 1n
  for (let p = 2n; p * p <= rest; p += p === 2n ? 1n : 2n) {
    if (p > TRIAL_LIMIT) {
      const root = intRoot(rest, 2n)
      if (root !== null) return { outside: outside * root, inside }
      return null
    }
    let count = 0
    while (rest % p === 0n) {
      rest /= p
      count++
    }
    if (count >= 2) outside *= p ** BigInt(Math.floor(count / 2))
    if (count % 2 === 1) inside *= p
  }
  inside *= rest
  return { outside, inside }
}

/** Exact √q for a non-negative rational q; null if the radicand is too large to simplify. */
export function sqrtRational(q: Rational): Surd | null {
  if (q.n < 0n) throw new MathDomainError('Square root of a negative number')
  if (q.n === 0n) return new Map()
  // √(n/d) = √(n·d) / d
  const split = squareFreeSplit(q.n * q.d)
  if (!split) return null
  return new Map([[split.inside.toString(), rat(split.outside, q.d)]])
}

export function surdToNumber(s: Surd): number {
  let total = 0
  for (const [r, c] of s) total += toNumber(c) * Math.sqrt(Number(r))
  return total
}

/** Integer power of a surd by square-and-multiply, with a term-count guard. */
export function powSurd(base: Surd, k: number): Surd {
  if (k < 0) throw new RangeError('powSurd expects k ≥ 0')
  if (k > 4096) throw new MathLimitError('Power too large')
  let result: Surd = surdOf(ONE)
  let b = base
  let e = k
  while (e > 0) {
    if (e & 1) result = mulSurd(result, b)
    e >>= 1
    if (e > 0) b = mulSurd(b, b)
    if (result.size > 64 || b.size > 64) throw new MathLimitError('Expression too large')
  }
  return result
}
