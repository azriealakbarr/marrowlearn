import { Delete } from 'lucide-react'
import type { InteractionPhase } from '../../../core/types'
import { normalizeStrict } from '../text'

interface ChipBuilderProps {
  /** Shuffled chip pool (answer chips + distractors). */
  pool: readonly string[]
  /** Indexes into `pool`, in the order the learner tapped them. */
  picked: readonly number[]
  onChange: (picked: number[]) => void
  phase: InteractionPhase
  /** Correct chips in order, for token-level feedback. */
  answerTokens: readonly string[]
  /** CJK chips are shown larger. */
  large?: boolean
}

/** One-handed tap-to-assemble answer builder with per-chip feedback after checking. */
export function ChipBuilder({ pool, picked, onChange, phase, answerTokens, large }: ChipBuilderProps) {
  const feedback = phase === 'feedback'
  const chipText = large ? 'text-xl' : 'text-base'

  function add(index: number) {
    if (feedback || picked.includes(index)) return
    navigator.vibrate?.(6)
    onChange([...picked, index])
  }

  function remove(position: number) {
    if (feedback) return
    onChange(picked.filter((_, i) => i !== position))
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Assembled answer */}
      <div
        className="flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-slate-900 p-2"
        aria-label="Your answer"
        aria-live="polite"
      >
        {picked.length === 0 && <span className="px-2 text-sm text-slate-500">Tap the chips below in order</span>}
        {picked.map((poolIndex, position) => {
          const token = pool[poolIndex]
          const right = normalizeStrict(token) === normalizeStrict(answerTokens[position] ?? '')
          const tone = feedback
            ? right
              ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/60'
              : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/60'
            : 'bg-(--accent-soft) text-(--accent-text)'
          return (
            <button
              key={`${poolIndex}-${position}`}
              type="button"
              disabled={feedback}
              onClick={() => remove(position)}
              aria-label={feedback ? `${token}, ${right ? 'correct' : 'wrong'}` : `Remove ${token}`}
              className={`min-h-11 animate-pop rounded-xl px-3 font-medium ${chipText} ${tone}`}
            >
              {token}
            </button>
          )
        })}
        {!feedback && picked.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            aria-label="Clear answer"
            className="ml-auto flex size-11 items-center justify-center rounded-xl text-slate-400 active:bg-white/10"
          >
            <Delete className="size-5" aria-hidden />
          </button>
        )}
      </div>

      {/* Pool */}
      {!feedback && (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Word chips">
          {pool.map((token, index) => {
            const used = picked.includes(index)
            return (
              <button
                key={`${token}-${index}`}
                type="button"
                disabled={used}
                onClick={() => add(index)}
                className={`min-h-12 min-w-12 rounded-xl border px-3 font-medium transition-opacity ${chipText} ${
                  used ? 'border-white/5 text-transparent' : 'border-white/15 bg-white/5 text-slate-100 active:bg-white/10'
                }`}
              >
                {token}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
