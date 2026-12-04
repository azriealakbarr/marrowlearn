/** Scheduler lifecycle of a card. */
export type CardState = 'new' | 'learning' | 'review' | 'relearning'

/** Discrete grade derived from the SM-2+ quality score. */
export type Grade = 'again' | 'hard' | 'good' | 'easy'

/** Running answer statistics, updated on every resolved answer in every mode. */
export interface CardStats {
  answers: number
  correct: number
  /** Exponential moving average of accuracy (0–1). Meaningless while `answers` is 0. */
  accuracyEma: number
  /** Exponential moving average of response latency in ms. Meaningless while `answers` is 0. */
  latencyEmaMs: number
  hintsUsed: number
  lastAnsweredAt: number | null
  lastQuality: number | null
}

/**
 * Persisted scheduler state of one card.
 * A card is one static item, or one skill node (`topic:tier`) of a procedural source.
 */
export interface CardProgress {
  cardId: string
  state: CardState
  ease: number
  /** Current review interval in days (0 until the card first graduates). */
  intervalDays: number
  /** Index into the learning or relearning steps. */
  step: number
  /** Epoch ms when the card is next due. */
  dueAt: number
  /** Successful recalls (quality ≥ 3). */
  reps: number
  /** Failures while in `review`. */
  lapses: number
  /** Epoch ms of the last full schedule update, or null if never scheduled. */
  lastReviewedAt: number | null
  stats: CardStats
}

/** Tuning knobs of the SM-2+ scheduler. Plugins may override any subset. */
export interface Sm2PlusConfig {
  /** Fluency target; answers slower than this lose quality. Items may override via `targetLatencyMs`. */
  targetLatencyMs: number
  learningStepsMin: readonly number[]
  relearningStepsMin: readonly number[]
  graduatingIntervalDays: number
  easyIntervalDays: number
  startingEase: number
  minEase: number
  maxEase: number
  hardIntervalFactor: number
  easyBonus: number
  /** Share of the review interval kept after a lapse. */
  lapseIntervalFactor: number
  maxIntervalDays: number
  /** Weight of the newest answer in the accuracy/latency moving averages (0–1). */
  statsAlpha: number
}
