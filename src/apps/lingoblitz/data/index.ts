import { DE_DECK } from './de'
import { EN_DECK } from './en'
import { ES_DECK } from './es'
import { FR_DECK } from './fr'
import { JA_DECK } from './ja'
import { KO_DECK } from './ko'
import type { Decks } from './types'
import { ZH_DECK } from './zh'

/** All curated decks. JA/KO/ZH are typed `ScriptEntry`, so the romanization layer is mandatory. */
export const DECKS: Decks = {
  en: EN_DECK,
  es: ES_DECK,
  fr: FR_DECK,
  de: DE_DECK,
  ja: JA_DECK,
  ko: KO_DECK,
  zh: ZH_DECK,
}
