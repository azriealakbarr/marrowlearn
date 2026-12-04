import type { HintProvider } from '../../core/types'
import type { DemoProblem } from './data/demoProblems'

/** Progressive "Mental Shortcut" hints: the pattern first, the full steps only after one attempt. */
export const mentalPulseHints: HintProvider<DemoProblem> = {
  getHints: (problem) => [
    { label: 'Hint 1', text: problem.hints[0], unlockAfterAttempts: 0 },
    { label: 'Steps', text: problem.hints[1], unlockAfterAttempts: 1 },
  ],
}
