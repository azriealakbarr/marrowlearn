import { createContext, useContext } from 'react'
import type { CardProgress } from '../../core/types'
import type { LanguageCode } from './data/types'
import type { RomanizationMode } from './scaffold'
import type { SpeechRate } from './speech'

/**
 * Extra session context for the renderer. The core `InteractionRendererProps` carry the item only,
 * so the Screen passes card progress (for Auto-Fade) and session options through React context.
 */
export interface LingoContextValue {
  progressOf: (cardId: string) => CardProgress | undefined
  romanization: RomanizationMode
  /** True in a Polyglot Mix session. */
  polyglot: boolean
  /** Language of the previous item when it differs from the current one. */
  switchedFrom: LanguageCode | null
  /** Last audio speed the learner chose; Listening auto-play uses it. */
  speechRate: SpeechRate
  setSpeechRate: (rate: SpeechRate) => void
}

export const DEFAULT_LINGO_CONTEXT: LingoContextValue = {
  progressOf: () => undefined,
  romanization: 'auto',
  polyglot: false,
  switchedFrom: null,
  speechRate: 1,
  setSpeechRate: () => {},
}

export const LingoContext = createContext<LingoContextValue>(DEFAULT_LINGO_CONTEXT)

export function useLingoContext(): LingoContextValue {
  return useContext(LingoContext)
}
