import type { AdaptiveModeSettings, ModeSettings } from '../../core/types'
import { BLITZ_DURATIONS_SEC } from './prefs'

/** Shared by `plugin.ts` and `Screen.tsx`, so the Screen never imports the plugin module. */
export const APP_ID = 'lingoblitz'

export const ADAPTIVE: AdaptiveModeSettings = { newPerSession: 10, reviewLimit: 80 }
export const PRACTICE_ITEMS = 20

/** Every item sets its own `targetLatencyMs`, so no scheduler override is needed. */
export const MODES: ModeSettings = {
  adaptive: ADAPTIVE,
  practice: { itemCount: PRACTICE_ITEMS },
  blitz: { durationsSec: BLITZ_DURATIONS_SEC },
}

export const POLYGLOT_NEW_PER_LANGUAGE = 3
export const POLYGLOT_MAX_NEW = 15
export const POLYGLOT_REVIEW_LIMIT = 60
