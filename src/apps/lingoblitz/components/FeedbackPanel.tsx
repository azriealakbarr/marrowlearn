import { CircleCheck, CircleX, Lightbulb } from 'lucide-react'
import type { ValidationResult } from '../../../core/types'
import { LANGUAGES } from '../data/languages'
import type { LingoItem } from '../items'
import { AudioControls } from './AudioControls'

interface FeedbackPanelProps {
  item: LingoItem
  result: ValidationResult | null
  /** What the learner answered, when it was wrong. */
  given: string | null
  latencyMs: number | null
  active: boolean
}

/** After-answer view: result, correction, the full entry with reading, audio, example and grammar note. */
export function FeedbackPanel({ item, result, given, latencyMs, active }: FeedbackPanelProps) {
  const { entry, lang } = item
  const info = LANGUAGES[lang]
  const ok = result?.status === 'correct'
  const perfect = ok && (result?.accuracy ?? 0) >= 1

  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        className={`flex items-start gap-2 rounded-2xl p-3 ${
          ok ? 'bg-emerald-500/15 text-emerald-200' : 'bg-rose-500/15 text-rose-200'
        }`}
      >
        {ok ? <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden /> : <CircleX className="mt-0.5 size-5 shrink-0" aria-hidden />}
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">
            {ok ? (perfect ? 'Correct!' : 'Accepted') : given ? 'Not quite' : 'Skipped'}
            {latencyMs !== null && <span className="ml-2 font-normal opacity-70">{(latencyMs / 1000).toFixed(1)} s</span>}
          </p>
          {!ok && given && (
            <p className="opacity-80">
              You answered: <span className="font-medium">{given}</span>
            </p>
          )}
          {!ok && result?.correction && (
            <p>
              Answer: <span className="font-semibold">{result.correction}</span>
            </p>
          )}
          {result?.feedback && <p className="opacity-90">{result.feedback}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900 p-4">
        <div className="text-center">
          <p className="text-3xl font-bold break-words text-white">{entry.term}</p>
          {entry.reading && <p className="mt-1 text-lg font-medium text-(--accent-text)">{entry.reading}</p>}
          <p className="mt-1 text-base text-slate-300">{entry.meaning}</p>
        </div>
        <AudioControls text={entry.term} locale={info.locale} languageLabel={info.label} active={active} />
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-base text-slate-100">{entry.example}</p>
          {entry.exampleReading && <p className="text-sm text-(--accent-text)">{entry.exampleReading}</p>}
          <p className="text-sm text-slate-400">{entry.exampleMeaning}</p>
        </div>
        <p className="flex gap-2 rounded-xl bg-(--accent-soft) p-3 text-sm text-(--accent-text)">
          <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{entry.note}</span>
        </p>
      </div>
    </div>
  )
}
