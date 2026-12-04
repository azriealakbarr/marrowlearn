/** Daily streak on local calendar days. Day keys are `YYYY-MM-DD` in the device's time zone. */

export interface StreakState {
  current: number
  longest: number
  /** Last day with a finished session, or null if never. */
  lastDay: string | null
}

export const EMPTY_STREAK: Readonly<StreakState> = Object.freeze({ current: 0, longest: 0, lastDay: null })

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day of an epoch-ms timestamp. */
export function toDayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function dayNumber(day: string): number {
  const m = DAY_KEY.exec(day)
  if (!m) throw new RangeError(`Invalid day key "${day}" (expected YYYY-MM-DD)`)
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS)
}

/** Whole calendar days from `from` to `to` (positive when `to` is later). DST-safe. */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from)
}

/** Records activity on `day`: same day → unchanged, next day → +1, a gap → 1, an earlier day → unchanged. */
export function advanceStreak(state: StreakState, day: string): StreakState {
  if (state.lastDay === null) return { current: 1, longest: Math.max(1, state.longest), lastDay: day }
  const gap = daysBetween(state.lastDay, day)
  if (gap <= 0) return state
  const current = gap === 1 ? state.current + 1 : 1
  return { current, longest: Math.max(state.longest, current), lastDay: day }
}

/** Streak as seen on `today`: still alive if the last active day is today or yesterday, otherwise 0. */
export function readStreak(state: StreakState, today: string): number {
  if (state.lastDay === null) return 0
  const gap = daysBetween(state.lastDay, today)
  // gap < 0 only happens with clock skew; keep the streak rather than punish the learner.
  return gap <= 1 ? state.current : 0
}
