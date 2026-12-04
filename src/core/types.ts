import type { ComponentType } from 'react'

/**
 * Prototype subset of the MarrowLearn plugin contract.
 * DrillSource, AnswerValidator, HintProvider and InteractionRenderer
 * are added in the Template stage; the Hub only needs these fields today.
 */

export interface AppTheme {
  /** Solid accent color (buttons, active tab). */
  accent: string
  /** Translucent accent for backgrounds. */
  accentSoft: string
  /** Readable accent tint for text on dark backgrounds. */
  accentText: string
}

export interface AppManifest {
  id: string
  name: string
  tagline: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  theme: AppTheme
}

export interface AppScreenProps {
  /** False while the app stays mounted in the background of the Hub. */
  active: boolean
}

export interface MarrowAppPlugin {
  manifest: AppManifest
  Screen: ComponentType<AppScreenProps>
}
