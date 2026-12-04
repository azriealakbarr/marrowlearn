/** "Mental" in white + "Pulse" in Energy Lime. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      <span className="text-mp-text">Mental</span>
      <span className="text-mp-lime">Pulse</span>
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
