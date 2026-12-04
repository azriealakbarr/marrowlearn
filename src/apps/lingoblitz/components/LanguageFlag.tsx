import { useId, type ReactNode } from 'react'
import { LANGUAGES } from '../data/languages'
import type { LanguageCode } from '../data/types'

interface LanguageFlagProps {
  code: LanguageCode
  /** Badge diameter in px. */
  size?: number
  /** Show the uppercase language code (EN, ES, …) under the badge. */
  showCode?: boolean
  /** Hide from assistive tech when the language name is already shown next to the flag. */
  decorative?: boolean
  className?: string
}

/**
 * Circular vector flag badge. Pure inline SVG, so it renders the same on every
 * platform (Windows has no flag emoji glyphs) and works offline.
 */
export function LanguageFlag({ code, size = 28, showCode = false, decorative = false, className = '' }: LanguageFlagProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const name = LANGUAGES[code].label
  const { viewBox, art } = FLAGS[code](`lbf-${uid}`)

  return (
    <span className={`inline-flex shrink-0 flex-col items-center gap-1 ${className}`}>
      <span
        className="block overflow-hidden rounded-full ring-1 ring-white/15"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox={viewBox}
          className="block size-full"
          preserveAspectRatio="xMidYMid slice"
          {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${name} flag` })}
        >
          {art}
        </svg>
      </span>
      {showCode && (
        <span className="text-[10px] leading-none font-bold tracking-wider text-lb-muted" aria-hidden={decorative}>
          {code.toUpperCase()}
        </span>
      )}
    </span>
  )
}

type FlagArt = (id: string) => { viewBox: string; art: ReactNode }

/** Points of a five-pointed star; `rotation` is the angle (radians) of the first tip. */
function star(cx: number, cy: number, r: number, rotation = -Math.PI / 2): string {
  const points: string[] = []
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.382
    const angle = rotation + (i * Math.PI) / 5
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`)
  }
  return points.join(' ')
}

/** One Korean trigram: `true` = solid bar, `false` = broken bar. Drawn centred, then placed. */
function Trigram({ lines, x, y, angle }: { lines: readonly boolean[]; x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="#000">
      {lines.map((solid, i) => {
        const top = -1.65 + i * 1.25
        return solid ? (
          <rect key={i} x={-2.2} y={top} width={4.4} height={0.8} />
        ) : (
          <g key={i}>
            <rect x={-2.2} y={top} width={1.95} height={0.8} />
            <rect x={0.25} y={top} width={1.95} height={0.8} />
          </g>
        )
      })}
    </g>
  )
}

// Big star and the four small stars, each small star pointing at the big one.
const ZH_BIG = { x: 7, y: 8.2, r: 3.4 }
const ZH_SMALL = [
  [12.2, 4.4],
  [14.3, 6.9],
  [14.3, 10],
  [12.2, 12.5],
] as const

const FLAGS: Readonly<Record<LanguageCode, FlagArt>> = {
  // Union Jack; the viewBox crops the centre square of the 60×30 design.
  en: (id) => ({
    viewBox: '15 0 30 30',
    art: (
      <>
        <clipPath id={`${id}-t`}>
          <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
        </clipPath>
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="4" clipPath={`url(#${id}-t)`} />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </>
    ),
  }),
  es: () => ({
    viewBox: '0 0 30 30',
    art: (
      <>
        <rect width="30" height="30" fill="#AA151B" />
        <rect y="7.5" width="30" height="15" fill="#F1BF00" />
        {/* Minimal crest: two pillars, crown and shield */}
        <rect x="6.6" y="11.6" width="1.1" height="6.4" rx="0.3" fill="#C9C9C9" />
        <rect x="14.3" y="11.6" width="1.1" height="6.4" rx="0.3" fill="#C9C9C9" />
        <path d="M8.6 10.6h4.8l-.45-1.5-.95.55-.95-.85-.95.85-.95-.55z" fill="#C8A600" />
        <path d="M8.6 11.4h4.8v3.9a2.4 2.4 0 0 1-4.8 0z" fill="#AA151B" stroke="#C8A600" strokeWidth="0.6" />
        <rect x="10.55" y="12.6" width="0.9" height="2.6" fill="#F1BF00" />
      </>
    ),
  }),
  fr: () => ({
    viewBox: '0 0 30 30',
    art: (
      <>
        <rect width="10" height="30" fill="#002654" />
        <rect x="10" width="10" height="30" fill="#FFFFFF" />
        <rect x="20" width="10" height="30" fill="#CE1126" />
      </>
    ),
  }),
  de: () => ({
    viewBox: '0 0 30 30',
    art: (
      <>
        <rect width="30" height="10" fill="#000000" />
        <rect y="10" width="30" height="10" fill="#DD0000" />
        <rect y="20" width="30" height="10" fill="#FFCE00" />
      </>
    ),
  }),
  ja: () => ({
    viewBox: '0 0 30 30',
    art: (
      <>
        <rect width="30" height="30" fill="#FFFFFF" />
        <circle cx="15" cy="15" r="8.5" fill="#BC002D" />
      </>
    ),
  }),
  ko: () => ({
    viewBox: '0 0 30 30',
    art: (
      <>
        <rect width="30" height="30" fill="#FFFFFF" />
        <g transform="rotate(33.7 15 15)">
          <circle cx="15" cy="15" r="6" fill="#0047A0" />
          <path d="M9 15 A6 6 0 0 1 21 15 A3 3 0 0 0 15 15 A3 3 0 0 1 9 15 Z" fill="#CD2E3A" />
        </g>
        <Trigram lines={[true, true, true]} x={7.1} y={7.1} angle={-45} />
        <Trigram lines={[false, true, false]} x={22.9} y={7.1} angle={45} />
        <Trigram lines={[false, false, false]} x={22.9} y={22.9} angle={-45} />
        <Trigram lines={[true, false, true]} x={7.1} y={22.9} angle={45} />
      </>
    ),
  }),
  zh: () => ({
    viewBox: '0 0 20 20',
    art: (
      <>
        <rect width="20" height="20" fill="#EE1C25" />
        <polygon points={star(ZH_BIG.x, ZH_BIG.y, ZH_BIG.r)} fill="#FFDE00" />
        {ZH_SMALL.map(([x, y]) => (
          <polygon key={`${x}-${y}`} points={star(x, y, 1.1, Math.atan2(ZH_BIG.y - y, ZH_BIG.x - x))} fill="#FFDE00" />
        ))}
      </>
    ),
  }),
}
