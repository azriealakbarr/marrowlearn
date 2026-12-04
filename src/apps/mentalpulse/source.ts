import type { ProceduralDrillSource, TopicInfo } from '../../core/types/plugin'
import { MODULES, generateProblem } from './generators'
import { TIERS, type MathProblem, type ModuleId, type Tier } from './types'

export function isModuleId(value: string): value is ModuleId {
  return MODULES.some((m) => m.id === value)
}

export function isTier(value: number): value is Tier {
  return (TIERS as readonly number[]).includes(value)
}

const TOPICS: readonly TopicInfo[] = MODULES.map((m) => ({ id: m.id, label: m.name, tiers: TIERS }))

/** Infinite procedural DrillSource: topic = module id, tier 1–5, seed → problem. */
export const mentalPulseSource: ProceduralDrillSource<MathProblem> = {
  kind: 'procedural',
  topics: TOPICS,
  generate({ topic, tier, seed }) {
    if (!isModuleId(topic)) throw new RangeError(`Unknown MentalPulse module "${topic}"`)
    if (!isTier(tier)) throw new RangeError(`Tier must be 1–5, got ${tier}`)
    return generateProblem(topic, tier, seed)
  },
}
