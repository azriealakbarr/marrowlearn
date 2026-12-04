import { Languages } from 'lucide-react'
import { definePlugin } from '../../core/definePlugin'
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
    icon: Languages,
    theme: {
      accent: '#8b5cf6',
      accentSoft: 'rgb(139 92 246 / 0.16)',
      accentText: '#c4b5fd',
    },
  },
  modes: MODES,
  source: lingoBlitzSource,
  validator: lingoBlitzValidator,
  hints: lingoBlitzHints,
  Renderer: LingoBlitzRenderer,
  Screen: LingoBlitzScreen,
})
