import { createRng } from '../rng'
import type { MathProblem, ModuleId, Tier } from '../types'
import { generateArithmetic } from './arithmetic'
import { generateExponents } from './exponents'
import { generateFactorials } from './factorials'
import { generateFactoring } from './factoring'
import { generateFractions } from './fractions'
import { generateSeries } from './series'
import type { ModuleGenerator } from './shared'

export interface ModuleInfo {
  id: ModuleId
  name: string
  /** Compact label for chips on 360px screens. */
  shortName: string
  description: string
  generate: ModuleGenerator
}

export const MODULES: readonly ModuleInfo[] = [
  {
    id: 'arithmetic',
    name: 'Tactical Arithmetic',
    shortName: 'Arithmetic',
    description: 'Pairs to 10, ×11, squares ending in 5, near-100 products, stacked discounts',
    generate: generateArithmetic,
  },
  {
    id: 'exponents',
    name: 'Exponents & Roots',
    shortName: 'Exponents',
    description: 'Factoring big powers, nested radicals, fractional exponents',
    generate: generateExponents,
  },
  {
    id: 'fractions',
    name: 'Special Fractions',
    shortName: 'Fractions',
    description: '1/6, 1/7, 1/8, 1/9, 1/11, 1/12 as decimals and percents; comparing fractions',
    generate: generateFractions,
  },
  {
    id: 'factoring',
    name: 'Special Factoring',
    shortName: 'Factoring',
    description: 'a² − b², (a ± b)², and factoring expressions',
    generate: generateFactoring,
  },
  {
    id: 'series',
    name: 'Series & Telescoping',
    shortName: 'Series',
    description: 'Arithmetic series via the middle term, telescoping sums',
    generate: generateSeries,
  },
  {
    id: 'factorials',
    name: 'Factorials & Counting',
    shortName: 'Factorials',
    description: 'Factorial ratios, P(n, r), C(n, r), Pascal, trailing zeros',
    generate: generateFactorials,
  },
]

export function getModule(id: ModuleId): ModuleInfo {
  const info = MODULES.find((m) => m.id === id)
  if (!info) throw new RangeError(`Unknown MentalPulse module "${id}"`)
  return info
}

/** Pure and deterministic: the same (module, tier, seed) always yields the same problem. */
export function generateProblem(moduleId: ModuleId, tier: Tier, seed: number): MathProblem {
  const normalizedSeed = seed >>> 0
  const draft = getModule(moduleId).generate(tier, createRng(normalizedSeed))
  return { id: `${moduleId}:${tier}:${normalizedSeed}`, topic: moduleId, tier, seed: normalizedSeed, ...draft }
}
