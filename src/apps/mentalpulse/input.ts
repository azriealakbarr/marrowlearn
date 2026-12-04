import type { KeypadMode } from './types'

export type DigitKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
export type NumericSymbolKey = '.' | '/' | '-' | '%'
export type AlgebraicKey = 'x' | 'y' | 'n' | '^' | '√' | '(' | ')' | '+' | '*'
export type ControlKey = 'backspace' | 'clear' | 'submit'
export type KeypadKey = DigitKey | NumericSymbolKey | AlgebraicKey | ControlKey

const DIGITS: readonly DigitKey[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
const NUMERIC_KEYS: readonly KeypadKey[] = [...DIGITS, '.', '/', '-', '%', 'backspace', 'clear', 'submit']
const ALGEBRAIC_EXTRA: readonly AlgebraicKey[] = ['x', 'y', 'n', '^', '√', '(', ')', '+', '*']

export const KEYS_BY_MODE: Record<KeypadMode, ReadonlySet<KeypadKey>> = {
  numeric: new Set(NUMERIC_KEYS),
  algebraic: new Set([...NUMERIC_KEYS, ...ALGEBRAIC_EXTRA]),
}

export const MAX_INPUT: Record<KeypadMode, number> = { numeric: 14, algebraic: 40 }

/** Physical keyboard → keypad key. Returns null for keys the current mode does not offer. */
export function keyFromKeyboard(key: string, mode: KeypadMode): KeypadKey | null {
  const mapped: Record<string, KeypadKey> = {
    Backspace: 'backspace',
    Delete: 'clear',
    Escape: 'clear',
    Enter: 'submit',
    ',': '.',
    '×': '*',
    '−': '-',
    r: '√',
    R: '√',
    X: 'x',
    Y: 'y',
    N: 'n',
  }
  const candidate = (mapped[key] ?? key) as KeypadKey
  return KEYS_BY_MODE[mode].has(candidate) ? candidate : null
}

/** Numeric pad: rejects sequences that can never be a valid literal (12, -0.5, 3/8, 25%). */
function applyNumeric(input: string, key: KeypadKey): string {
  if (input.length >= MAX_INPUT.numeric || input.endsWith('%')) return input
  if (key === '-') return input === '' ? '-' : input
  if (key === '%') return /\d$/.test(input) && !input.includes('/') ? input + '%' : input
  if (key === '/') return /\d$/.test(input) && !/[/.]/.test(input) ? input + '/' : input
  if (key === '.') {
    if (input.includes('/') || input.includes('.')) return input
    return /\d$/.test(input) ? input + '.' : input + '0.'
  }
  // Drop a redundant leading zero ("0" + "7" → "7", "3/0" + "4" → "3/4").
  if (/(^|[-/])0$/.test(input)) return input.slice(0, -1) + key
  return input + key
}

/** Algebraic pad: free-form expression; the validator reports malformed input. */
function applyAlgebraic(input: string, key: KeypadKey): string {
  if (input.length >= MAX_INPUT.algebraic) return input
  if (key === '.') return /\d$/.test(input) ? input + '.' : input + '0.'
  return input + key
}

/** Pure reducer for keypad edits. */
export function applyKey(input: string, key: KeypadKey, mode: KeypadMode): string {
  if (key === 'backspace') return input.slice(0, -1)
  if (key === 'clear') return ''
  if (key === 'submit' || !KEYS_BY_MODE[mode].has(key)) return input
  return mode === 'numeric' ? applyNumeric(input, key) : applyAlgebraic(input, key)
}

/** Pretty display of the raw input: real minus and times signs. */
export function displayInput(input: string): string {
  return input.replace(/-/g, '−').replace(/\*/g, '×')
}
