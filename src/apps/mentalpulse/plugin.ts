import { Calculator } from 'lucide-react'
import type { MarrowAppPlugin } from '../../core/types'
import { mentalPulseHints } from './hints'
import { MathInteraction, MentalPulseScreen } from './renderer'
import { mentalPulseSource } from './source'
import { mentalPulseValidator } from './validator'

export const mentalPulsePlugin: MarrowAppPlugin = {
  manifest: {
    id: 'mentalpulse',
    name: 'MentalPulse',
    tagline: '6 modules · mental math',
    icon: Calculator,
    theme: {
      accent: '#10b981',
      accentSoft: 'rgb(16 185 129 / 0.16)',
      accentText: '#6ee7b7',
    },
  },
  Screen: MentalPulseScreen,
}

/** The PRD plugin roles, exposed for a future core session runner (see contract.ts). */
export const mentalPulseServices = {
  source: mentalPulseSource,
  validator: mentalPulseValidator,
  hints: mentalPulseHints,
  renderer: MathInteraction,
} as const
