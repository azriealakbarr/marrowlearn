import { definePlugin } from '../../core/definePlugin'
import { LingoBlitzEmblem, LingoBlitzWordmark } from './components/Brand'
import { LingoBlitzRenderer } from './renderer'
import { LingoBlitzScreen } from './Screen'
import { lingoBlitzSource } from './source'
import { lingoBlitzValidator } from './validator'

export const lingoBlitzPlugin = definePlugin({
  manifest: {
    appId: 'lingoblitz',
    name: 'LingoBlitz',
    tagline: '7 languages · flashcards',
    icon: LingoBlitzEmblem,
    wordmark: LingoBlitzWordmark,
    // Keep in sync with the palette in ./theme.css.
    theme: {
      accent: '#00E5FF',
      accentSoft: 'rgb(0 229 255 / 0.14)',
      accentText: '#00E5FF',
      onAccent: '#0F172A',
      canvas: '#121820',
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
