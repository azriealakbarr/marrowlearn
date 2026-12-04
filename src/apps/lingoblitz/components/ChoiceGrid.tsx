import type { InteractionPhase } from '../../../core/types'

interface ChoiceGridProps {
  options: readonly string[]
  answer: string
  /** Option the learner picked (answering: selected; feedback: submitted). */
  picked: string | null
  phase: InteractionPhase
  onPick: (option: string) => void
  /** Script-heavy options (Cloze chips in JA/KO/ZH) get a larger font. */
  large?: boolean
  label: string
}

/** 2×2 grid of tap targets with keyboard numbers 1–4; marks right/wrong in feedback. */
export function ChoiceGrid({ options, answer, picked, phase, onPick, large, label }: ChoiceGridProps) {
  const feedback = phase === 'feedback'
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label={label}>
      {options.map((option, i) => {
        const isAnswer = option === answer
        const isPicked = option === picked
        let tone = 'border-lb-border bg-lb-surface-2 text-lb-text active:border-lb-cyan/60 active:bg-lb-cyan/10'
        if (feedback && isAnswer) tone = 'border-lb-emerald bg-lb-emerald/15 text-lb-emerald'
        else if (feedback && isPicked) tone = 'border-lb-coral bg-lb-coral/15 text-lb-coral'
        else if (feedback) tone = 'border-lb-border/60 bg-lb-surface text-lb-muted/70'
        else if (isPicked) tone = 'border-lb-cyan bg-lb-cyan/10 text-lb-cyan shadow-[0_0_14px_rgba(0,229,255,0.25)]'
        return (
          <button
            key={option}
            type="button"
            disabled={feedback}
            onClick={() => onPick(option)}
            className={`relative flex min-h-14 items-center justify-center rounded-2xl border px-3 py-2 text-center leading-snug font-semibold break-words transition-colors active:scale-[0.98] ${
              large ? 'text-xl' : 'text-sm'
            } ${tone}`}
          >
            <span className="absolute top-1.5 left-2 font-mono text-[10px] text-lb-muted/70" aria-hidden>
              {i + 1}
            </span>
            {option}
          </button>
        )
      })}
    </div>
  )
}
