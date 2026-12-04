import type { StaticDrillSource, TopicInfo } from '../../core/types'
import { DEMO_PROBLEMS, type DemoProblem } from './data/demoProblems'

function topicsOf(problems: readonly DemoProblem[]): TopicInfo[] {
  const topics = new Map<string, { label: string; tiers: Set<number> }>()
  for (const p of problems) {
    const entry = topics.get(p.topic) ?? { label: p.module, tiers: new Set<number>() }
    entry.tiers.add(p.tier)
    topics.set(p.topic, entry)
  }
  return [...topics].map(([id, { label, tiers }]) => ({ id, label, tiers: [...tiers].sort((a, b) => a - b) }))
}

const TOPICS = topicsOf(DEMO_PROBLEMS)

/** Static demo list; the 6 procedural generators replace it in the MentalPulse spec. */
export const mentalPulseSource: StaticDrillSource<DemoProblem> = {
  kind: 'static',
  topics: TOPICS,
  getItems: () => DEMO_PROBLEMS,
}
