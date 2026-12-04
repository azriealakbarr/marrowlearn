import type { ComponentType } from 'react'
import type { Sm2PlusConfig } from './progress'
import type { ModeSettings } from './session'

/* ------------------------------------------------------------------ */
/* App metadata                                                        */
/* ------------------------------------------------------------------ */

export interface AppTheme {
  /** Solid accent color (buttons, active tab). */
  accent: string
  /** Translucent accent for backgrounds. */
  accentSoft: string
  /** Readable accent tint for text on dark backgrounds. */
  accentText: string
  /** Optional text color used on top of `accent` (default white). */
  onAccent?: string
  /** Optional app canvas background behind the Hub chrome and screen (default slate-950). */
  canvas?: string
}

export type AppIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

/** Optional branded rendering of the app name, shown by the Hub instead of plain `name` text. */
export type AppWordmark = ComponentType<{ className?: string }>

export interface AppManifest {
  /** Lowercase slug (`^[a-z0-9][a-z0-9-]{0,63}$`); also names the app's IndexedDB database. */
  appId: string
  name: string
  tagline: string
  icon: AppIcon
  /** Optional; the Hub keeps `name` as the accessible label. */
  wordmark?: AppWordmark
  theme: AppTheme
}

export interface AppScreenProps {
  /** False while the app stays mounted in the background of the Hub. */
  active: boolean
}

/* ------------------------------------------------------------------ */
/* DrillSource                                                         */
/* ------------------------------------------------------------------ */

/** Minimum shape of every drill item. Apps extend it with their own payload. */
export interface DrillItem {
  /** Unique per item instance. For static sources this is also the scheduler card id. */
  id: string
  /** Must match a `TopicInfo.id` of the source. */
  topic: string
  /** 1-based difficulty tier. */
  tier: number
  /** Optional fluency target overriding the scheduler default for this item. */
  targetLatencyMs?: number
}

export interface TopicInfo {
  id: string
  label: string
  /** Tiers available for this topic. Procedural sources schedule one card per topic × tier. */
  tiers: readonly number[]
}

export interface GenerateRequest {
  topic: string
  tier: number
  seed: number
}

/** A fixed catalogue; each item is scheduled individually (card id = item id). */
export interface StaticDrillSource<TItem extends DrillItem> {
  kind: 'static'
  topics: readonly TopicInfo[]
  getItems(): readonly TItem[]
}

/**
 * A procedural generator; the scheduler tracks skill nodes (`topic:t<tier>`).
 * Invariant: the same request (topic, tier, seed) must always produce the same item.
 */
export interface ProceduralDrillSource<TItem extends DrillItem> {
  kind: 'procedural'
  topics: readonly TopicInfo[]
  generate(request: GenerateRequest): TItem
}

export type DrillSource<TItem extends DrillItem> = StaticDrillSource<TItem> | ProceduralDrillSource<TItem>

/* ------------------------------------------------------------------ */
/* AnswerValidator                                                     */
/* ------------------------------------------------------------------ */

export type ValidationStatus = 'correct' | 'incorrect' | 'invalid'

export interface ValidationResult {
  /** `invalid` = malformed input; it is shown to the learner but does not consume an attempt. */
  status: ValidationStatus
  /** Accuracy score in [0, 1]; partial credit is allowed. */
  accuracy: number
  /** Canonical correct answer for the feedback view. */
  correction?: string
  /** Short explanation for the learner. */
  feedback?: string
}

export interface AnswerValidator<TItem extends DrillItem, TAnswer> {
  validate(item: TItem, answer: TAnswer): ValidationResult
}

/* ------------------------------------------------------------------ */
/* HintProvider                                                        */
/* ------------------------------------------------------------------ */

export interface Hint {
  text: string
  label?: string
  /** Graded attempts required before this hint can be revealed (0 = available before answering). */
  unlockAfterAttempts: number
}

export interface HintProvider<TItem extends DrillItem> {
  /** Ordered from the lightest nudge to the full solution. */
  getHints(item: TItem): readonly Hint[]
}

/* ------------------------------------------------------------------ */
/* InteractionRenderer                                                 */
/* ------------------------------------------------------------------ */

export type InteractionPhase = 'answering' | 'feedback'

export interface HintState {
  revealed: readonly Hint[]
  total: number
  canReveal: boolean
}

export interface SessionProgressView {
  /** 1-based position of the current item in the session. */
  position: number
  /** Planned item count, or null for open-ended sessions (blitz). */
  planned: number | null
  correct: number
  combo: number
  score: number
  /** Remaining time for timed sessions, otherwise null. */
  remainingMs: number | null
}

export interface InteractionRendererProps<TItem extends DrillItem, TAnswer> {
  item: TItem
  phase: InteractionPhase
  /** Latest validation result for the current item. */
  result: ValidationResult | null
  attempts: number
  /** Latency of the resolving submission; null while answering. */
  latencyMs: number | null
  hints: HintState
  session: SessionProgressView
  /** False while the app is in the background of the Hub (e.g. detach keyboard listeners). */
  active: boolean
  onSubmit(answer: TAnswer): void
  onRevealHint(): void
  onNext(): void
}

/** App-specific question area + answer input. */
export type InteractionRenderer<TItem extends DrillItem, TAnswer> = ComponentType<
  InteractionRendererProps<TItem, TAnswer>
>

/* ------------------------------------------------------------------ */
/* MarrowAppPlugin                                                     */
/* ------------------------------------------------------------------ */

export interface MarrowAppPlugin<TItem extends DrillItem = DrillItem, TAnswer = unknown> {
  manifest: AppManifest
  /** Modes this app offers, with their defaults. */
  modes: ModeSettings
  source: DrillSource<TItem>
  validator: AnswerValidator<TItem, TAnswer>
  hints?: HintProvider<TItem>
  Renderer: InteractionRenderer<TItem, TAnswer>
  /** Optional SM-2+ tuning (e.g. a longer latency target for flashcards). */
  scheduler?: Partial<Sm2PlusConfig>
  /** Main component the Hub mounts for this app. */
  Screen: ComponentType<AppScreenProps>
}
