# Tasks — Core Engine (Skeleton Template)

Implements [design.md](./design.md). Each task ends with `npm run typecheck` passing.

- [x] 1. Plugin contract and core types
  - [x] 1.1 Replace `src/core/types.ts` with `src/core/types/{plugin,progress,session,index}.ts` (contract, card progress, session records, type-only barrel). _Req 1.1–1.6_
  - [x] 1.2 Add `src/core/definePlugin.ts` (type-erasing registration helper). _Req 1.7_
  - [x] 1.3 Add `src/core/lib/random.ts` (mulberry32 PRNG, seeded shuffle). _Req 2.9, 3.11_

- [x] 2. Adaptive SM-2+ scheduler
  - [x] 2.1 `src/core/scheduler/sm2Plus.ts`: config defaults, quality score, grade, state transitions, stats-only update, due check, priority. _Req 2.1–2.9_
  - [x] 2.2 `src/core/scheduler/queue.ts`: `listCards`, `composeAdaptiveQueue`. _Req 2.8, 3.2_
  - [x] 2.3 Unit tests `sm2Plus.test.ts`, `queue.test.ts`. _tech.md: scheduler covered by Vitest_

- [x] 3. Multi-mode session engine
  - [x] 3.1 `src/core/engine/sessionEngine.ts`: pure state machine for `adaptive`, `practice`, `blitz`; summary and log builders. _Req 3.1–3.11_
  - [x] 3.2 `src/core/engine/sessionController.ts`: async controller with ordered persistence. _Req 3.12, 4.5_
  - [x] 3.3 `src/core/engine/useSession.ts`: React binding, blitz ticking, renderer props. _Req 3.12_
  - [x] 3.4 Unit tests `sessionEngine.test.ts`, `sessionController.test.ts`.

- [x] 4. Isolated IndexedDB storage
  - [x] 4.1 `src/core/analytics/streak.ts` + `streak.test.ts`. _Req 4.6_
  - [x] 4.2 `src/core/storage/db.ts`: per-app database, typed `AppStore`, transactional `saveSession`. _Req 4.1–4.5, 4.7_
  - [x] 4.3 One-off check with `fake-indexeddb` (`--no-save`): two apps write the same card id without collision; session save updates activity and streak; `AppStore` works as the controller's persistence. The throwaway test was removed afterwards.

- [x] 5. Conform derived apps and Hub to the new contract
  - [x] 5.1 LingoBlitz: `source.ts`, `ratings.ts`, `validator.ts`, `renderer.tsx` (InteractionRenderer), `Screen.tsx`, `plugin.ts` via `definePlugin`. _Req 1.1_
  - [x] 5.2 MentalPulse: `source.ts`, `hints.ts`, validator adapter, `renderer.tsx` (InteractionRenderer), `Screen.tsx`, `plugin.ts` via `definePlugin`. _Req 1.1_
  - [x] 5.3 Hub: use `manifest.appId`; registry typed as `readonly MarrowAppPlugin[]`. _Req 1.7_

- [x] 6. PWA offline cache
  - [x] 6.1 Extend the `VitePWA` Workbox config (glob patterns, navigate fallback, cleanup, runtime JSON cache, size limit). _Req 5.1–5.4_
  - [x] 6.2 `npm run build`; confirm `dist/sw.js` precaches `index.html`, JS, CSS, icons, and the manifest.

- [x] 7. Kiro hooks and boundary guard
  - [x] 7.1 `scripts/check-core-boundary.mjs`. _Req 6.2_
  - [x] 7.2 npm scripts `typecheck`, `check:boundaries`, `test`. _Req 6.3_
  - [x] 7.3 `.kiro/hooks/typecheck-on-save.json`, `.kiro/hooks/core-boundary-check.json`. _Req 6.1–6.2_
  - [x] 7.4 Prove the guard: a temporary `src/core` file importing `src/apps` fails the check; removing it passes.

- [x] 8. Final verification
  - [x] 8.1 Update `structure.md` paths (`core/types/`, `core/engine/`) to match this spec.
  - [x] 8.2 `npm run typecheck`, `npx vitest run`, `npm run check:boundaries`, `npm run lint`, `npm run build` all pass.
