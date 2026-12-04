import { useEffect, useRef, useState } from 'react'
import type { AppScreenProps, InteractionPhase, ValidationResult } from '../../core/types'
import { mentalPulseHints } from './hints'
import { MentalPulseRenderer } from './renderer'
import { mentalPulseSource } from './source'
import { mentalPulseValidator } from './validator'

/** Only called from event handlers (submit), never during render. */
const elapsedSince = (start: number) => performance.now() - start

/**
 * Prototype driver: loops the demo problems with unlimited retries through the InteractionRenderer.
 * Moving this onto `useSession` + storage is part of the MentalPulse spec.
 */
export function MentalPulseScreen({ active }: AppScreenProps) {
  const problems = mentalPulseSource.getItems()
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<InteractionPhase>('answering')
  const [result, setResult] = useState<ValidationResult | null>(null)
  const [attempts, setAttempts] = useState(0)
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [solved, setSolved] = useState(0)
  const shownAt = useRef(0)

  const problem = problems[index]
  const hints = mentalPulseHints.getHints(problem)
  const nextHint = hints[hintsRevealed]
  const canRevealHint = phase === 'answering' && nextHint !== undefined && attempts >= nextHint.unlockAfterAttempts

  useEffect(() => {
    shownAt.current = performance.now()
  }, [index])

  function submit(raw: string) {
    if (phase !== 'answering') return
    const r = mentalPulseValidator.validate(problem, raw)
    setResult(r)
    if (r.status === 'invalid') {
      navigator.vibrate?.(60)
      return
    }
    setAttempts((a) => a + 1)
    if (r.status === 'correct') {
      setLatencyMs(elapsedSince(shownAt.current))
      setSolved((s) => s + 1)
      setHintsRevealed(hints.length) // show the full solution
      setPhase('feedback')
      navigator.vibrate?.([10, 40, 10])
    } else {
      navigator.vibrate?.(60)
    }
  }

  function revealHint() {
    if (canRevealHint) setHintsRevealed((h) => h + 1)
  }

  function next() {
    setIndex((i) => (i + 1) % problems.length)
    setPhase('answering')
    setResult(null)
    setAttempts(0)
    setHintsRevealed(0)
    setLatencyMs(null)
  }

  return (
    <div className="flex h-full flex-col px-4 pb-3">
      <MentalPulseRenderer
        item={problem}
        phase={phase}
        result={result}
        attempts={attempts}
        latencyMs={latencyMs}
        hints={{ revealed: hints.slice(0, hintsRevealed), total: hints.length, canReveal: canRevealHint }}
        session={{
          position: index + 1,
          planned: problems.length,
          correct: solved,
          combo: 0,
          score: 0,
          remainingMs: null,
        }}
        active={active}
        onSubmit={submit}
        onRevealHint={revealHint}
        onNext={next}
      />
    </div>
  )
}
