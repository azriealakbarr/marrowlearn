import { describe, expect, it } from 'vitest'
import { MODULES, generateProblem } from '../generators'
import { mentalPulseHints } from '../hints'
import { nextSeed } from '../rng'
import { mentalPulseSource } from '../source'
import { TIERS } from '../types'

describe('mentalPulseHints', () => {
  it('maps hint 1 to the shortcut and hint 2 to the key steps for every module and tier', () => {
    for (const { id } of MODULES) {
      for (const tier of TIERS) {
        const problem = generateProblem(id, tier, 42)
        expect(mentalPulseHints.getHints(problem)).toEqual([
          { label: 'Shortcut', text: problem.hints[0], unlockAfterAttempts: 0 },
          { label: 'Key steps', text: problem.hints[1], unlockAfterAttempts: 0 },
        ])
      }
    }
  })
})

describe('mentalPulseSource', () => {
  it('is procedural with one topic per module and tiers 1–5', () => {
    expect(mentalPulseSource.kind).toBe('procedural')
    expect(mentalPulseSource.topics.map((t) => t.id)).toEqual(MODULES.map((m) => m.id))
    for (const topic of mentalPulseSource.topics) expect(topic.tiers).toEqual(TIERS)
  })

  it('serves the same problem as generateProblem and rejects unknown input', () => {
    expect(mentalPulseSource.generate({ topic: 'series', tier: 3, seed: 9 })).toEqual(generateProblem('series', 3, 9))
    expect(() => mentalPulseSource.generate({ topic: 'geometry', tier: 1, seed: 1 })).toThrow(RangeError)
    expect(() => mentalPulseSource.generate({ topic: 'series', tier: 6, seed: 1 })).toThrow(RangeError)
  })

  it('advances to a different problem with nextSeed', () => {
    const seed = 123
    const a = mentalPulseSource.generate({ topic: 'arithmetic', tier: 3, seed })
    const b = mentalPulseSource.generate({ topic: 'arithmetic', tier: 3, seed: nextSeed(seed) })
    expect(a.id).not.toBe(b.id)
  })
})
