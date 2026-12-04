import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface HintDrawerProps {
  open: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
}

/**
 * Bottom sheet for grammar / particle / gender / tone notes. The backdrop is only lightly dimmed
 * and the sheet is capped in height, so the card stays visible behind it.
 */
export function HintDrawer({ open, title, onClose, children }: HintDrawerProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('keydown', handleKey)
      returnFocus?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 animate-fade-in bg-black/45" onClick={onClose} aria-hidden />
      <div className="pointer-events-none relative mx-auto flex h-full max-w-md flex-col justify-end">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="pb-safe pointer-events-auto max-h-[55%] animate-sheet-up overflow-y-auto rounded-t-2xl border-t border-lb-border bg-lb-surface px-5 pt-2 shadow-[0_-12px_32px_rgba(0,0,0,0.45)]"
        >
          <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-lb-border" aria-hidden />
          <div className="flex items-center gap-3">
            <h2 id={titleId} className="min-w-0 flex-1 text-base font-bold text-lb-text">
              {title}
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 flex size-11 items-center justify-center rounded-full text-lb-muted outline-none hover:text-lb-text focus-visible:ring-2 focus-visible:ring-lb-cyan active:bg-white/5"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="pt-1 pb-4">{children}</div>
        </div>
      </div>
    </div>
  )
}
