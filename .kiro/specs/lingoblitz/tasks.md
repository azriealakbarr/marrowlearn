# Tasks — LingoBlitz

Implements [design.md](./design.md). `src/core/` is not modified. Each task ends with `npm run typecheck` passing.

- [x] 1. Data layer
  - [x] 1.1 `data/types.ts` (entry types, CJK three-layer type) and `data/languages.ts` (7 languages, 4 packs). _Req 1.1, 1.4_
  - [x] 1.2 Latin decks `data/en.ts`, `data/es.ts`, `data/fr.ts`, `data/de.ts` (28 entries each). _Req 1.2, 1.3, 1.6_
  - [x] 1.3 CJK decks `data/ja.ts`, `data/ko.ts`, `data/zh.ts` with script, romanization, and meaning layers and explicit chips where needed. _Req 1.2–1.6_
  - [x] 1.4 `data/index.ts` (`DECKS`); remove `data/demoDeck.ts`.

- [x] 2. Items and source
  - [x] 2.1 `text.ts`: normalization, tokenization, cloze split, hash. _Req 2.7, 2.8_
  - [x] 2.2 `items.ts`: four modalities per entry, deterministic distractors, latency targets, staggered order. _Req 2.1, 2.11_
  - [x] 2.3 `source.ts`: `lingoBlitzSource`, `createLingoSource` with language/pack/modality filters and round-robin interleave. _Req 5.5_

- [x] 3. Validation and hints
  - [x] 3.1 `validator.ts`: choice, chips, text (Latin loose match, article check, CJK romanization/tones), skip, invalid. _Req 2.6–2.10_
  - [x] 3.2 `hints.ts`: one hint per item by modality and script. _Req 3.5, 4.5_

- [x] 4. Auto-Fade and speech
  - [x] 4.1 `scaffold.ts`: `masteryStrength`, `scaffoldLevel`, `resolveScaffold`. _Req 3.1–3.4, 3.6, 3.7_
  - [x] 4.2 `speech.ts`: `pickVoice`, `speak`, `stopSpeaking`, `useVoiceStatus`. _Req 4.1–4.3, 4.6_

- [x] 5. UI
  - [x] 5.1 `context.ts`, `components/LanguageBadge.tsx`, `components/ReadingLine.tsx`, `components/AudioControls.tsx`. _Req 3.5, 4.4, 4.5, 4.7, 5.7_
  - [x] 5.2 `components/ChoiceGrid.tsx`, `components/ChipBuilder.tsx`, `components/FeedbackPanel.tsx`. _Req 2.2–2.6, 2.13_
  - [x] 5.3 `renderer.tsx`: modality dispatch, keyboard shortcuts, auto-play, Peek. _Req 2.2–2.5, 3.5_
  - [x] 5.4 Remove `FlipCard.tsx` and `ratings.ts`.

- [x] 6. Screen, sessions, plugin
  - [x] 6.1 `prefs.ts` (`sanitizePrefs`) and `memoryStore.ts`. _Req 5.9, 5.10_
  - [x] 6.2 `config.ts` and `Screen.tsx`: setup (focus language, due/new counts, packs, modalities, romanization, modes, Polyglot Mix), session driver on `createSessionController` + `useSession`, summary. _Req 5.1–5.8_
  - [x] 6.3 `plugin.ts` via `definePlugin` with hints; confirm registration in `src/hub/registry.ts`. _Req 6.1_

- [x] 7. Verification
  - [x] 7.1 One-off data-integrity check (temporary Vitest file, removed afterwards). _Design §11_
  - [x] 7.2 `npx tsc --noEmit` (both projects), `npm run check:boundaries`, `npm run lint`, `npx vitest run`, `npm run build`. _Req 6.3_
  - [x] 7.3 Confirm `git diff` shows no change under `src/core/`; update `structure.md` LingoBlitz file list. _Req 6.2_
