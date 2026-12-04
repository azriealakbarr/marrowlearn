# Design — Core Engine (Skeleton Template)

Implements [requirements.md](./requirements.md). Steering: `structure.md` (boundaries), `tech.md` (stack, determinism), `language.md` (English only).

## 1. Module layout

```text
src/core/
  types/
    plugin.ts          # Plugin contract (Req 1)
    progress.ts        # CardState, CardProgress, CardStats, Grade
    session.ts         # Modes, session requests, ItemResult, SessionSummary, SessionLog
    index.ts           # Type-only barrel: `import type { … } from '../core/types'`
  definePlugin.ts      # Type-erasing registration helper (Req 1.7)
  lib/
    random.ts          # Seedable PRNG (mulberry32) + seeded shuffle
  scheduler/
    sm2Plus.ts         # Quality scoring, SM-2+ state transitions, priority (Req 2)
    queue.ts           # Card listing + adaptive queue composer
  engine/
    sessionEngine.ts   # Pure session state machine (Req 3.1–3.11)
    sessionController.ts # Async controller: load/persist, subscribe/getSnapshot (Req 3.12)
    useSession.ts      # React binding + InteractionRenderer props (Req 3.12)
  analytics/
    streak.ts          # Local-day keys + streak transitions (Req 4.6)
  storage/
    db.ts              # Per-app IndexedDB wrapper on `idb` (Req 4)
scripts/
  check-core-boundary.mjs  # Import boundary scanner (Req 6.2)
.kiro/hooks/
  typecheck-on-save.json
  core-boundary-check.json
```

The previous `src/core/types.ts` becomes the `src/core/types/` folder. Existing imports of `'../core/types'` keep working because bundler resolution picks `types/index.ts`.

Dependency direction inside core (no cycles):

```mermaid
flowchart LR
  types --> scheduler
  lib --> scheduler
  types --> engine
  scheduler --> engine
  lib --> engine
  types --> storage
  analytics --> storage
  engine -. "type-only: SessionPersistence" .-> storage
```

`engine` does not import `storage`. The controller depends on a `SessionPersistence` interface; `AppStore` extends it through a type-only import, so the engine can be tested with an in-memory fake.

## 2. Plugin contract (`types/plugin.ts`)

```ts
interface DrillItem { id: string; topic: string; tier: number; targetLatencyMs?: number }

interface TopicInfo { id: string; label: string; tiers: readonly number[] }
interface StaticDrillSource<T>     { kind: 'static';     topics: readonly TopicInfo[]; getItems(): readonly T[] }
interface ProceduralDrillSource<T> { kind: 'procedural'; topics: readonly TopicInfo[]; generate(req: { topic; tier; seed }): T }
type DrillSource<T> = StaticDrillSource<T> | ProceduralDrillSource<T>

interface ValidationResult { status: 'correct' | 'incorrect' | 'invalid'; accuracy: number; correction?: string; feedback?: string }
interface AnswerValidator<T, A> { validate(item: T, answer: A): ValidationResult }

interface Hint { text: string; label?: string; unlockAfterAttempts: number }
interface HintProvider<T> { getHints(item: T): readonly Hint[] }

interface InteractionRendererProps<T, A> {
  item: T; phase: 'answering' | 'feedback'; result: ValidationResult | null
  attempts: number; latencyMs: number | null; hints: HintState; session: SessionProgressView; active: boolean
  onSubmit(answer: A): void; onRevealHint(): void; onNext(): void
}
type InteractionRenderer<T, A> = ComponentType<InteractionRendererProps<T, A>>

interface MarrowAppPlugin<T extends DrillItem = DrillItem, A = unknown> {
  manifest: AppManifest            // appId, name, tagline, icon, optional wordmark, theme (+ optional onAccent, canvas)
  modes: ModeSettings              // omitted mode = disabled
  source: DrillSource<T>
  validator: AnswerValidator<T, A>
  hints?: HintProvider<T>
  Renderer: InteractionRenderer<T, A>
  scheduler?: Partial<Sm2PlusConfig>
  Screen: ComponentType<AppScreenProps>  // main component the Hub mounts
}
```

### Card identity

The scheduler tracks **cards**, not item instances:

| Source kind | Card id | Item for a queue entry |
| :--- | :--- | :--- |
| `static` | `item.id` | lookup by id (cached `Map` per source) |
| `procedural` | `` `${topic}:t${tier}` `` (skill node) | `generate({ topic, tier, seed })` with a per-entry seed |

So item-level tracking (LingoBlitz) and skill-node tracking (MentalPulse) use one code path.

### Heterogeneous registry without `any`

`MarrowAppPlugin<MathItem, string>` is not assignable to `MarrowAppPlugin<DrillItem, unknown>` because `Renderer` props are contravariant. `definePlugin<T, A>(plugin)` checks the plugin against its own types, then returns it as `MarrowAppPlugin` through a single documented cast. The cast is sound because the engine only passes items from a plugin's own source to that plugin's validator, hint provider, and renderer.

### Mode settings

```ts
interface ModeSettingsBase    { maxAttempts?: number }                         // default 1
interface AdaptiveModeSettings extends ModeSettingsBase { newPerSession: number; reviewLimit: number }
interface PracticeModeSettings extends ModeSettingsBase { itemCount: number }
interface BlitzModeSettings    extends ModeSettingsBase { durationsSec: readonly [number, ...number[]] } // first = default
interface ModeSettings { adaptive?: …; practice?: …; blitz?: … }

type SessionRequest =
  | { mode: 'adaptive' }
  | { mode: 'practice'; filter?: CardFilter; itemCount?: number }
  | { mode: 'blitz'; filter?: CardFilter; durationSec?: number }
interface CardFilter { topics?: readonly string[]; tiers?: readonly number[] }
```

## 3. SM-2+ scheduler (`scheduler/sm2Plus.ts`)

### Defaults (`Sm2PlusConfig`)

| Key | Default | Key | Default |
| :--- | :--- | :--- | :--- |
| `targetLatencyMs` | 8000 | `startingEase` | 2.5 |
| `learningStepsMin` | [1, 10] | `minEase` / `maxEase` | 1.3 / 3.0 |
| `relearningStepsMin` | [10] | `hardIntervalFactor` | 1.2 |
| `graduatingIntervalDays` | 1 | `easyBonus` | 1.3 |
| `easyIntervalDays` | 4 | `lapseIntervalFactor` | 0.5 |
| `maxIntervalDays` | 365 | `statsAlpha` (EMA weight) | 0.3 |

`item.targetLatencyMs` overrides the plugin/default target per item.

### Quality score

```
base           = 5 × accuracy
latencyPenalty = 0.5 × clamp(latency / target − 1, 0, 2)              // 0 … 1.0
hintPenalty    = 1.5 × hintsUsed / hintsAvailable   (0 when no hints)  // 0 … 1.5
attemptPenalty = attempts − 1
raw            = base − latencyPenalty − hintPenalty − attemptPenalty
q = correct ∧ attempts = 1 ? clamp(raw, 3, 5)   // pass
  :                          clamp(raw, 0, 2.5) // fail
grade: q < 3 → again · q < 3.75 → hard · q < 4.5 → good · else easy
```

### State transitions

Ease update (SM-2): `ease' = clamp(ease + 0.1 − (5 − q)(0.08 + 0.02(5 − q)), minEase, maxEase)`.

| State | again | hard | good | easy |
| :--- | :--- | :--- | :--- | :--- |
| `new` / `learning` | step 0, due +step[0] → `learning` | repeat step, due +1.5 × step | next step; past the last step → `review`, interval = graduating | → `review`, interval = easy |
| `review` | lapses+1, ease', interval = max(1, round(I × lapseFactor)) → `relearning` step 0 | ease', I_h = max(I+1, round(I × 1.2)) | ease', I_g = max(I_h+1, round(I × ease')) | ease', I_e = max(I_g+1, round(I × ease' × 1.3)) |
| `relearning` | step 0 | repeat step, due +1.5 × step | next step; past the last → `review` with the lapse interval | → `review` with the lapse interval |

Review intervals are capped at `maxIntervalDays`; due = `now + interval days`. Empty step lists graduate immediately. Learning steps do not change the ease (as in Anki). `reps` counts passes; `stats` (answers, correct, accuracy EMA, latency EMA, hints used, last quality) update on every resolution.

Exports: `qualityScore`, `gradeOf`, `createCardProgress`, `scheduleReview`, `recordAnswer` (stats-only), `isDue`, `priorityScore`, `compareByPriority`, `resolveSchedulerConfig`.

### Priority

```
priority = stateWeight × 100 + min(overdue / max(interval, 1 day), 10) × 5 + (maxEase − ease) × 5 + (1 − accuracyEma) × 10
stateWeight: relearning 3, learning 2, review 1
```

Sort by priority descending, then `dueAt` ascending, then `cardId`. Because a state step (100) is larger than every other term combined (≤ 50 + 8.5 + 10 = 68.5), the state order is strict.

### Queue composer (`scheduler/queue.ts`)

- `listCards(source, filter?)` returns `CardRef { cardId, topic, tier }[]` in source order.
- `composeAdaptiveQueue(cards, progress, now, { newPerSession, reviewLimit })`:
  1. `due` = cards with progress and `isDue`, sorted by priority, first `reviewLimit`.
  2. `urgent` = the `learning`/`relearning` cards in `due`; `reviews` = the rest.
  3. `fresh` = cards with no progress or state `new`, in source order, first `newPerSession`.
  4. Result = `urgent` + `fresh` spread evenly through `reviews` (fresh card *j* goes after review `round((j+1) × R / (F+1))`).

## 4. Session engine (`engine/sessionEngine.ts`)

### State machine

```mermaid
stateDiagram-v2
  [*] --> answering: startSession (queue not empty)
  [*] --> summary: startSession (empty queue)
  answering --> answering: revealHint / submit invalid / submit incorrect with attempts left
  answering --> feedback: submit correct, or attempts exhausted
  feedback --> answering: nextItem (queue not empty)
  feedback --> summary: nextItem (queue empty)
  answering --> summary: tick or submit after blitz end (time-up), abort
  feedback --> summary: tick (time-up), abort
  summary --> [*]
```

All transitions are pure functions `(state, deps, input, now) → state`. Time and seed are always parameters.

| Function | Effect |
| :--- | :--- |
| `startSession(deps, request, { now, seed, progress })` | Resolves the mode settings (throws `SessionError` when the mode is disabled), builds the card pool and queue, and serves the first item. |
| `revealHint(state)` | Reveals the next hint when `hintsRevealed < hints.length` and `attempts ≥ hint.unlockAfterAttempts`. |
| `submitAnswer(state, deps, answer, now)` | Validates. `invalid` → result only. Otherwise attempts+1; resolves on correct or `attempts ≥ maxAttempts`. Returns `{ state, resolved: ItemResult \| null, progress: CardProgress \| null }`. |
| `nextItem(state, deps, now)` | From `feedback`, serves the next entry or finishes with `completed`. |
| `tick(state, now)` | Updates `clockAt`; ends a blitz with `time-up` once `now ≥ endsAt`. |
| `abortSession(state, now)` | Ends with `aborted`. |
| `summarizeSession(state)` | Builds `SessionSummary`. |
| `toSessionLog(state)` | Builds the `SessionLog` record. |

### Queues per mode

| Mode | Pool | Queue |
| :--- | :--- | :--- |
| `adaptive` | all cards | `composeAdaptiveQueue` |
| `practice` | `listCards(source, filter)` | seeded shuffles of the pool concatenated until `itemCount` entries |
| `blitz` | `listCards(source, filter)` | a seeded shuffle of the pool, refilled when empty; ends at `startedAt + durationSec × 1000` |

Each queue entry gets a seed from the session PRNG (`rng` state lives in `SessionState`), so procedural items are reproducible.

### Resolution

1. `latencyMs = now − shownAt`; `hintsUsed = hintsRevealed` at that moment.
2. `prev = progress[cardId] ?? createCardProgress(cardId, now)`.
3. If `mode = adaptive` or `isDue(prev, now)` → `scheduleReview`, otherwise `recordAnswer` (stats only, schedule untouched).
4. Combo: +1 when correct on the first attempt, otherwise reset. Points = `correct ? round(10 × accuracy × (1 + 0.1 × min(combo before, 10))) : 0`.
5. Every hint is revealed for the feedback view (solution display); this does not change `hintsUsed`.
6. Adaptive re-insert: when the new state is `learning`/`relearning`, `dueAt − now ≤ learnAheadMs` (20 min), and the card was re-inserted fewer than `maxRepeatsPerCard` (2) times, a new entry is inserted `reinsertGap` (3) positions ahead.

### Controller (`engine/sessionController.ts`)

```ts
interface SessionPersistence {
  getAllProgress(): Promise<CardProgress[]>
  putProgress(progress: CardProgress): Promise<void>
  saveSession(log: SessionLog): Promise<void>
}
createSessionController({ plugin, persistence, clock?, randomSeed? }) → {
  getSnapshot, subscribe, start(request), submit(answer), revealHint(), next(), tick(), abort(), flush(), dispose()
}
```

- The snapshot is `{ status: 'idle' | 'loading' | 'active' | 'finished' | 'error', session, summary, error }` and is replaced immutably on every change.
- Writes are chained on one promise, so progress and log writes keep their order. `flush()` awaits the chain.
- When the session first reaches `summary`, the log is saved once.
- A failed write sets `error` but does not stop the session; the learner keeps going.

### React binding (`engine/useSession.ts`)

`useSession(controller, active)` uses `useSyncExternalStore`, ticks every 250 ms while a blitz is active, and returns `{ snapshot, rendererProps }`. `rendererProps` is ready to spread into the plugin's `Renderer`.

## 5. Storage (`storage/db.ts`)

One database per app: `marrowlearn:<appId>`, version 1. Isolation comes from the database boundary, so no key can collide across apps.

| Store | keyPath | Value | Index |
| :--- | :--- | :--- | :--- |
| `progress` | `cardId` | `CardProgress` | — |
| `sessions` | `sessionId` | `SessionLog` | `byStartedAt` (`summary.startedAt`) |
| `activity` | `day` (`YYYY-MM-DD`, local) | `DailyActivity` | — |
| `meta` | `key` | `{ key: 'streak', value: StreakState } \| { key: 'preferences', value: P }` | — |

```ts
openAppStore<P extends object>(appId): Promise<AppStore<P>>   // validates appId
interface AppStore<P> extends SessionPersistence {
  readonly appId: string
  getProgress(cardId); putManyProgress(list)
  listSessions(limit = 20)            // newest first
  getActivity(fromDay?, toDay?)
  getStreak(today?)                   // reads 0 when broken
  getPreferences(): Promise<P | undefined>; setPreferences(p: P)
  clear(); close()
}
deleteAppDatabase(appId)
```

`saveSession` runs one `readwrite` transaction over `sessions`, `activity`, and `meta`. It puts the log, adds to that day's activity, and advances the streak with `analytics/streak.ts`.

Streak (`StreakState { current, longest, lastDay }`): same day → unchanged; `lastDay + 1` → `current + 1`; later gap → `1`; an earlier day (clock skew) → unchanged. `readStreak(state, today)` returns `current` only when `lastDay` is today or yesterday.

## 6. PWA offline cache (`vite.config.ts`)

`vite-plugin-pwa` in `generateSW` mode with `registerType: 'autoUpdate'` (the service worker is injected by `injectRegister: 'auto'`):

- `globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff,woff2,json,webmanifest}']` precaches the shell, bundles, icons, and fonts.
- `navigateFallback: 'index.html'` serves SPA navigations offline.
- `cleanupOutdatedCaches`, `clientsClaim`, `skipWaiting` activate updates automatically.
- `runtimeCaching`: same-origin `GET` requests for `.json` files that are not precached → `StaleWhileRevalidate` cache `marrowlearn-data` (max 200 entries, 30 days).
- `maximumFileSizeToCacheInBytes: 5 MiB`, so a growing deck bundle is never silently dropped from the precache.

Learner data lives in IndexedDB, which needs no network.

## 7. Kiro hooks and boundary checker

Format (Kiro v2 hook JSON): `{ "version": "v1", "hooks": [{ name, description, trigger, matcher, action: { type: "command", command, timeout } }] }`.

| File | Triggers | Matcher | Command |
| :--- | :--- | :--- | :--- |
| `typecheck-on-save.json` | `PostFileSave`, `PostFileCreate` | `\.tsx?$` | `npx tsc --noEmit -p tsconfig.app.json && npx tsc --noEmit -p tsconfig.node.json` |
| `core-boundary-check.json` | `PostFileSave`, `PostFileCreate` | `\.tsx?$` | `node scripts/check-core-boundary.mjs` |

A bare `npx tsc --noEmit` at the repo root checks zero files, because `tsconfig.json` is a solution file (`"files": []` + references). The hook therefore passes `-p` for each project.

`check-core-boundary.mjs` (Node, no dependencies):

1. Walks `src/core/**/*.{ts,tsx,mts,cts,js,jsx,mjs}`.
2. Strips comments, keeping line numbers, then extracts specifiers from `import … from`, side-effect `import '…'`, `export … from`, `import('…')`, and `require('…')`.
3. Resolves relative specifiers against the file; also treats `src/…`, `/src/…`, `@/…`, and `~/…` as repo-rooted.
4. Reports `file:line  'specifier' → src/apps/...` for anything inside `src/apps/` or `src/hub/`, and exits `1`. Prints a success line and exits `0` otherwise.

npm scripts: `typecheck`, `check:boundaries`, `test` (`vitest run`).

## 8. Derived app conformance (minimal)

The apps keep their prototype screens and behaviour. They only adopt the contract:

- **LingoBlitz:** `DemoCard` gains `tier` and extends `DrillItem`. Adds `source.ts` (static source), `ratings.ts` (Again/Hard/Good/Easy), `validator.ts` (rating → accuracy 0 / 0.65 / 0.85 / 1.0), and `renderer.tsx` as the `InteractionRenderer` (card, audio, rating controls). `Screen.tsx` drives the demo deck through the renderer.
- **MentalPulse:** `DemoProblem` gains `topic` and extends `DrillItem`. Adds `source.ts`, `hints.ts` (hint 1 unlocks at 0 attempts, the steps unlock after 1), and a `mentalPulseValidator` adapter over `checkAnswer`. `renderer.tsx` becomes the `InteractionRenderer` (problem, answer display, hint button, keypad), and `Screen.tsx` keeps the endless demo loop with unlimited retries.
- **Hub:** `manifest.id` → `manifest.appId`.

Moving the screens onto `useSession` and persistence is left to the app specs.

## 9. Testing strategy

Vitest, co-located (`structure.md`); pure modules only, as `tech.md` requires:

- `sm2Plus.test.ts`: quality bounds and pass/fail caps, learning → review graduation, review intervals hard < good < easy, lapse → relearning, ease clamping, priority ordering.
- `queue.test.ts`: due-only selection, limits, urgent-first, fresh spread, procedural skill-node ids.
- `sessionEngine.test.ts`: disabled mode throws, invalid submissions do not consume attempts, retry then resolve, hint gating, practice length and determinism by seed, blitz `time-up`, adaptive re-insert, summary totals.
- `sessionController.test.ts`: persistence order and one-time log save with an in-memory fake.
- `streak.test.ts`: same day, next day, gap, read-after-gap.

IndexedDB (`db.ts`) has no committed test, because the spec adds no dependencies and no IndexedDB shim is installed. It is checked once with a throwaway test that uses `fake-indexeddb` installed with `--no-save`.

## 10. Correctness properties

1. `src/core/**` has no import that resolves into `src/apps/**` or `src/hub/**`.
2. `scheduleReview` always returns `minEase ≤ ease ≤ maxEase` and `intervalDays ≤ maxIntervalDays`.
3. For a `review` card: `I_hard < I_good < I_easy`.
4. Fail ⇔ `q < 3` ⇔ the answer was incorrect or needed more than one attempt.
5. The same seed, start time, and inputs give an identical `SessionState`.
6. `invalid` submissions never change `attempts`.
