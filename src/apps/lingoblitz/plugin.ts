import { definePlugin } from '../../core/definePlugin'
import { LingoBlitzEmblem, LingoBlitzWordmark } from './components/Brand'
import { APP_ID, MODES } from './config'
import { lingoBlitzHints } from './hints'
import { LingoBlitzRenderer } from './renderer'
import { LingoBlitzScreen } from './Screen'
import { lingoBlitzSource } from './source'
import { lingoBlitzValidator } from './validator'

export const lingoBlitzPlugin = definePlugin({
  manifest: {
    appId: APP_ID,
    name: 'LingoBlitz',
    tagline: '7 languages · 4 drills',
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
  modes: MODES,
  source: lingoBlitzSource,
  validator: lingoBlitzValidator,
  hints: lingoBlitzHints,
  Renderer: LingoBlitzRenderer,
  // Every item sets its own `targetLatencyMs`, so no scheduler override is needed.
  Screen: LingoBlitzScreen,
})
