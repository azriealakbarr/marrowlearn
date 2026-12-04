import type { Hint, HintProvider, HintStage } from './contract'
import type { MathProblem } from './types'

const TITLES: Record<HintStage, string> = {
  1: 'Shortcut',
  2: 'Key steps',
}

/**
 * Progressive "Mental Shortcut" hints.
 * Stage 1 names the pattern/identity; stage 2 applies it to the problem's numbers and stops
 * before the final result. Stage 2 unlocks only after stage 1 has been shown.
 */
export const mentalPulseHints: HintProvider<MathProblem> = {
  stageCount: 2,
  getHint(problem: MathProblem, stage: HintStage): Hint {
    return { stage, title: TITLES[stage], text: problem.hints[stage - 1] }
  },
  canReveal(stage: HintStage, revealedStages: number): boolean {
    return revealedStages === stage - 1
  },
}
