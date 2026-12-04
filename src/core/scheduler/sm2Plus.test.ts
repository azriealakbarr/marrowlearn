import { describe, expect, it } from 'vitest'
import type { CardProgress } from '../types'
import {
  compareByPriority,
  createCardProgress,
  DAY_MS,
  DEFAULT_SM2_PLUS,
  gradeOf,
  isDue,
  MINUTE_MS,
  nextEase,
  priorityScore,
  qualityScore,
  recordAnswer,
  scheduleReview,
  type ReviewInput,
} from './sm2Plus'

const NOW = Date.UTC(2026, 0, 1)

const answer = (overrides: Partial<ReviewInput> = {}): ReviewInput => ({
  correct: true,
  accuracy: 1,
  latencyMs: 1_000,
  attempts: 1,
  hintsUsed: 0,
  hintsAvailable: 0,
  ...overrides,
})

const reviewCard = (overrides: Partial<CardProgress> = {}): CardProgress => ({
  ...createCardProgress('c', NOW),
  state: 'review',
  intervalDays: 10,
  dueAt: NOW,
  reps: 3,
  ...overrides,
})

describe('qualityScore', () => {
  it('gives a fast, unhinted, first-try correct answer full quality', () => {
    expect(qualityScore(answer())).toBe(5)
    expect(gradeOf(5)).toBe('easy')
  })

  it('keeps a correct first attempt a pass even when slow and fully hinted', () => {
    const q = qualityScore(answer({ latencyMs: 60_000, hintsUsed: 2, hintsAvailable: 2 }))
    expect(q).toBe(3)
    expect(gradeOf(q)).toBe('hard')
  })

  it('fails incorrect answers and correct answers that needed retries', () => {
    expect(qualityScore(answer({ correct: false, accuracy: 0 }))).toBe(0)
    expect(qualityScore(answer({ correct: false, accuracy: 0.9 }))).toBeLessThan(3)
    expect(qualityScore(answer({ attempts: 2 }))).toBeLessThan(3)
  })

  it('lowers quality with latency and hint usage', () => {
    const fast = qualityScore(answer({ accuracy: 0.9 }))
    const slow = qualityScore(answer({ accuracy: 0.9, latencyMs: 2 * DEFAULT_SM2_PLUS.targetLatencyMs }))
    const hinted = qualityScore(answer({ accuracy: 0.9, hintsUsed: 1, hintsAvailable: 2 }))
    expect(slow).toBeLessThan(fast)
    expect(hinted).toBeLessThan(fast)
  })

  it('honours a per-item latency target', () => {
    const input = answer({ latencyMs: 12_000 })
    expect(qualityScore({ ...input, targetLatencyMs: 15_000 })).toBe(5)
    expect(qualityScore(input)).toBeLessThan(5)
  })
})

describe('scheduleReview — learning', () => {
  it('walks a new card through the learning steps and graduates it', () => {
    const card = createCardProgress('c', NOW)
    const step1 = scheduleReview(card, answer({ accuracy: 0.85 }), NOW).progress
    expect(step1.state).toBe('learning')
    expect(step1.step).toBe(1)
    expect(step1.dueAt).toBe(NOW + 10 * MINUTE_MS)

    const graduated = scheduleReview(step1, answer({ accuracy: 0.85 }), NOW).progress
    expect(graduated.state).toBe('review')
    expect(graduated.intervalDays).toBe(DEFAULT_SM2_PLUS.graduatingIntervalDays)
    expect(graduated.dueAt).toBe(NOW + DAY_MS)
  })

  it('graduates immediately on easy and restarts the steps on again', () => {
    const card = createCardProgress('c', NOW)
    const easy = scheduleReview(card, answer(), NOW).progress
    expect(easy.state).toBe('review')
    expect(easy.intervalDays).toBe(DEFAULT_SM2_PLUS.easyIntervalDays)

    const again = scheduleReview({ ...card, state: 'learning', step: 1 }, answer({ correct: false, accuracy: 0 }), NOW)
    expect(again.grade).toBe('again')
    expect(again.progress.step).toBe(0)
    expect(again.progress.dueAt).toBe(NOW + MINUTE_MS)
  })

  it('does not change the ease while learning', () => {
    const card = createCardProgress('c', NOW)
    expect(scheduleReview(card, answer({ correct: false, accuracy: 0 }), NOW).progress.ease).toBe(card.ease)
  })
})

describe('scheduleReview — review', () => {
  it('orders intervals hard < good < easy', () => {
    const card = reviewCard()
    const hard = scheduleReview(card, answer({ accuracy: 0.65 }), NOW)
    const good = scheduleReview(card, answer({ accuracy: 0.85 }), NOW)
    const easy = scheduleReview(card, answer(), NOW)
    expect([hard.grade, good.grade, easy.grade]).toEqual(['hard', 'good', 'easy'])
    expect(hard.progress.intervalDays).toBeGreaterThan(card.intervalDays)
    expect(good.progress.intervalDays).toBeGreaterThan(hard.progress.intervalDays)
    expect(easy.progress.intervalDays).toBeGreaterThan(good.progress.intervalDays)
  })

  it('moves a failed review to relearning with a lapse, lower ease and shorter interval', () => {
    const card = reviewCard()
    const { progress } = scheduleReview(card, answer({ correct: false, accuracy: 0 }), NOW)
    expect(progress.state).toBe('relearning')
    expect(progress.lapses).toBe(1)
    expect(progress.ease).toBeLessThan(card.ease)
    expect(progress.intervalDays).toBe(5)
    expect(progress.dueAt).toBe(NOW + 10 * MINUTE_MS)

    const back = scheduleReview(progress, answer({ accuracy: 0.85 }), NOW).progress
    expect(back.state).toBe('review')
    expect(back.intervalDays).toBe(5)
  })

  it('keeps ease and interval within bounds', () => {
    let card = reviewCard({ ease: DEFAULT_SM2_PLUS.maxEase, intervalDays: 300 })
    for (let i = 0; i < 5; i++) card = scheduleReview(card, answer(), NOW).progress
    expect(card.ease).toBeLessThanOrEqual(DEFAULT_SM2_PLUS.maxEase)
    expect(card.intervalDays).toBeLessThanOrEqual(DEFAULT_SM2_PLUS.maxIntervalDays)

    expect(nextEase(DEFAULT_SM2_PLUS.minEase, 0)).toBe(DEFAULT_SM2_PLUS.minEase)
  })

  it('updates running stats on every answer', () => {
    const card = reviewCard()
    const { progress } = scheduleReview(card, answer({ accuracy: 0.5, correct: false, latencyMs: 4_000 }), NOW)
    expect(progress.stats).toMatchObject({ answers: 1, correct: 0, accuracyEma: 0.5, latencyEmaMs: 4_000 })
  })
})

describe('recordAnswer', () => {
  it('updates stats without touching the schedule', () => {
    const card = reviewCard({ dueAt: NOW + DAY_MS })
    const next = recordAnswer(card, answer(), NOW)
    expect(next.stats.answers).toBe(1)
    expect({ ...next, stats: card.stats }).toEqual(card)
  })
})

describe('priority', () => {
  it('ranks relearning > learning > review, then by overdue, ease and accuracy', () => {
    const relearn = reviewCard({ cardId: 'r', state: 'relearning' })
    const learn = reviewCard({ cardId: 'l', state: 'learning' })
    const veryOverdue = reviewCard({ cardId: 'o', dueAt: NOW - 30 * DAY_MS })
    const onTime = reviewCard({ cardId: 't' })
    const sorted = [onTime, veryOverdue, learn, relearn].sort(compareByPriority(NOW))
    expect(sorted.map((c) => c.cardId)).toEqual(['r', 'l', 'o', 't'])

    const lowEase = reviewCard({ ease: 1.5 })
    expect(priorityScore(lowEase, NOW)).toBeGreaterThan(priorityScore(onTime, NOW))
  })

  it('treats new cards as not due', () => {
    expect(isDue(createCardProgress('c', NOW), NOW)).toBe(false)
    expect(isDue(reviewCard(), NOW)).toBe(true)
  })
})
