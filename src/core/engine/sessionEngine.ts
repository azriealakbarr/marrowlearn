import { nextUint32, shuffle } from '../lib/random'
import { composeAdaptiveQueue, listCards, type CardRef } from '../scheduler/queue'
import {
  createCardProgress,
  gradeOf,
  isDue,
  MINUTE_MS,
  qualityScore,
  recordAnswer,
  resolveSchedulerConfig,
  scheduleReview,
  type ReviewInput,
} from '../scheduler/sm2Plus'
import type {
  CardFilter,
  CardProgress,
  DrillItem,
  DrillSource,
  EndReason,
  Grade,
  Hint,
  HintState,
  InteractionPhase,
  ItemResult,
  MarrowAppPlugin,
  ModeSettings,
  SessionLog,
  SessionProgressView,
  SessionRequest,
  SessionSummary,
  TopicSummary,
  ValidationResult,
} from '../types'

/**
 * Multi-mode session engine as a pure state machine:
 *   answering ⇄ (hint / invalid / retry) → feedback → answering … → summary
 * Every transition is `(state, deps, input, now) → state`; time and seed are always injected.
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface EngineOptions {
  /** Adaptive: (re)learning cards due within this window come back in the same session. */
  learnAheadMs: number
  /** Adaptive: how many items later a re-inserted card comes back. */
  reinsertGap: number
  /** Adaptive: re-inserts allowed per card per session. */
  maxRepeatsPerCard: number
}

export const DEFAULT_ENGINE_OPTIONS: Readonly<EngineOptions> = Object.freeze({
  learnAheadMs: 20 * MINUTE_MS,
  reinsertGap: 3,
  maxRepeatsPerCard: 2,
})

/** The parts of a plugin the engine needs. */
export type SessionDeps<TItem extends DrillItem, TAnswer> = Pick<
  MarrowAppPlugin<TItem, TAnswer>,
  'source' | 'validator' | 'hints' | 'modes' | 'scheduler'
> & {
  appId: string
  engine?: Partial<EngineOptions>
}

export function sessionDepsOf<TItem extends DrillItem, TAnswer>(
  plugin: MarrowAppPlugin<TItem, TAnswer>,
  engine?: Partial<EngineOptions>,
): SessionDeps<TItem, TAnswer> {
  const { source, validator, hints, modes, scheduler } = plugin
  return { appId: plugin.manifest.appId, source, validator, hints, modes, scheduler, engine }
}

export type ResolvedMode =
  | { mode: 'adaptive'; maxAttempts: number; newPerSession: number; reviewLimit: number }
  | { mode: 'practice'; maxAttempts: number; itemCount: number; filter?: CardFilter }
  | { mode: 'blitz'; maxAttempts: number; durationMs: number; filter?: CardFilter }

export interface QueueEntry extends CardRef {
  /** Seed for procedural generation of this entry. */
  seed: number
}

export interface CurrentItem<TItem extends DrillItem> {
  entry: QueueEntry
  item: TItem
  shownAt: number
  /** Graded submissions so far (invalid input excluded). */
  attempts: number
  hints: readonly Hint[]
  hintsRevealed: number
  lastResult: ValidationResult | null
  /** Set once the item resolves (phase `feedback`). */
  resolved: ItemResult | null
}

export type SessionPhase = InteractionPhase | 'summary'

export interface SessionState<TItem extends DrillItem> {
  sessionId: string
  appId: string
  settings: ResolvedMode
  phase: SessionPhase
  startedAt: number
  /** Blitz deadline, otherwise null. */
  endsAt: number | null
  /** Last time the engine saw (start, submit, tick, next). */
  clockAt: number
  /** PRNG state. */
  rng: number
  pool: readonly CardRef[]
  queue: readonly QueueEntry[]
  current: CurrentItem<TItem> | null
  /** Items shown so far, including the current one. */
  served: number
  progress: Readonly<Record<string, CardProgress>>
  results: readonly ItemResult[]
  combo: number
  bestCombo: number
  score: number
  repeats: Readonly<Record<string, number>>
  finishedAt: number | null
  endReason: EndReason | null
}

export interface SubmitOutcome<TItem extends DrillItem> {
  state: SessionState<TItem>
  /** Set when this submission resolved the item. */
  resolved: ItemResult | null
  /** Updated progress of the resolved card (to persist). */
  progress: CardProgress | null
}

export class SessionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SessionError'
  }
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

const positiveInt = (value: number, name: string): number => {
  if (!(value >= 1)) throw new SessionError(`${name} must be ≥ 1 (got ${value})`)
  return Number.isFinite(value) ? Math.floor(value) : value
}

export function resolveMode(modes: ModeSettings, request: SessionRequest): ResolvedMode {
  switch (request.mode) {
    case 'adaptive': {
      const s = modes.adaptive
      if (!s) throw new SessionError('Mode "adaptive" is not enabled for this app')
      return {
        mode: 'adaptive',
        maxAttempts: positiveInt(s.maxAttempts ?? 1, 'maxAttempts'),
        newPerSession: Math.max(0, Math.floor(s.newPerSession)),
        reviewLimit: Math.max(0, Math.floor(s.reviewLimit)),
      }
    }
    case 'practice': {
      const s = modes.practice
      if (!s) throw new SessionError('Mode "practice" is not enabled for this app')
      return {
        mode: 'practice',
        maxAttempts: positiveInt(s.maxAttempts ?? 1, 'maxAttempts'),
        itemCount: positiveInt(request.itemCount ?? s.itemCount, 'itemCount'),
        filter: request.filter,
      }
    }
    case 'blitz': {
      const s = modes.blitz
      if (!s) throw new SessionError('Mode "blitz" is not enabled for this app')
      const durationSec = request.durationSec ?? s.durationsSec[0]
      if (!(durationSec > 0) || !Number.isFinite(durationSec)) {
        throw new SessionError(`Blitz duration must be a positive number of seconds (got ${durationSec})`)
      }
      return {
        mode: 'blitz',
        maxAttempts: positiveInt(s.maxAttempts ?? 1, 'maxAttempts'),
        durationMs: Math.round(durationSec * 1000),
        filter: request.filter,
      }
    }
  }
}

function withSeeds(cards: readonly CardRef[], rng: number): { entries: QueueEntry[]; rng: number } {
  let state = rng
  const entries = cards.map((card) => {
    const step = nextUint32(state)
    state = step.next
    return { ...card, seed: step.value }
  })
  return { entries, rng: state }
}

function materialize<TItem extends DrillItem>(source: DrillSource<TItem>, entry: QueueEntry): TItem {
  if (source.kind === 'procedural') {
    return source.generate({ topic: entry.topic, tier: entry.tier, seed: entry.seed })
  }
  const item = source.getItems().find((i) => i.id === entry.cardId)
  if (!item) throw new SessionError(`Static item "${entry.cardId}" no longer exists in the source`)
  return item
}

export interface StartContext {
  now: number
  seed: number
  /** Known progress of this app, keyed by card id. */
  progress: Readonly<Record<string, CardProgress>>
}

export function startSession<TItem extends DrillItem, TAnswer>(
  deps: SessionDeps<TItem, TAnswer>,
  request: SessionRequest,
  ctx: StartContext,
): SessionState<TItem> {
  const settings = resolveMode(deps.modes, request)
  const seed = ctx.seed >>> 0
  let rng = seed
  let pool: CardRef[]
  let planned: CardRef[]

  switch (settings.mode) {
    case 'adaptive': {
      pool = listCards(deps.source)
      planned = composeAdaptiveQueue(pool, ctx.progress, ctx.now, settings, resolveSchedulerConfig(deps.scheduler))
      break
    }
    case 'practice': {
      pool = listCards(deps.source, settings.filter)
      planned = []
      while (pool.length > 0 && planned.length < settings.itemCount) {
        const s = shuffle(pool, rng)
        rng = s.next
        planned.push(...s.items)
      }
      planned = planned.slice(0, settings.itemCount)
      break
    }
    case 'blitz': {
      pool = listCards(deps.source, settings.filter)
      const s = shuffle(pool, rng)
      rng = s.next
      planned = s.items
      break
    }
  }

  const seeded = withSeeds(planned, rng)
  const initial: SessionState<TItem> = {
    sessionId: `${deps.appId}-${ctx.now.toString(36)}-${seed.toString(36)}`,
    appId: deps.appId,
    settings,
    phase: 'answering',
    startedAt: ctx.now,
    endsAt: settings.mode === 'blitz' ? ctx.now + settings.durationMs : null,
    clockAt: ctx.now,
    rng: seeded.rng,
    pool,
    queue: seeded.entries,
    current: null,
    served: 0,
    progress: ctx.progress,
    results: [],
    combo: 0,
    bestCombo: 0,
    score: 0,
    repeats: {},
    finishedAt: null,
    endReason: null,
  }
  return serveNext(initial, deps, ctx.now)
}

/* ------------------------------------------------------------------ */
/* Transitions                                                         */
/* ------------------------------------------------------------------ */

function finish<TItem extends DrillItem>(state: SessionState<TItem>, now: number, reason: EndReason): SessionState<TItem> {
  if (state.phase === 'summary') return state
  return { ...state, phase: 'summary', current: null, clockAt: now, finishedAt: now, endReason: reason }
}

function timeUp(state: SessionState<DrillItem>, now: number): boolean {
  return state.endsAt !== null && now >= state.endsAt
}

function serveNext<TItem extends DrillItem, TAnswer>(
  state: SessionState<TItem>,
  deps: SessionDeps<TItem, TAnswer>,
  now: number,
): SessionState<TItem> {
  if (timeUp(state, now)) return finish(state, now, 'time-up')

  let { queue, rng } = state
  if (queue.length === 0 && state.settings.mode === 'blitz' && state.pool.length > 0) {
    const s = shuffle(state.pool, rng)
    const seeded = withSeeds(s.items, s.next)
    queue = seeded.entries
    rng = seeded.rng
  }
  if (queue.length === 0) return finish(state, now, 'completed')

  const [entry, ...rest] = queue
  const item = materialize(deps.source, entry)
  return {
    ...state,
    phase: 'answering',
    queue: rest,
    rng,
    clockAt: now,
    served: state.served + 1,
    current: {
      entry,
      item,
      shownAt: now,
      attempts: 0,
      hints: deps.hints?.getHints(item) ?? [],
      hintsRevealed: 0,
      lastResult: null,
      resolved: null,
    },
  }
}

export function canRevealHint(current: CurrentItem<DrillItem> | null, phase: SessionPhase): boolean {
  if (!current || phase !== 'answering') return false
  const next = current.hints[current.hintsRevealed]
  return next !== undefined && current.attempts >= next.unlockAfterAttempts
}

export function revealHint<TItem extends DrillItem>(state: SessionState<TItem>): SessionState<TItem> {
  const { current } = state
  if (!current || !canRevealHint(current, state.phase)) return state
  return { ...state, current: { ...current, hintsRevealed: current.hintsRevealed + 1 } }
}

const MAX_COMBO_BONUS_STEPS = 10

export function submitAnswer<TItem extends DrillItem, TAnswer>(
  state: SessionState<TItem>,
  deps: SessionDeps<TItem, TAnswer>,
  answer: TAnswer,
  now: number,
): SubmitOutcome<TItem> {
  const { current } = state
  const unchanged = { state, resolved: null, progress: null }
  if (state.phase !== 'answering' || !current) return unchanged
  if (timeUp(state, now)) return { ...unchanged, state: finish(state, now, 'time-up') }

  const result = deps.validator.validate(current.item, answer)
  if (result.status === 'invalid') {
    return { ...unchanged, state: { ...state, clockAt: now, current: { ...current, lastResult: result } } }
  }

  const attempts = current.attempts + 1
  const correct = result.status === 'correct'
  if (!correct && attempts < state.settings.maxAttempts) {
    return { ...unchanged, state: { ...state, clockAt: now, current: { ...current, attempts, lastResult: result } } }
  }

  // Resolve the item.
  const config = resolveSchedulerConfig(deps.scheduler)
  const { cardId } = current.entry
  const prev = state.progress[cardId] ?? createCardProgress(cardId, now, config)
  const input: ReviewInput = {
    correct,
    accuracy: result.accuracy,
    latencyMs: Math.max(0, now - current.shownAt),
    attempts,
    hintsUsed: current.hintsRevealed,
    hintsAvailable: current.hints.length,
    targetLatencyMs: current.item.targetLatencyMs,
  }

  const fullUpdate = state.settings.mode === 'adaptive' || isDue(prev, now)
  let next: CardProgress
  let quality: number
  let grade: Grade
  if (fullUpdate) {
    ;({ progress: next, quality, grade } = scheduleReview(prev, input, now, config))
  } else {
    next = recordAnswer(prev, input, now, config)
    quality = qualityScore(input, config)
    grade = gradeOf(quality)
  }

  const firstTry = correct && attempts === 1
  const comboMultiplier = 1 + 0.1 * Math.min(state.combo, MAX_COMBO_BONUS_STEPS)
  const points = correct ? Math.round(10 * Math.min(1, Math.max(0, result.accuracy)) * comboMultiplier) : 0
  const combo = firstTry ? state.combo + 1 : 0

  const itemResult: ItemResult = {
    cardId,
    itemId: current.item.id,
    topic: current.entry.topic,
    tier: current.entry.tier,
    correct,
    accuracy: result.accuracy,
    latencyMs: input.latencyMs,
    attempts,
    hintsUsed: current.hintsRevealed,
    quality,
    grade,
    points,
    wasNew: prev.stats.answers === 0,
    answeredAt: now,
  }

  // Adaptive: bring short-step (re)learning cards back later in this session.
  let { queue, rng, repeats } = state
  const opts = { ...DEFAULT_ENGINE_OPTIONS, ...deps.engine }
  const repeated = repeats[cardId] ?? 0
  if (
    state.settings.mode === 'adaptive' &&
    (next.state === 'learning' || next.state === 'relearning') &&
    next.dueAt - now <= opts.learnAheadMs &&
    repeated < opts.maxRepeatsPerCard
  ) {
    const seed = nextUint32(rng)
    rng = seed.next
    const at = Math.min(Math.max(0, opts.reinsertGap), queue.length)
    queue = [...queue.slice(0, at), { ...current.entry, seed: seed.value }, ...queue.slice(at)]
    repeats = { ...repeats, [cardId]: repeated + 1 }
  }

  const resolvedState: SessionState<TItem> = {
    ...state,
    phase: 'feedback',
    clockAt: now,
    queue,
    rng,
    repeats,
    progress: { ...state.progress, [cardId]: next },
    results: [...state.results, itemResult],
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    score: state.score + points,
    // Feedback shows the full solution; hintsUsed above was captured before this.
    current: { ...current, attempts, lastResult: result, hintsRevealed: current.hints.length, resolved: itemResult },
  }
  return { state: resolvedState, resolved: itemResult, progress: next }
}

/** From `feedback`, serves the next item or ends the session. */
export function nextItem<TItem extends DrillItem, TAnswer>(
  state: SessionState<TItem>,
  deps: SessionDeps<TItem, TAnswer>,
  now: number,
): SessionState<TItem> {
  if (state.phase !== 'feedback') return state
  return serveNext(state, deps, now)
}

/** Advances the clock; ends a blitz once its deadline passes. Untimed sessions are returned unchanged. */
export function tick<TItem extends DrillItem>(state: SessionState<TItem>, now: number): SessionState<TItem> {
  if (state.phase === 'summary' || state.endsAt === null) return state
  if (now >= state.endsAt) return finish(state, now, 'time-up')
  return { ...state, clockAt: now }
}

export function abortSession<TItem extends DrillItem>(state: SessionState<TItem>, now: number): SessionState<TItem> {
  return finish(state, now, 'aborted')
}

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

const mean = (values: readonly number[]) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length)

export function summarizeSession(state: SessionState<DrillItem>): SessionSummary {
  const { results } = state
  const finishedAt = state.finishedAt ?? state.clockAt
  const byTopic: Record<string, TopicSummary> = {}
  const latencies: Record<string, number[]> = {}
  for (const r of results) {
    const t = (byTopic[r.topic] ??= { items: 0, correct: 0, avgLatencyMs: 0 })
    t.items++
    if (r.correct) t.correct++
    ;(latencies[r.topic] ??= []).push(r.latencyMs)
  }
  for (const topic of Object.keys(byTopic)) byTopic[topic].avgLatencyMs = mean(latencies[topic])

  return {
    mode: state.settings.mode,
    startedAt: state.startedAt,
    finishedAt,
    durationMs: Math.max(0, finishedAt - state.startedAt),
    endReason: state.endReason ?? 'aborted',
    items: results.length,
    correct: results.filter((r) => r.correct).length,
    accuracy: mean(results.map((r) => r.accuracy)),
    avgLatencyMs: mean(results.map((r) => r.latencyMs)),
    hintsUsed: results.reduce((n, r) => n + r.hintsUsed, 0),
    newCards: results.filter((r) => r.wasNew).length,
    bestCombo: state.bestCombo,
    score: state.score,
    byTopic,
  }
}

export function toSessionLog(state: SessionState<DrillItem>): SessionLog {
  return { sessionId: state.sessionId, appId: state.appId, summary: summarizeSession(state), results: state.results }
}

/** The data half of `InteractionRendererProps` (callbacks and `active` are added by the binding). */
export interface RendererState<TItem extends DrillItem> {
  item: TItem
  phase: InteractionPhase
  result: ValidationResult | null
  attempts: number
  latencyMs: number | null
  hints: HintState
  session: SessionProgressView
}

export function selectRendererState<TItem extends DrillItem>(state: SessionState<TItem>): RendererState<TItem> | null {
  const { current, phase } = state
  if (!current || phase === 'summary') return null
  return {
    item: current.item,
    phase,
    result: current.lastResult,
    attempts: current.attempts,
    latencyMs: current.resolved?.latencyMs ?? null,
    hints: {
      revealed: current.hints.slice(0, current.hintsRevealed),
      total: current.hints.length,
      canReveal: canRevealHint(current, phase),
    },
    session: {
      position: state.served,
      planned: state.settings.mode === 'blitz' ? null : state.served + state.queue.length,
      correct: state.results.filter((r) => r.correct).length,
      combo: state.combo,
      score: state.score,
      remainingMs: state.endsAt === null ? null : Math.max(0, state.endsAt - state.clockAt),
    },
  }
}
