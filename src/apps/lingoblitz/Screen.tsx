import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { AppScreenProps, HintState } from '../../core/types'
import { LingoBlitzEmblem } from './components/Brand'
import { LanguageFlag } from './components/LanguageFlag'
import { languageCodeOf } from './languages'
import { RATINGS, type Rating } from './ratings'
import { LingoBlitzRenderer } from './renderer'
import { lingoBlitzSource } from './source'

const EMPTY_TALLY: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 }
const NO_HINTS: HintState = { revealed: [], total: 0, canReveal: false }
const noop = () => {}

/**
 * Prototype driver: walks the demo deck once through the InteractionRenderer.
 * Moving this onto `useSession` + storage is part of the LingoBlitz spec.
 */
export function LingoBlitzScreen({ active }: AppScreenProps) {
  const deck = lingoBlitzSource.getItems()
  const [index, setIndex] = useState(0)
  const [tally, setTally] = useState(EMPTY_TALLY)

  const card = deck[index]

  function rateCard(rating: Rating) {
    setTally((t) => ({ ...t, [rating]: t[rating] + 1 }))
    setIndex((i) => i + 1)
  }

  function restart() {
    setIndex(0)
    setTally(EMPTY_TALLY)
  }

  if (!card) {
    const languages = [...new Set(deck.map((c) => languageCodeOf(c.locale)))]
    return (
      <div className="flex h-full flex-col bg-lb-canvas px-4 pb-4">
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <LingoBlitzEmblem className="size-16 text-lb-cyan drop-shadow-[0_0_18px_rgba(0,229,255,0.45)]" />
          <h2 className="text-2xl font-black text-lb-text italic">Demo session complete</h2>
          <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Languages practiced">
            {languages.map((code) => (
              <LanguageFlag key={code} code={code} size={36} showCode />
            ))}
          </div>
          <div className="grid w-full grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <div key={r.id} className={`rounded-2xl border p-3 ${r.className}`}>
                <p className="text-2xl font-black tabular-nums">{tally[r.id]}</p>
                <p className="text-xs font-semibold">{r.label}</p>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-lb-cyan text-lg font-bold text-lb-ink shadow-[0_0_20px_rgba(0,229,255,0.25)] active:scale-[0.98]"
        >
          <RotateCcw className="size-5" aria-hidden /> Restart
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-2 bg-lb-canvas px-4 pb-3">
      {/* Session header: glowing progress bar + counter + restart */}
      <div className="-mx-4">
        <div
          className="h-1 bg-lb-surface-2"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={deck.length}
          aria-valuenow={index}
        >
          <div
            className="h-full rounded-r-full bg-lb-cyan shadow-[0_0_10px_rgba(0,229,255,0.8)] transition-all duration-300"
            style={{ width: `${(index / deck.length) * 100}%` }}
          />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-lb-muted tabular-nums">
          Card <span className="text-lb-text">{index + 1}</span> / {deck.length}
        </span>
        <button
          type="button"
          onClick={restart}
          aria-label="Restart session"
          className="-mr-2 flex size-11 items-center justify-center rounded-full text-lb-muted hover:text-lb-text active:bg-white/5"
        >
          <RotateCcw className="size-4.5" aria-hidden />
        </button>
      </div>

      <LingoBlitzRenderer
        item={card}
        phase="answering"
        result={null}
        attempts={0}
        latencyMs={null}
        hints={NO_HINTS}
        session={{
          position: index + 1,
          planned: deck.length,
          correct: index - tally.again,
          combo: 0,
          score: 0,
          remainingMs: null,
        }}
        active={active}
        onSubmit={rateCard}
        onRevealHint={noop}
        onNext={noop}
      />
    </div>
  )
}
