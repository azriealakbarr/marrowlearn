import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { DemoCard } from './data/demoDeck'

export type SwipeDirection = 'left' | 'right'

interface FlipCardProps {
  card: DemoCard
  flipped: boolean
  showReading: boolean
  onFlip: () => void
  /** Called after the fly-out animation when a revealed card is swiped past the threshold. */
  onSwipe: (direction: SwipeDirection) => void
}

const TAP_SLOP_PX = 8
const SWIPE_THRESHOLD_PX = 90
const FLY_OUT_MS = 220

export function FlipCard({ card, flipped, showReading, onFlip, onSwipe }: FlipCardProps) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startX = useRef<number | null>(null)
  const moved = useRef(false)
  const locked = useRef(false)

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

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={flipped ? `Arti: ${card.meaning}. Geser untuk menilai.` : `${card.term}. Ketuk untuk membalik.`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      className="relative h-full w-full touch-none select-none perspective-distant outline-none focus-visible:ring-2 focus-visible:ring-(--accent) rounded-3xl"
      style={{
        transform: `translateX(${dx}px) rotate(${dx / 18}deg)`,
        transition: dragging ? 'none' : `transform ${FLY_OUT_MS}ms ease-out`,
      }}
    >
      <div
        className={`relative h-full w-full transform-3d transition-transform duration-500 ${flipped ? 'rotate-y-180' : ''}`}
      >
        {/* Front */}
        <div className="absolute inset-0 flex flex-col rounded-3xl border border-white/10 bg-slate-900 p-5 shadow-xl backface-hidden">
          <CardMeta card={card} />
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <p className="text-5xl font-bold leading-tight break-words text-white">{card.term}</p>
            {card.reading && (
              <p
                className={`text-xl font-medium text-(--accent-text) transition-opacity ${showReading ? 'opacity-100' : 'opacity-0'}`}
                aria-hidden={!showReading}
              >
                {card.reading}
              </p>
            )}
          </div>
          <p className="text-center text-sm text-slate-400">Ketuk untuk membalik</p>
        </div>

        {/* Back */}
        <div className="absolute inset-0 flex rotate-y-180 flex-col rounded-3xl border border-(--accent)/40 bg-slate-900 p-5 shadow-xl backface-hidden">
          <CardMeta card={card} />
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="text-lg text-slate-400">
              {card.term}
              {card.reading && <span className="ml-2 text-(--accent-text)">{card.reading}</span>}
            </p>
            <p className="text-4xl font-bold text-white">{card.meaning}</p>
            <div className="mt-4 w-full rounded-2xl bg-white/5 p-3 text-left">
              <p className="text-base text-slate-100">{card.example}</p>
              <p className="text-sm text-slate-400">{card.exampleMeaning}</p>
            </div>
            <p className="mt-2 w-full rounded-2xl bg-(--accent-soft) p-3 text-left text-sm text-(--accent-text)">
              💡 {card.note}
            </p>
          </div>
          <p className="text-center text-sm text-slate-400">← Lagi · Geser · Bagus →</p>
        </div>
      </div>

      {/* Swipe intent stamps */}
      <span
        className="pointer-events-none absolute top-5 left-5 rounded-xl border-2 border-emerald-400 px-3 py-1 text-lg font-bold text-emerald-400"
        style={{ opacity: showGood ? progress : 0 }}
      >
        BAGUS
      </span>
      <span
        className="pointer-events-none absolute top-5 right-5 rounded-xl border-2 border-rose-400 px-3 py-1 text-lg font-bold text-rose-400"
        style={{ opacity: showAgain ? progress : 0 }}
      >
        LAGI
      </span>
    </div>
  )
}

function CardMeta({ card }: { card: DemoCard }) {
  return (
    <div className="flex items-center justify-between text-xs font-medium tracking-wide text-slate-400 uppercase">
      <span className="rounded-full bg-white/5 px-2.5 py-1">{card.languageLabel}</span>
      <span>{card.topic}</span>
    </div>
  )
}
