import { Snail, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLingoContext } from '../context'
import type { Locale } from '../data/types'
import { speak, stopSpeaking, useVoiceStatus, type SpeechRate } from '../speech'

interface AudioControlsProps {
  text: string
  locale: Locale
  languageLabel: string
  /** False while the app is in the background: stops playback and blocks auto-play. */
  active: boolean
  /** Play once at the learner's last speed when mounted (Listening drill). */
  autoPlay?: boolean
  size?: 'lg' | 'sm'
}

const RATE_LABEL: Record<SpeechRate, string> = { 1: '1.0×', 0.75: '0.75×' }

/** Normal (1.0×) and slow (0.75×) pronunciation via Web Speech, with fallback messages. */
export function AudioControls({ text, locale, languageLabel, active, autoPlay = false, size = 'sm' }: AudioControlsProps) {
  const status = useVoiceStatus(locale)
  const { speechRate, setSpeechRate } = useLingoContext()
  const [playing, setPlaying] = useState<SpeechRate | null>(null)
  const autoPlayed = useRef(false)
  const unsupported = status === 'unsupported'

  function play(rate: SpeechRate) {
    setSpeechRate(rate)
    navigator.vibrate?.(8)
    const ok = speak(text, locale, rate, {
      onStart: () => setPlaying(rate),
      onEnd: () => setPlaying((current) => (current === rate ? null : current)),
    })
    if (ok) setPlaying(rate)
  }

  // Auto-play once per mount, only while the app is in the foreground.
  const rateRef = useRef(speechRate)
  useEffect(() => {
    rateRef.current = speechRate
  }, [speechRate])

  useEffect(() => {
    if (!autoPlay || autoPlayed.current || !active || unsupported) return
    autoPlayed.current = true
    const rate = rateRef.current
    speak(text, locale, rate, {
      onStart: () => setPlaying(rate),
      onEnd: () => setPlaying(null),
    })
  }, [autoPlay, active, unsupported, text, locale])

  useEffect(() => {
    if (!active) stopSpeaking()
  }, [active])

  // Unmount (also StrictMode's simulated one): stop speech and allow auto-play on the next mount.
  useEffect(
    () => () => {
      stopSpeaking()
      autoPlayed.current = false
    },
    [],
  )

  const big = size === 'lg'
  const buttonBase = `flex flex-1 items-center justify-center gap-2 rounded-2xl font-semibold transition-transform active:scale-[0.97] disabled:opacity-40 ${
    big ? 'h-16 text-lg' : 'h-12 text-sm'
  }`

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex gap-2" role="group" aria-label={`Pronunciation in ${languageLabel}`}>
        {([1, 0.75] as const).map((rate) => {
          const Icon = rate === 1 ? Volume2 : Snail
          const isPlaying = playing === rate
          return (
            <button
              key={rate}
              type="button"
              disabled={unsupported}
              onClick={() => play(rate)}
              aria-label={`Play ${rate === 1 ? 'at normal speed' : 'slowly'} (${RATE_LABEL[rate]})`}
              className={`${buttonBase} ${
                rate === 1 ? 'bg-(--accent) text-white' : 'bg-(--accent-soft) text-(--accent-text)'
              } ${isPlaying ? 'ring-2 ring-white/60' : ''}`}
            >
              <Icon className={`${big ? 'size-6' : 'size-5'} ${isPlaying ? 'animate-pulse' : ''}`} aria-hidden />
              {RATE_LABEL[rate]}
            </button>
          )
        })}
      </div>
      {unsupported && (
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-amber-300">
          <VolumeX className="size-3.5" aria-hidden /> Audio is not available in this browser.
        </p>
      )}
      {status === 'fallback' && (
        <p className="text-center text-xs text-amber-300">
          No {languageLabel} voice is installed on this device; the accent may be off.
        </p>
      )}
    </div>
  )
}
