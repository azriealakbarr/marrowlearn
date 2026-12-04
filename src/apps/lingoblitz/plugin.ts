import { Languages } from 'lucide-react'
import { definePlugin } from '../../core/definePlugin'
import { LingoBlitzRenderer } from './renderer'
import { LingoBlitzScreen } from './Screen'
import { lingoBlitzSource } from './source'
import { lingoBlitzValidator } from './validator'

export const lingoBlitzPlugin = definePlugin({
  manifest: {
    appId: 'lingoblitz',
    name: 'LingoBlitz',
    tagline: '7 languages · flashcards',
    icon: Languages,
    theme: {
      accent: '#8b5cf6',
      accentSoft: 'rgb(139 92 246 / 0.16)',
      accentText: '#c4b5fd',
    },
  },
  modes: {
    adaptive: { newPerSession: 10, reviewLimit: 100 },
    practice: { itemCount: 20 },
    blitz: { durationsSec: [60, 120, 180] },
  },
  source: lingoBlitzSource,
  validator: lingoBlitzValidator,
  Renderer: LingoBlitzRenderer,
  // Reading a card, flipping it and rating it takes longer than a typed answer.
  scheduler: { targetLatencyMs: 15_000 },
  Screen: LingoBlitzScreen,
})
