import { useEffect, useId, useState } from 'react'

/** Visual state of the pulse ring and answer slot. */
export type HudTone = 'idle' | 'correct' | 'alert' | 'warn' | 'revealed'

const RING_STROKE: Record<HudTone, string> = {
  idle: 'stroke-mp-cyan drop-shadow-[0_0_12px_rgba(0,229,255,0.65)]',
  correct: 'stroke-mp-lime drop-shadow-[0_0_12px_rgba(57,255,20,0.7)]',
  alert: 'stroke-mp-orange drop-shadow-[0_0_12px_rgba(255,69,0,0.7)]',
  warn: 'stroke-mp-gold drop-shadow-[0_0_12px_rgba(255,176,32,0.6)]',
  revealed: 'stroke-mp-purple drop-shadow-[0_0_12px_rgba(108,93,211,0.75)]',
}

interface PulseRingProps {
  tone: HudTone
  /** Fluency window; the ring depletes over this time. */
  durationMs: number
  /** Changing it restarts the depletion (use the problem id). */
  runKey: string
  running: boolean
  /** Incremented on each graded answer to replay the flash. */
  flashKey: number
  /** Combo highlight: purple outer ticks and a faster pulse. */
  hot: boolean
  className?: string
}

/** Glowing circular HUD frame: fluency timer arc + pulse halo + feedback flash. */
export function PulseRing({ tone, durationMs, runKey, running, flashKey, hot, className = '' }: PulseRingProps) {
  const gradientId = useId()
  const stroke = RING_STROKE[tone]
  return (
    <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`} aria-hidden focusable="false">
      <defs>
        <radialGradient id={gradientId}>
          <stop offset="0%" stopColor="#161E2B" />
          <stop offset="70%" stopColor="#121822" />
          <stop offset="100%" stopColor="#0A0D12" />
        </radialGradient>
      </defs>

      {/* Outer telemetry ticks */}
      <circle
        cx="50"
        cy="50"
        r="49"
        fill="none"
        pathLength={60}
        strokeDasharray="0.12 0.88"
        strokeWidth="2.2"
        className={`transition-colors duration-300 ${hot ? 'stroke-mp-purple' : 'stroke-mp-grid'}`}
      />
      {/* Display surface */}
      <circle cx="50" cy="50" r="42" fill={`url(#${gradientId})`} className="stroke-white/5" strokeWidth="0.5" />
      {/* Pulsing halo */}
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="none"
        strokeWidth="5"
        className={`${stroke} opacity-20 blur-[2px] ${hot ? 'motion-safe:animate-mp-pulse-fast' : 'motion-safe:animate-mp-pulse'}`}
      />
      {/* Track */}
      <circle cx="50" cy="50" r="45" fill="none" strokeWidth="2.5" className="stroke-mp-grid" />
      {/* Fluency arc (depletes clockwise from 12 o'clock) */}
      <circle
        key={runKey}
        cx="50"
        cy="50"
        r="45"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="100 100"
        transform="rotate(-90 50 50)"
        className={`${stroke} transition-[stroke] duration-300`}
        style={{ animation: `mp-ring-deplete ${durationMs}ms linear forwards`, animationPlayState: running ? 'running' : 'paused' }}
      />
      {/* Feedback flash */}
      {flashKey > 0 && tone !== 'idle' && (
        <circle
          key={flashKey}
          cx="50"
          cy="50"
          r="45"
          fill="none"
          strokeWidth="3.5"
          className={`${stroke} animate-mp-flash`}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
      )}
    </svg>
  )
}

/** Cyan → lime gradient bar; `dot` adds a glowing indicator at the leading edge. */
export function GradientBar({ value, dot = false, className = '' }: { value: number; dot?: boolean; className?: string }) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  return (
    <span className={`relative block rounded-full bg-mp-grid ${className}`} aria-hidden>
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-mp-cyan to-mp-lime shadow-[0_0_8px_rgba(57,255,20,0.45)] transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
      {dot && (
        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_2px_rgba(57,255,20,0.85)] transition-[left] duration-500"
          style={{ left: `${pct}%` }}
        />
      )}
    </span>
  )
}

/** Per-problem stopwatch. Mount it with `key={problemId}` so it restarts per problem. */
export function ElapsedTimer({ running, className = '' }: { running: boolean; className?: string }) {
  const [startedAt] = useState(() => performance.now())
  const [elapsedMs, setElapsedMs] = useState(0)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setElapsedMs(performance.now() - startedAt), 100)
    return () => {
      window.clearInterval(id)
      setElapsedMs(performance.now() - startedAt)
    }
  }, [running, startedAt])

  return <span className={`font-mono tabular-nums ${className}`}>{(elapsedMs / 1000).toFixed(1)}s</span>
}
