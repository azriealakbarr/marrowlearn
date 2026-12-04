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
        className="flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border border-lb-cyan/35 bg-lb-canvas/60 p-2 shadow-[inset_0_0_12px_rgba(0,229,255,0.08)]"
        aria-label="Your answer"
        aria-live="polite"
      >
        {picked.length === 0 && <span className="px-2 text-sm text-lb-muted">Tap the chips below in order</span>}
        {picked.map((poolIndex, position) => {
          const token = pool[poolIndex]
          const right = normalizeStrict(token) === normalizeStrict(answerTokens[position] ?? '')
          const tone = feedback
            ? right
              ? 'border-lb-emerald bg-lb-emerald/15 text-lb-emerald'
              : 'border-lb-coral bg-lb-coral/15 text-lb-coral'
            : 'border-lb-cyan/60 bg-lb-cyan/10 text-lb-cyan'
          return (
            <button
              key={`${poolIndex}-${position}`}
              type="button"
              disabled={feedback}
              onClick={() => remove(position)}
              aria-label={feedback ? `${token}, ${right ? 'correct' : 'wrong'}` : `Remove ${token}`}
              className={`min-h-11 animate-pop rounded-xl border px-3 font-semibold ${chipText} ${tone}`}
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
            className="ml-auto flex size-11 items-center justify-center rounded-full text-lb-muted hover:text-lb-text active:bg-white/5"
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
                className={`min-h-12 min-w-12 rounded-xl border px-3 font-semibold transition-opacity ${chipText} ${
                  used
                    ? 'border-lb-border/40 text-transparent'
                    : 'border-lb-border bg-lb-surface-2 text-lb-text active:border-lb-cyan/60 active:bg-lb-cyan/10'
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
