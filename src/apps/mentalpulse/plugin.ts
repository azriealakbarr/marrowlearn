import { Calculator } from 'lucide-react'
import { definePlugin } from '../../core/definePlugin'
import { mentalPulseHints } from './hints'
import { MentalPulseRenderer } from './renderer'
import { MentalPulseScreen } from './Screen'
import { mentalPulseSource } from './source'
import { mentalPulseValidator } from './validator'

export const mentalPulsePlugin = definePlugin({
  manifest: {
    appId: 'mentalpulse',
    name: 'MentalPulse',
    tagline: '6 modules · mental math',
    icon: Calculator,
    theme: {
      accent: '#10b981',
      accentSoft: 'rgb(16 185 129 / 0.16)',
      accentText: '#6ee7b7',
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
})
