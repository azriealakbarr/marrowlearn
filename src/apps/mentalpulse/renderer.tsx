import { Activity, Check, ChevronDown, Eye, Flame, Lightbulb, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppScreenProps } from '../../core/types'
import { EcgLine, Wordmark } from './brand'
import type { InteractionProps, ValidationStatus } from './contract'
import { Dashboard } from './Dashboard'
import { MODULES, getModule } from './generators'
import { mentalPulseHints } from './hints'
import { ElapsedTimer, GradientBar, PulseRing, type HudTone } from './hud'
import { applyKey, displayInput, keyFromKeyboard, type KeypadKey } from './input'
import { Keypad } from './keypad'
import { MathText } from './MathText'
import { isModuleId, isTier, mentalPulseSource } from './source'
import { SOLVES_TO_CLEAR, dayKey, loadStats, recordOutcome, saveStats } from './stats'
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

function hasStacked(tokens: readonly MathToken[]): boolean {
  return tokens.some((token) => {
    switch (token.kind) {
      case 'frac':
      case 'sum':
        return true
      case 'pow':
        return hasStacked(token.base)
      case 'sqrt':
        return hasStacked(token.body)
      case 'text':
        return false
    }
  })
}

/**
 * Prompt font size relative to the ring stage (a size container): shrink with the text length
 * (width) and with stacked fractions / Σ (height), so long prompts stay legible without clipping.
 */
function promptFontSize(tokens: readonly MathToken[]): string {
  const length = Math.max(textLength(tokens), 4)
  const byWidth = (150 / length).toFixed(2)
  const byHeight = hasStacked(tokens) ? 15 : 24
  return `clamp(1rem, min(${byWidth}cqw, ${byHeight}cqh), 2.75rem)`
}

/** Fluency window per tier; the pulse ring depletes over it. */
const FLUENCY_MS: Record<Tier, number> = { 1: 8_000, 2: 12_000, 3: 16_000, 4: 22_000, 5: 30_000 }

/** Combo at which the HUD switches to the orange "hot streak" look. */
const HOT_COMBO = 5

/** Points for a correct answer: 10 × tier, +10% per combo step (max +100%), halved after a hint. */
function pointsFor(tier: Tier, combo: number, usedHint: boolean): number {
  const multiplier = 1 + 0.1 * Math.min(combo - 1, 10)
  return Math.round(10 * tier * multiplier * (usedHint ? 0.5 : 1))
}

const TONE_OF: Record<Status, HudTone> = {
  idle: 'idle',
  correct: 'correct',
  wrong: 'alert',
  invalid: 'alert',
  unsimplified: 'warn',
  revealed: 'revealed',
}

const SLOT_TONE: Record<HudTone, string> = {
  idle: 'border-mp-cyan/45 bg-mp-panel-2/90 text-mp-text shadow-[0_0_12px_rgba(0,229,255,0.2)]',
  correct: 'border-mp-lime/70 bg-mp-lime/10 text-mp-lime shadow-[0_0_14px_rgba(57,255,20,0.35)]',
  alert: 'border-mp-orange/70 bg-mp-orange/10 text-[#FF8A5C] shadow-[0_0_14px_rgba(255,69,0,0.35)]',
  warn: 'border-mp-gold/70 bg-mp-gold/10 text-mp-gold shadow-[0_0_14px_rgba(255,176,32,0.3)]',
  revealed: 'border-mp-purple/70 bg-mp-purple/15 text-mp-purple-text shadow-[0_0_14px_rgba(108,93,211,0.35)]',
}

const STATUS_TEXT: Record<HudTone, string> = {
  idle: 'text-mp-muted',
  correct: 'text-mp-lime',
  alert: 'text-[#FF8A5C]',
  warn: 'text-mp-gold',
  revealed: 'text-mp-purple-text',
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
  const [flashKey, setFlashKey] = useState(0)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [lastPoints, setLastPoints] = useState(0)
  const [stats, setStats] = useState(loadStats)
  const [pickerOpen, setPickerOpen] = useState(false)
  /** Local day the dashboard was opened on (null = closed). */
  const [dashboardDay, setDashboardDay] = useState<string | null>(null)
  const startedAt = useRef(0)

  const { moduleId, tier } = selection
  const problem = useMemo(() => mentalPulseSource.next({ skillId: moduleId, tier, seed }), [moduleId, tier, seed])
  const moduleInfo = getModule(moduleId)
  const done = status === 'correct' || status === 'revealed'
  const tone = TONE_OF[status]
  const hot = combo >= HOT_COMBO
  const solvesAtTier = Math.min(stats.modules[moduleId].solvedByTier[tier - 1], SOLVES_TO_CLEAR)

  useEffect(() => {
    startedAt.current = performance.now()
  }, [problem.id])

  useEffect(() => {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(selection))
  }, [selection])

  useEffect(() => {
    saveStats(stats)
  }, [stats])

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
    setFlashKey((k) => k + 1)
    if (result.status === 'correct') {
      const latencyMs = performance.now() - startedAt.current
      const nextCombo = combo + 1
      const points = pointsFor(tier, nextCombo, hintsShown > 0)
      setElapsedMs(latencyMs)
      setCombo(nextCombo)
      setScore((s) => s + points)
      setLastPoints(points)
      setStats((s) => recordOutcome(s, moduleId, tier, { kind: 'correct', latencyMs, combo: nextCombo }, dayKey(new Date())))
      navigator.vibrate?.([10, 40, 10])
    } else {
      if (result.status === 'wrong') {
        setAttempts((n) => n + 1)
        setCombo(0)
        setStats((s) => recordOutcome(s, moduleId, tier, { kind: 'wrong' }, dayKey(new Date())))
      }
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
    setCombo(0)
    setFlashKey((k) => k + 1)
  }

  const canRevealHint = !done && hintsShown < mentalPulseHints.stageCount
  const shownHints = ([1, 2] as const).filter((stage) => hintsShown >= stage || (done && stage <= mentalPulseHints.stageCount))

  const statusText =
    status === 'correct'
      ? `Correct · +${lastPoints} · ${(elapsedMs / 1000).toFixed(1)}s`
      : status === 'wrong'
        ? 'Not quite, try again.'
        : status === 'revealed'
          ? 'Answer revealed · combo reset'
          : (message ?? '')

  return (
    <div className="relative flex h-full flex-col gap-1.5 overflow-hidden bg-mp-canvas px-4 pt-1 pb-3">
      {/* Top HUD bar */}
      <header className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setPickerOpen(true)}
          aria-label={`Module ${moduleInfo.name}, tier ${tier}, ${solvesAtTier} of ${SOLVES_TO_CLEAR} solves to clear the tier. Change module or tier`}
          className="flex h-11 min-w-0 flex-1 flex-col justify-center gap-1.5 rounded-xl border border-white/10 bg-mp-panel px-3 text-left active:border-mp-cyan/60"
        >
          <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold tracking-wider text-mp-cyan uppercase">
            <span className="truncate">
              T{tier} · {moduleInfo.shortName}
            </span>
            <ChevronDown className="size-3.5 shrink-0" aria-hidden />
          </span>
          <span className="flex items-center gap-2">
            <GradientBar value={solvesAtTier / SOLVES_TO_CLEAR} className="h-1.5 flex-1" />
            <ElapsedTimer key={problem.id} running={!done} className="text-[11px] leading-none text-mp-muted" />
          </span>
        </button>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="bg-linear-to-r from-mp-gold to-mp-orange bg-clip-text font-mono text-xl leading-none font-bold text-transparent tabular-nums drop-shadow-[0_0_8px_rgba(255,140,0,0.35)]">
            <span className="sr-only">Score </span>
            {score}
          </span>
          <span
            className={`flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold tracking-wide uppercase tabular-nums transition-colors ${
              hot
                ? 'border-mp-orange/70 bg-mp-orange/15 text-[#FF8A5C] shadow-[0_0_10px_rgba(255,69,0,0.5)]'
                : combo > 0
                  ? 'border-mp-purple/70 bg-mp-purple/20 text-mp-purple-text shadow-[0_0_10px_rgba(108,93,211,0.45)]'
                  : 'border-white/10 bg-mp-panel text-mp-muted'
            }`}
          >
            {hot && <Flame className="size-3" aria-hidden />}
            Combo ×{combo}
          </span>
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setDashboardDay(dayKey(new Date()))}
          aria-label="Open mastery dashboard"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-mp-panel text-mp-lime active:border-mp-lime/60"
        >
          <Activity className="size-5 drop-shadow-[0_0_4px_rgba(57,255,20,0.8)]" aria-hidden />
        </button>
      </header>

      <p className="line-clamp-2 shrink-0 text-center text-xs leading-tight text-mp-muted">{problem.instruction}</p>

      {/* Pulse ring stage (size container: everything inside scales with it) */}
      <section aria-label="Problem" className="relative min-h-[5.5rem] flex-1 overflow-hidden [container-type:size]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,229,255,0.08),transparent_62%)]" aria-hidden />
        <PulseRing
          tone={tone}
          durationMs={FLUENCY_MS[tier]}
          runKey={problem.id}
          running={!done}
          flashKey={flashKey}
          hot={combo >= 3}
          className="absolute top-1/2 left-1/2 size-[86cqmin] -translate-x-1/2 -translate-y-1/2"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqmin] px-1 text-center">
          <div className="max-w-full leading-tight text-mp-text tabular-nums" style={{ fontSize: promptFontSize(problem.prompt) }}>
            <MathText tokens={problem.prompt} />
          </div>
          {/* Answer slot (not an <input>, so no native keyboard) in the lower arc */}
          <div
            key={shakeKey}
            role="textbox"
            aria-readonly="true"
            aria-label="Answer"
            className={`flex h-[clamp(2.25rem,15cqmin,3rem)] w-[min(94%,66cqmin)] min-w-32 items-center justify-end gap-1 overflow-hidden rounded-full border-2 px-4 text-[clamp(1.125rem,9cqmin,1.75rem)] font-semibold tabular-nums transition-colors ${SLOT_TONE[tone]} ${shakeKey > 0 && !done && status !== 'idle' ? 'animate-shake' : ''}`}
          >
            {/* justify-end + no shrink: long expressions overflow to the left, so the newest characters stay visible */}
            <span className="shrink-0 whitespace-nowrap">{input === '' ? <span className="text-mp-muted/60">?</span> : displayInput(input)}</span>
            {!done && <span className="h-[55%] w-0.5 shrink-0 animate-pulse bg-mp-cyan shadow-[0_0_6px_rgba(0,229,255,0.9)]" aria-hidden />}
            {problem.suffix && !input.endsWith('%') && <span className="shrink-0 text-mp-muted">{problem.suffix}</span>}
          </div>
        </div>

        {/* Corner actions sit outside the ring */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={revealHint}
          disabled={!canRevealHint}
          aria-label={hintsShown === 0 ? 'Show hint 1: shortcut' : 'Show hint 2: key steps'}
          className="absolute bottom-0 left-0 flex size-11 flex-col items-center justify-center rounded-xl border border-mp-purple/50 bg-mp-callout text-mp-purple-text shadow-[0_0_10px_rgba(108,93,211,0.25)] active:shadow-[0_0_16px_rgba(108,93,211,0.6)] disabled:opacity-35 disabled:shadow-none"
        >
          <Lightbulb className="size-4" aria-hidden />
          <span className="font-mono text-[10px] leading-none font-bold tabular-nums">{Math.min(hintsShown + 1, 2)}/2</span>
        </button>
        {attempts > 0 && !done && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={revealAnswer}
            aria-label="Reveal the answer"
            className="absolute right-0 bottom-0 flex size-11 flex-col items-center justify-center rounded-xl border border-white/10 bg-mp-key text-mp-text active:border-mp-cyan/60"
          >
            <Eye className="size-4" aria-hidden />
            <span className="text-[9px] leading-none font-bold uppercase">Reveal</span>
          </button>
        )}
      </section>

      {/* Tactical callouts: live status, the answer and the shortcut hints (scroll when space is short) */}
      <div aria-live="polite" className="max-h-[42%] min-h-0 shrink space-y-1.5 overflow-y-auto overscroll-contain text-sm empty:hidden">
        {statusText !== '' && (
          <p className={`flex items-center justify-center gap-1 text-center text-xs leading-tight font-semibold ${STATUS_TEXT[tone]}`}>
            {status === 'correct' && <Check className="size-3.5 shrink-0" aria-hidden />}
            {statusText}
          </p>
        )}
        {done && (
          <p className="rounded-xl border border-mp-lime/45 bg-mp-lime/5 p-2.5 text-mp-text shadow-[0_0_14px_rgba(57,255,20,0.12)]">
            <span className="mr-2 rounded-md bg-mp-lime px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-mp-canvas uppercase">Answer</span>
            <span className="font-semibold tabular-nums">{displayInput(problem.answer)}</span>
          </p>
        )}
        {shownHints.map((stage) => {
          const hint = mentalPulseHints.getHint(problem, stage)
          return (
            <div key={stage} className="rounded-xl border border-mp-purple/50 bg-mp-callout p-2.5 shadow-[0_0_14px_rgba(108,93,211,0.18)]">
              <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase">
                <span className="rounded-md border border-mp-cyan/50 bg-mp-cyan/10 px-1.5 py-0.5 text-mp-cyan">Hint {stage}</span>
                <span className="text-mp-purple-text">{hint.title}</span>
              </p>
              <p className="text-mp-text/90">{hint.text}</p>
            </div>
          )
        })}
      </div>

      {/* The keypad never shrinks: callouts above it scroll instead */}
      <div className="shrink-0">
        <MathInteraction
          item={problem}
          active={active && !pickerOpen && dashboardDay === null}
          input={input}
          onInputChange={editInput}
          onSubmit={submit}
          submitLabel={done ? 'Next problem' : 'Check answer'}
          submitDisabled={!done && input === ''}
          locked={done}
        />
      </div>

      {pickerOpen && <ModulePicker moduleId={moduleId} tier={tier} onChoose={choose} onClose={() => setPickerOpen(false)} />}
      {dashboardDay !== null && <Dashboard stats={stats} today={dashboardDay} onClose={() => setDashboardDay(null)} />}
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose module and tier"
      className="absolute inset-0 z-10 flex flex-col gap-3 overflow-x-hidden overflow-y-auto bg-mp-canvas px-4 pb-3"
    >
      <div className="flex items-center gap-2 pt-1">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-base">
          <Wordmark />
          <span className="text-xs font-semibold tracking-wider text-mp-muted uppercase">Practice</span>
          <EcgLine className="min-w-0 flex-1" />
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-mp-panel text-mp-text active:border-mp-cyan/60"
        >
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
              className={`flex min-h-12 items-start gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                selected ? 'border-mp-cyan/70 bg-mp-cyan/10 shadow-[0_0_14px_rgba(0,229,255,0.25)]' : 'border-white/10 bg-mp-panel active:border-mp-cyan/40'
              }`}
            >
              <span className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${selected ? 'text-mp-cyan' : 'text-mp-muted'}`}>0{i + 1}</span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-mp-text">{m.name}</span>
                <span className="text-xs text-mp-muted">{m.description}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-mp-muted">Tier (1 basic → 5 UTBK HOTS)</p>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Tier">
          {TIERS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === tier}
              onClick={() => onChoose({ tier: t })}
              className={`h-12 rounded-xl border font-mono text-base font-bold tabular-nums ${
                t === tier
                  ? 'border-mp-cyan bg-mp-cyan text-mp-canvas shadow-[0_0_14px_rgba(0,229,255,0.5)]'
                  : 'border-white/10 bg-mp-key text-mp-text active:border-mp-cyan/50'
              }`}
            >
              T{t}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="mt-auto h-12 shrink-0 rounded-xl border border-mp-cyan bg-mp-cyan font-bold text-mp-canvas shadow-[0_0_18px_rgba(0,229,255,0.45)] active:shadow-[0_0_26px_rgba(0,229,255,0.8)]"
      >
        Start
      </button>
    </div>
  )
}
