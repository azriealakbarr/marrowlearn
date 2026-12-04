import type { CardProgress, DrillItem, SessionLog, SessionRequest, SessionSummary } from '../types'
import {
  abortSession,
  nextItem,
  revealHint,
  startSession,
  submitAnswer,
  tick,
  toSessionLog,
  type SessionDeps,
  type SessionState,
} from './sessionEngine'

/** Storage the controller needs. `AppStore` from `core/storage/db` satisfies it structurally. */
export interface SessionPersistence {
  getAllProgress(): Promise<CardProgress[]>
  putProgress(progress: CardProgress): Promise<void>
  saveSession(log: SessionLog): Promise<void>
}

export type ControllerStatus = 'idle' | 'loading' | 'active' | 'finished' | 'error'

export interface ControllerSnapshot<TItem extends DrillItem> {
  status: ControllerStatus
  session: SessionState<TItem> | null
  summary: SessionSummary | null
  /** Last start or persistence error. A write error does not stop the session. */
  error: unknown
}

export interface SessionControllerOptions<TItem extends DrillItem, TAnswer> {
  deps: SessionDeps<TItem, TAnswer>
  persistence: SessionPersistence
  clock?: () => number
  randomSeed?: () => number
}

export interface SessionController<TItem extends DrillItem, TAnswer> {
  getSnapshot(): ControllerSnapshot<TItem>
  subscribe(listener: () => void): () => void
  start(request: SessionRequest): Promise<void>
  submit(answer: TAnswer): void
  revealHint(): void
  next(): void
  tick(): void
  abort(): void
  /** Resolves once every queued write has settled. */
  flush(): Promise<void>
  dispose(): void
}

const defaultSeed = () => Math.floor(Math.random() * 4294967296) >>> 0

/** Async shell around the pure engine: loads progress, persists in order, notifies subscribers. */
export function createSessionController<TItem extends DrillItem, TAnswer>(
  options: SessionControllerOptions<TItem, TAnswer>,
): SessionController<TItem, TAnswer> {
  const { deps, persistence } = options
  const clock = options.clock ?? Date.now
  const randomSeed = options.randomSeed ?? defaultSeed
  const listeners = new Set<() => void>()
  let snapshot: ControllerSnapshot<TItem> = { status: 'idle', session: null, summary: null, error: null }
  let writes: Promise<void> = Promise.resolve()
  let loadToken = 0
  let disposed = false

  function emit(next: ControllerSnapshot<TItem>) {
    snapshot = next
    for (const listener of listeners) listener()
  }

  function enqueue(write: () => Promise<void>) {
    writes = writes.then(write).catch((error: unknown) => {
      if (!disposed) emit({ ...snapshot, error })
    })
  }

  /** Publishes a new session state; saves the log the first time it reaches `summary`. */
  function apply(session: SessionState<TItem>) {
    const prev = snapshot.session
    if (session === prev) return
    if (session.phase === 'summary' && prev?.phase !== 'summary') {
      const log = toSessionLog(session)
      enqueue(() => persistence.saveSession(log))
      emit({ ...snapshot, status: 'finished', session, summary: log.summary })
      return
    }
    emit({ ...snapshot, session })
  }

  function update(fn: (session: SessionState<TItem>) => SessionState<TItem>) {
    if (!snapshot.session || disposed) return
    apply(fn(snapshot.session))
  }

  return {
    getSnapshot: () => snapshot,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async start(request) {
      const token = ++loadToken
      emit({ status: 'loading', session: null, summary: null, error: null })
      try {
        await writes // read our own pending writes
        const all = await persistence.getAllProgress()
        if (token !== loadToken || disposed) return
        const progress: Record<string, CardProgress> = {}
        for (const p of all) progress[p.cardId] = p
        const session = startSession(deps, request, { now: clock(), seed: randomSeed(), progress })
        // apply() emits; it also handles a session that is finished from the start (empty queue).
        snapshot = { status: 'active', session: null, summary: null, error: null }
        apply(session)
      } catch (error) {
        if (token === loadToken && !disposed) emit({ status: 'error', session: null, summary: null, error })
      }
    },

    submit(answer) {
      if (!snapshot.session || disposed) return
      const outcome = submitAnswer(snapshot.session, deps, answer, clock())
      const { progress } = outcome
      if (progress) enqueue(() => persistence.putProgress(progress))
      apply(outcome.state)
    },

    revealHint: () => update(revealHint),
    next: () => update((s) => nextItem(s, deps, clock())),
    tick: () => update((s) => tick(s, clock())),
    abort: () => update((s) => abortSession(s, clock())),

    flush: () => writes,

    dispose() {
      disposed = true
      listeners.clear()
    },
  }
}
