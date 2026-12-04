import { Calculator } from 'lucide-react'
import type { MarrowAppPlugin } from '../../core/types'
import { mentalPulseHints } from './hints'
import { MathInteraction, MentalPulseScreen } from './renderer'
import { mentalPulseSource } from './source'
import { mentalPulseValidator } from './validator'

export const mentalPulsePlugin = definePlugin({
  manifest: {
    appId: 'mentalpulse',
    name: 'MentalPulse',
    tagline: '6 modules · mental math',
    icon: Calculator,
    // Cyber HUD theme. Hub chrome renders white text on `accent`, so it uses Pulse Purple
    // (readable); Neon Blue is the in-app primary (see the mp-* tokens in index.css).
    theme: {
      accent: '#6C5DD3',
      accentSoft: 'rgb(0 229 255 / 0.14)',
      accentText: '#00E5FF',
    },
  },
  modes: {
    adaptive: { newPerSession: 6, reviewLimit: 60, maxAttempts: 3 },
    practice: { itemCount: 15, maxAttempts: 3 },
    blitz: { durationsSec: [60, 120, 180] },
  },
  source: mentalPulseSource,
  validator: mentalPulseValidator,
  hints: mentalPulseHints,
  Renderer: MentalPulseRenderer,
  scheduler: { targetLatencyMs: 10_000 },
  Screen: MentalPulseScreen,
}

/** The PRD plugin roles, exposed for a future core session runner (see contract.ts). */
export const mentalPulseServices = {
  source: mentalPulseSource,
  validator: mentalPulseValidator,
  hints: mentalPulseHints,
  renderer: MathInteraction,
} as const
