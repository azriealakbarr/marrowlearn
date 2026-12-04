import { Eye } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ScaffoldLevel } from '../scaffold'

interface ReadingLineProps {
  /** Romanization to show; may contain a blank slot (Cloze). */
  children: ReactNode
  level: ScaffoldLevel
  /** Romaji / Romanization / Pinyin. */
  systemName: string
  /** Emergency peek (reveals the Reading hint). Omitted when peeking is not possible. */
  onPeek?: () => void
  className?: string
}

const LEVEL_CLASS: Record<Exclude<ScaffoldLevel, 'hidden'>, string> = {
  full: 'opacity-100',
  faded: 'opacity-55',
  blurred: 'opacity-40 blur-[3px]',
}

/** Romanization line with Auto-Fade: full → faded → blurred → hidden (with a Peek button). */
export function ReadingLine({ children, level, systemName, onPeek, className = '' }: ReadingLineProps) {
  if (level === 'hidden') {
    return onPeek ? (
      <button
        type="button"
        onClick={onPeek}
        className={`flex h-11 items-center gap-2 rounded-xl border border-dashed border-white/15 px-4 text-sm text-slate-400 active:bg-white/5 ${className}`}
      >
        <Eye className="size-4" aria-hidden /> Peek {systemName}
      </button>
    ) : null
  }

  const text = (
    <span
      className={`transition-[opacity,filter] duration-500 ${LEVEL_CLASS[level]}`}
      aria-hidden={level === 'blurred'}
    >
      {children}
    </span>
  )

  if (level === 'full' || !onPeek) {
    return <p className={`text-lg font-medium text-(--accent-text) ${className}`}>{text}</p>
  }

  return (
    <button
      type="button"
      onClick={onPeek}
      aria-label={`Peek ${systemName}`}
      className={`min-h-11 rounded-xl px-3 text-lg font-medium text-(--accent-text) active:bg-white/5 ${className}`}
    >
      {text}
    </button>
  )
}
