import type { CardProgress, StaticDrillSource, TopicInfo } from '../../core/types'
import { LANGUAGE_CODES, LANGUAGES, PACKS } from './data/languages'
import type { LanguageCode, PackId } from './data/types'
import { ITEMS_BY_LANGUAGE, MODALITIES, topicId, type LingoItem, type Modality } from './items'

export interface LingoFilter {
  languages: readonly LanguageCode[]
  packs: readonly PackId[]
  modalities: readonly Modality[]
  /**
   * Known progress. When given, each language's unseen cards move ahead of its seen ones (order kept
   * otherwise), so the interleave hands new-card slots to every language even if one was partly studied.
   */
  progress?: Readonly<Record<string, CardProgress>>
}

function freshFirst(items: readonly LingoItem[], progress: Readonly<Record<string, CardProgress>>): LingoItem[] {
  const isFresh = (i: LingoItem) => (progress[i.id]?.state ?? 'new') === 'new'
  return [...items.filter(isFresh), ...items.filter((i) => !isFresh(i))]
}

/** Merges lists by taking one element from each in turn: [a1, b1, c1, a2, b2, …]. */
export function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const out: T[] = []
  const longest = Math.max(0, ...lists.map((l) => l.length))
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (i < list.length) out.push(list[i])
  }
  return out
}

function topicsFor(languages: readonly LanguageCode[], packs: readonly PackId[], items: readonly LingoItem[]): TopicInfo[] {
  return languages.flatMap((lang) =>
    PACKS.filter((p) => packs.includes(p.id)).map((pack) => {
      const id = topicId(lang, pack.id)
      const tiers = [...new Set(items.filter((i) => i.topic === id).map((i) => i.tier))].sort((a, b) => a - b)
      return { id, label: `${LANGUAGES[lang].label} · ${pack.label}`, tiers }
    }),
  )
}

/**
 * Static DrillSource restricted to some languages, packs and modalities.
 * With several languages the per-language lists are interleaved, so the core adaptive queue
 * (which takes new cards in source order) introduces new cards from every language in turn.
 */
export function createLingoSource(filter: LingoFilter): StaticDrillSource<LingoItem> {
  const languages = LANGUAGE_CODES.filter((l) => filter.languages.includes(l))
  const perLanguage = languages.map((lang) => {
    const list = ITEMS_BY_LANGUAGE[lang].filter(
      (i) => filter.packs.includes(i.pack) && filter.modalities.includes(i.modality),
    )
    return filter.progress ? freshFirst(list, filter.progress) : list
  })
  const items = interleave(perLanguage)
  const topics = topicsFor(languages, filter.packs, items).filter((t) => t.tiers.length > 0)
  return { kind: 'static', topics, getItems: () => items }
}

/** The plugin's full catalogue: 7 languages × 4 packs × 4 modalities. */
export const lingoBlitzSource: StaticDrillSource<LingoItem> = createLingoSource({
  languages: LANGUAGE_CODES,
  packs: PACKS.map((p) => p.id),
  modalities: MODALITIES,
})
