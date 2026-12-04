import { Activity, ChevronDown, Flame, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppScreenProps, InteractionPhase, ValidationResult } from '../../core/types/plugin'
import { EcgLine, MentalPulseWordmark } from './brand'
import { Dashboard } from './Dashboard'
import { MODULES, getModule } from './generators'
import { mentalPulseHints } from './hints'
import { ElapsedTimer, GradientBar } from './hud'
import { MentalPulseRenderer } from './renderer'
import { nextSeed } from './rng'
import { isModuleId, isTier, mentalPulseSource } from './source'
import { SOLVES_TO_CLEAR, dayKey, loadStats, recordOutcome, saveStats } from './stats'
import { TIERS, type ModuleId, type Tier } from './types'
import { mentalPulseValidator } from './validator'

const SELECTION_KEY = 'marrowlearn:mentalpulse:selection'

/** Combo at which the HUD switches to the orange "hot streak" look. */
const HOT_COMBO = 5

/** Points for a correct answer: 10 × tier, +10% per combo step (max +100%), halved after a hint. */
function pointsFor(tier: Tier, combo: number, usedHint: boolean): number {
  const multiplier = 1 + 0.1 * Math.min(combo - 1, 10)
  return Math.round(10 * tier * multiplier * (usedHint ? 0.5 : 1))
}

/** Only called from event handlers (submit), never during render. */
const elapsedSince = (start: number) => performance.now() - start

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

/**
 * Open-ended practice driver: asks the procedural DrillSource for one problem per (module, tier, seed),
 * grades it with the AnswerValidator, stages the HintProvider's hints and renders everything through
 * the InteractionRenderer. Score, combo and mastery stats live here.
 */
export function MentalPulseScreen({ active }: AppScreenProps) {
  const [selection, setSelection] = useState(readSelection)
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const [phase, setPhase] = useState<InteractionPhase>('answering')
  const [result, setResult] = useState<ValidationResult | null>(null)
  const [attempts, setAttempts] = useState(0)
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [position, setPosition] = useState(1)
  const [correct, setCorrect] = useState(0)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [stats, setStats] = useState(loadStats)
  const [pickerOpen, setPickerOpen] = useState(false)
  /** Local day the dashboard was opened on (null = closed). */
  const [dashboardDay, setDashboardDay] = useState<string | null>(null)
  const shownAt = useRef(0)

  const { moduleId, tier } = selection
  const problem = useMemo(() => mentalPulseSource.generate({ topic: moduleId, tier, seed }), [moduleId, tier, seed])
  const hints = useMemo(() => mentalPulseHints.getHints(problem), [problem])
  const nextHint = hints[hintsRevealed]
  const canRevealHint = phase === 'answering' && nextHint !== undefined && attempts >= nextHint.unlockAfterAttempts
  const done = phase === 'feedback'
  const moduleInfo = getModule(moduleId)
  const hot = combo >= HOT_COMBO
  const solvesAtTier = Math.min(stats.modules[moduleId].solvedByTier[tier - 1], SOLVES_TO_CLEAR)

  useEffect(() => {
    shownAt.current = performance.now()
  }, [problem.id])

  useEffect(() => {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(selection))
  }, [selection])

  useEffect(() => {
    saveStats(stats)
  }, [stats])

  function resetItem() {
    setPhase('answering')
    setResult(null)
    setAttempts(0)
    setHintsRevealed(0)
    setLatencyMs(null)
  }

  function choose(next: Partial<{ moduleId: ModuleId; tier: Tier }>) {
    navigator.vibrate?.(8)
    setSelection((prev) => ({ ...prev, ...next }))
    setSeed((s) => nextSeed(s))
    resetItem()
  }

  function submit(raw: string) {
    if (phase !== 'answering') return
    const r = mentalPulseValidator.validate(problem, raw)
    if (r.status === 'invalid') {
      setResult(r)
      navigator.vibrate?.(60)
      return
    }
    setAttempts((a) => a + 1)
    if (r.status === 'correct') {
      const latency = elapsedSince(shownAt.current)
      const nextCombo = combo + 1
      const points = pointsFor(tier, nextCombo, hintsRevealed > 0)
      setResult({ ...r, feedback: `+${points}` })
      setLatencyMs(latency)
      setCombo(nextCombo)
      setScore((s) => s + points)
      setCorrect((c) => c + 1)
      setHintsRevealed(hints.length) // show the full solution
      setPhase('feedback')
      setStats((s) => recordOutcome(s, moduleId, tier, { kind: 'correct', latencyMs: latency, combo: nextCombo }, dayKey(new Date())))
      navigator.vibrate?.([10, 40, 10])
    } else {
      setResult(r)
      setCombo(0)
      setStats((s) => recordOutcome(s, moduleId, tier, { kind: 'wrong' }, dayKey(new Date())))
      navigator.vibrate?.(60)
    }
  }

  function revealHint() {
    if (canRevealHint) setHintsRevealed((h) => h + 1)
  }

  function revealAnswer() {
    if (done) return
    setResult({ status: 'incorrect', accuracy: 0, correction: problem.answer, feedback: 'Answer revealed · combo reset' })
    setCombo(0)
    setHintsRevealed(hints.length)
    setPhase('feedback')
  }

  function next() {
    setSeed((s) => nextSeed(s))
    setPosition((p) => p + 1)
    resetItem()
  }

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

      <MentalPulseRenderer
        item={problem}
        phase={phase}
        result={result}
        attempts={attempts}
        latencyMs={latencyMs}
        hints={{ revealed: hints.slice(0, hintsRevealed), total: hints.length, canReveal: canRevealHint }}
        session={{ position, planned: null, correct, combo, score, remainingMs: null }}
        active={active && !pickerOpen && dashboardDay === null}
        onSubmit={submit}
        onRevealHint={revealHint}
        onNext={next}
        onRevealAnswer={revealAnswer}
      />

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
          <MentalPulseWordmark />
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
