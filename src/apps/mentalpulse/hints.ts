import type { Hint, HintProvider } from '../../core/types/plugin'
import type { MathProblem } from './types'

/**
 * Progressive "Mental Shortcut" hints, revealed in order.
 * Hint 1 names the pattern/identity; hint 2 applies it to the problem's numbers and stops
 * before the final result. Both are available before answering; hint 2 follows hint 1.
 */
export const mentalPulseHints: HintProvider<MathProblem> = {
  getHints(problem: MathProblem): readonly Hint[] {
    return [
      { label: 'Shortcut', text: problem.hints[0], unlockAfterAttempts: 0 },
      { label: 'Key steps', text: problem.hints[1], unlockAfterAttempts: 0 },
    ]
  },
}
