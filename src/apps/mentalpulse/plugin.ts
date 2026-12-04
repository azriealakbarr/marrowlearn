import { definePlugin } from '../../core/definePlugin'
import type { AppManifest } from '../../core/types/plugin'
import { MentalPulseEmblem, MentalPulseWordmark } from './brand'
import { mentalPulseHints } from './hints'
import { MentalPulseRenderer } from './renderer'
import { MentalPulseScreen } from './Screen'
import { mentalPulseSource } from './source'
import { mentalPulseValidator } from './validator'

const manifest: AppManifest = {
  appId: 'mentalpulse',
  name: 'MentalPulse',
  tagline: '6 modules · mental math',
  icon: MentalPulseEmblem,
  wordmark: MentalPulseWordmark,
  // Cyber HUD theme. Hub chrome renders white text on `accent`, so it uses Pulse Purple
  // (readable); Neon Blue is the in-app primary (see the mp-* tokens in index.css).
  theme: {
    accent: '#6C5DD3',
    accentSoft: 'rgb(0 229 255 / 0.14)',
    accentText: '#00E5FF',
  },
}

export const mentalPulsePlugin = definePlugin({
  manifest,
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
})
