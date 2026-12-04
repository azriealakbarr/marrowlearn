import { describe, expect, it } from 'vitest'
import type { CardProgress, DrillItem, ProceduralDrillSource, StaticDrillSource } from '../types'
import { composeAdaptiveQueue, listCards } from './queue'
import { createCardProgress, DAY_MS } from './sm2Plus'

const NOW = Date.UTC(2026, 0, 1)

const items: DrillItem[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, topic: i < 3 ? 'x' : 'y', tier: 1 + (i % 2) }))
const staticSource: StaticDrillSource<DrillItem> = {
  kind: 'static',
  topics: [
    { id: 'x', label: 'X', tiers: [1, 2] },
    { id: 'y', label: 'Y', tiers: [1, 2] },
  ],
  getItems: () => items,
}

const due = (cardId: string, state: CardProgress['state'], overdueDays = 0): CardProgress => ({
  ...createCardProgress(cardId, NOW),
  state,
  intervalDays: 1,
  dueAt: NOW - overdueDays * DAY_MS,
})

describe('listCards', () => {
  it('lists static items in order, filtered by topic and tier', () => {
    expect(listCards(staticSource).map((c) => c.cardId)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(listCards(staticSource, { topics: ['y'], tiers: [2] }).map((c) => c.cardId)).toEqual(['d', 'f'])
  })

  it('lists one skill node per topic × tier for procedural sources', () => {
    const source: ProceduralDrillSource<DrillItem> = {
      kind: 'procedural',
      topics: [{ id: 'arith', label: 'Arithmetic', tiers: [1, 2] }],
      generate: ({ topic, tier, seed }) => ({ id: `${topic}-${tier}-${seed}`, topic, tier }),
    }
    expect(listCards(source).map((c) => c.cardId)).toEqual(['arith:t1', 'arith:t2'])
  })
})

describe('composeAdaptiveQueue', () => {
  const cards = listCards(staticSource)

  it('puts (re)learning first, spreads new cards through reviews, and respects limits', () => {
    const progress = {
      a: due('a', 'review', 1),
      b: due('b', 'review', 5),
      c: due('c', 'relearning'),
      d: { ...due('d', 'review'), dueAt: NOW + DAY_MS }, // not due
    }
    const queue = composeAdaptiveQueue(cards, progress, NOW, { newPerSession: 1, reviewLimit: 10 })
    // urgent c; reviews b (more overdue), a; one new card (e) after round(1·2/2) = 1 review.
    expect(queue.map((c) => c.cardId)).toEqual(['c', 'b', 'e', 'a'])

    const capped = composeAdaptiveQueue(cards, progress, NOW, { newPerSession: 0, reviewLimit: 2 })
    expect(capped.map((c) => c.cardId)).toEqual(['c', 'b'])
  })

  it('returns only new cards when nothing is due', () => {
    expect(composeAdaptiveQueue(cards, {}, NOW, { newPerSession: 3, reviewLimit: 10 }).map((c) => c.cardId)).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})
