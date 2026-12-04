import type { MathToken } from './types'

/** Spoken form for screen readers, e.g. "square root of 7 plus 2 square root of 10". */
function speak(tokens: readonly MathToken[]): string {
  return tokens
    .map((token) => {
      switch (token.kind) {
        case 'text':
          return token.value.replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
        case 'frac':
          return `(${speak(token.num)}) over (${speak(token.den)})`
        case 'pow':
          return `${speak(token.base)} to the power ${token.exp}`
        case 'sqrt':
          return `square root of (${speak(token.body)})`
        case 'sum':
          return `sum from ${token.lower} to ${token.upper} of`
      }
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lightweight math renderer: text, stacked fractions, superscripts, radicals and Σ with limits. */
export function MathText({ tokens }: { tokens: readonly MathToken[] }) {
  return (
    <span role="math" aria-label={speak(tokens)} className="inline-flex flex-wrap items-center justify-center font-semibold text-mp-text tabular-nums">
      <span aria-hidden className="contents">
        <Tokens tokens={tokens} />
      </span>
    </span>
  )
}

function Tokens({ tokens }: { tokens: readonly MathToken[] }) {
  return tokens.map((token, i) => {
    switch (token.kind) {
      case 'text':
        return (
          <span key={i} className="whitespace-pre">
            {token.value}
          </span>
        )
      case 'frac':
        return (
          <span key={i} className="mx-0.5 inline-flex flex-col items-center text-[0.75em] leading-tight">
            <span className="inline-flex items-center px-1">
              <Tokens tokens={token.num} />
            </span>
            <span className="w-full border-t-2 border-current" />
            <span className="inline-flex items-center px-1">
              <Tokens tokens={token.den} />
            </span>
          </span>
        )
      case 'pow':
        return (
          <span key={i} className="inline-flex items-start">
            <span className="inline-flex items-center">
              <Tokens tokens={token.base} />
            </span>
            <sup className="ml-px text-[0.55em] leading-none">{token.exp}</sup>
          </span>
        )
      case 'sqrt':
        return (
          <span key={i} className="inline-flex items-stretch">
            <span className="pr-px">√</span>
            <span className="inline-flex items-center border-t-2 border-current pt-0.5 pr-0.5">
              <Tokens tokens={token.body} />
            </span>
          </span>
        )
      case 'sum':
        return (
          <span key={i} className="mr-1 inline-flex flex-col items-center leading-none">
            <span className="text-[0.4em]">{token.upper}</span>
            <span className="text-[1.3em] leading-[1.1]">Σ</span>
            <span className="text-[0.4em]">{token.lower}</span>
          </span>
        )
    }
  })
}
