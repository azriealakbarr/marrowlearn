import type { Grade } from './progress'

export type SessionMode = 'adaptive' | 'practice' | 'blitz'

export interface ModeSettingsBase {
  /** Graded submissions allowed per item before it resolves as incorrect. Default 1. */
  maxAttempts?: number
}

/** Adaptive Review: due cards by SM-2+ priority plus a few new cards. */
export interface AdaptiveModeSettings extends ModeSettingsBase {
  newPerSession: number
  reviewLimit: number
}

/** Practice / Drill: a fixed number of items, optionally filtered by topic and tier. */
export interface PracticeModeSettings extends ModeSettingsBase {
  itemCount: number
}

/** Speed Blitz: unlimited items within a time limit. */
export interface BlitzModeSettings extends ModeSettingsBase {
  /** Offered durations in seconds; the first one is the default. */
  durationsSec: readonly [number, ...number[]]
}

/** Per-app mode configuration. An omitted mode is disabled for that app. */
export interface ModeSettings {
  adaptive?: AdaptiveModeSettings
  practice?: PracticeModeSettings
  blitz?: BlitzModeSettings
}

export interface CardFilter {
  topics?: readonly string[]
  tiers?: readonly number[]
}

/** What the caller asks for when starting a session. Missing values fall back to the plugin's mode settings. */
export type SessionRequest =
  | { mode: 'adaptive' }
  | { mode: 'practice'; filter?: CardFilter; itemCount?: number }
  | { mode: 'blitz'; filter?: CardFilter; durationSec?: number }

export type EndReason = 'completed' | 'time-up' | 'aborted'

/** Outcome of one resolved item. */
export interface ItemResult {
  cardId: string
  itemId: string
  topic: string
  tier: number
  correct: boolean
  accuracy: number
  /** Time from display to the resolving submission. */
  latencyMs: number
  /** Graded submissions (invalid input excluded). */
  attempts: number
  hintsUsed: number
  quality: number
  grade: Grade
  points: number
  /** True when the card had never been answered before this item. */
  wasNew: boolean
  answeredAt: number
}

export interface TopicSummary {
  items: number
  correct: number
  avgLatencyMs: number
}

export interface SessionSummary {
  mode: SessionMode
  startedAt: number
  finishedAt: number
  durationMs: number
  endReason: EndReason
  items: number
  correct: number
  /** Mean accuracy over resolved items (0 when none). */
  accuracy: number
  avgLatencyMs: number
  hintsUsed: number
  newCards: number
  bestCombo: number
  score: number
  byTopic: Readonly<Record<string, TopicSummary>>
}

/** Persisted record of one finished session. */
export interface SessionLog {
  sessionId: string
  appId: string
  summary: SessionSummary
  results: readonly ItemResult[]
}
