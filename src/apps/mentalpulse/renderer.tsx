import { Check, Lightbulb, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { InteractionRendererProps } from '../../core/types'
import type { DemoProblem } from './data/demoProblems'
import { NumericKeypad, type KeypadKey } from './keypad'
import { MathText } from './MathText'

type Tone = 'idle' | 'wrong' | 'correct'

const MAX_INPUT = 12

const KEYBOARD_MAP: Record<string, KeypadKey> = {
  Backspace: 'backspace',
  Delete: 'clear',
  Escape: 'clear',
  Enter: 'submit',
  '.': '.',
  ',': '.',
  '/': '/',
  '-': '-',
  '%': '%',
}

const HINT_STYLES = ['bg-amber-400/10 text-amber-200', 'bg-sky-400/10 text-sky-200'] as const

/** Appends a key while rejecting sequences that can never be valid. */
function applyKey(input: string, key: KeypadKey): string {
  if (key === 'backspace') return input.slice(0, -1)
  if (key === 'clear') return ''
  if (key === 'submit' || input.length >= MAX_INPUT || input.endsWith('%')) return input
  if (key === '-') return input === '' ? '-' : input
  if (key === '%') return /\d$/.test(input) && !input.includes('/') ? input + '%' : input
  if (key === '/') return /\d$/.test(input) && !/[/.]/.test(input) ? input + '/' : input
  if (key === '.') {
    if (input.includes('/') || input.includes('.')) return input
    return /\d$/.test(input) ? input + '.' : input + '0.'
  }
  // Drop a redundant leading zero ("0" + "7" → "7", "3/0" + "4" → "3/4").
  if (/(^|[-/])0$/.test(input)) return input.slice(0, -1) + key
  return input + key
}

/** MentalPulse InteractionRenderer: problem display, answer slot, hint button and custom keypad. */
export function MentalPulseRenderer({
  item: problem,
  phase,
  result,
  latencyMs,
  hints,
  session,
  active,
  onSubmit,
  onRevealHint,
  onNext,
}: InteractionRendererProps<DemoProblem, string>) {
  const [input, setInput] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  /** True once the learner edits the answer after a result, which clears the red tone. */
  const [edited, setEdited] = useState(false)

  // Adjust local state when props change (React "derive state from props" pattern, no effect).
  const [shownProblem, setShownProblem] = useState(problem)
  if (problem !== shownProblem) {
    setShownProblem(problem)
    setInput('')
    setEdited(false)
  }
  const [seenResult, setSeenResult] = useState(result)
  if (result !== seenResult) {
    setSeenResult(result)
    setEdited(false)
    if (result && result.status !== 'correct') setShakeKey((k) => k + 1)
  }

  const solved = phase === 'feedback' && result?.status === 'correct'
  const tone: Tone = solved ? 'correct' : result && !edited ? 'wrong' : 'idle'

  function submit() {
    if (phase === 'feedback') {
      onNext()
      return
    }
    if (input !== '') onSubmit(input)
  }

  function handleKey(key: KeypadKey) {
    if (key === 'submit') {
      submit()
      return
    }
    if (phase === 'feedback') return
    setInput((prev) => applyKey(prev, key))
    setEdited(true)
  }

  // Physical keyboard support (desktop/tablet). Latest handler is kept in a ref.
  const handleKeyRef = useRef(handleKey)
  useEffect(() => {
    handleKeyRef.current = handleKey
  })
  useEffect(() => {
    if (!active) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = /^\d$/.test(e.key) ? (e.key as KeypadKey) : KEYBOARD_MAP[e.key]
      if (!key) return
      e.preventDefault()
      handleKeyRef.current(key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active])

  const answerTone =
    tone === 'correct'
      ? 'border-emerald-400/70 bg-emerald-500/10 text-emerald-200'
      : tone === 'wrong'
        ? 'border-rose-400/70 bg-rose-500/10 text-rose-200'
        : 'border-white/10 bg-white/5 text-white'

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Problem */}
      <section className="flex min-h-0 flex-1 flex-col rounded-3xl border border-white/10 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
          <span className="min-w-0 truncate rounded-full bg-(--accent-soft) px-2.5 py-1 text-(--accent-text)">
            T{problem.tier} · {problem.module}
          </span>
          <span
            className="flex shrink-0 items-center gap-1 tabular-nums"
            aria-label={`Problem ${session.position}${session.planned === null ? '' : ` of ${session.planned}`}, ${session.correct} solved`}
          >
            {session.position}
            {session.planned !== null && `/${session.planned}`} ·
            <Check className="size-3.5 text-emerald-400" aria-hidden /> {session.correct}
          </span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-slate-400">{problem.instruction}</p>
          <div className="text-4xl">
            <MathText tokens={problem.prompt} />
          </div>
        </div>

        <div aria-live="polite" className="space-y-2 overflow-y-auto text-sm">
          {solved && (
            <p className="flex items-center gap-2 font-semibold text-emerald-300">
              Correct!
              {latencyMs !== null && (
                <>
                  <span className="font-normal text-slate-400">·</span>
                  <Timer className="size-4" aria-hidden />
                  <span className="tabular-nums">{(latencyMs / 1000).toFixed(1)}s</span>
                </>
              )}
            </p>
          )}
          {tone === 'wrong' && result?.feedback && <p className="font-semibold text-rose-300">{result.feedback}</p>}
          {hints.revealed.map((hint, i) => (
            <p key={i} className={`rounded-2xl p-3 ${HINT_STYLES[Math.min(i, HINT_STYLES.length - 1)]}`}>
              {hint.label && <span className="font-semibold">{hint.label} · </span>}
              {hint.text}
            </p>
          ))}
        </div>
      </section>

      {/* Answer display (not an <input>, so no native keyboard) + hint */}
      <div className="flex items-stretch gap-2">
        <div
          key={shakeKey}
          role="textbox"
          aria-readonly="true"
          aria-label="Answer"
          className={`flex h-14 min-w-0 flex-1 items-center justify-end gap-1 rounded-2xl border-2 px-4 text-3xl font-semibold tabular-nums ${answerTone} ${shakeKey > 0 && tone === 'wrong' ? 'animate-shake' : ''}`}
        >
          <span className="truncate">{input === '' ? <span className="text-slate-500">?</span> : input.replace('-', '−')}</span>
          {!solved && <span className="h-8 w-0.5 animate-pulse bg-(--accent)" aria-hidden />}
          {problem.suffix && !input.endsWith('%') && <span className="text-slate-400">{problem.suffix}</span>}
        </div>
        {hints.total > 0 && (
          <button
            type="button"
            onClick={() => hints.canReveal && onRevealHint()}
            disabled={!hints.canReveal}
            aria-label={hints.revealed.length === 0 ? 'Show hint 1' : 'Show solution steps'}
            className="flex w-14 flex-col items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 disabled:opacity-35"
          >
            <Lightbulb className="size-5" aria-hidden />
            <span className="text-[11px] font-semibold">
              {Math.min(hints.revealed.length + 1, hints.total)}/{hints.total}
            </span>
          </button>
        )}
      </div>

      <NumericKeypad
        onKey={handleKey}
        submitLabel={phase === 'feedback' ? 'Next problem' : 'Check answer'}
        submitDisabled={phase !== 'feedback' && input === ''}
      />
    </div>
  )
}
