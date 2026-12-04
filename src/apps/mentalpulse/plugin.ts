import { Calculator } from 'lucide-react'
import type { MarrowAppPlugin } from '../../core/types'
import { MentalPulseScreen } from './renderer'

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
