import { Shuffle } from 'lucide-react'
import { LANGUAGES } from '../data/languages'
import type { LanguageCode } from '../data/types'

interface LanguageBadgeProps {
  lang: LanguageCode
  /** Previous item's language in a Polyglot Mix, when it was different. */
  switchedFrom?: LanguageCode | null
  /** Larger badge for Polyglot Mix, where the language changes between items. */
  prominent?: boolean
}

/** Flag + code + name of an item's language, plus the Polyglot Mix switch cue. */
export function LanguageBadge({ lang, switchedFrom, prominent }: LanguageBadgeProps) {
  const info = LANGUAGES[lang]
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span
        className={`flex items-center gap-1.5 rounded-full font-semibold ${
          prominent ? 'bg-(--accent) px-3 py-1 text-sm text-white' : 'bg-white/5 px-2.5 py-1 text-xs text-slate-300'
        }`}
      >
        <span aria-hidden>{info.flag}</span>
        <span className="tracking-wide">{lang.toUpperCase()}</span>
        <span className={prominent ? '' : 'sr-only'}>· {info.label}</span>
      </span>
      {switchedFrom && (
        <span
          key={`${switchedFrom}-${lang}`}
          className="flex animate-pop items-center gap-1 rounded-full bg-amber-400/15 px-2 py-1 text-[11px] font-medium text-amber-300"
        >
          <Shuffle className="size-3" aria-hidden />
          <span>
            Switched from <span aria-hidden>{LANGUAGES[switchedFrom].flag}</span> {switchedFrom.toUpperCase()}
          </span>
        </span>
      )}
    </div>
  )
}
