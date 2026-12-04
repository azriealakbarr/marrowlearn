# Requirements — LingoBlitz (7-Language Adaptive Polyglot Trainer)

## Introduction

LingoBlitz is the first derived app of MarrowLearn. It lives in `src/apps/lingoblitz/` and plugs into the core engine through the `MarrowAppPlugin` contract (`src/core/types/plugin.ts`). It replaces the prototype demo deck and self-rated flip card with curated decks for 7 languages, four objectively graded drill modalities, Auto-Fade romanization scaffolding for Japanese, Korean, and Mandarin, Web Speech pronunciation at 0.75× and 1.0×, and a cross-language Polyglot Mix session.

LingoBlitz uses the core services as they are: the SM-2+ scheduler, the session engine and controller, the `useSession` hook, the adaptive queue composer, the seeded PRNG, and the per-app IndexedDB store. **No file in `src/core/` is modified.**

The learner's base language is English (`.kiro/steering/language.md`): meanings, translations, prompts, and grammar notes are written in English. For the English deck itself, the "meaning" layer is an English definition.

### Glossary

| Term | Meaning |
| :--- | :--- |
| **Deck entry** | One curated vocabulary word, core phrase, or sentence pattern in one language, with its example sentence, cloze blank, and grammar note. |
| **Modality** | One of the four drill types: Recognition, Listening, Cloze, Recall. |
| **Drill item / card** | One deck entry drilled in one modality (`<lang>-<entryId>:<modality>`). LingoBlitz uses a static `DrillSource`, so each item is its own SM-2+ card. |
| **Topic pack** | A per-language category: Core Essentials, Verbs & Action, Travel & Daily, Numbers & Time. The core topic id is `<lang>:<pack>`. |
| **CJK language** | Japanese (JA), Korean (KO), Mandarin (ZH). |
| **Romanization** | Romaji (Hepburn) for JA, Revised Romanization for KO, Pinyin with tone marks for ZH. |
| **Scaffold level** | How visible the romanization is: `full`, `faded`, `blurred`, `hidden`. |
| **Polyglot Mix** | A session that draws cards from two or more languages at once. |

### Out of scope

- Weakness Hunter and Boss Mix modes (not yet in the core engine).
- Speech recognition (pronunciation scoring); only speech synthesis is used.
- Analytics screens (heatmap, mastery charts) and JSON export/import.
- Changes to `src/core/` or to MentalPulse.

---

## Requirement 1 — Curated 7-Language Data

**User story:** As a learner, I want accurate, curated content for the language I study, so that I learn correct words, phrases, and sentence patterns.

### Acceptance criteria

1. THE SYSTEM SHALL provide one deck per language in `src/apps/lingoblitz/data/` for English (EN, `en-US`), Spanish (ES, `es-ES`), French (FR, `fr-FR`), German (DE, `de-DE`), Japanese (JA, `ja-JP`), Korean (KO, `ko-KR`), and Mandarin (ZH, `zh-CN`).
2. EACH deck SHALL contain at least 7 entries in each of the 4 topic packs (≥ 28 entries per language, ≥ 196 in total), mixing vocabulary words, core phrases, and sentence patterns.
3. EACH entry SHALL have an English meaning, an example sentence with its English translation, a cloze blank that occurs in the example sentence, and a short grammar or nuance note.
4. EACH JA, KO, and ZH entry SHALL have three layers of data, enforced by the TypeScript type: native script (Kanji/Kana, Hangul, Hanzi), romanization (Romaji, Revised Romanization, Pinyin) for the term, the example, and the cloze blank, and the English meaning.
5. WHEN a Japanese or Mandarin phrase or sentence cannot be split on spaces, THE entry SHALL list its word chips explicitly.
6. Within one language, meanings and cloze blanks SHALL be unique, so that every multiple-choice question has exactly one correct option.

## Requirement 2 — Four Drill Modalities

**User story:** As a learner, I want to practice each word in several ways, so that I can read, hear, use, and produce it.

### Acceptance criteria

1. THE SYSTEM SHALL derive four drill items from every deck entry: Recognition, Listening, Cloze, and Recall, each scheduled as its own SM-2+ card.
2. **Recognition:** WHEN a Recognition item is shown, THE SYSTEM SHALL display the target-language text (and, for CJK, its romanization per Requirement 3) and ask the learner to choose the English meaning from 4 options.
3. **Listening:** WHEN a Listening item is shown, THE SYSTEM SHALL hide all target-language text, play the pronunciation automatically once, and ask the learner to choose the meaning from 4 options. The text SHALL appear in the feedback view or when the learner reveals the Transcript hint.
4. **Cloze:** WHEN a Cloze item is shown, THE SYSTEM SHALL display the example sentence with the blank removed, its English translation, and 4 single-tap word chips; the learner fills the blank and checks the answer.
5. **Recall:** WHEN a Recall item is shown, THE SYSTEM SHALL display the English meaning and let the learner assemble the target-language answer from tap chips (correct chips plus distractors), or type it instead.
6. WHEN a Recall answer is checked, THE SYSTEM SHALL show token-level feedback (each assembled chip marked right or wrong in place).
7. WHEN a typed Recall answer differs from the target only by accents, apostrophes, or `ß`/`ss`, THE SYSTEM SHALL accept it with reduced accuracy and point out the correct spelling.
8. WHEN a typed Recall answer for a CJK item matches the romanization instead of the native script, THE SYSTEM SHALL accept it with reduced accuracy; WHEN a Pinyin answer only lacks tone marks, THE SYSTEM SHALL accept it with lower accuracy and show the toned form.
9. WHEN the learner submits an empty answer, THE SYSTEM SHALL report it as `invalid` (no attempt consumed).
10. THE SYSTEM SHALL offer a "Skip" action that resolves the item as incorrect.
11. Distractor options SHALL come from other entries of the same language, preferring the same topic pack, and SHALL be deterministic per item; their display order SHALL be shuffled each time the item is shown.
12. THE learner SHALL be able to enable or disable each modality for a session; WHEN the browser has no Web Speech support, Listening SHALL be disabled by default.
13. AFTER every answer, THE SYSTEM SHALL show a feedback view with the result, the correction, the full entry (script, romanization, meaning), the example with translation, the grammar note, and audio buttons.

## Requirement 3 — Auto-Fade CJK Romanization

**User story:** As a learner of Japanese, Korean, or Mandarin, I want the romanization to fade as I master a card, so that I learn to read the native script.

### Acceptance criteria

1. THE SYSTEM SHALL compute a scaffold level for each JA/KO/ZH card from its SM-2+ progress (state, interval, ease factor) with a pure function.
2. WHEN the card is new, learning, or relearning (after a lapse), THE SYSTEM SHALL show the romanization in full.
3. WHILE the card is in review, THE SYSTEM SHALL fade the romanization progressively as its mastery strength (`intervalDays × ease / 2.5`) grows: `faded` below 7, `blurred` from 7 to below 21.
4. WHEN the mastery strength reaches 21 (mastered), THE SYSTEM SHALL hide the romanization completely.
5. WHEN the romanization is not fully visible, THE SYSTEM SHALL offer an emergency **Peek** button, implemented as a `HintProvider` hint, so that peeking is recorded as hint usage and lowers the SM-2+ quality.
6. THE learner SHALL be able to override Auto-Fade per session with "Always show" or "Always hide".
7. THE feedback view SHALL always show the romanization in full.

## Requirement 4 — Web Speech Pronunciation

**User story:** As a learner, I want to hear native-like pronunciation at normal and slow speed, so that I can catch difficult sounds.

### Acceptance criteria

1. THE SYSTEM SHALL synthesize speech with `window.speechSynthesis` using the card's BCP-47 locale (`en-US`, `es-ES`, `fr-FR`, `de-DE`, `ja-JP`, `ko-KR`, `zh-CN`).
2. THE SYSTEM SHALL pick a voice automatically: an exact locale match first, then a regional variant of the same language (for Mandarin, never a Cantonese voice), preferring local voices.
3. THE SYSTEM SHALL react to voices that load asynchronously (`voiceschanged`).
4. THE SYSTEM SHALL offer two playback buttons: **1.0×** (normal) and **0.75×** (slow).
5. WHEN Web Speech is unsupported, THE SYSTEM SHALL disable the audio buttons and explain why; in a Listening item it SHALL offer the Transcript hint instead.
6. WHEN Web Speech is supported but no voice exists for the language, THE SYSTEM SHALL still try the locale and warn that the accent may be wrong.
7. WHEN the app goes to the background of the Hub, or the item changes, THE SYSTEM SHALL stop any ongoing speech.

## Requirement 5 — Sessions and Polyglot Mix

**User story:** As a learner of several languages, I want sessions for one language or mixed across languages, so that I can train context switching.

### Acceptance criteria

1. THE SYSTEM SHALL run every session through the core session controller (`createSessionController`) and `useSession`, persisting progress and session logs in the `lingoblitz` IndexedDB namespace (`openAppStore`).
2. THE setup screen SHALL let the learner pick a focus language, topic packs, modalities, and the romanization mode, and start Adaptive Review, Practice, or Speed Blitz (60/120/180 s) for that language.
3. THE setup screen SHALL show, per language, how many cards are due and how many are new for the selected packs and modalities.
4. WHEN Adaptive Review has nothing due and no new cards, THE SYSTEM SHALL say so instead of starting an empty session.
5. THE SYSTEM SHALL offer a **Polyglot Mix** session over two or more selected languages that composes one queue from all of them (new cards interleaved round-robin across languages).
6. WHEN a Polyglot Mix has nothing due and no new cards, THE SYSTEM SHALL fall back to a shuffled practice mix of the same languages and tell the learner.
7. EVERY drill item SHALL display a language indicator (flag and code); IN a Polyglot Mix, WHEN the language changes from the previous item, THE SYSTEM SHALL highlight the switch.
8. WHEN a session ends, THE SYSTEM SHALL show a summary (items, accuracy, best combo, score, average time, per-language breakdown) with options to repeat or return to setup.
9. THE learner's setup choices SHALL be saved as app preferences and restored on the next visit; stored preferences SHALL be validated before use.
10. WHEN IndexedDB is unavailable, THE SYSTEM SHALL keep working with in-memory progress and tell the learner progress will not be saved.

## Requirement 6 — Plugin Integration and Quality Gates

**User story:** As the template developer, I want LingoBlitz to be a clean plugin, so that it proves the core needs no changes.

### Acceptance criteria

1. THE SYSTEM SHALL export `lingoBlitzPlugin` from `src/apps/lingoblitz/plugin.ts` via `definePlugin`, with `source`, `validator`, `hints`, `Renderer`, `modes`, and `Screen`, and keep it registered in `src/hub/registry.ts`.
2. `src/apps/lingoblitz/**` SHALL import only from `src/core/**` and its own folder.
3. THE implementation SHALL pass `npx tsc --noEmit` (both TypeScript projects), `npm run check:boundaries`, `npm run lint`, and `npm run build`, and the existing `npx vitest run` suite SHALL still pass.
4. All primary controls SHALL be at least 44×44 px, fit a 360 px wide viewport without horizontal scroll, and sit in the lower (thumb) half of the screen where practical.
5. All UI text, content meanings, code, and docs SHALL be in English.
