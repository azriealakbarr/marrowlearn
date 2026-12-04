import { describe, expect, it } from 'vitest'
import { advanceStreak, daysBetween, EMPTY_STREAK, readStreak, toDayKey } from './streak'

describe('streak', () => {
  it('formats local day keys', () => {
    expect(toDayKey(new Date(2026, 2, 5, 23, 59).getTime())).toBe('2026-03-05')
  })

  it('counts calendar days across month and DST boundaries', () => {
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  })

  it('starts, keeps, extends and resets the streak', () => {
    const day1 = advanceStreak(EMPTY_STREAK, '2026-01-01')
    expect(day1).toEqual({ current: 1, longest: 1, lastDay: '2026-01-01' })
    expect(advanceStreak(day1, '2026-01-01')).toBe(day1)

    const day2 = advanceStreak(day1, '2026-01-02')
    expect(day2).toEqual({ current: 2, longest: 2, lastDay: '2026-01-02' })

    const afterGap = advanceStreak(day2, '2026-01-05')
    expect(afterGap).toEqual({ current: 1, longest: 2, lastDay: '2026-01-05' })

    expect(advanceStreak(day2, '2025-12-31')).toBe(day2)
  })

  it('reads a streak as broken after a missed day', () => {
    const state = { current: 4, longest: 4, lastDay: '2026-01-10' }
    expect(readStreak(state, '2026-01-10')).toBe(4)
    expect(readStreak(state, '2026-01-11')).toBe(4)
    expect(readStreak(state, '2026-01-12')).toBe(0)
    expect(readStreak(EMPTY_STREAK, '2026-01-12')).toBe(0)
  })
})
