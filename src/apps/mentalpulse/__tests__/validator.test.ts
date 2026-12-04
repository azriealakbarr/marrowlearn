import { describe, expect, it } from 'vitest'
import { complexity, equivalent, isFactoredForm } from '../math/evaluate'
import { parseExpression } from '../math/parser'
import type { ValidationStatus } from '../contract'
import { validateAnswer, type ValidationTarget } from '../validator'

const numeric = (answer: string, extra: Partial<ValidationTarget> = {}): ValidationTarget => ({
  answer,
  format: 'number',
  keypad: 'numeric',
  ...extra,
})
const algebraic = (answer: string, extra: Partial<ValidationTarget> = {}): ValidationTarget => ({
  answer,
  format: 'number',
  keypad: 'algebraic',
  ...extra,
})

function expectStatus(target: ValidationTarget, cases: Record<ValidationStatus, readonly string[]>) {
  for (const [status, inputs] of Object.entries(cases)) {
    for (const input of inputs) {
      expect(validateAnswer(target, input).status, `"${input}" for ${target.answer}`).toBe(status)
    }
  }
}

const eq = (a: string, b: string) => equivalent(parseExpression(a), parseExpression(b))

describe('Numeric answers (one half)', () => {
  it('accepts every equivalent decimal, fraction and percent form', () => {
    expectStatus(numeric('1/2'), {
      correct: ['0.5', '0,5', '.5', '0.50', '1/2', '2/4', '50/100', '50%', ' 1 / 2 ', '50.0%'],
      wrong: ['0.51', '1/3', '5', '-0.5', '5%'],
      invalid: [],
      unsimplified: [],
    })
  })

  it('rejects malformed or undefined input as invalid instead of crashing', () => {
    expectStatus(numeric('1/2'), {
      correct: [],
      wrong: [],
      invalid: ['', '   ', '%', '/', '-', '1/0', '0/0', '1//2', '1..2', 'abc', '1-1/2', '½', '1/2%', '--1'],
      unsimplified: [],
    })
  })

  it('handles negatives and Unicode minus', () => {
    expectStatus(numeric('-3/4'), {
      correct: ['-0.75', '−3/4', '-75%', '-6/8'],
      wrong: ['0.75', '3/4', '-0.7'],
      invalid: ['3/-4'],
      unsimplified: [],
    })
  })

  it('compares large integers exactly', () => {
    expectStatus(numeric('10609'), { correct: ['10609', '10609.0'], wrong: ['10608', '10610', '10609.0001'], invalid: [], unsimplified: [] })
  })
})

describe('Percent format', () => {
  it('reads a bare number as a percent', () => {
    expectStatus(numeric('37.5%', { format: 'percent' }), {
      correct: ['37.5', '37.5%', '3/8', '6/16'],
      // A fraction is a value, not a percent: 75/2 = 37.5 = 3750%.
      wrong: ['0.375', '37', '38%', '75/2'],
      invalid: [],
      unsimplified: [],
    })
  })

  it('can require the percent form when the prompt is already a fraction', () => {
    expectStatus(numeric('37.5%', { format: 'percent', answerForm: 'percent' }), {
      correct: ['37.5', '37.5%'],
      wrong: ['0.375', '75/2'],
      invalid: [],
      unsimplified: ['3/8', '6/16'],
    })
  })

  it('can require the fraction form', () => {
    expectStatus(numeric('3/8', { answerForm: 'fraction' }), {
      correct: ['3/8', '6/16'],
      wrong: ['0.37', '1/3'],
      invalid: [],
      unsimplified: ['0.375', '37.5%'],
    })
  })
})

describe('Powers', () => {
  const target = algebraic('2^2025')

  it('treats ^, ^{} and ^() spellings and spacing as the same value', () => {
    expectStatus(target, {
      correct: ['2^2025', '2^{2025}', '2^(2025)', ' 2 ^ { 2025 } ', '4^1012.5', '(2)^2025'],
      wrong: ['2^2024', '2^2026', '2^2025+1', '2^2025-1', '3^2025'],
      invalid: [],
      unsimplified: ['2^2026-2^2025', '2*2^2024', '2^2024+2^2024'],
    })
  })

  it('compares huge powers exactly (no floating-point overflow)', () => {
    expect(eq('2^2026-2^2025', '2^2025')).toBe(true)
    expect(eq('3^2026-3^2025', '2*3^2025')).toBe(true)
    expect(eq('4^500*8^300', '2^1900')).toBe(true)
    expect(eq('2^2025', '2^2025+1')).toBe(false)
    expect(eq('(2^3000+1)/2^3000', '1')).toBe(false)
  })

  it('reports oversized or undefined powers as invalid', () => {
    expectStatus(target, {
      correct: [],
      wrong: [],
      invalid: ['9^9^9', '2^99999999', '0^-1', '0^(-1/2)', '(-8)^(1/2)', '1000!', '(1/2)!', '2^', '^2', '((2)', '2)'],
      unsimplified: [],
    })
  })

  it('evaluates fractional exponents of perfect powers exactly', () => {
    expect(eq('8^(2/3)', '4')).toBe(true)
    expect(eq('27^(2/3)*16^(3/4)/32^(2/5)', '18')).toBe(true)
    expect(eq('(-8)^(1/3)', '-2')).toBe(true)
    expect(eq('2^(1/2)', '√2')).toBe(true)
    expect(eq('2^(1/3)*2^(2/3)', '2')).toBe(true)
  })
})

describe('Radicals', () => {
  it('accepts reordered surd sums and rejects wrong signs', () => {
    expectStatus(algebraic('√5+√3'), {
      correct: ['√5+√3', '√3+√5', ' √3 + √5 ', 'sqrt(5)+sqrt(3)', '√(5)+√(3)'],
      wrong: ['√5-√3', '√8', '√5+√2', '4'],
      invalid: ['√-4', '√(-4)+1', '√'],
      unsimplified: ['√(8+2√15)', '√20/2+√3'],
    })
  })

  it('denests √((a+b) ± 2√(ab)) numerically', () => {
    expect(eq('√(7+2√10)', '√5+√2')).toBe(true)
    expect(eq('√(7-2√10)', '√5-√2')).toBe(true)
    expect(eq('√(5+√24)', '√3+√2')).toBe(true)
    expect(eq('√(7+2√10)', '√5-√2')).toBe(false)
  })

  it('simplifies square roots of integers and fractions exactly', () => {
    expect(eq('√12', '2√3')).toBe(true)
    expect(eq('√(1/2)', '√2/2')).toBe(true)
    expect(eq('√8*√2', '4')).toBe(true)
    expect(eq('√6/√3', '√2')).toBe(true)
    expect(eq('(1+√2)^2', '3+2√2')).toBe(true)
    expect(eq('√2+√3', '√5')).toBe(false)
  })

  it('treats an unsimplified perfect square root as unsimplified', () => {
    expectStatus(algebraic('2+√3'), { correct: ['√3+2'], wrong: ['2-√3'], invalid: [], unsimplified: ['√4+√3'] })
  })
})

describe('Variables', () => {
  it('compares fractional powers of x at sample points', () => {
    expectStatus(algebraic('x^(5/6)'), {
      correct: ['x^(5/6)', 'x^{5/6}', 'X^(5/6)', 'x^(10/12)'],
      wrong: ['x^5/6', 'x^(0.8333)', 'x^(6/5)', 'y^(5/6)', 'x'],
      invalid: ['x^', 'x^(5/0)', 'z^2'],
      unsimplified: ['x^(1/2)*x^(1/3)', 'x^(1/2)x^(1/3)'],
    })
  })

  it('handles negative exponents', () => {
    expectStatus(algebraic('y^(-1/6)'), {
      correct: ['y^(-1/6)', 'y^(-2/12)'],
      wrong: ['y^(1/6)'],
      invalid: [],
      unsimplified: ['1/y^(1/6)'],
    })
  })
})

describe('Factored form', () => {
  it('accepts any order of factors and rejects the expanded form', () => {
    expectStatus(algebraic('(x+7)(x-7)', { requireFactored: true }), {
      correct: ['(x+7)(x-7)', '(x-7)(x+7)', '(7+x)(x−7)', '(x+7)*(x-7)', '-(7-x)(x+7)', '( x + 7 ) ( x - 7 )'],
      wrong: ['(x+7)(x+7)', '(x-7)^2', '(x+49)(x-1)'],
      invalid: ['(x+7)(x-7', 'x+7)(x-7)'],
      unsimplified: ['x^2-49', 'x*x-49'],
    })
  })

  it('accepts a repeated factor written either way', () => {
    expectStatus(algebraic('(x+3)^2', { requireFactored: true }), {
      correct: ['(x+3)^2', '(3+x)^2', '(x+3)(x+3)'],
      wrong: ['(x-3)^2', '(x+3)^3'],
      invalid: [],
      unsimplified: ['x^2+6x+9'],
    })
  })

  it('works with two variables', () => {
    expectStatus(algebraic('(2x+3y)(2x-3y)', { requireFactored: true }), {
      correct: ['(3y+2x)(2x-3y)', '(2x-3y)(2x+3y)'],
      wrong: ['(2x+3y)^2', '(3x+2y)(3x-2y)'],
      invalid: [],
      unsimplified: ['4x^2-9y^2'],
    })
  })

  it('isFactoredForm needs two non-constant factors', () => {
    expect(isFactoredForm(parseExpression('(x+1)(x-1)'))).toBe(true)
    expect(isFactoredForm(parseExpression('2(x+1)'))).toBe(false)
    expect(isFactoredForm(parseExpression('x^2-1'))).toBe(false)
    expect(isFactoredForm(parseExpression('(x+1)^2'))).toBe(true)
  })
})

describe('Normalization and parsing', () => {
  it('accepts Unicode and ASCII operators interchangeably', () => {
    expect(eq('3×4', '12')).toBe(true)
    expect(eq('3·4', '12')).toBe(true)
    expect(eq('3*4', '12')).toBe(true)
    expect(eq('24÷2', '12')).toBe(true)
    expect(eq('15−3', '12')).toBe(true)
    expect(eq('{2+1}[4]', '12')).toBe(true)
  })

  it('applies standard precedence', () => {
    expect(eq('-2^2', '-4')).toBe(true)
    expect(eq('2^3^2', '512')).toBe(true)
    expect(eq('1/2x', 'x/2')).toBe(true)
    expect(eq('2√3', '√12')).toBe(true)
    expect(eq('2^-1', '1/2')).toBe(true)
    expect(eq('5!/3!', '20')).toBe(true)
  })

  it('rejects input longer than the limit', () => {
    expect(validateAnswer(algebraic('1'), '1+'.repeat(60) + '1').status).toBe('invalid')
  })

  it('counts literal fractions and percents as zero complexity', () => {
    expect(complexity(parseExpression('3/8'))).toBe(0)
    expect(complexity(parseExpression('-37.5%'))).toBe(0)
    expect(complexity(parseExpression('2^2025'))).toBe(1)
    expect(complexity(parseExpression('(x+7)(x-7)'))).toBe(3)
  })
})
