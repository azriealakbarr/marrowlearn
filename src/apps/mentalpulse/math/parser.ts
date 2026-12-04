import { ratFromDecimal, type Rational } from './rational'

export type VariableName = 'x' | 'y' | 'n'

export type Node =
  | { type: 'num'; value: Rational; text: string }
  | { type: 'var'; name: VariableName }
  | { type: 'neg'; arg: Node }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: Node; right: Node }
  | { type: 'sqrt'; arg: Node }
  | { type: 'pct'; arg: Node }
  | { type: 'fact'; arg: Node }

export const MAX_INPUT_LENGTH = 80

export class ParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ParseError'
  }
}

/**
 * Canonical spelling of user input: no whitespace, ASCII operators, `.` decimals, `()` groups.
 * `2^{2025}` → `2^(2025)`, `0,5` → `0.5`, `3 × 4` → `3*4`, `sqrt(2)` → `√(2)`.
 */
export function normalizeInput(raw: string): string {
  return raw
    .replace(/\s+/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[×·⋅∙*]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/,/g, '.')
    .replace(/[{[]/g, '(')
    .replace(/[}\]]/g, ')')
    .replace(/sqrt/gi, '√')
    .toLowerCase()
}

type Token =
  | { kind: 'num'; text: string }
  | { kind: 'var'; name: VariableName }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '^' | '!' | '%' | '√' | '(' | ')' }

function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < input.length) {
    const ch = input[i]
    if (/[\d.]/.test(ch)) {
      let j = i
      while (j < input.length && /[\d.]/.test(input[j])) j++
      const text = input.slice(i, j)
      if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) throw new ParseError(`Bad number "${text}"`)
      tokens.push({ kind: 'num', text })
      i = j
    } else if (ch === 'x' || ch === 'y' || ch === 'n') {
      tokens.push({ kind: 'var', name: ch })
      i++
    } else if ('+-*/^!%√()'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch as Extract<Token, { kind: 'op' }>['value'] })
      i++
    } else {
      throw new ParseError(`Unexpected "${ch}"`)
    }
  }
  return tokens
}

/**
 * Parses a math expression. Throws ParseError on malformed input.
 * `maxLength` guards learner input; internal callers (tests, verification strings) may raise it.
 */
export function parseExpression(raw: string, maxLength: number = MAX_INPUT_LENGTH): Node {
  const input = normalizeInput(raw)
  if (input === '') throw new ParseError('Empty expression')
  if (input.length > maxLength) throw new ParseError('Expression too long')
  const tokens = tokenize(input)
  let pos = 0

  const peek = (): Token | undefined => tokens[pos]
  const isOp = (t: Token | undefined, value: string): boolean => t?.kind === 'op' && t.value === value

  function expect(value: string) {
    if (!isOp(peek(), value)) throw new ParseError(`Expected "${value}"`)
    pos++
  }

  /** True when the token can begin a primary, which triggers implicit multiplication. */
  function startsPrimary(t: Token | undefined): boolean {
    return !!t && (t.kind === 'num' || t.kind === 'var' || isOp(t, '(') || isOp(t, '√'))
  }

  function parseExpr(): Node {
    let left = parseTerm()
    for (;;) {
      const t = peek()
      if (isOp(t, '+') || isOp(t, '-')) {
        pos++
        left = { type: 'bin', op: (t as { value: '+' | '-' }).value, left, right: parseTerm() }
      } else return left
    }
  }

  function parseTerm(): Node {
    let left = parseUnary()
    for (;;) {
      const t = peek()
      if (isOp(t, '*') || isOp(t, '/')) {
        pos++
        left = { type: 'bin', op: (t as { value: '*' | '/' }).value, left, right: parseUnary() }
      } else if (startsPrimary(t)) {
        left = { type: 'bin', op: '*', left, right: parsePower() }
      } else return left
    }
  }

  function parseUnary(): Node {
    if (isOp(peek(), '-')) {
      pos++
      return { type: 'neg', arg: parseUnary() }
    }
    if (isOp(peek(), '+')) {
      pos++
      return parseUnary()
    }
    return parsePower()
  }

  function parsePower(): Node {
    const base = parsePostfix()
    if (isOp(peek(), '^')) {
      pos++
      return { type: 'bin', op: '^', left: base, right: parseUnary() }
    }
    return base
  }

  function parsePostfix(): Node {
    let node = parsePrimary()
    for (;;) {
      if (isOp(peek(), '!')) {
        pos++
        node = { type: 'fact', arg: node }
      } else if (isOp(peek(), '%')) {
        pos++
        node = { type: 'pct', arg: node }
      } else return node
    }
  }

  function parsePrimary(): Node {
    const t = peek()
    if (!t) throw new ParseError('Unexpected end of expression')
    if (t.kind === 'num') {
      pos++
      return { type: 'num', value: ratFromDecimal(t.text), text: t.text }
    }
    if (t.kind === 'var') {
      pos++
      return { type: 'var', name: t.name }
    }
    if (isOp(t, '(')) {
      pos++
      const inner = parseExpr()
      expect(')')
      return inner
    }
    if (isOp(t, '√')) {
      pos++
      // √ binds to the next atom: √5, √x, √(a+b), √√16, and allows a sign: √-4 (domain error later).
      if (isOp(peek(), '-')) {
        pos++
        return { type: 'sqrt', arg: { type: 'neg', arg: parsePostfix() } }
      }
      return { type: 'sqrt', arg: parsePostfix() }
    }
    throw new ParseError(`Unexpected "${t.kind === 'op' ? t.value : ''}"`)
  }

  const tree = parseExpr()
  if (pos < tokens.length) throw new ParseError('Unexpected trailing input')
  return tree
}
