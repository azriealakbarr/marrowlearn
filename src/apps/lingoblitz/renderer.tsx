import { Languages, RotateCcw, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { AppScreenProps } from '../../core/types'
import { DEMO_DECK } from './data/demoDeck'
import { FlipCard, type SwipeDirection } from './FlipCard'
import { speak, stopSpeaking, type SpeechRate } from './speech'

type Rating = 'again' | 'hard' | 'good' | 'easy'

const RATINGS: readonly { id: Rating; label: string; interval: string; className: string }[] = [
  { id: 'again', label: 'Lagi', interval: '<1m', className: 'bg-rose-500/15 text-rose-300 active:bg-rose-500/30' },
  { id: 'hard', label: 'Sulit', interval: '6m', className: 'bg-amber-500/15 text-amber-300 active:bg-amber-500/30' },
  { id: 'good', label: 'Bagus', interval: '1h', className: 'bg-emerald-500/15 text-emerald-300 active:bg-emerald-500/30' },
  { id: 'easy', label: 'Mudah', interval: '4h', className: 'bg-sky-500/15 text-sky-300 active:bg-sky-500/30' },
]

const EMPTY_TALLY: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 }

function haptic() {
  navigator.vibrate?.(10)
}

export function LingoBlitzScreen({ active }: AppScreenProps) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showReading, setShowReading] = useState(true)
  const [rate, setRate] = useState<SpeechRate>(1)
  const [tally, setTally] = useState(EMPTY_TALLY)
  const [speechError, setSpeechError] = useState(false)

  const card = DEMO_DECK[index]
  const done = index >= DEMO_DECK.length

  useEffect(() => {
    if (!active) stopSpeaking()
  }, [active])

  function rateCard(rating: Rating) {
    haptic()
    stopSpeaking()
    setTally((t) => ({ ...t, [rating]: t[rating] + 1 }))
    setFlipped(false)
    setIndex((i) => i + 1)
  }

  function handleSwipe(direction: SwipeDirection) {
    rateCard(direction === 'right' ? 'good' : 'again')
  }

  function playAudio() {
    if (!card) return
    const ok = speak(card.term, card.locale, rate)
    setSpeechError(!ok)
  }

  function restart() {
    setIndex(0)
    setFlipped(false)
    setTally(EMPTY_TALLY)
  }

  if (done) {
    return (
      <div className="flex h-full flex-col px-4 pb-4">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="text-5xl">🎉</p>
          <h2 className="text-2xl font-bold">Sesi demo selesai</h2>
          <div className="grid w-full grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <div key={r.id} className={`rounded-2xl p-3 ${r.className}`}>
                <p className="text-2xl font-bold">{tally[r.id]}</p>
                <p className="text-xs">{r.label}</p>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--accent) text-lg font-semibold text-white active:scale-[0.98]"
        >
          <RotateCcw className="size-5" aria-hidden /> Ulangi
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-3">
      {/* Progress */}
      <div className="flex items-center gap-3 pt-1">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-(--accent) transition-all"
            style={{ width: `${(index / DEMO_DECK.length) * 100}%` }}
          />
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {index + 1}/{DEMO_DECK.length}
        </span>
      </div>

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
          aria-label={`Putar audio ${card.term}`}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-(--accent-soft) font-semibold text-(--accent-text) active:scale-[0.98]"
        >
          <Volume2 className="size-5" aria-hidden />
          Dengar
        </button>
        <div className="flex h-12 rounded-2xl bg-white/5 p-0.5" role="group" aria-label="Kecepatan audio">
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
            aria-label="Tampilkan bacaan latin"
            className={`flex size-12 items-center justify-center rounded-2xl ${showReading ? 'bg-(--accent-soft) text-(--accent-text)' : 'bg-white/5 text-slate-400'}`}
          >
            <Languages className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {speechError && (
        <p className="-mt-1 text-center text-xs text-amber-300">Audio tidak didukung di browser ini.</p>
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
          Tampilkan jawaban
        </button>
      )}
    </div>
  )
}
