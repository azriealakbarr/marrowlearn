import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { AppScreenProps, HintState } from '../../core/types'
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
    return (
      <div className="flex h-full flex-col px-4 pb-4">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="text-5xl">🎉</p>
          <h2 className="text-2xl font-bold">Demo session complete</h2>
          <div className="grid w-full grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <div key={r.id} className={`rounded-2xl p-3 ${r.className}`}>
                <p className="text-2xl font-bold">{tally[r.id]}</p>
                <p className="text-xs">{r.label}</p>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--accent) text-lg font-semibold text-white active:scale-[0.98]"
        >
          <RotateCcw className="size-5" aria-hidden /> Restart
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-3">
      {/* Progress */}
      <div className="flex items-center gap-3 pt-1">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-(--accent) transition-all"
            style={{ width: `${(index / deck.length) * 100}%` }}
          />
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {index + 1}/{deck.length}
        </span>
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
