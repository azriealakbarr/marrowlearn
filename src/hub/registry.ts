import { lingoBlitzPlugin } from '../apps/lingoblitz/plugin'
import { mentalPulsePlugin } from '../apps/mentalpulse/plugin'
import type { MarrowAppPlugin } from '../core/types'

/** Every derived app is registered here. Add a 3rd app by appending its plugin. */
export const APP_REGISTRY: readonly MarrowAppPlugin[] = [lingoBlitzPlugin, mentalPulsePlugin]
