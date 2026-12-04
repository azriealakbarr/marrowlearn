import { Shuffle } from 'lucide-react'
import { LANGUAGES } from '../data/languages'
import type { LanguageCode } from '../data/types'
import { LanguageFlag } from './LanguageFlag'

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
        className={`flex items-center gap-1.5 rounded-full border font-semibold ${
          prominent
            ? 'border-lb-cyan/60 bg-lb-cyan/10 py-0.5 pr-3 pl-0.5 text-sm text-lb-text shadow-[0_0_12px_rgba(0,229,255,0.2)]'
            : 'border-lb-border bg-lb-surface-2 py-0.5 pr-2.5 pl-0.5 text-xs text-lb-text'
        }`}
      >
        <LanguageFlag code={lang} size={prominent ? 24 : 20} decorative />
        <span className="tracking-wide">{lang.toUpperCase()}</span>
        <span className={prominent ? 'text-lb-muted' : 'sr-only'}>· {info.label}</span>
      </span>
      {switchedFrom && (
        <span
          key={`${switchedFrom}-${lang}`}
          className="flex animate-pop items-center gap-1 rounded-full border border-lb-yellow/40 bg-lb-yellow/10 py-0.5 pr-2 pl-1.5 text-[11px] font-semibold text-lb-yellow"
        >
          <Shuffle className="size-3" aria-hidden />
          <span>Switched from</span>
          <LanguageFlag code={switchedFrom} size={14} decorative />
          <span>{switchedFrom.toUpperCase()}</span>
        </span>
      )}
    </div>
  )
}
