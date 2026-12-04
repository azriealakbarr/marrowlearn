import { Check, Delete } from 'lucide-react'
import { useRef, type ReactNode } from 'react'

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | '/' | '-' | '%' | 'backspace' | 'clear' | 'submit'

/** Row-major layout, 4 columns. Digits sit where the thumb rests; submit is bottom-right. */
const LAYOUT: readonly KeypadKey[] = ['7', '8', '9', 'backspace', '4', '5', '6', '/', '1', '2', '3', '%', '-', '0', '.', 'submit']

const LONG_PRESS_MS = 450

interface KeypadProps {
  onKey: (key: KeypadKey) => void
  submitLabel: string
  submitDisabled?: boolean
}

/**
 * Numeric / fraction / percent pad built from plain buttons, so the native
 * OS keyboard never opens (there is no focusable text input anywhere).
 */
export function NumericKeypad({ onKey, submitLabel, submitDisabled = false }: KeypadProps) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Keypad jawaban">
      {LAYOUT.map((key) => {
        if (key === 'backspace') return <BackspaceKey key={key} onKey={onKey} />
        if (key === 'submit') {
          return (
            <KeyButton
              key={key}
              label={submitLabel}
              disabled={submitDisabled}
              onPress={() => onKey('submit')}
              className="bg-(--accent) text-white disabled:opacity-40"
            >
              <Check className="size-7" aria-hidden />
            </KeyButton>
          )
        }
        const isOperator = key === '/' || key === '%' || key === '-' || key === '.'
        return (
          <KeyButton
            key={key}
            label={key}
            onPress={() => onKey(key)}
            className={isOperator ? 'bg-white/5 text-(--accent-text)' : 'bg-white/10 text-white'}
          >
            {key === '-' ? '−' : key}
          </KeyButton>
        )
      })}
    </div>
  )
}

function BackspaceKey({ onKey }: { onKey: (key: KeypadKey) => void }) {
  const timer = useRef<number | null>(null)
  const didClear = useRef(false)

  function cancel() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <KeyButton
      label="Hapus (tahan untuk hapus semua)"
      className="bg-white/5 text-slate-300"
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
      className={`flex h-14 items-center justify-center rounded-2xl text-2xl font-semibold select-none transition-transform active:scale-95 ${className}`}
    >
      {children}
    </button>
  )
}
