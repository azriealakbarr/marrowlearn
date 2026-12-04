import type { CardFilter, CardProgress, DrillItem, DrillSource, Sm2PlusConfig } from '../types'
import { compareByPriority, DEFAULT_SM2_PLUS, isDue } from './sm2Plus'

/** A schedulable unit: one static item, or one procedural skill node. */
export interface CardRef {
  cardId: string
  topic: string
  tier: number
}

/** Card id of a procedural skill node. */
export function skillCardId(topic: string, tier: number): string {
  return `${topic}:t${tier}`
}

function matches(filter: CardFilter | undefined, topic: string, tier: number): boolean {
  if (filter?.topics && filter.topics.length > 0 && !filter.topics.includes(topic)) return false
  if (filter?.tiers && filter.tiers.length > 0 && !filter.tiers.includes(tier)) return false
  return true
}

/** All cards of a source in source order, optionally filtered. */
export function listCards<TItem extends DrillItem>(source: DrillSource<TItem>, filter?: CardFilter): CardRef[] {
  if (source.kind === 'static') {
    return source
      .getItems()
      .filter((item) => matches(filter, item.topic, item.tier))
      .map((item) => ({ cardId: item.id, topic: item.topic, tier: item.tier }))
  }
  return source.topics.flatMap((topic) =>
    topic.tiers
      .filter((tier) => matches(filter, topic.id, tier))
      .map((tier) => ({ cardId: skillCardId(topic.id, tier), topic: topic.id, tier })),
  )
}

export interface AdaptiveQueueLimits {
  newPerSession: number
  reviewLimit: number
}

/** Inserts `fresh` evenly between `reviews` (fresh j goes after review round((j+1)·R/(F+1))). */
function spread<T>(reviews: readonly T[], fresh: readonly T[]): T[] {
  const out: T[] = []
  let r = 0
  fresh.forEach((card, j) => {
    const at = Math.round(((j + 1) * reviews.length) / (fresh.length + 1))
    while (r < at) out.push(reviews[r++])
    out.push(card)
  })
  while (r < reviews.length) out.push(reviews[r++])
  return out
}

/** Adaptive Review queue: urgent (re)learning cards, then reviews with new cards spread through them. */
export function composeAdaptiveQueue(
  cards: readonly CardRef[],
  progress: Readonly<Record<string, CardProgress>>,
  now: number,
  limits: AdaptiveQueueLimits,
  config: Sm2PlusConfig = DEFAULT_SM2_PLUS,
): CardRef[] {
  const byId = new Map(cards.map((c) => [c.cardId, c]))
  const due = cards
    .map((c) => progress[c.cardId])
    .filter((p): p is CardProgress => p !== undefined && isDue(p, now))
    .sort(compareByPriority(now, config))
    .slice(0, Math.max(0, limits.reviewLimit))

  const urgent: CardRef[] = []
  const reviews: CardRef[] = []
  for (const p of due) {
    const card = byId.get(p.cardId)
    if (!card) continue
    if (p.state === 'review') reviews.push(card)
    else urgent.push(card)
  }

  const fresh = cards
    .filter((c) => {
      const p = progress[c.cardId]
      return p === undefined || p.state === 'new'
    })
    .slice(0, Math.max(0, limits.newPerSession))

  return [...urgent, ...spread(reviews, fresh)]
}
