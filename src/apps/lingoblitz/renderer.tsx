import { Lightbulb, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { InteractionRendererProps } from '../../core/types'
import { HintDrawer } from './components/HintDrawer'
import { LanguageFlag } from './components/LanguageFlag'
import type { DemoCard } from './data/demoDeck'
import { FlipCard, type SwipeDirection } from './FlipCard'
import { languageCodeOf } from './languages'
import { RATINGS, type Rating } from './ratings'
import { speak, stopSpeaking, type SpeechRate } from './speech'

function haptic() {
  navigator.vibrate?.(10)
}

/** LingoBlitz InteractionRenderer: flip card, audio controls, grammar note drawer and the recall rating. */
export function LingoBlitzRenderer({ item: card, active, onSubmit }: InteractionRendererProps<DemoCard, Rating>) {
  const [flipped, setFlipped] = useState(false)
  const [showReading, setShowReading] = useState(true)
  const [rate, setRate] = useState<SpeechRate>(1)
  const [speechError, setSpeechError] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  // Ignores `end` events from utterances that were replaced or cancelled.
  const utteranceToken = useRef(0)

  // A new card always starts face down; reading and speed preferences carry over.
  const [shownCard, setShownCard] = useState(card)
  if (card !== shownCard) {
    setShownCard(card)
    setFlipped(false)
    setHintOpen(false)
  }
  // Audio is stopped when the app goes to the background (effect below).
  if (!active && speaking) setSpeaking(false)

  useEffect(() => {
    if (!active) {
      utteranceToken.current++
      stopSpeaking()
    }
  }, [active])

  const closeHint = useCallback(() => setHintOpen(false), [])

  function rateCard(rating: Rating) {
    haptic()
    utteranceToken.current++
    setSpeaking(false)
    stopSpeaking()
    setFlipped(false)
    onSubmit(rating)
  }

  function handleSwipe(direction: SwipeDirection) {
    rateCard(direction === 'right' ? 'good' : 'again')
  }

  function playAudio() {
    const token = ++utteranceToken.current
    const ok = speak(card.term, card.locale, rate, () => {
      if (utteranceToken.current === token) setSpeaking(false)
    })
    setSpeechError(!ok)
    setSpeaking(ok)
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
          onToggleReading={() => setShowReading((s) => !s)}
          onSwipe={handleSwipe}
        />
      </div>

      {/* Thumb zone: note, audio orb and speed */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <button
          type="button"
          onClick={() => setHintOpen(true)}
          aria-label="Grammar and nuance note"
          aria-haspopup="dialog"
          className="flex size-12 items-center justify-center justify-self-start rounded-full border border-lb-border bg-lb-surface-2 text-lb-yellow active:scale-95"
        >
          <Lightbulb className="size-5" aria-hidden />
        </button>

        <button
          type="button"
          onClick={playAudio}
          aria-label={`Play audio for ${card.term}`}
          className="relative flex size-16 items-center justify-center rounded-full bg-lb-cyan text-lb-ink shadow-[0_0_24px_rgba(0,229,255,0.45)] active:scale-95"
        >
          {speaking && (
            <span aria-hidden className="absolute inset-0 rounded-full bg-lb-cyan motion-safe:animate-pulse-ring" />
          )}
          <Volume2 className="relative size-7" strokeWidth={2.4} aria-hidden />
        </button>

        <div
          className="flex h-12 justify-self-end rounded-full border border-lb-border bg-lb-surface-2 p-0.5"
          role="group"
          aria-label="Audio speed"
        >
          {([0.75, 1] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRate(r)}
              aria-pressed={rate === r}
              className={`h-full min-w-12 rounded-full px-2 text-sm font-bold tabular-nums transition-colors ${rate === r ? 'bg-lb-cyan text-lb-ink' : 'text-lb-muted'}`}
            >
              {r === 1 ? '1.0×' : '0.75×'}
            </button>
          ))}
        </div>
      </div>
      {speechError && (
        <p className="-mt-1 text-center text-xs text-lb-coral">Audio is not supported in this browser.</p>
      )}

      {/* Thumb zone: rating */}
      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {RATINGS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => rateCard(r.id)}
              className={`flex h-14 flex-col items-center justify-center rounded-full border font-bold active:scale-[0.97] ${r.className}`}
            >
              <span>{r.label}</span>
              <span className="text-[11px] font-medium opacity-75">{r.interval}</span>
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="h-14 w-full rounded-full bg-lb-cyan text-lg font-bold text-lb-ink shadow-[0_0_20px_rgba(0,229,255,0.25)] active:scale-[0.98]"
        >
          Show answer
        </button>
      )}

      <HintDrawer
        open={hintOpen && active}
        onClose={closeHint}
        title={
          <span className="flex items-center gap-2">
            <LanguageFlag code={languageCodeOf(card.locale)} size={22} decorative />
            Grammar &amp; nuance
          </span>
        }
      >
        <p className="text-xs font-semibold tracking-wide text-lb-muted uppercase">
          {card.languageLabel} · <span lang={card.locale}>{card.term}</span>
        </p>
        <p className="mt-2 flex gap-2 rounded-2xl border border-lb-border bg-lb-surface-2 p-3 text-base leading-relaxed text-lb-text">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-lb-yellow" aria-hidden />
          <span>{card.note}</span>
        </p>
      </HintDrawer>
    </div>
  )
}
