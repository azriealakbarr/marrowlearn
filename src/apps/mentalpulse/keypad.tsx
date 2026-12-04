import { CornerDownLeft, Delete } from 'lucide-react'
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

const OPERATORS: ReadonlySet<KeypadKey> = new Set(['/', '%', '-', '.', '^', '√', '(', ')', '+', '*'])
const VARIABLES: ReadonlySet<KeypadKey> = new Set(['x', 'y', 'n'])

/** Dark tactile tile with a top highlight and a cyan press glow (text color added per key). */
const TILE =
  'border-white/10 border-t-white/20 bg-mp-key shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] active:border-mp-cyan/60 active:shadow-[0_0_14px_rgba(0,229,255,0.35)]'
/** Operator / action tile with the Pulse Purple gradient. */
const ACCENT_TILE =
  'border-mp-purple/45 border-t-mp-purple/70 bg-linear-to-b from-mp-purple/35 to-mp-key text-mp-purple-text shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_10px_rgba(108,93,211,0.22)] active:shadow-[0_0_16px_rgba(108,93,211,0.6)]'
/** Primary submit: solid Neon Blue with a dark icon. */
const SUBMIT_TILE =
  'border-mp-cyan bg-mp-cyan text-mp-canvas shadow-[0_0_18px_rgba(0,229,255,0.5)] active:shadow-[0_0_26px_rgba(0,229,255,0.85)] disabled:opacity-35 disabled:shadow-none'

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
    <div className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`} role="group" aria-label={compact ? 'Expression keypad' : 'Answer keypad'}>
      {compact && (
        <div className="grid grid-cols-5 gap-1">
          {ALGEBRAIC_LAYOUT.map((key) => (
            <KeyButton
              key={key}
              label={LABELS[key] ?? key}
              onPress={() => onKey(key)}
              className={`h-11 ${
                key === 'clear'
                  ? `${TILE} text-base text-mp-orange`
                  : VARIABLES.has(key)
                    ? `${TILE} font-serif text-xl text-mp-cyan italic`
                    : `${ACCENT_TILE} text-xl`
              }`}
            >
              {GLYPHS[key] ?? key}
            </KeyButton>
          ))}
        </div>
      )}
      <div className={`grid grid-cols-4 ${compact ? 'gap-1' : 'gap-2'}`}>
        {NUMERIC_LAYOUT.map((key) => {
          if (key === 'backspace') return <BackspaceKey key={key} onKey={onKey} height={height} />
          if (key === 'submit') {
            return (
              <KeyButton key={key} label={submitLabel} disabled={submitDisabled} onPress={() => onKey('submit')} className={`${height} ${SUBMIT_TILE}`}>
                <CornerDownLeft className="size-7" strokeWidth={2.75} aria-hidden />
              </KeyButton>
            )
          }
          return (
            <KeyButton
              key={key}
              label={LABELS[key] ?? key}
              onPress={() => onKey(key)}
              className={`${height} text-2xl ${OPERATORS.has(key) ? ACCENT_TILE : `${TILE} text-mp-text`}`}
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
      className={`${height} ${ACCENT_TILE}`}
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
      className={`flex min-w-11 items-center justify-center rounded-xl border font-semibold tabular-nums select-none transition-[transform,box-shadow,border-color] duration-100 active:scale-95 ${className}`}
    >
      {children}
    </button>
  )
}
