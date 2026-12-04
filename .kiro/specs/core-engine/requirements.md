# Requirements — Core Engine (Skeleton Template)

## Introduction

This spec locks the reusable core of MarrowLearn (`src/core/`): the plugin contract that derived apps implement, the adaptive SM-2+ scheduler, the multi-mode session engine, the per-app IndexedDB storage, the PWA offline cache, and the Kiro hooks that guard the architecture.

The core is domain-agnostic. A derived app (LingoBlitz, MentalPulse, or a future 3rd app) plugs in by implementing the contract; it never edits `src/core/`.

### Glossary

| Term | Meaning |
| :--- | :--- |
| **Plugin** | A `MarrowAppPlugin` object exported by `src/apps/<appId>/plugin.ts`. |
| **Drill item** | One question/exercise instance produced by a `DrillSource`. |
| **Card** | The unit the scheduler tracks. For a static source a card is one item; for a procedural source a card is a skill node (`topic` × `tier`). |
| **Card progress** | Persisted scheduler state of one card (state, ease, interval, due time, stats). |
| **Session** | One run of a mode, from start to summary. |
| **Quality** | The SM-2 quality score `q ∈ [0, 5]` derived from accuracy, latency, hints, and attempts. |

### Out of scope

- Weakness Hunter and Boss Mix modes (PRD §2.A.2): later spec; the engine's mode union is designed to be extended.
- JSON export/import backup, 30-day heatmap UI, and shared UI primitives (`src/core/ui/`).
- Migrating the LingoBlitz/MentalPulse screens onto the session engine and replacing their demo data. That belongs to `.kiro/specs/lingoblitz/` and `.kiro/specs/mentalpulse/`. In this spec the apps only conform to the new contract.

---

## Requirement 1 — Plugin Contract

**User story:** As a template developer, I want a strict TypeScript contract for derived apps, so that I can add a new learning app without touching the core.

### Acceptance criteria

1. THE SYSTEM SHALL define `MarrowAppPlugin` in `src/core/types/plugin.ts` with app metadata (`appId`, `name`, `tagline`, `theme`, `icon`), mode settings, a `DrillSource`, an `AnswerValidator`, an optional `HintProvider`, an `InteractionRenderer`, optional scheduler tuning, and the main `Screen` component mounted by the Hub.
2. THE SYSTEM SHALL support two `DrillSource` kinds: `static` (a fixed item catalogue) and `procedural` (a deterministic generator called with `topic`, `tier`, and `seed`).
3. WHEN a procedural source is called twice with the same `topic`, `tier`, and `seed`, THE SYSTEM SHALL expect the same item (documented contract invariant).
4. THE SYSTEM SHALL define `AnswerValidator.validate(item, answer)` returning a status (`correct` | `incorrect` | `invalid`), an accuracy score in `[0, 1]`, and optional correction and feedback text.
5. THE SYSTEM SHALL define `HintProvider.getHints(item)` returning ordered progressive hints, each with an `unlockAfterAttempts` threshold so a hint can be available before answering (`0`) or only after failed attempts (`≥ 1`).
6. THE SYSTEM SHALL define `InteractionRenderer` as a React component type whose props carry the current item, phase, last validation result, attempts, hint state, session progress, and the `onSubmit`, `onRevealHint`, and `onNext` callbacks.
7. THE SYSTEM SHALL let the Hub register plugins with different item/answer types in one registry, without `any`.
8. THE SYSTEM SHALL keep `src/core/**` free of imports from `src/apps/**` and `src/hub/**`.

## Requirement 2 — Adaptive SM-2+ Scheduler

**User story:** As a learner, I want reviews scheduled from how well and how fast I answered, so that I spend time on what I am about to forget.

### Acceptance criteria

1. WHEN an answer is resolved, THE SYSTEM SHALL compute a quality score `q ∈ [0, 5]` from accuracy, response latency versus a target latency, the share of available hints used, and the number of attempts.
2. WHEN an answer is incorrect or needed more than one attempt, THE SYSTEM SHALL treat it as a failed recall (`q < 3`).
3. WHEN a correct first-attempt answer is slow or hinted, THE SYSTEM SHALL still treat it as a pass (`q ≥ 3`) with a lower grade.
4. THE SYSTEM SHALL track each card in one of the states `new`, `learning`, `review`, `relearning`, with ease factor, interval in days, learning step, due time, repetitions, lapses, and running accuracy/latency averages.
5. WHEN a card in `review` fails, THE SYSTEM SHALL increment lapses, lower the ease factor, shrink the interval, and move the card to `relearning`.
6. WHEN a card passes in `review`, THE SYSTEM SHALL update the ease with the SM-2 formula and grow the interval (hard < good < easy), capped at a maximum interval.
7. THE SYSTEM SHALL keep the ease factor within configurable bounds (default `1.3`–`3.0`).
8. THE SYSTEM SHALL rank due cards by priority: relearning, then learning, then review, with higher priority for more overdue, lower-ease, and lower-accuracy cards; ties break by card id.
9. THE SYSTEM SHALL be pure and deterministic: time is injected and no global state is read.

## Requirement 3 — Multi-Mode Session Engine

**User story:** As a learner, I want to choose between scheduled review, free practice, and a timed challenge, so that I can practice the way I want.

### Acceptance criteria

1. THE SYSTEM SHALL provide a session state machine with phases `answering` → `feedback` → `summary`; hint reveal is a sub-state of `answering`.
2. THE SYSTEM SHALL support these modes:
   - **Adaptive Review** (`adaptive`): queue built from due cards by SM-2+ priority plus a limited number of new cards.
   - **Practice / Drill** (`practice`): a fixed number of items filtered by topic and/or tier, in seeded random order.
   - **Speed Blitz** (`blitz`): unlimited items within a time limit, scored with a combo multiplier.
3. WHEN a mode is not configured by the plugin, THE SYSTEM SHALL refuse to start it.
4. WHEN a submitted answer is `invalid`, THE SYSTEM SHALL show the feedback without consuming an attempt.
5. WHEN an answer is incorrect and attempts remain, THE SYSTEM SHALL keep the item in `answering`; otherwise it SHALL resolve the item and move to `feedback`.
6. WHEN an item resolves, THE SYSTEM SHALL record latency from item display to the resolving submission, the attempts and hints used, the quality and grade, and the points earned.
7. WHEN an item resolves in Adaptive Review, THE SYSTEM SHALL apply a full SM-2+ update. In Practice and Blitz it SHALL update only the running stats, unless the card is already due, in which case it SHALL apply a full update.
8. WHEN an adaptive card falls back to `learning`/`relearning` with a due time inside the learn-ahead window, THE SYSTEM SHALL re-insert it a few items later in the same session, at most a configurable number of times.
9. WHEN the Blitz time limit passes, THE SYSTEM SHALL end the session with reason `time-up` and ignore later submissions.
10. WHEN the queue is exhausted or the user aborts, THE SYSTEM SHALL end the session and produce a summary (items, correct, accuracy, average latency, hints, best combo, score, duration, per-topic breakdown, end reason).
11. THE SYSTEM SHALL be deterministic for a given seed, start time, and answer sequence.
12. THE SYSTEM SHALL expose a framework-agnostic controller that loads progress, persists updates and the session log, and a React hook that binds it via `useSyncExternalStore`.

## Requirement 4 — Isolated IndexedDB Storage

**User story:** As a learner using several apps, I want each app's progress kept separately, so that one app can never overwrite another's data.

### Acceptance criteria

1. THE SYSTEM SHALL store each app's data in its own IndexedDB database named `marrowlearn:<appId>`.
2. THE SYSTEM SHALL reject `appId` values that are not lowercase slugs (`^[a-z0-9][a-z0-9-]{0,63}$`).
3. THE SYSTEM SHALL persist card progress, session logs, daily activity, the daily streak, and user preferences per app.
4. WHEN a session log is saved, THE SYSTEM SHALL update the session log, that day's activity, and the streak in one transaction.
5. WHEN a resolved item's progress is saved, THE SYSTEM SHALL write it with a single `put` (REQ-CORE-02's 100 ms budget).
6. THE SYSTEM SHALL compute the streak from local calendar days: same day → unchanged, next day → +1, a gap → reset to 1; a streak whose last day is before yesterday reads as `0`.
7. THE SYSTEM SHALL expose a typed API; no caller handles raw IndexedDB objects.

## Requirement 5 — PWA Offline Cache

**User story:** As a learner on a phone, I want the Hub to work with no connection after the first visit.

### Acceptance criteria

1. WHEN the app is built, THE SYSTEM SHALL precache the HTML shell, all JS/CSS bundles, icons, fonts, and the web manifest.
2. WHEN the app is opened offline, THE SYSTEM SHALL serve navigations from the precached `index.html`.
3. WHEN a new version is deployed, THE SYSTEM SHALL activate it automatically and delete outdated precaches.
4. THE SYSTEM SHALL cache same-origin runtime data requests (e.g. lazily loaded JSON decks) with stale-while-revalidate.
5. THE SYSTEM SHALL keep learner data in IndexedDB, which stays available offline without the service worker.

## Requirement 6 — Kiro Agent Hooks

**User story:** As the developer, I want automatic guardrails on every save, so that type errors and boundary violations surface immediately.

### Acceptance criteria

1. WHEN a `*.ts` or `*.tsx` file is saved or created, THE SYSTEM SHALL run the TypeScript type check with `tsc --noEmit` on every TypeScript project in the repo (`tsconfig.app.json` and `tsconfig.node.json`).
2. WHEN a `*.ts` or `*.tsx` file is saved or created, THE SYSTEM SHALL scan `src/core/**` and fail with file, line, and specifier if any import, re-export, or dynamic import resolves into `src/apps/**` or `src/hub/**`.
3. THE SYSTEM SHALL expose both checks as npm scripts (`typecheck`, `check:boundaries`) so they can also run manually or in CI.
