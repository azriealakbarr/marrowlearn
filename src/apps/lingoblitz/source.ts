import type { StaticDrillSource, TopicInfo } from '../../core/types'
import { DEMO_DECK, type DemoCard } from './data/demoDeck'

function topicsOf(cards: readonly DemoCard[]): TopicInfo[] {
  const tiers = new Map<string, Set<number>>()
  for (const card of cards) {
    const set = tiers.get(card.topic) ?? new Set<number>()
    set.add(card.tier)
    tiers.set(card.topic, set)
  }
  return [...tiers].map(([id, set]) => ({ id, label: id, tiers: [...set].sort((a, b) => a - b) }))
}

const TOPICS = topicsOf(DEMO_DECK)

export const lingoBlitzSource: StaticDrillSource<DemoCard> = {
  kind: 'static',
  topics: TOPICS,
  getItems: () => DEMO_DECK,
}
