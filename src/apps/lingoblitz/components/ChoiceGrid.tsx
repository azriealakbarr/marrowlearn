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
        let tone = 'bg-white/5 text-slate-100 active:bg-white/10'
        if (feedback && isAnswer) tone = 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/60'
        else if (feedback && isPicked) tone = 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/60'
        else if (feedback) tone = 'bg-white/5 text-slate-500'
        else if (isPicked) tone = 'bg-(--accent-soft) text-(--accent-text) ring-1 ring-(--accent)'
        return (
          <button
            key={option}
            type="button"
            disabled={feedback}
            onClick={() => onPick(option)}
            className={`relative flex min-h-14 items-center justify-center rounded-2xl px-3 py-2 text-center font-medium leading-snug break-words transition-colors ${
              large ? 'text-xl' : 'text-sm'
            } ${tone}`}
          >
            <span className="absolute top-1.5 left-2 text-[10px] text-slate-500" aria-hidden>
              {i + 1}
            </span>
            {option}
          </button>
        )
      })}
    </div>
  )
}
