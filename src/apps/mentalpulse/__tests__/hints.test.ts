import { describe, expect, it } from 'vitest'
import { MODULES, generateProblem } from '../generators'
import { mentalPulseHints } from '../hints'
import { mentalPulseSource } from '../source'
import { TIERS } from '../types'

describe('mentalPulseHints', () => {
  it('has exactly two stages', () => {
    expect(mentalPulseHints.stageCount).toBe(2)
  })

  it('reveals stage 2 only after stage 1', () => {
    expect(mentalPulseHints.canReveal(1, 0)).toBe(true)
    expect(mentalPulseHints.canReveal(2, 0)).toBe(false)
    expect(mentalPulseHints.canReveal(2, 1)).toBe(true)
    expect(mentalPulseHints.canReveal(1, 1)).toBe(false)
  })

  it('maps stage 1 to the shortcut and stage 2 to the key steps for every module and tier', () => {
    for (const { id } of MODULES) {
      for (const tier of TIERS) {
        const problem = generateProblem(id, tier, 42)
        const first = mentalPulseHints.getHint(problem, 1)
        const second = mentalPulseHints.getHint(problem, 2)
        expect(first).toEqual({ stage: 1, title: 'Shortcut', text: problem.hints[0] })
        expect(second).toEqual({ stage: 2, title: 'Key steps', text: problem.hints[1] })
      }
    }
  })
})

describe('mentalPulseSource', () => {
  it('serves the same problem as generateProblem and rejects unknown input', () => {
    expect(mentalPulseSource.next({ skillId: 'series', tier: 3, seed: 9 })).toEqual(generateProblem('series', 3, 9))
    expect(() => mentalPulseSource.next({ skillId: 'geometry', tier: 1, seed: 1 })).toThrow(RangeError)
    expect(() => mentalPulseSource.next({ skillId: 'series', tier: 6, seed: 1 })).toThrow(RangeError)
  })

  it('advances to a different problem with nextSeed', () => {
    const seed = 123
    const a = mentalPulseSource.next({ skillId: 'arithmetic', tier: 3, seed })
    const b = mentalPulseSource.next({ skillId: 'arithmetic', tier: 3, seed: mentalPulseSource.nextSeed(seed) })
    expect(a.id).not.toBe(b.id)
  })
})
