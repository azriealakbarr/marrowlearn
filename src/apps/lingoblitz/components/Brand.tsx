interface BrandProps {
  className?: string
  'aria-hidden'?: boolean
}

/**
 * LingoBlitz emblem: yellow lightning bolt inside a speech bubble. The bubble uses `currentColor`
 * (cyan via the theme's accent text) so it stays visible on the Hub's solid-cyan active tab.
 * Matches the Hub's `AppIcon` shape.
 */
export function LingoBlitzEmblem({ className, 'aria-hidden': ariaHidden = true }: BrandProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden={ariaHidden} focusable="false">
      <path
        d="M8 4h16a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-9l-6 5v-5H8a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z"
        fill="currentColor"
      />
      <path
        d="M18.2 6.2 10.6 15.6h4.9l-2.2 6.4 8.1-10.2h-5z"
        fill="#FFE600"
        stroke="#0F172A"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Italic two-tone wordmark: "Lingo" in yellow, "Blitz" in cyan. */
export function LingoBlitzWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-black tracking-tight italic ${className}`}>
      <span className="text-lb-yellow">Lingo</span>
      <span className="text-lb-cyan">Blitz</span>
    </span>
  )
}
