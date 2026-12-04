import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { LanguageFlag } from './components/LanguageFlag'
import type { DemoCard } from './data/demoDeck'
import { isCjk, languageCodeOf, READING_LABELS } from './languages'

export type SwipeDirection = 'left' | 'right'

interface FlipCardProps {
  card: DemoCard
  flipped: boolean
  showReading: boolean
  onFlip: () => void
  onToggleReading: () => void
  /** Called after the fly-out animation when a revealed card is swiped past the threshold. */
  onSwipe: (direction: SwipeDirection) => void
}

const TAP_SLOP_PX = 8
const SWIPE_THRESHOLD_PX = 90
const FLY_OUT_MS = 220

const FACE =
  'absolute inset-0 flex flex-col rounded-3xl border border-lb-cyan/35 bg-linear-to-b from-lb-surface-2 to-lb-surface p-5 pb-16 shadow-[0_0_24px_rgba(0,229,255,0.12)] backface-hidden'

export function FlipCard({ card, flipped, showReading, onFlip, onToggleReading, onSwipe }: FlipCardProps) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startX = useRef<number | null>(null)
  const moved = useRef(false)
  const locked = useRef(false)

  const code = languageCodeOf(card.locale)
  const cjk = isCjk(code)

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (locked.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    startX.current = e.clientX
    moved.current = false
    setDragging(true)
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (startX.current === null) return
    const delta = e.clientX - startX.current
    if (Math.abs(delta) > TAP_SLOP_PX) moved.current = true
    // Before reveal the card only wobbles: rating requires seeing the answer first.
    setDx(flipped ? delta : delta * 0.2)
  }

  function finishGesture() {
    startX.current = null
    setDragging(false)
  }

  function handlePointerUp() {
    if (startX.current === null) return
    finishGesture()

    if (!moved.current) {
      setDx(0)
      onFlip()
      return
    }
    if (flipped && Math.abs(dx) >= SWIPE_THRESHOLD_PX) {
      const direction: SwipeDirection = dx > 0 ? 'right' : 'left'
      locked.current = true
      setDx((dx > 0 ? 1 : -1) * window.innerWidth * 1.2)
      window.setTimeout(() => onSwipe(direction), FLY_OUT_MS)
      return
    }
    setDx(0)
  }

  function handlePointerCancel() {
    finishGesture()
    setDx(0)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onFlip()
    }
  }

  const progress = Math.min(Math.abs(dx) / SWIPE_THRESHOLD_PX, 1)
  const showGood = flipped && dx > 0
  const showAgain = flipped && dx < 0
  const readingLabel = READING_LABELS[code] ?? 'Reading'

  return (
    // Static stack: the muted silhouettes stay put while the top card is dragged.
    <div className="relative h-full w-full pb-3">
      <div
        aria-hidden
        className="absolute inset-x-5 top-4 bottom-0 rotate-[2.5deg] rounded-3xl border border-lb-border/70 bg-lb-surface/60"
      />
      <div
        aria-hidden
        className="absolute inset-x-2.5 top-2 bottom-1.5 -rotate-[1.5deg] rounded-3xl border border-lb-border bg-lb-surface"
      />

      <div
        className="relative h-full w-full"
        style={{
          transform: `translateX(${dx}px) rotate(${dx / 18}deg)`,
          transition: dragging ? 'none' : `transform ${FLY_OUT_MS}ms ease-out`,
        }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-label={flipped ? `Meaning: ${card.meaning}. Swipe to rate.` : `${card.term}. Tap to flip.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onKeyDown={handleKeyDown}
          className="relative h-full w-full touch-none rounded-3xl outline-none select-none perspective-distant focus-visible:ring-2 focus-visible:ring-lb-cyan"
        >
          <div
            className={`relative h-full w-full transition-transform duration-500 transform-3d ${flipped ? 'rotate-y-180' : ''}`}
          >
            {/* Front */}
            <div className={FACE}>
              <CardMeta card={card} flipped={false} />
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
                <p
                  lang={card.locale}
                  className={`font-bold break-words text-lb-text ${cjk ? 'text-7xl leading-none tracking-wide' : 'text-5xl leading-tight'}`}
                >
                  {card.term}
                </p>
                {card.reading && (
                  <p
                    className={`text-xl font-semibold tracking-wide text-lb-cyan transition-opacity duration-300 ${showReading ? 'opacity-100' : 'opacity-0'}`}
                    aria-hidden={!showReading}
                  >
                    {card.reading}
                  </p>
                )}
              </div>
            </div>

            {/* Back */}
            <div className={`${FACE} rotate-y-180`}>
              <CardMeta card={card} flipped />
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-hidden text-center">
                <p className="text-lg text-lb-muted">
                  <span lang={card.locale}>{card.term}</span>
                  {card.reading && <span className="ml-2 font-medium text-lb-cyan">{card.reading}</span>}
                </p>
                <p className="text-4xl font-bold text-lb-text">{card.meaning}</p>
                <div className="mt-3 w-full rounded-2xl border border-lb-border bg-lb-canvas/50 p-3 text-left">
                  <p lang={card.locale} className="text-base text-lb-text">
                    {card.example}
                  </p>
                  <p className="text-sm text-lb-muted">{card.exampleMeaning}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar sits on top of both faces, outside the flip button so the switch is its own control. */}
        <div className="pointer-events-none absolute inset-x-5 bottom-2.5 flex h-11 items-center justify-between gap-2">
          <span className="text-xs font-medium text-lb-muted">{flipped ? 'Swipe or rate below' : 'Tap to flip'}</span>
          {card.reading && (
            <button
              type="button"
              role="switch"
              aria-checked={showReading}
              onClick={onToggleReading}
              className="pointer-events-auto flex h-11 items-center gap-2 rounded-full pr-1 pl-2 text-xs font-semibold text-lb-muted outline-none focus-visible:ring-2 focus-visible:ring-lb-cyan"
            >
              {readingLabel}
              <span
                aria-hidden
                className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${showReading ? 'bg-lb-cyan' : 'bg-lb-border'}`}
              >
                <span
                  className={`size-5 rounded-full shadow transition-transform ${showReading ? 'translate-x-5 bg-lb-ink' : 'translate-x-0 bg-lb-muted'}`}
                />
              </span>
            </button>
          )}
        </div>

        {/* Swipe intent stamps */}
        <span
          className="pointer-events-none absolute top-16 left-5 -rotate-6 rounded-xl border-2 border-lb-emerald px-3 py-1 text-lg font-black text-lb-emerald italic"
          style={{ opacity: showGood ? progress : 0 }}
        >
          GOOD
        </span>
        <span
          className="pointer-events-none absolute top-16 right-5 rotate-6 rounded-xl border-2 border-lb-coral px-3 py-1 text-lg font-black text-lb-coral italic"
          style={{ opacity: showAgain ? progress : 0 }}
        >
          AGAIN
        </span>
      </div>
    </div>
  )
}

function CardMeta({ card, flipped }: { card: DemoCard; flipped: boolean }) {
  // Direction hints light up once the card can be rated.
  const arrow = 'flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors'
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden
        className={`${arrow} ${flipped ? 'border-lb-coral/50 text-lb-coral' : 'border-lb-border text-lb-muted/60'}`}
      >
        <ArrowLeft className="size-3.5" />
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
        <LanguageFlag code={languageCodeOf(card.locale)} size={22} decorative />
        <span className="truncate text-xs font-semibold tracking-wide text-lb-muted uppercase">
          <span className="text-lb-text">{card.languageLabel}</span> · {card.topic}
        </span>
      </div>
      <span
        aria-hidden
        className={`${arrow} ${flipped ? 'border-lb-emerald/50 text-lb-emerald' : 'border-lb-border text-lb-muted/60'}`}
      >
        <ArrowRight className="size-3.5" />
      </span>
    </div>
  )
}
