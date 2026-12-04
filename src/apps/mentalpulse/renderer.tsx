import { Check, Lightbulb, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AppScreenProps } from '../../core/types'
import { DEMO_PROBLEMS } from './data/demoProblems'
import { NumericKeypad, type KeypadKey } from './keypad'
import { MathText } from './MathText'
import { checkAnswer } from './validator'

type Status = 'idle' | 'wrong' | 'invalid' | 'correct'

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

export function MentalPulseScreen({ active }: AppScreenProps) {
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0)
  const [attempted, setAttempted] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [shakeKey, setShakeKey] = useState(0)
  const [solved, setSolved] = useState(0)
  const startedAt = useRef(0)

  const problem = DEMO_PROBLEMS[index]

  useEffect(() => {
    startedAt.current = performance.now()
  }, [index])

  function nextProblem() {
    setIndex((i) => (i + 1) % DEMO_PROBLEMS.length)
    setInput('')
    setStatus('idle')
    setHintLevel(0)
    setAttempted(false)
  }

  function submit() {
    if (status === 'correct') {
      nextProblem()
      return
    }
    if (input === '') return
    const result = checkAnswer(input, problem.format, problem.answer)
    setAttempted(true)
    setStatus(result)
    if (result === 'correct') {
      setElapsedMs(performance.now() - startedAt.current)
      setSolved((s) => s + 1)
      setHintLevel(2)
      navigator.vibrate?.([10, 40, 10])
    } else {
      setShakeKey((k) => k + 1)
      navigator.vibrate?.(60)
    }
  }

  function handleKey(key: KeypadKey) {
    if (key === 'submit') {
      submit()
      return
    }
    if (status === 'correct') return
    setInput((prev) => applyKey(prev, key))
    if (status !== 'idle') setStatus('idle')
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

  const canRevealHint = hintLevel === 0 || (hintLevel === 1 && attempted)

  const answerTone =
    status === 'correct'
      ? 'border-emerald-400/70 bg-emerald-500/10 text-emerald-200'
      : status === 'wrong' || status === 'invalid'
        ? 'border-rose-400/70 bg-rose-500/10 text-rose-200'
        : 'border-white/10 bg-white/5 text-white'

  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-3">
      {/* Problem */}
      <section className="flex min-h-0 flex-1 flex-col rounded-3xl border border-white/10 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
          <span className="min-w-0 truncate rounded-full bg-(--accent-soft) px-2.5 py-1 text-(--accent-text)">
            T{problem.tier} · {problem.module}
          </span>
          <span
            className="flex shrink-0 items-center gap-1 tabular-nums"
            aria-label={`Problem ${index + 1} of ${DEMO_PROBLEMS.length}, ${solved} solved`}
          >
            {index + 1}/{DEMO_PROBLEMS.length} ·
            <Check className="size-3.5 text-emerald-400" aria-hidden /> {solved}
          </span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-slate-400">{problem.instruction}</p>
          <div className="text-4xl">
            <MathText tokens={problem.prompt} />
          </div>
        </div>

        <div aria-live="polite" className="space-y-2 overflow-y-auto text-sm">
          {status === 'correct' && (
            <p className="flex items-center gap-2 font-semibold text-emerald-300">
              Correct! <span className="font-normal text-slate-400">·</span>
              <Timer className="size-4" aria-hidden />
              <span className="tabular-nums">{(elapsedMs / 1000).toFixed(1)}s</span>
            </p>
          )}
          {status === 'wrong' && <p className="font-semibold text-rose-300">Not quite, try again.</p>}
          {status === 'invalid' && <p className="font-semibold text-rose-300">Invalid format (e.g. 12, 0.5, 3/4, 25%).</p>}
          {hintLevel >= 1 && (
            <p className="rounded-2xl bg-amber-400/10 p-3 text-amber-200">
              <span className="font-semibold">Hint 1 · </span>
              {problem.hints[0]}
            </p>
          )}
          {hintLevel >= 2 && (
            <p className="rounded-2xl bg-sky-400/10 p-3 text-sky-200">
              <span className="font-semibold">Steps · </span>
              {problem.hints[1]}
            </p>
          )}
        </div>
      </section>

      {/* Answer display (not an <input>, so no native keyboard) + hint */}
      <div className="flex items-stretch gap-2">
        <div
          key={shakeKey}
          role="textbox"
          aria-readonly="true"
          aria-label="Answer"
          className={`flex h-14 min-w-0 flex-1 items-center justify-end gap-1 rounded-2xl border-2 px-4 text-3xl font-semibold tabular-nums ${answerTone} ${shakeKey > 0 && status !== 'correct' && status !== 'idle' ? 'animate-shake' : ''}`}
        >
          <span className="truncate">{input === '' ? <span className="text-slate-500">?</span> : input.replace('-', '−')}</span>
          {status !== 'correct' && <span className="h-8 w-0.5 animate-pulse bg-(--accent)" aria-hidden />}
          {problem.suffix && !input.endsWith('%') && <span className="text-slate-400">{problem.suffix}</span>}
        </div>
        <button
          type="button"
          onClick={() => canRevealHint && setHintLevel((h) => (h === 0 ? 1 : 2))}
          disabled={!canRevealHint}
          aria-label={hintLevel === 0 ? 'Show hint 1' : 'Show solution steps'}
          className="flex w-14 flex-col items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 disabled:opacity-35"
        >
          <Lightbulb className="size-5" aria-hidden />
          <span className="text-[11px] font-semibold">{Math.min(hintLevel + 1, 2)}/2</span>
        </button>
      </div>

      <NumericKeypad
        onKey={handleKey}
        submitLabel={status === 'correct' ? 'Next problem' : 'Check answer'}
        submitDisabled={status !== 'correct' && input === ''}
      />
    </div>
  )
}
