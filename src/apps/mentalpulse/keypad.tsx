import { Check, Delete } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import type { KeypadKey } from './input'
import type { KeypadMode } from './types'

/** Row-major, 4 columns. Digits sit where the thumb rests; submit is bottom-right. */
const NUMERIC_LAYOUT: readonly KeypadKey[] = ['7', '8', '9', 'backspace', '4', '5', '6', '/', '1', '2', '3', '%', '-', '0', '.', 'submit']

/** Extra row-major 5×2 block shown above the numeric pad in algebraic mode. */
const ALGEBRAIC_LAYOUT: readonly KeypadKey[] = ['x', 'y', 'n', '^', '√', '(', ')', '+', '*', 'clear']

const LABELS: Partial<Record<KeypadKey, string>> = {
  '-': 'minus',
  '/': 'fraction bar',
  '%': 'percent',
  '.': 'decimal point',
  '^': 'power',
  '√': 'square root',
  '(': 'open parenthesis',
  ')': 'close parenthesis',
  '+': 'plus',
  '*': 'times',
  clear: 'Clear answer',
}

const GLYPHS: Partial<Record<KeypadKey, string>> = { '-': '−', '*': '×', '^': 'xʸ', clear: 'AC' }

const LONG_PRESS_MS = 450

interface KeypadProps {
  mode: KeypadMode
  onKey: (key: KeypadKey) => void
  submitLabel: string
  submitDisabled?: boolean
}

/**
 * Context-aware pad built from plain buttons, so the native OS keyboard never opens
 * (there is no focusable text input anywhere).
 */
export function Keypad({ mode, onKey, submitLabel, submitDisabled = false }: KeypadProps) {
  const compact = mode === 'algebraic'
  const height = compact ? 'h-11' : 'h-14'
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={compact ? 'Expression keypad' : 'Answer keypad'}>
      {compact && (
        <div className="grid grid-cols-5 gap-1.5">
          {ALGEBRAIC_LAYOUT.map((key) => (
            <KeyButton
              key={key}
              label={LABELS[key] ?? key}
              onPress={() => onKey(key)}
              className={`h-11 text-xl ${key === 'clear' ? 'bg-white/5 text-slate-300 text-base' : 'bg-(--accent-soft) text-(--accent-text)'} ${key === 'x' || key === 'y' || key === 'n' ? 'italic' : ''}`}
            >
              {GLYPHS[key] ?? key}
            </KeyButton>
          ))}
        </div>
      )}
      <div className={`grid grid-cols-4 ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {NUMERIC_LAYOUT.map((key) => {
          if (key === 'backspace') return <BackspaceKey key={key} onKey={onKey} height={height} />
          if (key === 'submit') {
            return (
              <KeyButton
                key={key}
                label={submitLabel}
                disabled={submitDisabled}
                onPress={() => onKey('submit')}
                className={`${height} bg-(--accent) text-white disabled:opacity-40`}
              >
                <Check className="size-7" aria-hidden />
              </KeyButton>
            )
          }
          const isOperator = key === '/' || key === '%' || key === '-' || key === '.'
          return (
            <KeyButton
              key={key}
              label={LABELS[key] ?? key}
              onPress={() => onKey(key)}
              className={`${height} text-2xl ${isOperator ? 'bg-white/5 text-(--accent-text)' : 'bg-white/10 text-white'}`}
            >
              {GLYPHS[key] ?? key}
            </KeyButton>
          )
        })}
      </div>
    </div>
  )
}

function BackspaceKey({ onKey, height }: { onKey: (key: KeypadKey) => void; height: string }) {
  const timer = useRef<number | null>(null)
  const didClear = useRef(false)

  function cancel() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <KeyButton
      label="Backspace (hold to clear)"
      className={`${height} bg-white/5 text-slate-300`}
      onPointerDown={() => {
        didClear.current = false
        cancel()
        timer.current = window.setTimeout(() => {
          didClear.current = true
          onKey('clear')
          navigator.vibrate?.(25)
        }, LONG_PRESS_MS)
      }}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onPress={() => {
        cancel()
        if (!didClear.current) onKey('backspace')
      }}
    >
      <Delete className="size-6" aria-hidden />
    </KeyButton>
  )
}

interface KeyButtonProps {
  label: string
  className: string
  children: ReactNode
  disabled?: boolean
  onPress: () => void
  onPointerDown?: () => void
  onPointerLeave?: () => void
  onPointerCancel?: () => void
}

function KeyButton({ label, className, children, disabled, onPress, onPointerDown, onPointerLeave, onPointerCancel }: KeyButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      // Keep focus off the keypad so a stray Enter/Space never re-triggers the last key.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onClick={() => {
        navigator.vibrate?.(8)
        onPress()
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex min-w-11 items-center justify-center rounded-2xl font-semibold select-none transition-transform active:scale-95 ${className}`}
    >
      {children}
    </button>
  )
}
