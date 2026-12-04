import type { DrillSource } from './contract'
import { MODULES, generateProblem } from './generators'
import { nextSeed } from './rng'
import { TIERS, type MathProblem, type ModuleId, type Tier } from './types'

export function isModuleId(value: string): value is ModuleId {
  return MODULES.some((m) => m.id === value)
}

export function isTier(value: number): value is Tier {
  return (TIERS as readonly number[]).includes(value)
}

/** Infinite procedural DrillSource: skillId = module id, tier 1–5, seed → problem. */
export const mentalPulseSource: DrillSource<MathProblem> = {
  next({ skillId, tier, seed }) {
    if (!isModuleId(skillId)) throw new RangeError(`Unknown MentalPulse module "${skillId}"`)
    if (!isTier(tier)) throw new RangeError(`Tier must be 1–5, got ${tier}`)
    return generateProblem(skillId, tier, seed)
  },
  nextSeed,
}
