import { X } from 'lucide-react'
import { useEffect, useId } from 'react'
import { EcgLine, MentalPulseWordmark } from './brand'
import { MODULES } from './generators'
import { GradientBar } from './hud'
import { SOLVES_TO_CLEAR, highestClearedTier, liveStreak, moduleMastery, summarize, type MentalPulseStats } from './stats'
import type { ModuleId } from './types'

/** Radar axis labels, in MODULES order (clockwise from 12 o'clock). */
const RADAR_LABELS: Record<ModuleId, readonly string[]> = {
  arithmetic: ['Arithmetic'],
  exponents: ['Exponents'],
  fractions: ['Fractions/%'],
  factoring: ['Factoring'],
  series: ['Series/', 'Telescoping'],
  factorials: ['Factorials'],
}

interface DashboardProps {
  stats: MentalPulseStats
  today: string
  onClose: () => void
}

/** Mastery dashboard overlay: summary card, 6-module radar and achievement badges. */
export function Dashboard({ stats, today, onClose }: DashboardProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const summary = summarize(stats)
  const streak = liveStreak(stats, today)
  const masteryPct = Math.round(summary.mastery * 100)

  return (
    <div role="dialog" aria-modal="true" aria-label="Mastery dashboard" className="absolute inset-0 z-10 flex flex-col gap-3 overflow-x-hidden overflow-y-auto bg-mp-canvas px-4 pb-4">
      <header className="flex items-center gap-2 pt-1">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg">
            <MentalPulseWordmark />
            <EcgLine className="w-16" animated />
          </h2>
          <p className="text-[11px] font-medium tracking-wider text-mp-muted uppercase">Mastery telemetry</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dashboard"
          className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-mp-panel text-mp-text active:border-mp-cyan/60"
        >
          <X className="size-5" aria-hidden />
        </button>
      </header>

      {/* Mastery progress */}
      <section aria-label="Overall mastery" className="rounded-2xl border border-white/10 bg-mp-panel p-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-mp-muted uppercase">Mastery</h3>
          <span className="font-mono text-2xl font-bold text-mp-lime tabular-nums drop-shadow-[0_0_8px_rgba(57,255,20,0.5)]">{masteryPct}%</span>
        </div>
        <div role="progressbar" aria-label="Overall mastery" aria-valuemin={0} aria-valuemax={100} aria-valuenow={masteryPct} className="mt-2 px-1.5">
          <GradientBar value={summary.mastery} dot className="h-2" />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2">
          <StatTile label="Accuracy" value={summary.accuracy === null ? '—' : `${Math.round(summary.accuracy * 100)}%`} tone="text-mp-cyan" />
          <StatTile label="Avg speed" value={summary.avgMs === null ? '—' : `${(summary.avgMs / 1000).toFixed(1)}s`} tone="text-mp-purple-text" />
          <StatTile label="Streak" value={`${streak}d`} tone="text-mp-orange" />
        </dl>
        <p className="mt-2 text-[11px] text-mp-muted">
          <span className="font-mono tabular-nums">{summary.solved}</span> solved · a tier clears after {SOLVES_TO_CLEAR} correct answers
        </p>
      </section>

      <EcgLine className="w-full opacity-60" />

      {/* Radar */}
      <section aria-labelledby="mp-radar-title" className="rounded-2xl border border-white/10 bg-mp-panel p-3">
        <h3 id="mp-radar-title" className="text-xs font-semibold tracking-wider text-mp-muted uppercase">
          Mastery level
        </h3>
        <RadarChart values={MODULES.map((m) => ({ id: m.id, name: m.name, value: moduleMastery(stats, m.id) }))} />
      </section>

      <EcgLine className="w-full opacity-60" />

      {/* Achievements */}
      <section aria-labelledby="mp-badges-title" className="rounded-2xl border border-white/10 bg-mp-panel p-3">
        <h3 id="mp-badges-title" className="text-xs font-semibold tracking-wider text-mp-muted uppercase">
          Achievements
        </h3>
        <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-3">
          {achievements(stats).map((a) => (
            <li key={a.id}>
              <Badge {...a} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function StatTile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-mp-panel-2 px-2 py-2 text-center">
      <dt className="text-[10px] font-medium tracking-wider text-mp-muted uppercase">{label}</dt>
      <dd className={`font-mono text-lg font-bold tabular-nums ${tone}`}>{value}</dd>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Radar chart                                                         */
/* ------------------------------------------------------------------ */

const CX = 160
const CY = 118
const R = 78

function point(index: number, radius: number): [number, number] {
  const angle = ((-90 + index * 60) * Math.PI) / 180
  return [CX + radius * Math.cos(angle), CY + radius * Math.sin(angle)]
}

const toPoints = (radii: readonly number[]) => radii.map((r, i) => point(i, r).map((n) => n.toFixed(1)).join(',')).join(' ')

function RadarChart({ values }: { values: readonly { id: ModuleId; name: string; value: number }[] }) {
  const description = values.map((v) => `${v.name} ${Math.round(v.value * 100)}%`).join(', ')
  return (
    <svg viewBox="0 0 320 240" className="mt-1 w-full" role="img" aria-label={`Mastery per module: ${description}`}>
      {/* Concentric hexagon grid */}
      {[0.2, 0.4, 0.6, 0.8, 1].map((level) => (
        <polygon key={level} points={toPoints(values.map(() => R * level))} fill="none" stroke="#263244" strokeWidth={level === 1 ? 1.25 : 0.75} />
      ))}
      {values.map((_, i) => {
        const [x, y] = point(i, R)
        return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="#263244" strokeWidth="0.75" />
      })}

      {/* Data polygon */}
      <polygon
        points={toPoints(values.map((v) => R * v.value))}
        fill="rgba(57, 255, 20, 0.24)"
        stroke="#39FF14"
        strokeWidth="1.75"
        strokeLinejoin="round"
        className="transition-all duration-500"
      />
      <g className="drop-shadow-[0_0_4px_rgba(57,255,20,0.9)]">
        {values.map((v, i) => {
          const [x, y] = point(i, R * v.value)
          return <circle key={v.id} cx={x} cy={y} r="3.2" fill="#39FF14" stroke="#0A0D12" strokeWidth="1" />
        })}
      </g>

      {/* Axis labels */}
      {values.map((v, i) => {
        const [x, y] = point(i, R + 16)
        const lines = RADAR_LABELS[v.id]
        const anchor = Math.abs(x - CX) < 1 ? 'middle' : x > CX ? 'start' : 'end'
        const lineCount = lines.length + 1
        // Top label grows upward, bottom label downward, side labels are centered on the axis.
        const firstDy = i === 0 ? -(lineCount - 1) * 11 : i === 3 ? 6 : -((lineCount - 1) * 11) / 2 + 3
        return (
          <text key={v.id} x={x} y={y + firstDy} textAnchor={anchor} className="fill-mp-muted text-[10px] font-semibold">
            {lines.map((line, j) => (
              <tspan key={j} x={x} dy={j === 0 ? 0 : 11}>
                {line}
              </tspan>
            ))}
            <tspan x={x} dy={11} className="fill-mp-lime font-mono tabular-nums">
              {Math.round(v.value * 100)}%
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

type BadgeColor = 'cyan' | 'purple' | 'lime' | 'orange' | 'gold'

const BADGE_HEX: Record<BadgeColor, string> = {
  cyan: '#00E5FF',
  purple: '#8B7DF0',
  lime: '#39FF14',
  orange: '#FF4500',
  gold: '#FFB020',
}

/** Color of a cleared tier badge: T1 cyan → T5 gold. */
const TIER_COLORS: readonly BadgeColor[] = ['cyan', 'purple', 'lime', 'orange', 'gold']

interface Achievement {
  id: string
  title: string
  glyph: string
  detail: string
  color: BadgeColor
  unlocked: boolean
}

function achievements(stats: MentalPulseStats): Achievement[] {
  const summary = summarize(stats)
  const tierBadges = MODULES.map((m): Achievement => {
    const cleared = highestClearedTier(stats, m.id)
    return {
      id: `tier-${m.id}`,
      title: m.shortName,
      glyph: cleared === 0 ? 'T1' : `T${cleared}`,
      detail: cleared === 0 ? `Clear tier 1 of ${m.name}` : `${m.name}: tier ${cleared} cleared`,
      color: TIER_COLORS[Math.max(cleared, 1) - 1],
      unlocked: cleared > 0,
    }
  })
  const milestones: Achievement[] = [
    { id: 'first', title: 'First Pulse', glyph: '1', detail: 'Solve your first problem', color: 'cyan', unlocked: summary.solved >= 1 },
    {
      id: 'lightning',
      title: 'Lightning',
      glyph: '5s',
      detail: 'Average under 5 seconds over 20+ solves',
      color: 'lime',
      unlocked: summary.solved >= 20 && summary.avgMs !== null && summary.avgMs < 5000,
    },
    {
      id: 'sharpshooter',
      title: 'Sharpshooter',
      glyph: '90%',
      detail: '90% accuracy over 30+ answers',
      color: 'purple',
      unlocked: summary.graded >= 30 && summary.accuracy !== null && summary.accuracy >= 0.9,
    },
    { id: 'combo', title: 'Combo ×10', glyph: '×10', detail: 'Reach a 10-answer combo', color: 'orange', unlocked: stats.bestCombo >= 10 },
    { id: 'streak', title: '7-Day Streak', glyph: '7d', detail: 'Practice 7 days in a row', color: 'orange', unlocked: stats.bestStreak >= 7 },
    { id: 'century', title: 'Century', glyph: '100', detail: 'Solve 100 problems', color: 'gold', unlocked: summary.solved >= 100 },
  ]
  return [...tierBadges, ...milestones]
}

function Badge({ title, glyph, detail, color, unlocked }: Achievement) {
  const hex = unlocked ? BADGE_HEX[color] : '#334155'
  const gradientId = useId()
  return (
    <figure className="flex flex-col items-center gap-1 text-center" aria-label={`${title}: ${detail}. ${unlocked ? 'Unlocked' : 'Locked'}`}>
      <svg
        viewBox="0 0 48 54"
        className="h-14 w-12"
        aria-hidden
        focusable="false"
        style={unlocked ? { filter: `drop-shadow(0 0 6px ${hex}99)` } : undefined}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={hex} stopOpacity={unlocked ? 0.35 : 0.12} />
            <stop offset="100%" stopColor="#121822" stopOpacity="1" />
          </linearGradient>
        </defs>
        {/* Hexagonal shield */}
        <path d="M24 2 L44 13 V35 Q44 42 24 52 Q4 42 4 35 V13 Z" fill={`url(#${gradientId})`} stroke={hex} strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 8 L39 16.5 V33.5 Q39 38.5 24 46 Q9 38.5 9 33.5 V16.5 Z" fill="none" stroke={hex} strokeOpacity="0.35" strokeWidth="1" />
        <text
          x="24"
          y="30"
          textAnchor="middle"
          dominantBaseline="middle"
          fill={unlocked ? '#F8FAFC' : '#475569'}
          className="font-mono text-[11px] font-bold tabular-nums"
        >
          {glyph}
        </text>
      </svg>
      <figcaption className={`w-full truncate text-[10px] leading-tight font-semibold ${unlocked ? 'text-mp-text' : 'text-slate-500'}`}>{title}</figcaption>
    </figure>
  )
}
