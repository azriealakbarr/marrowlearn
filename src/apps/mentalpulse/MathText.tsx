import type { MathToken } from './data/demoProblems'

/** Lightweight math renderer: plain text, stacked CSS fractions and a Σ with limits. */
export function MathText({ tokens }: { tokens: readonly MathToken[] }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold text-white">
      {tokens.map((token, i) => {
        switch (token.kind) {
          case 'text':
            return <span key={i}>{token.value}</span>
          case 'frac':
            return <Fraction key={i} num={token.num} den={token.den} />
          case 'sum':
            return (
              <span key={i} className="inline-flex flex-col items-center leading-none">
                <span className="text-[0.4em]">{token.upper}</span>
                <span className="text-[1.3em] leading-[1.1]" aria-label="jumlah">
                  Σ
                </span>
                <span className="text-[0.4em]">{token.lower}</span>
              </span>
            )
        }
      })}
    </span>
  )
}

export function Fraction({ num, den }: { num: string; den: string }) {
  return (
    <span className="inline-flex flex-col items-center text-[0.8em] leading-tight" aria-label={`${num} per ${den}`}>
      <span className="px-1">{num}</span>
      <span className="w-full border-t-2 border-current" />
      <span className="px-1">{den}</span>
    </span>
  )
}
