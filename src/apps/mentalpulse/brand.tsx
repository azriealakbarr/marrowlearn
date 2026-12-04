interface BrandProps {
  className?: string
  'aria-hidden'?: boolean
}

/** Heartbeat path shared by the emblem and the wordmark glyph (32×32 box). */
const PULSE_PATH = 'M4 17h6l2.4-6 4.2 13 3.2-9.5 1.7 2.5H28'

/**
 * MentalPulse emblem: a depleting pulse ring (the in-app fluency timer) crossed by a lime heartbeat.
 * The ring uses `currentColor` (cyan via the theme's accent text, white on the Hub's purple active tab);
 * the heartbeat keeps a dark outline so it stays readable on both. Matches the Hub's `AppIcon` shape.
 */
export function MentalPulseEmblem({ className, 'aria-hidden': ariaHidden = true }: BrandProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden={ariaHidden} focusable="false">
      <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" />
      {/* Three-quarter arc, starting at 12 o'clock and running clockwise. */}
      <path d="M16 3a13 13 0 1 1-13 13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d={PULSE_PATH} fill="none" stroke="#0A0D12" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={PULSE_PATH} fill="none" stroke="#39FF14" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * HUD wordmark: monospaced, uppercase and widely tracked, like a readout. "MENTAL" in white,
 * a heartbeat glyph, then "PULSE" in Energy Lime with a neon glow. Scales with the font size.
 */
export function MentalPulseWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center font-mono leading-none font-black tracking-[0.08em] uppercase ${className}`}>
      <span className="text-mp-text">Mental</span>
      <svg viewBox="2 4 28 24" className="mx-[0.08em] h-[0.95em] w-[1.05em] shrink-0" aria-hidden focusable="false">
        <path d={PULSE_PATH} fill="none" className="stroke-mp-cyan" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-mp-lime drop-shadow-[0_0_6px_rgba(57,255,20,0.55)]">Pulse</span>
    </span>
  )
}

/** Decorative ECG waveform; stretches to the width it is given. */
export function EcgLine({ className = '', animated = false }: { className?: string; animated?: boolean }) {
  const d = 'M0 12 H58 L62 9 L65 12 H72 L76 2 L81 22 L85 7 L88 12 H104 L108 9 L112 12 H200'
  return (
    <svg viewBox="0 0 200 24" preserveAspectRatio="none" className={`h-4 ${className}`} aria-hidden focusable="false">
      <path d={d} fill="none" className="stroke-mp-lime/25" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path
        d={d}
        fill="none"
        pathLength={200}
        strokeDasharray="44 156"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        className={`stroke-mp-lime drop-shadow-[0_0_4px_rgba(57,255,20,0.8)] ${animated ? 'motion-safe:animate-mp-ecg' : ''}`}
        // Static position frames the spike; the CSS animation overrides it when motion is allowed.
        strokeDashoffset={140}
      />
    </svg>
  )
}
