import type { CardProgress, CardState, Grade, Sm2PlusConfig } from '../types'

/**
 * SM-2+ — SM-2 spaced repetition extended with response latency, hint usage and
 * attempt count. All functions are pure: time is always passed in.
 */

export const MINUTE_MS = 60_000
export const DAY_MS = 86_400_000

export const DEFAULT_SM2_PLUS: Readonly<Sm2PlusConfig> = Object.freeze({
  targetLatencyMs: 8_000,
  learningStepsMin: [1, 10],
  relearningStepsMin: [10],
  graduatingIntervalDays: 1,
  easyIntervalDays: 4,
  startingEase: 2.5,
  minEase: 1.3,
  maxEase: 3.0,
  hardIntervalFactor: 1.2,
  easyBonus: 1.3,
  lapseIntervalFactor: 0.5,
  maxIntervalDays: 365,
  statsAlpha: 0.3,
})

export function resolveSchedulerConfig(overrides?: Partial<Sm2PlusConfig>): Sm2PlusConfig {
  return { ...DEFAULT_SM2_PLUS, ...overrides }
}

/** Everything the scheduler needs to know about one resolved answer. */
export interface ReviewInput {
  correct: boolean
  /** 0–1. */
  accuracy: number
  latencyMs: number
  /** Graded submissions (≥ 1). */
  attempts: number
  hintsUsed: number
  hintsAvailable: number
  /** Per-item fluency target; falls back to `config.targetLatencyMs`. */
  targetLatencyMs?: number
}

const PASS_QUALITY = 3
const FAIL_CEILING = 2.5

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Quality q ∈ [0, 5]. A correct first attempt always passes (q ≥ 3); an incorrect
 * answer or one that needed retries always fails (q ≤ 2.5).
 */
export function qualityScore(input: ReviewInput, config: Sm2PlusConfig = DEFAULT_SM2_PLUS): number {
  const accuracy = clamp(Number.isFinite(input.accuracy) ? input.accuracy : 0, 0, 1)
  const target = input.targetLatencyMs ?? config.targetLatencyMs
  const latencyRatio = target > 0 ? Math.max(0, input.latencyMs) / target : 1
  const latencyPenalty = 0.5 * clamp(latencyRatio - 1, 0, 2)
  const hintPenalty = input.hintsAvailable > 0 ? 1.5 * clamp(input.hintsUsed / input.hintsAvailable, 0, 1) : 0
  const attempts = Math.max(1, input.attempts)
  const attemptPenalty = attempts - 1

  const raw = 5 * accuracy - latencyPenalty - hintPenalty - attemptPenalty
  const passed = input.correct && attempts === 1
  return passed ? clamp(raw, PASS_QUALITY, 5) : clamp(raw, 0, FAIL_CEILING)
}

export function gradeOf(quality: number): Grade {
  if (quality < PASS_QUALITY) return 'again'
  if (quality < 3.75) return 'hard'
  if (quality < 4.5) return 'good'
  return 'easy'
}

export function createCardProgress(
  cardId: string,
  now: number,
  config: Sm2PlusConfig = DEFAULT_SM2_PLUS,
): CardProgress {
  return {
    cardId,
    state: 'new',
    ease: config.startingEase,
    intervalDays: 0,
    step: 0,
    dueAt: now,
    reps: 0,
    lapses: 0,
    lastReviewedAt: null,
    stats: {
      answers: 0,
      correct: 0,
      accuracyEma: 0,
      latencyEmaMs: 0,
      hintsUsed: 0,
      lastAnsweredAt: null,
      lastQuality: null,
    },
  }
}

export function isDue(progress: CardProgress, now: number): boolean {
  return progress.state !== 'new' && progress.dueAt <= now
}

/** SM-2 ease update, clamped to the configured bounds. */
export function nextEase(ease: number, quality: number, config: Sm2PlusConfig = DEFAULT_SM2_PLUS): number {
  const d = 5 - quality
  return clamp(ease + 0.1 - d * (0.08 + d * 0.02), config.minEase, config.maxEase)
}

function updateStats(progress: CardProgress, input: ReviewInput, quality: number, now: number, alpha: number) {
  const s = progress.stats
  const accuracy = clamp(Number.isFinite(input.accuracy) ? input.accuracy : 0, 0, 1)
  const latency = Math.max(0, input.latencyMs)
  const first = s.answers === 0
  return {
    answers: s.answers + 1,
    correct: s.correct + (input.correct ? 1 : 0),
    accuracyEma: first ? accuracy : s.accuracyEma + alpha * (accuracy - s.accuracyEma),
    latencyEmaMs: first ? latency : s.latencyEmaMs + alpha * (latency - s.latencyEmaMs),
    hintsUsed: s.hintsUsed + Math.max(0, input.hintsUsed),
    lastAnsweredAt: now,
    lastQuality: quality,
  }
}

/** Stats-only update (practice/blitz on cards that are not due): the schedule is untouched. */
export function recordAnswer(
  progress: CardProgress,
  input: ReviewInput,
  now: number,
  config: Sm2PlusConfig = DEFAULT_SM2_PLUS,
): CardProgress {
  const quality = qualityScore(input, config)
  return { ...progress, stats: updateStats(progress, input, quality, now, config.statsAlpha) }
}

export interface ReviewOutcome {
  progress: CardProgress
  quality: number
  grade: Grade
}

const minutes = (m: number) => Math.round(m * MINUTE_MS)

/** Steps through learning/relearning; returns the graduated flag when past the last step. */
function advanceStep(
  steps: readonly number[],
  step: number,
  grade: Grade,
): { graduated: true } | { graduated: false; step: number; delayMs: number } {
  if (grade === 'easy' || steps.length === 0) return { graduated: true }
  if (grade === 'again') return { graduated: false, step: 0, delayMs: minutes(steps[0]) }
  const current = Math.min(step, steps.length - 1)
  if (grade === 'hard') return { graduated: false, step: current, delayMs: minutes(steps[current] * 1.5) }
  const next = current + 1
  if (next >= steps.length) return { graduated: true }
  return { graduated: false, step: next, delayMs: minutes(steps[next]) }
}

/** Full SM-2+ update: grades the answer and moves the card through its lifecycle. */
export function scheduleReview(
  progress: CardProgress,
  input: ReviewInput,
  now: number,
  config: Sm2PlusConfig = DEFAULT_SM2_PLUS,
): ReviewOutcome {
  const quality = qualityScore(input, config)
  const grade = gradeOf(quality)
  const passed = grade !== 'again'
  const stats = updateStats(progress, input, quality, now, config.statsAlpha)
  const base = { ...progress, stats, lastReviewedAt: now, reps: progress.reps + (passed ? 1 : 0) }
  const maxInterval = Math.max(1, config.maxIntervalDays)

  const toReview = (intervalDays: number, ease = progress.ease): CardProgress => {
    const interval = clamp(Math.round(intervalDays), 1, maxInterval)
    return { ...base, state: 'review', ease, step: 0, intervalDays: interval, dueAt: now + interval * DAY_MS }
  }
  const toSteps = (state: CardState, step: number, delayMs: number, extra?: Partial<CardProgress>): CardProgress => ({
    ...base,
    ...extra,
    state,
    step,
    dueAt: now + delayMs,
  })

  let next: CardProgress
  switch (progress.state) {
    case 'new':
    case 'learning': {
      const r = advanceStep(config.learningStepsMin, progress.state === 'new' ? 0 : progress.step, grade)
      next = r.graduated
        ? toReview(grade === 'easy' ? config.easyIntervalDays : config.graduatingIntervalDays)
        : toSteps('learning', r.step, r.delayMs)
      break
    }
    case 'review': {
      const ease = nextEase(progress.ease, quality, config)
      const interval = Math.max(1, progress.intervalDays)
      if (!passed) {
        const lapseInterval = clamp(Math.round(interval * config.lapseIntervalFactor), 1, maxInterval)
        const steps = config.relearningStepsMin
        next =
          steps.length === 0
            ? toReview(lapseInterval, ease)
            : toSteps('relearning', 0, minutes(steps[0]), { ease, intervalDays: lapseInterval })
        next = { ...next, lapses: progress.lapses + 1 }
        break
      }
      const hard = Math.max(interval + 1, Math.round(interval * config.hardIntervalFactor))
      const good = Math.max(hard + 1, Math.round(interval * ease))
      const easy = Math.max(good + 1, Math.round(interval * ease * config.easyBonus))
      next = toReview(grade === 'hard' ? hard : grade === 'good' ? good : easy, ease)
      break
    }
    case 'relearning': {
      const r = advanceStep(config.relearningStepsMin, progress.step, grade)
      next = r.graduated ? toReview(progress.intervalDays) : toSteps('relearning', r.step, r.delayMs)
      break
    }
  }

  return { progress: next, quality, grade }
}

const STATE_WEIGHT: Record<CardState, number> = { relearning: 3, learning: 2, review: 1, new: 0 }

/** Higher = more urgent. The state term (×100) dominates the rest (≤ 68.5). */
export function priorityScore(
  progress: CardProgress,
  now: number,
  config: Sm2PlusConfig = DEFAULT_SM2_PLUS,
): number {
  const intervalMs = Math.max(progress.intervalDays * DAY_MS, DAY_MS)
  const overdue = clamp((now - progress.dueAt) / intervalMs, 0, 10)
  const easeGap = clamp(config.maxEase - progress.ease, 0, config.maxEase - config.minEase)
  const weakness = progress.stats.answers > 0 ? 1 - clamp(progress.stats.accuracyEma, 0, 1) : 0
  return STATE_WEIGHT[progress.state] * 100 + overdue * 5 + easeGap * 5 + weakness * 10
}

/** Sort comparator: priority desc, then dueAt asc, then cardId. */
export function compareByPriority(now: number, config: Sm2PlusConfig = DEFAULT_SM2_PLUS) {
  return (a: CardProgress, b: CardProgress): number =>
    priorityScore(b, now, config) - priorityScore(a, now, config) ||
    a.dueAt - b.dueAt ||
    (a.cardId < b.cardId ? -1 : a.cardId > b.cardId ? 1 : 0)
}
