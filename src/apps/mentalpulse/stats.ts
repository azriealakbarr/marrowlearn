import { MODULES } from './generators'
import { TIERS, type ModuleId, type Tier } from './types'

/**
 * Local MentalPulse progress used by the HUD and the mastery dashboard.
 * Pure update functions + a small localStorage adapter (100% offline).
 */

/** Correct answers needed at a tier before it counts as cleared. */
export const SOLVES_TO_CLEAR = 5

export interface ModuleStats {
  /** Correct answers per tier (index 0 = T1). */
  solvedByTier: number[]
  /** Graded wrong answers (invalid / unsimplified input is not graded). */
  wrong: number
  /** Sum of response times of correct answers. */
  totalMs: number
}

export interface MentalPulseStats {
  version: 1
  modules: Record<ModuleId, ModuleStats>
  bestCombo: number
  /** Consecutive local days with at least one correct answer. */
  streak: number
  bestStreak: number
  /** Local day key (YYYY-MM-DD) of the last correct answer. */
  lastDay: string | null
}

export type Outcome = { kind: 'correct'; latencyMs: number; combo: number } | { kind: 'wrong' }

const STATS_KEY = 'marrowlearn:mentalpulse:stats'

function emptyModule(): ModuleStats {
  return { solvedByTier: TIERS.map(() => 0), wrong: 0, totalMs: 0 }
}

export function emptyStats(): MentalPulseStats {
  const modules = Object.fromEntries(MODULES.map((m) => [m.id, emptyModule()])) as Record<ModuleId, ModuleStats>
  return { version: 1, modules, bestCombo: 0, streak: 0, bestStreak: 0, lastDay: null }
}

export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** Pure: returns new stats with one graded answer applied. */
export function recordOutcome(stats: MentalPulseStats, moduleId: ModuleId, tier: Tier, outcome: Outcome, today: string): MentalPulseStats {
  const current = stats.modules[moduleId]
  if (outcome.kind === 'wrong') {
    return { ...stats, modules: { ...stats.modules, [moduleId]: { ...current, wrong: current.wrong + 1 } } }
  }
  const solvedByTier = current.solvedByTier.map((n, i) => (i === tier - 1 ? n + 1 : n))
  const gap = stats.lastDay === null ? null : daysBetween(stats.lastDay, today)
  const streak = gap === 0 ? stats.streak : gap === 1 ? stats.streak + 1 : 1
  return {
    ...stats,
    modules: { ...stats.modules, [moduleId]: { ...current, solvedByTier, totalMs: current.totalMs + outcome.latencyMs } },
    bestCombo: Math.max(stats.bestCombo, outcome.combo),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastDay: today,
  }
}

const solvedCount = (m: ModuleStats) => m.solvedByTier.reduce((a, b) => a + b, 0)

/** Progress toward clearing one tier, in [0, 1]. */
export function tierProgress(stats: MentalPulseStats, moduleId: ModuleId, tier: Tier): number {
  return Math.min(stats.modules[moduleId].solvedByTier[tier - 1], SOLVES_TO_CLEAR) / SOLVES_TO_CLEAR
}

/** Module mastery in [0, 1]: average of the five tier progress values. */
export function moduleMastery(stats: MentalPulseStats, moduleId: ModuleId): number {
  return TIERS.reduce((sum, t) => sum + tierProgress(stats, moduleId, t), 0) / TIERS.length
}

/** Highest tier with ≥ SOLVES_TO_CLEAR correct answers (0 = none). */
export function highestClearedTier(stats: MentalPulseStats, moduleId: ModuleId): number {
  const solved = stats.modules[moduleId].solvedByTier
  for (let i = solved.length - 1; i >= 0; i--) if (solved[i] >= SOLVES_TO_CLEAR) return i + 1
  return 0
}

/** Streak still alive today (the last correct answer was today or yesterday). */
export function liveStreak(stats: MentalPulseStats, today: string): number {
  if (stats.lastDay === null) return 0
  return daysBetween(stats.lastDay, today) <= 1 ? stats.streak : 0
}

export interface StatsSummary {
  solved: number
  graded: number
  /** null until at least one graded answer exists. */
  accuracy: number | null
  /** Average response time of correct answers, null until one exists. */
  avgMs: number | null
  mastery: number
}

export function summarize(stats: MentalPulseStats): StatsSummary {
  let solved = 0
  let wrong = 0
  let totalMs = 0
  for (const m of MODULES) {
    const s = stats.modules[m.id]
    solved += solvedCount(s)
    wrong += s.wrong
    totalMs += s.totalMs
  }
  const graded = solved + wrong
  const mastery = MODULES.reduce((sum, m) => sum + moduleMastery(stats, m.id), 0) / MODULES.length
  return {
    solved,
    graded,
    accuracy: graded === 0 ? null : solved / graded,
    avgMs: solved === 0 ? null : totalMs / solved,
    mastery,
  }
}

/* ------------------------------------------------------------------ */
/* localStorage adapter                                                */
/* ------------------------------------------------------------------ */

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

function readModule(raw: unknown): ModuleStats {
  const fallback = emptyModule()
  if (typeof raw !== 'object' || raw === null) return fallback
  const r = raw as Partial<Record<keyof ModuleStats, unknown>>
  const tiers = Array.isArray(r.solvedByTier) ? r.solvedByTier : []
  return {
    solvedByTier: fallback.solvedByTier.map((_, i) => (isCount(tiers[i]) ? Math.floor(tiers[i]) : 0)),
    wrong: isCount(r.wrong) ? Math.floor(r.wrong) : 0,
    totalMs: isCount(r.totalMs) ? r.totalMs : 0,
  }
}

/** Reads saved stats, repairing missing or corrupt fields instead of throwing. */
export function loadStats(): MentalPulseStats {
  const stats = emptyStats()
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) ?? 'null') as Record<string, unknown> | null
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return stats
    const modules = (typeof raw.modules === 'object' && raw.modules !== null ? raw.modules : {}) as Record<string, unknown>
    for (const m of MODULES) stats.modules[m.id] = readModule(modules[m.id])
    if (isCount(raw.bestCombo)) stats.bestCombo = Math.floor(raw.bestCombo)
    if (isCount(raw.streak)) stats.streak = Math.floor(raw.streak)
    if (isCount(raw.bestStreak)) stats.bestStreak = Math.floor(raw.bestStreak)
    if (typeof raw.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDay)) stats.lastDay = raw.lastDay
  } catch {
    // Corrupt storage: start fresh.
  }
  return stats
}

export function saveStats(stats: MentalPulseStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    // Storage full or unavailable (private mode): progress stays in memory for this visit.
  }
}
