import type { CardProgress, InteractionPhase } from '../../core/types'

/** How visible the romanization of a JA/KO/ZH card is. */
export type ScaffoldLevel = 'full' | 'faded' | 'blurred' | 'hidden'

/** Learner override for Auto-Fade. */
export type RomanizationMode = 'auto' | 'always' | 'off'

/** Default SM-2+ starting ease; strength is the review interval scaled by ease relative to it. */
const REFERENCE_EASE = 2.5
/** Below this strength (days) the reading is only faded. */
export const BLUR_FROM_STRENGTH = 7
/** From this strength (days) the card counts as mastered and the reading is hidden. */
export const MASTERED_STRENGTH = 21

/** `intervalDays × ease / 2.5` for review cards, 0 otherwise (new, learning, relearning after a lapse). */
export function masteryStrength(progress: CardProgress | undefined): number {
  if (!progress || progress.state !== 'review') return 0
  return (Math.max(0, progress.intervalDays) * progress.ease) / REFERENCE_EASE
}

/** Auto-Fade level from SM-2+ progress alone. */
export function scaffoldLevel(progress: CardProgress | undefined): ScaffoldLevel {
  if (!progress || progress.state !== 'review') return 'full'
  const strength = masteryStrength(progress)
  if (strength < BLUR_FROM_STRENGTH) return 'faded'
  if (strength < MASTERED_STRENGTH) return 'blurred'
  return 'hidden'
}

/** Level actually shown, after the learner's override, a peek, or the feedback view. */
export function resolveScaffold(
  level: ScaffoldLevel,
  mode: RomanizationMode,
  peeked: boolean,
  phase: InteractionPhase,
): ScaffoldLevel {
  if (phase === 'feedback' || peeked) return 'full'
  if (mode === 'always') return 'full'
  if (mode === 'off') return 'hidden'
  return level
}
