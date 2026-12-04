import type { Hint, HintProvider } from '../../core/types'
import { isCjk } from './data/languages'
import type { LingoItem } from './items'

/** Label of the romanization hint; the renderer uses it to know the learner peeked. */
export const READING_HINT = 'Reading'

function startsWith(item: LingoItem): string {
  const [first, ...rest] = item.answerTokens
  if (rest.length > 0) return `“${first}” (${item.answerTokens.length} chips)`
  const visible = first.slice(0, Math.max(1, Math.ceil(first.length / 3)))
  return `“${visible}…”`
}

function hintFor(item: LingoItem): Hint {
  const { entry, lang } = item
  const cjk = isCjk(lang)
  switch (item.modality) {
    case 'recognition':
      return cjk
        ? { label: READING_HINT, text: entry.reading ?? '', unlockAfterAttempts: 0 }
        : { label: 'Example', text: entry.example, unlockAfterAttempts: 0 }
    case 'listening':
      return {
        label: 'Transcript',
        text: entry.reading ? `${entry.term} · ${entry.reading}` : entry.term,
        unlockAfterAttempts: 0,
      }
    case 'cloze':
      return cjk
        ? { label: READING_HINT, text: entry.exampleReading ?? '', unlockAfterAttempts: 0 }
        : { label: 'Grammar', text: entry.note, unlockAfterAttempts: 0 }
    case 'recall':
      return cjk
        ? { label: READING_HINT, text: entry.reading ?? '', unlockAfterAttempts: 0 }
        : { label: 'Starts with', text: startsWith(item), unlockAfterAttempts: 0 }
  }
}

/**
 * One hint per item, available before answering. For CJK Recognition and Cloze it is the
 * emergency Peek at the faded romanization; revealing it counts as hint usage in SM-2+.
 */
export const lingoBlitzHints: HintProvider<LingoItem> = {
  getHints: (item) => [hintFor(item)],
}
