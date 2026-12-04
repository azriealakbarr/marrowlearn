import { Check, Eye, Lightbulb } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { InteractionRendererProps, ValidationResult } from '../../core/types/plugin'
import { PulseRing, type HudTone } from './hud'
import { applyKey, displayInput, keyFromKeyboard, type KeypadKey } from './input'
import { Keypad } from './keypad'
import { MathText } from './MathText'
import type { MathProblem, MathToken, Tier } from './types'

interface MathInteractionProps {
  item: MathProblem
  /** False while hidden (Hub background, open overlay); keyboard listeners are detached. */
  active: boolean
  input: string
  onInputChange: (next: string) => void
  /** Called when the learner presses submit (also used for "Next" after solving). */
  onSubmit: () => void
  submitLabel: string
  submitDisabled: boolean
  /** When true, editing keys are ignored (e.g. after a correct answer). */
  locked: boolean
}

/**
 * The context-aware keypad plus physical-keyboard input.
 * The keypad mode (numeric / algebraic) comes from the problem itself.
 */
function MathInteraction({ item, active, input, onInputChange, onSubmit, submitLabel, submitDisabled, locked }: MathInteractionProps) {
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

function toneOf(phase: MentalPulseRendererProps['phase'], result: ValidationResult | null): HudTone {
  if (phase === 'feedback') return result?.status === 'correct' ? 'correct' : 'revealed'
  if (result === null) return 'idle'
  // `invalid` covers malformed and unsimplified input: shown in gold, no attempt consumed.
  return result.status === 'incorrect' ? 'alert' : result.status === 'invalid' ? 'warn' : 'idle'
}

export interface MentalPulseRendererProps extends InteractionRendererProps<MathProblem, string> {
  /**
   * MentalPulse extension (not part of the core contract): offered after a wrong answer to show the
   * canonical answer. Hosts that do not pass it simply get no Reveal button.
   */
  onRevealAnswer?: () => void
}

/**
 * InteractionRenderer for MentalPulse: instruction, pulse-ring prompt, answer slot, staged hints and
 * the context-aware keypad. The answer being typed is local state and resets when the item changes.
 */
export function MentalPulseRenderer({
  item,
  phase,
  result,
  attempts,
  latencyMs,
  hints,
  session,
  active,
  onSubmit,
  onRevealHint,
  onNext,
  onRevealAnswer,
}: MentalPulseRendererProps) {
  const [draft, setDraft] = useState({ itemId: item.id, text: '' })
  /** The result the learner has already edited past (hidden until the next submission). */
  const [dismissed, setDismissed] = useState<ValidationResult | null>(null)
  /** Counts submissions/reveals; drives the ring flash and the answer-slot shake. */
  const [actions, setActions] = useState(0)

  const input = draft.itemId === item.id ? draft.text : ''
  const done = phase === 'feedback'
  const shown = result !== dismissed ? result : null
  const tone = toneOf(phase, shown)

  function submit() {
    if (done) {
      onNext()
      return
    }
    if (input === '') return
    setActions((n) => n + 1)
    onSubmit(input)
  }

  function editInput(next: string) {
    setDraft({ itemId: item.id, text: next })
    if (shown !== null) setDismissed(shown)
  }

  function revealAnswer() {
    setActions((n) => n + 1)
    onRevealAnswer?.()
  }

  const statusText = done
    ? result?.status === 'correct'
      ? ['Correct', result.feedback, latencyMs === null ? undefined : `${(latencyMs / 1000).toFixed(1)}s`].filter(Boolean).join(' · ')
      : (result?.feedback ?? 'Answer revealed')
    : (shown?.feedback ?? '')
  const nextHintNumber = Math.min(hints.revealed.length + 1, hints.total)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <p className="line-clamp-2 shrink-0 text-center text-xs leading-tight text-mp-muted">{item.instruction}</p>

      {/* Pulse ring stage (size container: everything inside scales with it) */}
      <section aria-label="Problem" className="relative min-h-[5.5rem] flex-1 overflow-hidden [container-type:size]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,229,255,0.08),transparent_62%)]" aria-hidden />
        <PulseRing
          tone={tone}
          durationMs={item.targetLatencyMs ?? FLUENCY_MS[item.tier]}
          runKey={item.id}
          running={!done}
          flashKey={actions}
          hot={session.combo >= 3}
          className="absolute top-1/2 left-1/2 size-[86cqmin] -translate-x-1/2 -translate-y-1/2"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqmin] px-1 text-center">
          <div className="max-w-full leading-tight text-mp-text tabular-nums" style={{ fontSize: promptFontSize(item.prompt) }}>
            <MathText tokens={item.prompt} />
          </div>
          {/* Answer slot (not an <input>, so no native keyboard) in the lower arc */}
          <div
            key={actions}
            role="textbox"
            aria-readonly="true"
            aria-label="Answer"
            className={`flex h-[clamp(2.25rem,15cqmin,3rem)] w-[min(94%,66cqmin)] min-w-32 items-center justify-end gap-1 overflow-hidden rounded-full border-2 px-4 text-[clamp(1.125rem,9cqmin,1.75rem)] font-semibold tabular-nums transition-colors ${SLOT_TONE[tone]} ${actions > 0 && !done && shown !== null ? 'animate-shake' : ''}`}
          >
            {/* justify-end + no shrink: long expressions overflow to the left, so the newest characters stay visible */}
            <span className="shrink-0 whitespace-nowrap">{input === '' ? <span className="text-mp-muted/60">?</span> : displayInput(input)}</span>
            {!done && <span className="h-[55%] w-0.5 shrink-0 animate-pulse bg-mp-cyan shadow-[0_0_6px_rgba(0,229,255,0.9)]" aria-hidden />}
            {item.suffix && !input.endsWith('%') && <span className="shrink-0 text-mp-muted">{item.suffix}</span>}
          </div>
        </div>

        {/* Corner actions sit outside the ring */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onRevealHint}
          disabled={!hints.canReveal}
          aria-label={`Show hint ${nextHintNumber} of ${hints.total}`}
          className="absolute bottom-0 left-0 flex size-11 flex-col items-center justify-center rounded-xl border border-mp-purple/50 bg-mp-callout text-mp-purple-text shadow-[0_0_10px_rgba(108,93,211,0.25)] active:shadow-[0_0_16px_rgba(108,93,211,0.6)] disabled:opacity-35 disabled:shadow-none"
        >
          <Lightbulb className="size-4" aria-hidden />
          <span className="font-mono text-[10px] leading-none font-bold tabular-nums">
            {nextHintNumber}/{hints.total}
          </span>
        </button>
        {onRevealAnswer && attempts > 0 && !done && (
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
            {done && result?.status === 'correct' && <Check className="size-3.5 shrink-0" aria-hidden />}
            {statusText}
          </p>
        )}
        {done && (
          <p className="rounded-xl border border-mp-lime/45 bg-mp-lime/5 p-2.5 text-mp-text shadow-[0_0_14px_rgba(57,255,20,0.12)]">
            <span className="mr-2 rounded-md bg-mp-lime px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-mp-canvas uppercase">Answer</span>
            <span className="font-semibold tabular-nums">{displayInput(result?.correction ?? item.answer)}</span>
          </p>
        )}
        {hints.revealed.map((hint, i) => (
          <div key={i} className="rounded-xl border border-mp-purple/50 bg-mp-callout p-2.5 shadow-[0_0_14px_rgba(108,93,211,0.18)]">
            <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase">
              <span className="rounded-md border border-mp-cyan/50 bg-mp-cyan/10 px-1.5 py-0.5 text-mp-cyan">Hint {i + 1}</span>
              {hint.label && <span className="text-mp-purple-text">{hint.label}</span>}
            </p>
            <p className="text-mp-text/90">{hint.text}</p>
          </div>
        ))}
      </div>

      {/* The keypad never shrinks: callouts above it scroll instead */}
      <div className="shrink-0">
        <MathInteraction
          item={item}
          active={active}
          input={input}
          onInputChange={editInput}
          onSubmit={submit}
          submitLabel={done ? 'Next problem' : 'Check answer'}
          submitDisabled={!done && input === ''}
          locked={done}
        />
      </div>
    </div>
  )
}
