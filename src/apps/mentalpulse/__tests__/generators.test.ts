import { describe, expect, it } from 'vitest'
import { MODULES, generateProblem } from '../generators'
import { factorial } from '../generators/factorials'
import { SAMPLE_POINTS, equivalent, evaluateExact, evaluateFloat } from '../math/evaluate'
import { parseExpression } from '../math/parser'
import { nextSeed } from '../rng'
import { TIERS, type MathProblem, type MathToken } from '../types'
import { validateAnswer } from '../validator'

const SEED_COUNT = 250

function seeds(count: number, start = 1): number[] {
  const out: number[] = []
  let seed = start
  for (let i = 0; i < count; i++) {
    out.push(seed)
    seed = nextSeed(seed)
  }
  return out
}

function tokenText(tokens: readonly MathToken[]): string {
  return tokens
    .map((token) => {
      switch (token.kind) {
        case 'text':
          return token.value
        case 'frac':
          return `(${tokenText(token.num)})/(${tokenText(token.den)})`
        case 'pow':
          return `${tokenText(token.base)}^${token.exp}`
        case 'sqrt':
          return `√(${tokenText(token.body)})`
        case 'sum':
          return `Σ[${token.lower},${token.upper}]`
      }
    })
    .join('')
}

function everyText(problem: MathProblem): string {
  return [problem.instruction, tokenText(problem.prompt), problem.answer, problem.verification ?? '', ...problem.hints].join(' | ')
}

/**
 * The canonical answer is a defined value: either exactly evaluable (BigInt rationals/surds are finite
 * by construction, even for 2^2025) or finite at every sample point when it contains variables.
 */
function answerIsFinite(answer: string): boolean {
  const node = parseExpression(answer)
  if (evaluateExact(node)) return true
  return SAMPLE_POINTS.every((point) => Number.isFinite(evaluateFloat(node, point)))
}

const BAD_TEXT = /NaN|Infinity|undefined|null|\[object/

describe.each(MODULES.map((m) => [m.name, m.id] as const))('Module %s', (_name, moduleId) => {
  describe.each(TIERS.map((tier) => [tier]))('Tier %i', (tier) => {
    const problems = seeds(SEED_COUNT).map((seed) => generateProblem(moduleId, tier, seed))

    it('is deterministic for the same seed', () => {
      for (const problem of problems.slice(0, 40)) {
        expect(generateProblem(moduleId, tier, problem.seed)).toEqual(problem)
        expect(problem.id).toBe(`${moduleId}:${tier}:${problem.seed}`)
      }
    })

    it('never produces NaN, Infinity, undefined or empty content', () => {
      for (const problem of problems) {
        const text = everyText(problem)
        expect(text, problem.id).not.toMatch(BAD_TEXT)
        expect(problem.prompt.length, problem.id).toBeGreaterThan(0)
        expect(problem.instruction.trim(), problem.id).not.toBe('')
        expect(problem.answer.trim(), problem.id).not.toBe('')
      }
    })

    it('has a finite, exact canonical answer accepted by the validator', () => {
      for (const problem of problems) {
        expect(answerIsFinite(problem.answer), `${problem.id} → ${problem.answer}`).toBe(true)
        expect(validateAnswer(problem, problem.answer), `${problem.id} → ${problem.answer}`).toEqual({ status: 'correct' })
      }
    })

    it('matches its unsimplified verification expression', () => {
      for (const problem of problems) {
        if (!problem.verification) continue
        const verification = parseExpression(problem.verification, Number.POSITIVE_INFINITY)
        const answer = parseExpression(problem.answer)
        // Percent problems store the canonical answer with "%"; the verification is the plain value.
        expect(equivalent(verification, answer), `${problem.id}: ${problem.verification} ≠ ${problem.answer}`).toBe(true)
      }
    })

    it('ships exactly two non-empty hints, and stage 2 stops before the result', () => {
      for (const problem of problems) {
        expect(problem.hints, problem.id).toHaveLength(2)
        const [pattern, steps] = problem.hints
        expect(pattern.trim().length, problem.id).toBeGreaterThan(10)
        expect(steps.trim().length, problem.id).toBeGreaterThan(3)
        expect(pattern, problem.id).not.toBe(steps)
        expect(steps.trim().endsWith(`= ${problem.answer}`), `${problem.id}: ${steps}`).toBe(false)
      }
    })

    it('produces varied problems', () => {
      const distinct = new Set(problems.map((p) => tokenText(p.prompt) + p.instruction))
      expect(distinct.size).toBeGreaterThanOrEqual(10)
    })

    it('uses the keypad its answer needs', () => {
      for (const problem of problems) {
        if (problem.keypad === 'numeric') {
          expect(problem.answer, problem.id).toMatch(/^-?(\d+(\.\d+)?)(\/\d+|%)?$/)
        }
      }
    })
  })
})

describe('Brute-force checks for problems without a verification expression', () => {
  it('Fractions T5: the answer is the largest of the three fractions', () => {
    for (const seed of seeds(SEED_COUNT, 7)) {
      const problem = generateProblem('fractions', 5, seed)
      const fractions = problem.prompt
        .filter((token): token is Extract<MathToken, { kind: 'frac' }> => token.kind === 'frac')
        .map((token) => Number(tokenText(token.num)) / Number(tokenText(token.den)))
      expect(fractions).toHaveLength(3)
      expect(new Set(fractions).size).toBe(3)
      const [a, b] = problem.answer.split('/').map(Number)
      expect(a / b).toBe(Math.max(...fractions))
    }
  })

  it('Factorials T5: trailing zeros match the digits of n!', () => {
    for (const seed of seeds(SEED_COUNT, 11)) {
      const problem = generateProblem('factorials', 5, seed)
      if (problem.variant !== 'trailing-zeros') continue
      const n = Number(/(\d+)!/.exec(tokenText(problem.prompt))![1])
      const digits = factorial(n).toString()
      const zeros = digits.length - digits.replace(/0+$/, '').length
      expect(Number(problem.answer), problem.id).toBe(zeros)
    }
  })
})

describe('Seed sequence', () => {
  it('nextSeed yields distinct 32-bit seeds', () => {
    const list = seeds(10_000)
    expect(new Set(list).size).toBe(list.length)
    for (const seed of list) expect(seed >>> 0).toBe(seed)
  })
})
