import { Check, ChevronDown, Eye, Lightbulb, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppScreenProps } from '../../core/types'
import type { InteractionProps, ValidationStatus } from './contract'
import { MODULES, getModule } from './generators'
import { mentalPulseHints } from './hints'
import { applyKey, displayInput, keyFromKeyboard, type KeypadKey } from './input'
import { Keypad } from './keypad'
import { MathText } from './MathText'
import { isModuleId, isTier, mentalPulseSource } from './source'
import { TIERS, type MathProblem, type MathToken, type ModuleId, type Tier } from './types'
import { mentalPulseValidator } from './validator'

/**
 * InteractionRenderer for MentalPulse: the context-aware keypad plus physical-keyboard input.
 * The keypad mode (numeric / algebraic) comes from the problem itself.
 */
export function MathInteraction({ item, active, input, onInputChange, onSubmit, submitLabel, submitDisabled, locked }: InteractionProps<MathProblem>) {
  function handleKey(key: KeypadKey) {
    if (key === 'submit') {
      if (!submitDisabled) onSubmit()
      return
    }
    if (locked) return
    onInputChange(applyKey(input, key, item.keypad))
  }

  // Physical keyboard support (desktop/tablet). The latest handler is kept in a ref.
  const handleKeyRef = useRef(handleKey)
  useEffect(() => {
    handleKeyRef.current = handleKey
  })
  useEffect(() => {
    if (!active) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = keyFromKeyboard(e.key, item.keypad)
      if (!key) return
      e.preventDefault()
      handleKeyRef.current(key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, item.keypad])

  return <Keypad mode={item.keypad} onKey={handleKey} submitLabel={submitLabel} submitDisabled={submitDisabled} />
}

type Status = 'idle' | ValidationStatus | 'revealed'

const SELECTION_KEY = 'marrowlearn:mentalpulse:selection'

function readSelection(): { moduleId: ModuleId; tier: Tier } {
  try {
    const saved = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? 'null') as { moduleId?: unknown; tier?: unknown } | null
    if (saved && typeof saved.moduleId === 'string' && isModuleId(saved.moduleId) && typeof saved.tier === 'number' && isTier(saved.tier)) {
      return { moduleId: saved.moduleId, tier: saved.tier }
    }
  } catch {
    // Ignore corrupt storage and fall back to the defaults.
  }
  return { moduleId: 'arithmetic', tier: 1 }
}

function textLength(tokens: readonly MathToken[]): number {
  return tokens.reduce((total, token) => {
    switch (token.kind) {
      case 'text':
        return total + token.value.length
      case 'frac':
        return total + Math.max(textLength(token.num), textLength(token.den))
      case 'pow':
        return total + textLength(token.base) + Math.ceil(token.exp.length / 2)
      case 'sqrt':
        return total + 1 + textLength(token.body)
      case 'sum':
        return total + 2
    }
  }, 0)
}

function promptSize(tokens: readonly MathToken[]): string {
  const length = textLength(tokens)
  return length > 22 ? 'text-xl' : length > 14 ? 'text-2xl' : length > 9 ? 'text-3xl' : 'text-4xl'
}

export function MentalPulseScreen({ active }: AppScreenProps) {
  const [selection, setSelection] = useState(readSelection)
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const [input, setInput] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState<string | undefined>()
  const [hintsShown, setHintsShown] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [shakeKey, setShakeKey] = useState(0)
  const [solved, setSolved] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const startedAt = useRef(0)

  const { moduleId, tier } = selection
  const problem = useMemo(() => mentalPulseSource.next({ skillId: moduleId, tier, seed }), [moduleId, tier, seed])
  const moduleInfo = getModule(moduleId)
  const done = status === 'correct' || status === 'revealed'

  useEffect(() => {
    startedAt.current = performance.now()
  }, [problem.id])

  useEffect(() => {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(selection))
  }, [selection])

  function resetAttempt() {
    setInput('')
    setStatus('idle')
    setMessage(undefined)
    setHintsShown(0)
    setAttempts(0)
  }

  function choose(next: Partial<{ moduleId: ModuleId; tier: Tier }>) {
    navigator.vibrate?.(8)
    setSelection((prev) => ({ ...prev, ...next }))
    setSeed((s) => mentalPulseSource.nextSeed(s))
    resetAttempt()
  }

  function submit() {
    if (done) {
      setSeed((s) => mentalPulseSource.nextSeed(s))
      resetAttempt()
      return
    }
    if (input === '') return
    const result = mentalPulseValidator.validate(problem, input)
    setStatus(result.status)
    setMessage(result.message)
    if (result.status === 'correct') {
      setElapsedMs(performance.now() - startedAt.current)
      setSolved((n) => n + 1)
      navigator.vibrate?.([10, 40, 10])
    } else {
      if (result.status === 'wrong') setAttempts((n) => n + 1)
      setShakeKey((k) => k + 1)
      navigator.vibrate?.(60)
    }
  }

  function editInput(next: string) {
    setInput(next)
    if (status !== 'idle') {
      setStatus('idle')
      setMessage(undefined)
    }
  }

  function revealHint() {
    const stage = (hintsShown + 1) as 1 | 2
    if (stage > mentalPulseHints.stageCount || !mentalPulseHints.canReveal(stage, hintsShown)) return
    setHintsShown(stage)
  }

  function revealAnswer() {
    setStatus('revealed')
    setMessage(undefined)
  }

  const canRevealHint = !done && hintsShown < mentalPulseHints.stageCount

  const answerTone =
    status === 'correct'
      ? 'border-emerald-400/70 bg-emerald-500/10 text-emerald-200'
      : status === 'wrong' || status === 'invalid'
        ? 'border-rose-400/70 bg-rose-500/10 text-rose-200'
        : status === 'unsimplified'
          ? 'border-amber-400/70 bg-amber-500/10 text-amber-200'
          : 'border-white/10 bg-white/5 text-white'

  return (
    <div className="relative flex h-full flex-col gap-2 px-4 pb-3">
      {/* Problem */}
      <section className="flex min-h-0 flex-1 flex-col rounded-3xl border border-white/10 bg-slate-900 p-3">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPickerOpen(true)}
            aria-label={`Module ${moduleInfo.name}, tier ${tier}. Change module or tier`}
            className="flex h-11 min-w-0 items-center gap-1 rounded-full bg-(--accent-soft) px-3 text-(--accent-text)"
          >
            <span className="truncate">
              T{tier} · {moduleInfo.name}
            </span>
            <ChevronDown className="size-4 shrink-0" aria-hidden />
          </button>
          <span className="flex shrink-0 items-center gap-1 tabular-nums" aria-label={`${solved} solved`}>
            <Check className="size-3.5 text-emerald-400" aria-hidden /> {solved}
          </span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-2 text-center">
          <p className="text-sm text-slate-400">{problem.instruction}</p>
          <div className={promptSize(problem.prompt)}>
            <MathText tokens={problem.prompt} />
          </div>
        </div>

        <div aria-live="polite" className="max-h-[45%] space-y-2 overflow-y-auto text-sm">
          {status === 'correct' && (
            <p className="flex items-center gap-2 font-semibold text-emerald-300">
              Correct! <span className="font-normal text-slate-400">·</span>
              <Timer className="size-4" aria-hidden />
              <span className="tabular-nums">{(elapsedMs / 1000).toFixed(1)}s</span>
            </p>
          )}
          {status === 'wrong' && <p className="font-semibold text-rose-300">Not quite, try again.</p>}
          {(status === 'invalid' || status === 'unsimplified') && (
            <p className={`font-semibold ${status === 'invalid' ? 'text-rose-300' : 'text-amber-300'}`}>{message}</p>
          )}
          {done && (
            <p className="rounded-2xl bg-emerald-400/10 p-3 text-emerald-200">
              <span className="font-semibold">Answer · </span>
              <span className="tabular-nums">{displayInput(problem.answer)}</span>
            </p>
          )}
          {[1, 2].map((stage) =>
            hintsShown >= stage || (done && stage <= mentalPulseHints.stageCount) ? (
              <p key={stage} className={`rounded-2xl p-3 ${stage === 1 ? 'bg-amber-400/10 text-amber-200' : 'bg-sky-400/10 text-sky-200'}`}>
                <span className="font-semibold">{mentalPulseHints.getHint(problem, stage as 1 | 2).title} · </span>
                {mentalPulseHints.getHint(problem, stage as 1 | 2).text}
              </p>
            ) : null,
          )}
        </div>
      </section>

      {/* Answer display (not an <input>, so no native keyboard) + hint / reveal */}
      <div className="flex items-stretch gap-2">
        <div
          key={shakeKey}
          role="textbox"
          aria-readonly="true"
          aria-label="Answer"
          className={`flex h-14 min-w-0 flex-1 items-center justify-end gap-1 rounded-2xl border-2 px-4 text-2xl font-semibold tabular-nums ${answerTone} ${shakeKey > 0 && !done && status !== 'idle' ? 'animate-shake' : ''}`}
        >
          <span className="truncate">{input === '' ? <span className="text-slate-500">?</span> : displayInput(input)}</span>
          {!done && <span className="h-8 w-0.5 shrink-0 animate-pulse bg-(--accent)" aria-hidden />}
          {problem.suffix && !input.endsWith('%') && <span className="text-slate-400">{problem.suffix}</span>}
        </div>
        {attempts > 0 && !done ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={revealAnswer}
            aria-label="Reveal the answer"
            className="flex w-14 flex-col items-center justify-center rounded-2xl bg-white/10 text-slate-200"
          >
            <Eye className="size-5" aria-hidden />
            <span className="text-[11px] font-semibold">Reveal</span>
          </button>
        ) : null}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={revealHint}
          disabled={!canRevealHint}
          aria-label={hintsShown === 0 ? 'Show hint 1: shortcut' : 'Show hint 2: key steps'}
          className="flex w-14 flex-col items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 disabled:opacity-35"
        >
          <Lightbulb className="size-5" aria-hidden />
          <span className="text-[11px] font-semibold">{Math.min(hintsShown + 1, 2)}/2</span>
        </button>
      </div>

      <MathInteraction
        item={problem}
        active={active && !pickerOpen}
        input={input}
        onInputChange={editInput}
        onSubmit={submit}
        submitLabel={done ? 'Next problem' : 'Check answer'}
        submitDisabled={!done && input === ''}
        locked={done}
      />

      {pickerOpen && <ModulePicker moduleId={moduleId} tier={tier} onChoose={choose} onClose={() => setPickerOpen(false)} />}
    </div>
  )
}

interface ModulePickerProps {
  moduleId: ModuleId
  tier: Tier
  onChoose: (next: Partial<{ moduleId: ModuleId; tier: Tier }>) => void
  onClose: () => void
}

function ModulePicker({ moduleId, tier, onChoose, onClose }: ModulePickerProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label="Choose module and tier" className="absolute inset-0 z-10 flex flex-col gap-3 overflow-y-auto bg-slate-950/97 px-4 pb-3">
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-base font-bold">Practice</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-white/10">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Module">
        {MODULES.map((m, i) => {
          const selected = m.id === moduleId
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChoose({ moduleId: m.id })}
              className={`flex min-h-12 flex-col items-start rounded-2xl px-3 py-2 text-left ${selected ? 'bg-(--accent) text-white' : 'bg-white/5 text-slate-200 active:bg-white/10'}`}
            >
              <span className="text-sm font-semibold">
                {i + 1}. {m.name}
              </span>
              <span className={`text-xs ${selected ? 'text-white/80' : 'text-slate-400'}`}>{m.description}</span>
            </button>
          )
        })}
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-slate-400">Tier (1 basic → 5 UTBK HOTS)</p>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Tier">
          {TIERS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === tier}
              onClick={() => onChoose({ tier: t })}
              className={`h-12 rounded-2xl text-base font-bold ${t === tier ? 'bg-(--accent) text-white' : 'bg-white/5 text-slate-300 active:bg-white/10'}`}
            >
              T{t}
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={onClose} className="mt-auto h-12 shrink-0 rounded-2xl bg-white/10 font-semibold">
        Start
      </button>
    </div>
  )
}
