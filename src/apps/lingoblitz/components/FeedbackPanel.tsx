import { CircleCheck, CircleX, Lightbulb } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ValidationResult } from '../../../core/types'
import { LANGUAGES } from '../data/languages'
import type { LingoItem } from '../items'
import { AudioControls } from './AudioControls'
import { HintDrawer } from './HintDrawer'
import { LanguageFlag } from './LanguageFlag'

interface FeedbackPanelProps {
  item: LingoItem
  result: ValidationResult | null
  /** What the learner answered, when it was wrong. */
  given: string | null
  latencyMs: number | null
  active: boolean
}

/**
 * After-answer view: result banner, the revealed card (term, reading, meaning, example), the audio orb,
 * and the grammar / nuance note in a bottom-sheet drawer.
 */
export function FeedbackPanel({ item, result, given, latencyMs, active }: FeedbackPanelProps) {
  const { entry, lang } = item
  const info = LANGUAGES[lang]
  const ok = result?.status === 'correct'
  const perfect = ok && (result?.accuracy ?? 0) >= 1
  const [noteOpen, setNoteOpen] = useState(false)
  const closeNote = useCallback(() => setNoteOpen(false), [])

  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        className={`flex items-start gap-2 rounded-2xl border p-3 ${
          ok ? 'border-lb-emerald/60 bg-lb-emerald/10 text-lb-emerald' : 'border-lb-coral/60 bg-lb-coral/10 text-lb-coral'
        }`}
      >
        {ok ? <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden /> : <CircleX className="mt-0.5 size-5 shrink-0" aria-hidden />}
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-bold">
            {ok ? (perfect ? 'Correct!' : 'Accepted') : given ? 'Not quite' : 'Skipped'}
            {latencyMs !== null && <span className="ml-2 font-medium opacity-75 tabular-nums">{(latencyMs / 1000).toFixed(1)} s</span>}
          </p>
          {!ok && given && (
            <p className="text-lb-text/80">
              You answered: <span className="font-semibold">{given}</span>
            </p>
          )}
          {!ok && result?.correction && (
            <p className="text-lb-text">
              Answer: <span className="font-bold">{result.correction}</span>
            </p>
          )}
          {result?.feedback && <p className="text-lb-text/90">{result.feedback}</p>}
        </div>
      </div>

      {/* Revealed card */}
      <div className="flex flex-col gap-3 rounded-3xl border border-lb-cyan/35 bg-linear-to-b from-lb-surface-2 to-lb-surface p-4 shadow-[0_0_24px_rgba(0,229,255,0.12)]">
        <div className="text-center">
          <p className="text-3xl font-bold break-words text-lb-text" lang={info.locale}>
            {entry.term}
          </p>
          {entry.reading && <p className="mt-1 text-lg font-semibold tracking-wide text-lb-cyan">{entry.reading}</p>}
          <p className="mt-1 text-xl font-bold text-lb-text">{entry.meaning}</p>
        </div>
        <div className="rounded-2xl border border-lb-border bg-lb-canvas/50 p-3">
          <p className="text-base text-lb-text" lang={info.locale}>
            {entry.example}
          </p>
          {entry.exampleReading && <p className="text-sm text-lb-cyan">{entry.exampleReading}</p>}
          <p className="text-sm text-lb-muted">{entry.exampleMeaning}</p>
        </div>
      </div>

      <AudioControls
        text={entry.term}
        locale={info.locale}
        languageLabel={info.label}
        active={active}
        start={
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            aria-label="Grammar and nuance note"
            aria-haspopup="dialog"
            className="flex size-12 items-center justify-center rounded-full border border-lb-border bg-lb-surface-2 text-lb-yellow active:scale-95"
          >
            <Lightbulb className="size-5" aria-hidden />
          </button>
        }
      />

      <HintDrawer
        open={noteOpen && active}
        onClose={closeNote}
        title={
          <span className="flex items-center gap-2">
            <LanguageFlag code={lang} size={22} decorative />
            Grammar &amp; nuance
          </span>
        }
      >
        <p className="text-xs font-semibold tracking-wide text-lb-muted uppercase">
          {info.label} · <span lang={info.locale}>{entry.term}</span>
        </p>
        <p className="mt-2 flex gap-2 rounded-2xl border border-lb-border bg-lb-surface-2 p-3 text-base leading-relaxed text-lb-text">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-lb-yellow" aria-hidden />
          <span>{entry.note}</span>
        </p>
      </HintDrawer>
    </div>
  )
}
