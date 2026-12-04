import { ArrowRight, Check, Grid2x2, Keyboard, Lightbulb, SkipForward } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { shuffle } from '../../core/lib/random'
import type { InteractionRendererProps } from '../../core/types'
import { AudioControls } from './components/AudioControls'
import { ChipBuilder } from './components/ChipBuilder'
import { ChoiceGrid } from './components/ChoiceGrid'
import { FeedbackPanel } from './components/FeedbackPanel'
import { LanguageBadge } from './components/LanguageBadge'
import { ReadingLine } from './components/ReadingLine'
import { useLingoContext } from './context'
import { isCjk, LANGUAGES, packLabel } from './data/languages'
import { READING_HINT } from './hints'
import { MODALITY_LABELS, type LingoItem } from './items'
import { resolveScaffold, scaffoldLevel } from './scaffold'
import type { LingoAnswer } from './validator'

type Props = InteractionRendererProps<LingoItem, LingoAnswer>

const PROMPTS = {
  recognition: 'What does this mean?',
  listening: 'Listen, then choose the meaning',
  cloze: 'Fill in the blank',
  recall: (label: string) => `Say it in ${label}`,
} as const

function termSize(text: string): string {
  const n = [...text].length
  if (n <= 3) return 'text-6xl'
  if (n <= 8) return 'text-5xl'
  if (n <= 16) return 'text-3xl'
  return 'text-2xl'
}

const randomSeed = () => Math.floor(Math.random() * 4294967296) >>> 0

/**
 * LingoBlitz InteractionRenderer. Each served item gets a fresh view (keyed by item and position),
 * so local answer state never leaks into the next card, even when a card is re-served right away.
 */
export function LingoBlitzRenderer(props: Props) {
  return <ItemView key={`${props.item.id}#${props.session.position}`} {...props} />
}

function ItemView({ item, phase, result, latencyMs, hints, active, onSubmit, onRevealHint, onNext }: Props) {
  const ctx = useLingoContext()
  const { entry, lang, modality } = item
  const info = LANGUAGES[lang]
  const cjk = isCjk(lang)
  const feedback = phase === 'feedback'
  const choiceModality = modality === 'recognition' || modality === 'listening'

  // Frozen at mount: the progress *before* this answer decides the Auto-Fade level.
  const [baseLevel] = useState(() => scaffoldLevel(ctx.progressOf(item.id)))
  const [seed] = useState(randomSeed)
  const options = useMemo(() => shuffle(item.options, seed).items, [item, seed])
  const pool = useMemo(() => shuffle(item.chipPool, seed ^ 0x9e3779b9).items, [item, seed])

  const [picked, setPicked] = useState<string | null>(null)
  const [chips, setChips] = useState<number[]>([])
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [given, setGiven] = useState<string | null>(null)

  const hint = hints.revealed[0] ?? null
  const hintAvailable = hints.total > 0 && hints.revealed.length === 0
  /** For JA/KO/ZH every hint except Listening's transcript is the romanization. */
  const readingHint = cjk && modality !== 'listening'
  const peeked = hints.revealed.some((h) => h.label === READING_HINT)
  const level = resolveScaffold(baseLevel, ctx.romanization, peeked, phase)
  /** Romanization shown inline (Recognition, Cloze); Recall only gets it as a hint. */
  const inlineReading = cjk && (modality === 'recognition' || modality === 'cloze')
  const readingAlreadyVisible = inlineReading && resolveScaffold(baseLevel, ctx.romanization, false, phase) === 'full'
  const showHintButton = !feedback && hintAvailable && !readingAlreadyVisible
  const peek = hints.canReveal ? onRevealHint : undefined
  const joiner = lang === 'ja' || lang === 'zh' ? '' : ' '

  // Haptic feedback when an item resolves.
  useEffect(() => {
    if (!feedback) return
    navigator.vibrate?.(result?.status === 'correct' ? [10, 40, 10] : 60)
  }, [feedback, result])

  function submit(answer: LingoAnswer, display: string | null) {
    if (phase !== 'answering') return
    setGiven(display)
    onSubmit(answer)
  }

  function pickOption(option: string) {
    if (feedback) return
    setPicked(option)
    if (choiceModality) submit({ kind: 'choice', value: option }, option)
  }

  function checkCloze() {
    if (picked) submit({ kind: 'choice', value: picked }, picked)
  }

  function checkChips() {
    const tokens = chips.map((i) => pool[i])
    submit({ kind: 'chips', tokens }, tokens.join(joiner))
  }

  function checkText(e?: FormEvent) {
    e?.preventDefault()
    submit({ kind: 'text', text }, text.trim())
  }

  function check() {
    if (modality === 'cloze') checkCloze()
    else if (modality === 'recall') {
      if (typing) checkText()
      else checkChips()
    }
  }

  const canCheck =
    modality === 'cloze' ? picked !== null : modality === 'recall' ? (typing ? text.trim() !== '' : chips.length > 0) : false

  // Hardware keyboard: 1–4 pick an option, Enter checks or continues.
  useEffect(() => {
    if (!active) return
    function onKey(e: KeyboardEvent) {
      const target = e.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return
      if (feedback) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onNext()
        }
        return
      }
      const n = Number(e.key)
      if ((choiceModality || modality === 'cloze') && Number.isInteger(n) && n >= 1 && n <= options.length) {
        e.preventDefault()
        pickOption(options[n - 1])
      } else if (e.key === 'Enter' && canCheck) {
        e.preventDefault()
        check()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const hintLabel = modality === 'listening' ? 'Show transcript' : readingHint ? `Peek ${info.romanization}` : 'Hint'
  const showHintText = hint && !(hint.label === READING_HINT && inlineReading)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Item header */}
      <div className="flex items-center justify-between gap-2">
        <LanguageBadge lang={lang} switchedFrom={feedback ? null : ctx.switchedFrom} prominent={ctx.polyglot} />
        <span className="shrink-0 text-right text-[11px] font-medium tracking-wide text-slate-400 uppercase">
          {MODALITY_LABELS[modality]} · {packLabel(item.pack)}
        </span>
      </div>

      {/* Question or feedback (scrolls if long) */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {feedback ? (
          <FeedbackPanel
            item={item}
            result={result}
            given={result?.status === 'correct' ? null : given}
            latencyMs={latencyMs}
            active={active}
          />
        ) : (
          <div className="flex min-h-full flex-col items-center justify-center gap-3 py-2 text-center">
            <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
              {modality === 'recall' ? PROMPTS.recall(info.label) : PROMPTS[modality]}
            </p>

            {modality === 'recognition' && (
              <>
                <p className={`${termSize(entry.term)} leading-tight font-bold break-words text-white`} lang={info.locale}>
                  {entry.term}
                </p>
                {inlineReading && (
                  <ReadingLine level={level} systemName={info.romanization ?? 'reading'} onPeek={peek}>
                    {entry.reading}
                  </ReadingLine>
                )}
              </>
            )}

            {modality === 'listening' && (
              <div className="flex w-full flex-col items-center gap-3">
                <AudioControls
                  text={entry.term}
                  locale={info.locale}
                  languageLabel={info.label}
                  active={active}
                  autoPlay
                  size="lg"
                />
                {hint && (
                  <p className="text-3xl font-bold text-white" lang={info.locale}>
                    {entry.term}
                    {entry.reading && <span className="ml-2 text-lg text-(--accent-text)">{entry.reading}</span>}
                  </p>
                )}
              </div>
            )}

            {modality === 'cloze' && item.cloze && (
              <>
                <p className="text-2xl leading-relaxed font-semibold text-white" lang={info.locale}>
                  {item.cloze.before}
                  <span
                    className={`mx-0.5 inline-block min-w-16 rounded-lg border-b-2 px-1.5 ${
                      picked ? 'border-(--accent) bg-(--accent-soft) text-(--accent-text)' : 'border-slate-500 text-slate-500'
                    }`}
                  >
                    {picked ?? '\u00a0'}
                  </span>
                  {item.cloze.after}
                </p>
                {inlineReading && item.readingCloze && (
                  <ReadingLine level={level} systemName={info.romanization ?? 'reading'} onPeek={peek} className="text-base">
                    {item.readingCloze.before}
                    <span className="mx-0.5">＿＿</span>
                    {item.readingCloze.after}
                  </ReadingLine>
                )}
                <p className="text-sm text-slate-400">{entry.exampleMeaning}</p>
              </>
            )}

            {modality === 'recall' && (
              <>
                <p className="text-3xl leading-tight font-bold text-white">{entry.meaning}</p>
                <p className="text-xs text-slate-500 capitalize">{entry.kind}</p>
              </>
            )}

            {showHintText && (
              <p className="flex max-w-full items-start gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-left text-sm text-amber-200">
                <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="font-semibold">{hint.label === READING_HINT ? info.romanization : hint.label}:</span> {hint.text}
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Thumb zone */}
      {feedback ? (
        <div className="flex flex-col gap-2">
          {modality === 'recall' && !typing && chips.length > 0 && (
            <ChipBuilder pool={pool} picked={chips} onChange={setChips} phase={phase} answerTokens={item.answerTokens} large={cjk} />
          )}
          <button
            type="button"
            onClick={onNext}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--accent) text-lg font-semibold text-white active:scale-[0.98]"
          >
            Next <ArrowRight className="size-5" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {result?.status === 'invalid' && result.feedback && (
            <p className="text-center text-sm text-amber-300" role="alert">
              {result.feedback}
            </p>
          )}

          {(choiceModality || modality === 'cloze') && (
            <ChoiceGrid
              options={options}
              answer={item.answer}
              picked={picked}
              phase={phase}
              onPick={pickOption}
              large={modality === 'cloze' && cjk}
              label={modality === 'cloze' ? 'Word chips' : 'Meanings'}
            />
          )}

          {modality === 'recall' &&
            (typing ? (
              <form onSubmit={checkText} className="flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  lang={info.locale}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label={`Answer in ${info.label}`}
                  placeholder={cjk ? `${info.script} or ${info.romanization}` : `Type in ${info.label}`}
                  className="h-14 min-w-0 flex-1 rounded-2xl border border-white/10 bg-slate-900 px-4 text-lg text-white outline-none placeholder:text-slate-500 focus:border-(--accent)"
                />
              </form>
            ) : (
              <ChipBuilder
                pool={pool}
                picked={chips}
                onChange={setChips}
                phase={phase}
                answerTokens={item.answerTokens}
                large={cjk}
              />
            ))}

          <div className="flex gap-2">
            {showHintButton && (
              <button
                type="button"
                onClick={onRevealHint}
                disabled={!hints.canReveal}
                className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-amber-400/10 px-2 text-sm font-semibold text-amber-200 active:bg-amber-400/20 disabled:opacity-40"
              >
                <Lightbulb className="size-4" aria-hidden />
                {hintLabel}
              </button>
            )}
            {modality === 'recall' && (
              <button
                type="button"
                onClick={() => setTyping((t) => !t)}
                aria-label={typing ? 'Use word chips' : 'Type the answer instead'}
                className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/5 text-slate-300 active:bg-white/10"
              >
                {typing ? <Grid2x2 className="size-5" aria-hidden /> : <Keyboard className="size-5" aria-hidden />}
              </button>
            )}
            <button
              type="button"
              onClick={() => submit({ kind: 'skip' }, null)}
              className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white/5 px-2 text-sm font-semibold text-slate-300 active:bg-white/10"
            >
              <SkipForward className="size-4" aria-hidden /> Skip
            </button>
            {(modality === 'cloze' || modality === 'recall') && (
              <button
                type="button"
                onClick={check}
                disabled={!canCheck}
                className="flex h-12 flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-(--accent) px-2 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-40"
              >
                <Check className="size-4" aria-hidden /> Check
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
