import { Flame, Globe, Languages, Play, RotateCcw, Timer, Trophy, X, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createSessionController, type SessionPersistence } from '../../core/engine/sessionController'
import type { SessionDeps } from '../../core/engine/sessionEngine'
import { useSession } from '../../core/engine/useSession'
import { composeAdaptiveQueue, listCards } from '../../core/scheduler/queue'
import { isDue, resolveSchedulerConfig } from '../../core/scheduler/sm2Plus'
import { openAppStore } from '../../core/storage/db'
import type {
  AdaptiveModeSettings,
  AppScreenProps,
  CardProgress,
  ModeSettings,
  SessionRequest,
  SessionSummary,
  StaticDrillSource,
} from '../../core/types'
import { ADAPTIVE, APP_ID, MODES, POLYGLOT_MAX_NEW, POLYGLOT_NEW_PER_LANGUAGE, POLYGLOT_REVIEW_LIMIT } from './config'
import { LingoBlitzEmblem } from './components/Brand'
import { LanguageFlag } from './components/LanguageFlag'
import { LingoContext, type LingoContextValue } from './context'
import { isCjk, LANGUAGE_CODES, LANGUAGES, PACKS } from './data/languages'
import type { LanguageCode } from './data/types'
import { lingoBlitzHints } from './hints'
import { ITEMS_BY_LANGUAGE, languageOfCard, MODALITIES, MODALITY_LABELS, type LingoItem } from './items'
import { createMemoryPersistence } from './memoryStore'
import { BLITZ_DURATIONS_SEC, defaultPrefs, sanitizePrefs, type LingoPrefs } from './prefs'
import { LingoBlitzRenderer } from './renderer'
import type { RomanizationMode } from './scaffold'
import { createLingoSource, lingoBlitzSource } from './source'
import { isSpeechSupported, type SpeechRate } from './speech'
import { lingoBlitzValidator, type LingoAnswer } from './validator'

type StartKind = 'adaptive' | 'practice' | 'blitz' | 'polyglot'
type SetupTab = 'single' | 'polyglot'

interface StoreHandle {
  persistence: SessionPersistence
  savePrefs: ((prefs: LingoPrefs) => Promise<void>) | null
}

interface ProgressSnapshot {
  byId: Readonly<Record<string, CardProgress>>
  at: number
}

const EMPTY_PROGRESS: ProgressSnapshot = { byId: {}, at: 0 }

function buildDeps(source: StaticDrillSource<LingoItem>, modes: ModeSettings): SessionDeps<LingoItem, LingoAnswer> {
  return { appId: APP_ID, source, validator: lingoBlitzValidator, hints: lingoBlitzHints, modes }
}

function toSnapshot(list: readonly CardProgress[]): ProgressSnapshot {
  return { byId: Object.fromEntries(list.map((p) => [p.cardId, p])), at: Date.now() }
}

function isAdaptiveEmpty(
  source: StaticDrillSource<LingoItem>,
  progress: ProgressSnapshot,
  limits: AdaptiveModeSettings,
): boolean {
  return composeAdaptiveQueue(listCards(source), progress.byId, progress.at, limits, resolveSchedulerConfig()).length === 0
}

interface CardCounts {
  due: number
  fresh: number
  total: number
}

function countCards(lang: LanguageCode, prefs: LingoPrefs, progress: ProgressSnapshot): CardCounts {
  const counts: CardCounts = { due: 0, fresh: 0, total: 0 }
  for (const item of ITEMS_BY_LANGUAGE[lang]) {
    if (!prefs.packs.includes(item.pack) || !prefs.modalities.includes(item.modality)) continue
    counts.total++
    const p = progress.byId[item.id]
    if (!p || p.state === 'new') counts.fresh++
    else if (isDue(p, progress.at)) counts.due++
  }
  return counts
}

const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

export function LingoBlitzScreen({ active }: AppScreenProps) {
  const speechSupported = isSpeechSupported()
  const [prefs, setPrefs] = useState<LingoPrefs>(() => defaultPrefs(isSpeechSupported()))
  const [store, setStore] = useState<StoreHandle | null>(null)
  const [storeFailed, setStoreFailed] = useState(false)
  const [progress, setProgress] = useState<ProgressSnapshot>(EMPTY_PROGRESS)
  const [tab, setTab] = useState<SetupTab>('single')
  const [inSession, setInSession] = useState(false)
  const [polyglot, setPolyglot] = useState(false)
  const [lastStart, setLastStart] = useState<StartKind>('adaptive')
  const [notice, setNotice] = useState<string | null>(null)
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [controller, setController] = useState(() =>
    createSessionController({ deps: buildDeps(lingoBlitzSource, MODES), persistence: createMemoryPersistence() }),
  )
  const { snapshot, rendererProps } = useSession(controller, active)

  // Open the app's isolated IndexedDB store; fall back to memory if IndexedDB is unavailable.
  useEffect(() => {
    let cancelled = false
    let opened: { close(): void } | null = null
    openAppStore<LingoPrefs>(APP_ID)
      .then(async (db) => {
        if (cancelled) return db.close()
        opened = db
        const [rawPrefs, all] = await Promise.all([db.getPreferences(), db.getAllProgress()])
        if (cancelled) return
        setPrefs(sanitizePrefs(rawPrefs, isSpeechSupported()))
        setProgress(toSnapshot(all))
        setStore({ persistence: db, savePrefs: (p) => db.setPreferences(p) })
      })
      .catch(() => {
        if (cancelled) return
        setStoreFailed(true)
        setStore({ persistence: createMemoryPersistence(), savePrefs: null })
      })
    return () => {
      cancelled = true
      opened?.close()
    }
  }, [])

  useEffect(() => {
    store?.savePrefs?.(prefs).catch(() => {})
  }, [store, prefs])

  useEffect(() => () => controller.dispose(), [controller])

  const updatePrefs = useCallback((patch: Partial<LingoPrefs>) => setPrefs((p) => ({ ...p, ...patch })), [])

  async function reloadProgress(handle: StoreHandle): Promise<ProgressSnapshot> {
    await controller.flush()
    const snap = toSnapshot(await handle.persistence.getAllProgress())
    setProgress(snap)
    return snap
  }

  async function start(kind: StartKind) {
    if (!store || starting) return
    setStarting(true)
    setNotice(null)
    try {
      const fresh = await reloadProgress(store)
      const languages = kind === 'polyglot' ? prefs.polyglotLangs : [prefs.focusLang]
      const source = createLingoSource({
        languages,
        packs: prefs.packs,
        modalities: prefs.modalities,
        progress: fresh.byId,
      })
      let modes = MODES
      let request: SessionRequest
      let info: string | null = null

      switch (kind) {
        case 'adaptive':
          if (isAdaptiveEmpty(source, fresh, ADAPTIVE)) {
            setNotice(`All caught up in ${LANGUAGES[prefs.focusLang].label}! Try Practice or Blitz, or add packs and drills.`)
            return
          }
          request = { mode: 'adaptive' }
          break
        case 'practice':
          request = { mode: 'practice' }
          break
        case 'blitz':
          request = { mode: 'blitz', durationSec: prefs.blitzSec }
          break
        case 'polyglot': {
          const adaptive: AdaptiveModeSettings = {
            newPerSession: Math.min(POLYGLOT_MAX_NEW, POLYGLOT_NEW_PER_LANGUAGE * languages.length),
            reviewLimit: POLYGLOT_REVIEW_LIMIT,
          }
          modes = { ...MODES, adaptive }
          if (isAdaptiveEmpty(source, fresh, adaptive)) {
            request = { mode: 'practice' }
            info = 'Nothing due in these languages, so this is a free practice mix.'
          } else {
            request = { mode: 'adaptive' }
          }
          break
        }
      }

      const next = createSessionController({ deps: buildDeps(source, modes), persistence: store.persistence })
      setController(next)
      setPolyglot(kind === 'polyglot')
      setLastStart(kind)
      setSessionNotice(info)
      setInSession(true)
      void next.start(request)
    } finally {
      setStarting(false)
    }
  }

  function leaveSession() {
    setInSession(false)
    setSessionNotice(null)
    if (store) void reloadProgress(store)
  }

  const session = snapshot.session
  const results = session?.results
  const sessionProgress = session?.progress
  const currentLang = rendererProps?.item.lang ?? null
  const phase = rendererProps?.phase ?? null

  const switchedFrom = useMemo((): LanguageCode | null => {
    if (!polyglot || !results || !currentLang) return null
    const previous = phase === 'answering' ? results.at(-1) : results.at(-2)
    const lang = previous ? languageOfCard(previous.cardId) : null
    return lang && lang !== currentLang ? lang : null
  }, [polyglot, results, currentLang, phase])

  const setSpeechRate = useCallback((speechRate: SpeechRate) => updatePrefs({ speechRate }), [updatePrefs])

  const context = useMemo(
    (): LingoContextValue => ({
      progressOf: (cardId) => sessionProgress?.[cardId],
      romanization: prefs.romanization,
      polyglot,
      switchedFrom,
      speechRate: prefs.speechRate,
      setSpeechRate,
    }),
    [sessionProgress, prefs.romanization, prefs.speechRate, polyglot, switchedFrom, setSpeechRate],
  )

  /* ------------------------------ Session ------------------------------ */

  if (inSession) {
    if (snapshot.status === 'finished' && snapshot.summary) {
      return (
        <SummaryView
          summary={snapshot.summary}
          polyglot={polyglot}
          onAgain={() => void start(lastStart)}
          onDone={leaveSession}
        />
      )
    }
    if (snapshot.status === 'error') {
      return (
        <CenterMessage title="Could not start the session" body="Your progress could not be loaded.">
          <PrimaryButton onClick={leaveSession}>Back</PrimaryButton>
        </CenterMessage>
      )
    }
    if (!rendererProps || !session) return <CenterMessage title="Loading…" />

    const { position, planned, score, combo, remainingMs } = rendererProps.session
    return (
      <LingoContext.Provider value={context}>
        <div className="flex h-full flex-col gap-2 bg-lb-canvas px-4 pb-3">
          {/* Session header: glowing progress bar (or blitz countdown) + counter, score, combo */}
          <div className="-mx-4">
            {remainingMs !== null ? (
              <div className="h-1 bg-lb-surface-2" aria-hidden>
                <div
                  className="h-full rounded-r-full bg-lb-yellow shadow-[0_0_10px_rgba(255,230,0,0.7)] transition-all duration-300"
                  style={{ width: `${Math.min(100, (remainingMs / (prefs.blitzSec * 1000)) * 100)}%` }}
                />
              </div>
            ) : (
              <div
                className="h-1 bg-lb-surface-2"
                role="progressbar"
                aria-label="Session progress"
                aria-valuemin={0}
                aria-valuemax={planned ?? undefined}
                aria-valuenow={position - 1}
              >
                <div
                  className="h-full rounded-r-full bg-lb-cyan shadow-[0_0_10px_rgba(0,229,255,0.8)] transition-all duration-300"
                  style={{ width: `${planned ? ((position - 1) / planned) * 100 : 0}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={controller.abort}
              aria-label="End session"
              className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-lb-muted hover:text-lb-text active:bg-white/5"
            >
              <X className="size-5" aria-hidden />
            </button>
            {remainingMs !== null ? (
              <span className="flex items-center gap-1 text-sm font-bold text-lb-yellow tabular-nums">
                <Timer className="size-4" aria-hidden /> {Math.ceil(remainingMs / 1000)}s
              </span>
            ) : (
              planned !== null && (
                <span className="text-xs font-semibold text-lb-muted tabular-nums">
                  Card <span className="text-lb-text">{position}</span> / {planned}
                </span>
              )
            )}
            <span className="ml-auto flex shrink-0 items-center gap-3 text-xs font-semibold text-lb-muted tabular-nums">
              <span className="flex items-center gap-1">
                <Trophy className="size-3.5 text-lb-cyan" aria-hidden />
                <span className="text-lb-text">{score}</span>
              </span>
              {combo > 1 && (
                <span className="flex items-center gap-1 rounded-full border border-lb-yellow/50 bg-lb-yellow/10 px-2 py-0.5 text-lb-yellow">
                  <Flame className="size-3.5" aria-hidden />
                  {combo}
                </span>
              )}
            </span>
          </div>
          {sessionNotice && <p className="rounded-2xl border border-lb-cyan/30 bg-lb-cyan/10 px-3 py-2 text-xs text-lb-text">{sessionNotice}</p>}
          {snapshot.error !== null && (
            <p className="rounded-2xl border border-lb-yellow/40 bg-lb-yellow/10 px-3 py-2 text-xs text-lb-yellow">Progress could not be saved.</p>
          )}
          <LingoBlitzRenderer {...rendererProps} />
        </div>
      </LingoContext.Provider>
    )
  }

  /* ------------------------------- Setup ------------------------------- */

  const focus = LANGUAGES[prefs.focusLang]
  const focusCounts = countCards(prefs.focusLang, prefs, progress)
  const ready = store !== null && prefs.packs.length > 0 && prefs.modalities.length > 0
  const polyglotReady = ready && prefs.polyglotLangs.length >= 2

  return (
    <div className="flex h-full flex-col bg-lb-canvas">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-1 pb-4">
        {storeFailed && (
          <p className="rounded-2xl border border-lb-yellow/40 bg-lb-yellow/10 px-3 py-2 text-xs text-lb-yellow">
            Storage is unavailable in this browser, so progress will not be saved after you close the app.
          </p>
        )}

        <Segmented<SetupTab>
          label="Session type"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'single', label: 'One language', icon: <Languages className="size-4" aria-hidden /> },
            { value: 'polyglot', label: 'Polyglot Mix', icon: <Globe className="size-4" aria-hidden /> },
          ]}
        />

        <Section title={tab === 'single' ? 'Language' : `Languages to mix (${prefs.polyglotLangs.length} selected)`}>
          <div className="grid grid-cols-4 gap-2">
            {LANGUAGE_CODES.map((code) => {
              const info = LANGUAGES[code]
              const counts = countCards(code, prefs, progress)
              const selected = tab === 'single' ? prefs.focusLang === code : prefs.polyglotLangs.includes(code)
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    tab === 'single'
                      ? updatePrefs({ focusLang: code })
                      : updatePrefs({ polyglotLangs: toggle(prefs.polyglotLangs, code) })
                  }
                  className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-xs transition-colors active:scale-[0.97] ${
                    selected
                      ? 'border-lb-cyan bg-lb-cyan/10 text-lb-text shadow-[0_0_14px_rgba(0,229,255,0.25)]'
                      : 'border-lb-border bg-lb-surface text-lb-muted active:bg-lb-surface-2'
                  }`}
                >
                  <LanguageFlag code={code} size={30} decorative />
                  <span className={`font-semibold ${selected ? 'text-lb-text' : 'text-lb-text/85'}`}>{info.label}</span>
                  <span className={`text-[10px] font-medium tabular-nums ${selected ? 'text-lb-cyan' : 'text-lb-muted'}`}>
                    {counts.due > 0 ? `${counts.due} due` : `${counts.fresh} new`}
                  </span>
                </button>
              )
            })}
          </div>
          {tab === 'single' ? (
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-lb-muted">
              <LanguageFlag code={prefs.focusLang} size={16} decorative />
              <span className="font-semibold text-lb-text">{focus.label}:</span> {focusCounts.due} due · {focusCounts.fresh} new · {focusCounts.total} cards
              {focus.romanization && ` · ${focus.script} + ${focus.romanization}`}
            </p>
          ) : (
            <p className="text-xs text-lb-muted">
              Cards from every selected language are mixed in one queue, and each card shows its flag so you practice
              switching languages.
            </p>
          )}
        </Section>

        <Section title="Topic packs">
          <ChipToggles
            items={PACKS.map((p) => ({ value: p.id, label: p.label }))}
            selected={prefs.packs}
            onToggle={(id) => updatePrefs({ packs: toggle(prefs.packs, id) })}
          />
        </Section>

        <Section title="Drills">
          <ChipToggles
            items={MODALITIES.map((m) => ({
              value: m,
              label: MODALITY_LABELS[m],
              disabled: m === 'listening' && !speechSupported,
            }))}
            selected={prefs.modalities}
            onToggle={(m) => updatePrefs({ modalities: toggle(prefs.modalities, m) })}
          />
          {!speechSupported && (
            <p className="text-xs text-lb-yellow">Listening is off: this browser has no speech synthesis.</p>
          )}
        </Section>

        {(tab === 'polyglot' ? prefs.polyglotLangs.some(isCjk) : isCjk(prefs.focusLang)) && (
          <Section title="Romanization (JA · KO · ZH)">
            <Segmented<RomanizationMode>
              label="Romanization"
              value={prefs.romanization}
              onChange={(romanization) => updatePrefs({ romanization })}
              options={[
                { value: 'auto', label: 'Auto-fade' },
                { value: 'always', label: 'Always' },
                { value: 'off', label: 'Hidden' },
              ]}
            />
            <p className="text-xs text-lb-muted">
              Auto-fade shows Romaji, Romanization, or Pinyin on new cards, fades it as a card's interval and ease grow,
              and hides it once the card is mastered. Peek is always available but counts as a hint.
            </p>
          </Section>
        )}

        {notice && (
          <p role="status" className="rounded-2xl border border-lb-cyan/30 bg-lb-cyan/10 px-3 py-2 text-sm text-lb-text">
            {notice}
          </p>
        )}
      </div>

      {/* Thumb zone: start buttons */}
      <div className="shrink-0 space-y-2 border-t border-lb-border/60 px-4 pt-3 pb-3">
        {tab === 'single' ? (
          <>
            <PrimaryButton onClick={() => void start('adaptive')} disabled={!ready || starting}>
              <Play className="size-5" aria-hidden /> Adaptive Review
              <span className="text-sm font-normal opacity-80">
                · {focusCounts.due} due + {Math.min(ADAPTIVE.newPerSession, focusCounts.fresh)} new
              </span>
            </PrimaryButton>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!ready || starting}
                onClick={() => void start('practice')}
                className="h-12 flex-1 rounded-full border border-lb-border bg-lb-surface-2 text-sm font-bold text-lb-text active:scale-[0.98] disabled:opacity-40"
              >
                Practice · 20
              </button>
              <div className="flex h-12 flex-[1.6] overflow-hidden rounded-full border border-lb-yellow/40 bg-lb-surface-2">
                <button
                  type="button"
                  disabled={!ready || starting}
                  onClick={() => void start('blitz')}
                  className="flex flex-1 items-center justify-center gap-1 text-sm font-bold text-lb-yellow active:bg-lb-yellow/15 disabled:opacity-40"
                >
                  <Zap className="size-4" aria-hidden /> Blitz
                </button>
                {BLITZ_DURATIONS_SEC.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={prefs.blitzSec === sec}
                    aria-label={`Blitz duration ${sec} seconds`}
                    onClick={() => updatePrefs({ blitzSec: sec })}
                    className={`w-11 text-xs font-bold tabular-nums ${
                      prefs.blitzSec === sec ? 'bg-lb-yellow text-lb-ink' : 'text-lb-muted'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <PrimaryButton onClick={() => void start('polyglot')} disabled={!polyglotReady || starting}>
            <Globe className="size-5" aria-hidden />
            {prefs.polyglotLangs.length >= 2 ? (
              <>
                Start Polyglot Mix
                <span className="flex -space-x-1.5">
                  {prefs.polyglotLangs.map((l) => (
                    <LanguageFlag key={l} code={l} size={20} decorative />
                  ))}
                </span>
              </>
            ) : (
              'Pick at least 2 languages'
            )}
          </PrimaryButton>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

function SummaryView({
  summary,
  polyglot,
  onAgain,
  onDone,
}: {
  summary: SessionSummary
  polyglot: boolean
  onAgain: () => void
  onDone: () => void
}) {
  const byLang = new Map<LanguageCode, { items: number; correct: number }>()
  for (const [topic, t] of Object.entries(summary.byTopic)) {
    const lang = topic.split(':')[0] as LanguageCode
    if (!(lang in LANGUAGES)) continue
    const agg = byLang.get(lang) ?? { items: 0, correct: 0 }
    agg.items += t.items
    agg.correct += t.correct
    byLang.set(lang, agg)
  }
  const title =
    summary.endReason === 'time-up' ? "Time's up!" : summary.endReason === 'aborted' ? 'Session ended' : 'Session complete'
  const stats = [
    { label: 'Cards', value: String(summary.items) },
    { label: 'Accuracy', value: `${Math.round(summary.accuracy * 100)}%` },
    { label: 'Best combo', value: String(summary.bestCombo) },
    { label: 'Score', value: String(summary.score) },
    { label: 'Avg time', value: `${(summary.avgLatencyMs / 1000).toFixed(1)}s` },
    { label: 'New cards', value: String(summary.newCards) },
  ]

  return (
    <div className="flex h-full flex-col bg-lb-canvas px-4 pb-3">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pt-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <LingoBlitzEmblem className="size-16 text-lb-cyan drop-shadow-[0_0_18px_rgba(0,229,255,0.45)]" />
          <h2 className="text-2xl font-black text-lb-text italic">{title}</h2>
          {polyglot && <p className="text-sm font-semibold text-lb-cyan">Polyglot Mix</p>}
          {byLang.size > 0 && (
            <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Languages practiced">
              {[...byLang.keys()].map((lang) => (
                <LanguageFlag key={lang} code={lang} size={36} showCode />
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-lb-border bg-lb-surface p-3 text-center">
              <p className="text-xl font-black text-lb-text tabular-nums">{s.value}</p>
              <p className="text-[11px] font-semibold text-lb-muted">{s.label}</p>
            </div>
          ))}
        </div>
        {byLang.size > 0 && (
          <div className="space-y-2.5">
            {[...byLang].map(([lang, agg]) => (
              <div key={lang} className="flex items-center gap-3 text-sm">
                <span className="flex w-28 shrink-0 items-center gap-2 font-semibold text-lb-text">
                  <LanguageFlag code={lang} size={20} decorative /> {LANGUAGES[lang].label}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-lb-surface-2">
                  <div
                    className="h-full rounded-full bg-lb-emerald shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                    style={{ width: `${agg.items ? (agg.correct / agg.items) * 100 : 0}%` }}
                  />
                </div>
                <span className="w-12 text-right text-xs text-lb-muted tabular-nums">
                  {agg.correct}/{agg.items}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2 pt-3">
        <button
          type="button"
          onClick={onDone}
          className="h-14 flex-1 rounded-full border border-lb-border bg-lb-surface-2 text-lg font-bold text-lb-text active:scale-[0.98]"
        >
          Done
        </button>
        <button
          type="button"
          onClick={onAgain}
          className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-lb-cyan text-lg font-bold text-lb-ink shadow-[0_0_20px_rgba(0,229,255,0.25)] active:scale-[0.98]"
        >
          <RotateCcw className="size-5" aria-hidden /> Again
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-bold tracking-wide text-lb-muted uppercase">{title}</h2>
      {children}
    </section>
  )
}

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-lb-cyan px-3 text-lg font-bold text-lb-ink shadow-[0_0_20px_rgba(0,229,255,0.25)] active:scale-[0.98] disabled:opacity-40 disabled:shadow-none"
    >
      {children}
    </button>
  )
}

function CenterMessage({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-lb-canvas px-6 text-center">
      <p className="text-lg font-bold text-lb-text">{title}</p>
      {body && <p className="text-sm text-lb-muted">{body}</p>}
      {children}
    </div>
  )
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: readonly { value: T; label: string; icon?: ReactNode }[]
}) {
  return (
    <div className="flex gap-1 rounded-full border border-lb-border bg-lb-surface p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors ${
            value === o.value ? 'bg-lb-cyan text-lb-ink shadow-[0_0_14px_rgba(0,229,255,0.3)]' : 'text-lb-muted active:bg-white/5'
          }`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ChipToggles<T extends string>({
  items,
  selected,
  onToggle,
}: {
  items: readonly { value: T; label: string; disabled?: boolean }[]
  selected: readonly T[]
  onToggle: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => {
        const on = selected.includes(item.value) && !item.disabled
        // Keep at least one option selected.
        const lastOn = on && selected.filter((v) => items.some((i) => i.value === v && !i.disabled)).length === 1
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={on}
            disabled={item.disabled || lastOn}
            onClick={() => onToggle(item.value)}
            className={`h-11 rounded-full border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${
              on ? 'border-lb-cyan bg-lb-cyan/10 text-lb-cyan' : 'border-lb-border bg-lb-surface-2 text-lb-muted'
            } ${item.disabled ? 'opacity-40' : ''}`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
