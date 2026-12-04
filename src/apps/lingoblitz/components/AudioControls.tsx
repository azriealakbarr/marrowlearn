import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLingoContext } from '../context'
import type { Locale } from '../data/types'
import { speak, SPEECH_RATES, stopSpeaking, useVoiceStatus, type SpeechRate } from '../speech'

interface AudioControlsProps {
  text: string
  locale: Locale
  languageLabel: string
  /** False while the app is in the background: stops playback and blocks auto-play. */
  active: boolean
  /** Play once at the learner's last speed when mounted (Listening drill). */
  autoPlay?: boolean
  size?: 'lg' | 'sm'
  /** Optional control placed left of the orb (e.g. the grammar note button). */
  start?: ReactNode
}

const RATE_LABEL: Record<SpeechRate, string> = { 1: '1.0×', 0.75: '0.75×' }

/**
 * Audio orb (plays at the chosen speed, pulses while speaking) with a 0.75× / 1.0× speed pill,
 * via Web Speech, plus fallback messages when audio or a matching voice is missing.
 */
export function AudioControls({ text, locale, languageLabel, active, autoPlay = false, size = 'sm', start }: AudioControlsProps) {
  const status = useVoiceStatus(locale)
  const { speechRate, setSpeechRate } = useLingoContext()
  const [playing, setPlaying] = useState(false)
  const autoPlayed = useRef(false)
  const unsupported = status === 'unsupported'

  function play() {
    navigator.vibrate?.(8)
    const ok = speak(text, locale, speechRate, {
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
    })
    setPlaying(ok)
  }

  // Auto-play once per mount, only while the app is in the foreground.
  const rateRef = useRef(speechRate)
  useEffect(() => {
    rateRef.current = speechRate
  }, [speechRate])

  useEffect(() => {
    if (!autoPlay || autoPlayed.current || !active || unsupported) return
    autoPlayed.current = true
    speak(text, locale, rateRef.current, {
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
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

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="justify-self-start">{start}</div>

        <button
          type="button"
          disabled={unsupported}
          onClick={play}
          aria-label={`Play ${languageLabel} audio at ${RATE_LABEL[speechRate]}`}
          className={`relative flex items-center justify-center rounded-full bg-lb-cyan text-lb-ink shadow-[0_0_24px_rgba(0,229,255,0.45)] active:scale-95 disabled:opacity-40 disabled:shadow-none ${
            big ? 'size-20' : 'size-16'
          }`}
        >
          {playing && <span aria-hidden className="absolute inset-0 rounded-full bg-lb-cyan motion-safe:animate-pulse-ring" />}
          <Volume2 className={`relative ${big ? 'size-9' : 'size-7'}`} strokeWidth={2.4} aria-hidden />
        </button>

        <div
          className="flex h-12 justify-self-end rounded-full border border-lb-border bg-lb-surface-2 p-0.5"
          role="group"
          aria-label="Audio speed"
        >
          {[...SPEECH_RATES].reverse().map((rate) => (
            <button
              key={rate}
              type="button"
              disabled={unsupported}
              onClick={() => setSpeechRate(rate)}
              aria-pressed={speechRate === rate}
              className={`h-full min-w-12 rounded-full px-2 text-sm font-bold tabular-nums transition-colors disabled:opacity-40 ${
                speechRate === rate ? 'bg-lb-cyan text-lb-ink' : 'text-lb-muted'
              }`}
            >
              {RATE_LABEL[rate]}
            </button>
          ))}
        </div>
      </div>
      {unsupported && (
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-lb-coral">
          <VolumeX className="size-3.5" aria-hidden /> Audio is not available in this browser.
        </p>
      )}
      {status === 'fallback' && (
        <p className="text-center text-xs text-lb-yellow">No {languageLabel} voice is installed on this device; the accent may be off.</p>
      )}
    </div>
  )
}
