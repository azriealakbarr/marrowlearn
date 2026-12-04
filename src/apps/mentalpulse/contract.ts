import type { ComponentType } from 'react'

/**
 * Plugin roles from the MarrowLearn PRD (DrillSource, AnswerValidator, HintProvider, InteractionRenderer).
 *
 * `src/core/types.ts` only defines `MarrowAppPlugin { manifest, Screen }` today and must not be modified,
 * so these roles live here. They are deliberately generic (no math types) so they can be moved into
 * `src/core/types.ts` unchanged once the core engine grows a session runner.
 */

export interface DrillRequest {
  /** App-specific skill node (for MentalPulse: the module id). */
  skillId: string
  /** Difficulty tier, 1 (basic) to 5 (hardest). */
  tier: number
  /** 32-bit unsigned seed; the same request always yields the same item. */
  seed: number
}

export interface DrillSource<TItem> {
  next(request: DrillRequest): TItem
  /** Deterministic successor seed used for the following item. */
  nextSeed(seed: number): number
}

export type ValidationStatus = 'correct' | 'wrong' | 'invalid' | 'unsimplified'

export interface ValidationResult {
  status: ValidationStatus
  /** Short, user-facing explanation for invalid/unsimplified answers. */
  message?: string
}

export interface AnswerValidator<TItem> {
  validate(item: TItem, rawAnswer: string): ValidationResult
}

export type HintStage = 1 | 2

export interface Hint {
  stage: HintStage
  title: string
  text: string
}

export interface HintProvider<TItem> {
  readonly stageCount: number
  getHint(item: TItem, stage: HintStage): Hint
  /** Whether `stage` may be shown given how many stages are already revealed. */
  canReveal(stage: HintStage, revealedStages: number): boolean
}

export interface InteractionProps<TItem> {
  item: TItem
  /** False while the app is hidden in the Hub; keyboard listeners must be detached. */
  active: boolean
  /** Current answer text being edited. */
  input: string
  onInputChange: (next: string) => void
  /** Called when the learner presses submit (also used for "Next" after solving). */
  onSubmit: () => void
  submitLabel: string
  submitDisabled: boolean
  /** When true, editing keys are ignored (e.g. after a correct answer). */
  locked: boolean
}

export type InteractionRenderer<TItem> = ComponentType<InteractionProps<TItem>>
