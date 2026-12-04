import { Languages, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { InteractionRendererProps } from '../../core/types'
import type { DemoCard } from './data/demoDeck'
import { FlipCard, type SwipeDirection } from './FlipCard'
import { RATINGS, type Rating } from './ratings'
import { speak, stopSpeaking, type SpeechRate } from './speech'

function haptic() {
  navigator.vibrate?.(10)
}

/** LingoBlitz InteractionRenderer: flip card, audio controls and the recall rating. */
export function LingoBlitzRenderer({ item: card, active, onSubmit }: InteractionRendererProps<DemoCard, Rating>) {
  const [flipped, setFlipped] = useState(false)
  const [showReading, setShowReading] = useState(true)
  const [rate, setRate] = useState<SpeechRate>(1)
  const [speechError, setSpeechError] = useState(false)

  // A new card always starts face down; reading and speed preferences carry over.
  const [shownCard, setShownCard] = useState(card)
  if (card !== shownCard) {
    setShownCard(card)
    setFlipped(false)
  }

  useEffect(() => {
    if (!active) stopSpeaking()
  }, [active])

  function rateCard(rating: Rating) {
    haptic()
    stopSpeaking()
    setFlipped(false)
    onSubmit(rating)
  }

  function handleSwipe(direction: SwipeDirection) {
    rateCard(direction === 'right' ? 'good' : 'again')
  }

  function playAudio() {
    setSpeechError(!speak(card.term, card.locale, rate))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Card */}
      <div className="min-h-0 flex-1">
        <FlipCard
          key={card.id}
          card={card}
          flipped={flipped}
          showReading={showReading}
          onFlip={() => setFlipped((f) => !f)}
          onSwipe={handleSwipe}
        />
      </div>

      {/* Thumb zone: audio controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={playAudio}
          aria-label={`Play audio for ${card.term}`}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-(--accent-soft) font-semibold text-(--accent-text) active:scale-[0.98]"
        >
          <Volume2 className="size-5" aria-hidden />
          Listen
        </button>
        <div className="flex h-12 rounded-2xl bg-white/5 p-0.5" role="group" aria-label="Audio speed">
          {([0.75, 1] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRate(r)}
              aria-pressed={rate === r}
              className={`min-w-12 rounded-xl px-2 text-sm font-semibold ${rate === r ? 'bg-(--accent) text-white' : 'text-slate-400'}`}
            >
              {r === 1 ? '1×' : '0.75×'}
            </button>
          ))}
        </div>
        {card.reading && (
          <button
            type="button"
            onClick={() => setShowReading((s) => !s)}
            aria-pressed={showReading}
            aria-label="Show romanization"
            className={`flex size-12 items-center justify-center rounded-2xl ${showReading ? 'bg-(--accent-soft) text-(--accent-text)' : 'bg-white/5 text-slate-400'}`}
          >
            <Languages className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {speechError && (
        <p className="-mt-1 text-center text-xs text-amber-300">Audio is not supported in this browser.</p>
      )}

      {/* Thumb zone: rating */}
      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {RATINGS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => rateCard(r.id)}
              className={`flex h-14 flex-col items-center justify-center rounded-2xl font-semibold ${r.className}`}
            >
              <span>{r.label}</span>
              <span className="text-[11px] font-normal opacity-70">{r.interval}</span>
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="h-14 w-full rounded-2xl bg-(--accent) text-lg font-semibold text-white active:scale-[0.98]"
        >
          Show answer
        </button>
      )}
    </div>
  )
}
