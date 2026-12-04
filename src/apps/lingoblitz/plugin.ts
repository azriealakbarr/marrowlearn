import { Languages } from 'lucide-react'
import type { MarrowAppPlugin } from '../../core/types'
import { LingoBlitzScreen } from './renderer'

export const lingoBlitzPlugin: MarrowAppPlugin = {
  manifest: {
    id: 'lingoblitz',
    name: 'LingoBlitz',
    tagline: '7 languages · flashcards',
    icon: Languages,
    theme: {
      accent: '#8b5cf6',
      accentSoft: 'rgb(139 92 246 / 0.16)',
      accentText: '#c4b5fd',
    },
  },
  Screen: LingoBlitzScreen,
}
