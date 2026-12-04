# Design — LingoBlitz

Implements [requirements.md](./requirements.md) on top of the core engine described in [`../core-engine/design.md`](../core-engine/design.md). Nothing in `src/core/` changes.

## 1. Overview

```mermaid
flowchart TD
    Hub["src/hub/registry.ts"] --> Plugin["plugin.ts (definePlugin)"]
    Plugin --> Screen["Screen.tsx\nsetup · session · summary"]
    Plugin --> Source["source.ts\nstatic DrillSource (784 items)"]
    Plugin --> Validator["validator.ts"]
    Plugin --> Hints["hints.ts (HintProvider)"]
    Plugin --> Renderer["renderer.tsx (InteractionRenderer)"]
    Source --> Items["items.ts\nentry × modality → LingoItem"]
    Items --> Data["data/*.ts\n7 decks × 28 entries"]
    Screen --> Core["core: createSessionController, useSession,\nopenAppStore, composeAdaptiveQueue, listCards"]
    Screen -- "LingoContext\n(progress, romanization, switch cue)" --> Renderer
    Renderer --> Scaffold["scaffold.ts\nAuto-Fade level"]
    Renderer --> Speech["speech.ts\nWeb Speech + voice picker"]
```

| File | Responsibility |
| :--- | :--- |
| `data/types.ts` | `LanguageCode`, `PackId`, `EntryKind`, `DeckEntry`, `ScriptEntry` (CJK, three layers required). |
| `data/languages.ts` | Language metadata (label, locale, flag, script and romanization names) and pack metadata. |
| `data/{en,es,fr,de,ja,ko,zh}.ts` | Curated decks, 7 entries × 4 packs each. |
| `data/index.ts` | `DECKS: Record<LanguageCode, readonly DeckEntry[]>`. |
| `text.ts` | Pure text helpers: normalization, tokenization, cloze splitting, FNV-1a hash. |
| `items.ts` | `LingoItem`, `Modality`; builds all items with deterministic distractors. |
| `source.ts` | `lingoBlitzSource` (all items) and `createLingoSource(filter)` for sessions. |
| `validator.ts` | `LingoAnswer` and `lingoBlitzValidator`. |
| `hints.ts` | `lingoBlitzHints` (Peek reading, Transcript, Example, Grammar, Starts with). |
| `scaffold.ts` | `masteryStrength`, `scaffoldLevel`, `resolveScaffold`. |
| `speech.ts` | `pickVoice`, `speak`, `stopSpeaking`, `useVoiceStatus`. |
| `context.ts` | `LingoContext` read by the renderer. |
| `prefs.ts` | `LingoPrefs`, defaults, `sanitizePrefs`. |
| `memoryStore.ts` | In-memory `SessionPersistence` fallback. |
| `components/*.tsx` | `LanguageBadge`, `ReadingLine`, `AudioControls`, `ChoiceGrid`, `ChipBuilder`, `FeedbackPanel`. |
| `renderer.tsx` | `LingoBlitzRenderer`: dispatches by modality. |
| `Screen.tsx` | Setup, session driver, summary. |
| `config.ts` | `APP_ID`, `MODES`; shared by `plugin.ts` and `Screen.tsx` so `Screen` never imports `plugin.ts` (no cycle). |
| `plugin.ts` | `definePlugin({...})`. |

The prototype files `FlipCard.tsx`, `ratings.ts`, and `data/demoDeck.ts` are removed.

## 2. Data model

```ts
type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'zh'
type CjkCode = 'ja' | 'ko' | 'zh'
type PackId = 'core' | 'verbs' | 'travel' | 'numbers'
type EntryKind = 'word' | 'phrase' | 'sentence'

interface DeckEntry {
  id: string             // slug, unique within the language
  pack: PackId
  kind: EntryKind
  term: string           // target language, native script
  meaning: string        // English (English deck: an English definition)
  alt?: readonly string[] // other accepted typed answers
  example: string
  exampleMeaning: string
  blank: string          // substring of `example` removed in Cloze
  note: string           // grammar & nuance
  tokens?: readonly string[] // explicit Recall chips
  reading?: string; exampleReading?: string; blankReading?: string
}

interface ScriptEntry extends DeckEntry {
  reading: string        // Romaji / Revised Romanization / Pinyin
  exampleReading: string
  blankReading: string   // substring of `exampleReading`
}
```

Decks are typed `readonly ScriptEntry[]` for JA/KO/ZH, so a missing romanization layer is a compile error (Req 1.4). The `DECKS` record is typed with a mapped type (`L extends CjkCode ? ScriptEntry : DeckEntry`).

Blank lookup is case-insensitive (`"Der Hund schläft."` with blank `Hund`); the cloze answer is the substring exactly as it appears in the example.

`tier` comes from the kind: word 1, phrase 2, sentence 3.

### Tokenization (Recall chips)

| Language | Rule when `tokens` is absent |
| :--- | :--- |
| EN, ES, FR, DE, KO | Split on whitespace. |
| ZH | One chip per Hanzi (characters are morphemes). |
| JA | The whole term is one chip; phrases/sentences list `tokens`. |

Leading/trailing punctuation (`.,!?;:¿¡。、！？，「」"`) is stripped from every chip; internal apostrophes (`l'eau`, `geht's`) stay.

## 3. Drill items

```ts
type Modality = 'recognition' | 'listening' | 'cloze' | 'recall'

interface LingoItem extends DrillItem {
  id: `${lang}-${entryId}:${modality}`   // also the SM-2+ card id
  topic: `${lang}:${pack}`
  tier: 1 | 2 | 3
  targetLatencyMs: number
  lang: LanguageCode
  modality: Modality
  entry: DeckEntry
  answer: string               // meaning | cloze blank | term
  options: readonly string[]   // choice modalities: answer + 3 distractors
  answerTokens: readonly string[]  // recall
  chipPool: readonly string[]      // recall: answer tokens + up to 3 distractors
  cloze: ClozeParts | null
}
```

- **Distractors:** candidates are other entries of the same language (same pack first, then the rest), de-duplicated against the answer after normalization, ordered by the core `shuffle` seeded with FNV-1a of the item id. Static items are therefore deterministic. The renderer shuffles display order with a fresh seed each time an item mounts.
- **Latency targets** (passed to SM-2+ via `targetLatencyMs`): recognition 6 s, listening 9 s, cloze 9 s, recall 9 s + 1.5 s per extra chip (max 20 s).
- **Source order** matters because the core adaptive queue takes new cards in source order. Within one language the order is staggered so an entry's Recognition card comes before its harder modalities: sort key `entryIndex + 3 × modalityIndex`. Across languages (`createLingoSource` with several languages) the per-language lists are interleaved round-robin, so a Polyglot Mix introduces new cards from every language in turn.

`createLingoSource({ languages, packs, modalities, progress? })` returns a `StaticDrillSource<LingoItem>` with only matching items and topics. When `progress` is passed, each language's unseen cards move ahead of its seen ones before interleaving, so a partly studied language does not crowd the others out of the new-card slots. The Screen passes it as `deps.source`; the core engine then works unchanged (adaptive queue, practice shuffle, blitz).

## 4. Answers and validation

```ts
type LingoAnswer =
  | { kind: 'choice'; value: string }
  | { kind: 'chips'; tokens: readonly string[] }
  | { kind: 'text'; text: string }
  | { kind: 'skip' }
```

| Answer | Result |
| :--- | :--- |
| `choice` | `correct` (1) if equal to `item.answer`, else `incorrect` (0). |
| `chips` empty / `text` blank | `invalid`, "Add at least one chip" / "Type your answer first". |
| `chips` | Position-wise normalized compare. All equal → `correct` (1). Otherwise `incorrect`, accuracy = matches / max(length). |
| `text`, Latin | Strict match (NFC, lowercase, punctuation stripped, spaces collapsed) against `term` + `alt` → 1. Loose match (also no diacritics, no apostrophes, `ß`→`ss`) → 0.8 with "Watch the spelling: …". Missing article (`Wasser` for `das Wasser`) → incorrect with "Include the article". |
| `text`, CJK | Native script match → 1. Romanization match with marks → 0.85 ("Try the script next time"). Romanization match without tone marks / macrons → 0.7 ("Check the tones" for ZH). For JA, long vowels are folded (`ou`, `oo`, `ō` → `o`). |
| `skip` | `incorrect`, 0. |

`correction` is always the canonical answer. `maxAttempts` stays 1: the learner sees the answer right away, which suits vocabulary.

## 5. Hints (`HintProvider`)

Each item has exactly one hint (so a hint costs the full SM-2+ hint penalty, 1.5 quality points), unlocked before answering:

| Modality | CJK | Latin |
| :--- | :--- | :--- |
| Recognition | **Reading** (romanization) — the Peek button | **Example** sentence |
| Listening | **Transcript** (term + romanization) | **Transcript** |
| Cloze | **Reading** of the sentence | **Grammar** note |
| Recall | **Reading** of the answer | **Starts with** first chip (multi-chip) or first third of the word |

## 6. Auto-Fade scaffolding

```ts
type ScaffoldLevel = 'full' | 'faded' | 'blurred' | 'hidden'
masteryStrength(p) = p.state === 'review' ? p.intervalDays * p.ease / 2.5 : 0
scaffoldLevel(p) =
  !p || p.state !== 'review' → 'full'     // new, learning, relearning (lapse)
  strength < 7               → 'faded'    // opacity 55 %
  strength < 21              → 'blurred'  // blur + opacity 35 %
  otherwise                  → 'hidden'   // mastered
resolveScaffold(level, mode, peeked, phase):
  phase === 'feedback' or peeked → 'full'
  mode 'always' → 'full'; mode 'off' → 'hidden'; mode 'auto' → level
```

With the default SM-2+ config a card graduates to a 1–4 day interval (faded), passes through ~3 and ~8 days (faded → blurred), and is hidden around the 3-week review.

The renderer gets progress through `LingoContext.progressOf(cardId)`. The Screen fills it from `snapshot.session.progress`, which during `answering` holds the progress from before this answer. The Peek button and a tap on the blurred text call `onRevealHint()`; the reading counts as peeked once the Reading hint is in `hints.revealed`.

## 7. Speech

- `pickVoice(voices, locale)`: normalizes tags (`ja_JP` → `ja-jp`), tries the locale's preference list (e.g. `zh-CN` → `zh-cn`, `cmn-hans-cn`, `zh-hans`, `zh-sg`, `zh-tw`, `cmn`), then any voice with the same primary language except excluded tags (`zh-hk`, `yue`). Local voices win ties.
- `useVoiceStatus(locale)` → `'unsupported' | 'loading' | 'available' | 'fallback'`, via `useSyncExternalStore` over a cached voice list refreshed on `voiceschanged`. Voices count as settled after the first non-empty list or 1.5 s.
- `speak(text, locale, rate, onEnd)` cancels any current utterance, sets `lang`, `rate` (1 or 0.75), and the picked voice.
- `AudioControls` renders "1.0×" and "0.75×" buttons, a speaking indicator, and the fallback message. It stops speech on unmount and when `active` turns false.

## 8. Renderer

`LingoBlitzRenderer` (keyed by item id in the Screen so local state resets per item):

- **Header:** `LanguageBadge` (flag, code, name), modality label, topic pack. In Polyglot Mix, a "Switched from 🇯🇵 JA" cue pulses when `LingoContext.switchedFrom` is set.
- **Recognition:** term + `ReadingLine` + Peek; 4 options (`ChoiceGrid`, tap submits; keys 1–4).
- **Listening:** large play controls, auto-play once on mount while `active`; text hidden until feedback or Transcript; 4 options.
- **Cloze:** sentence with a blank slot (filled by the selected chip), reading line with blank (faded), translation; 4 chips; Check.
- **Recall:** meaning prompt; `ChipBuilder` (assembled row, tap to remove; pool, tap to add; Clear; Check) or a text field ("Type instead"); token-level colors after checking.
- **Answering footer:** hint button (when not a Peek-style reading), Skip.
- **Feedback:** `FeedbackPanel` — result banner + correction + validator feedback, full entry with reading, audio, example + reading + translation, 💡 grammar note, **Next** (Enter).

Layout: question at the top, all inputs in the bottom half; every button ≥ 44 px high (`h-12`/`h-14`).

## 9. Screen and sessions

```mermaid
stateDiagram-v2
    [*] --> setup
    setup --> session: start (adaptive / practice / blitz / polyglot)
    session --> summary: controller status = finished
    summary --> session: Again
    summary --> setup: Done
    session --> summary: End (abort)
```

- On mount: `openAppStore<LingoPrefs>('lingoblitz')`, `getPreferences()` → `sanitizePrefs`, `getAllProgress()`. On failure, use `createMemoryPersistence()` and show a notice.
- **Start:** flush the previous controller, reload progress, build `createLingoSource(filter)`, build `SessionDeps` from `config.ts` + the filtered source, pre-check adaptive sessions with the core `composeAdaptiveQueue(listCards(source), progress, now, limits, resolveSchedulerConfig())`, then `createSessionController({ deps, persistence })` and `start(request)`.
  - Adaptive: `newPerSession 10`, `reviewLimit 80`. Empty → notice "All caught up".
  - Practice: 20 items. Blitz: 60/120/180 s.
  - Polyglot Mix: adaptive with `newPerSession = 3 × languages` (max 15), `reviewLimit 60`; empty → practice of 20 over the same mixed source, with a notice.
- `useSession(controller, active)` provides `rendererProps`; the Screen wraps the renderer in `LingoContext.Provider` with `progressOf`, `romanization`, `polyglot`, and `switchedFrom` (language of the previous item when it differs).
- Session top bar: progress bar or blitz timer, score, combo, End.
- **Summary:** from `SessionSummary` plus per-language aggregation of `byTopic` (`<lang>:<pack>` → lang).
- Preferences are saved with `setPreferences` after each change.

`LingoPrefs`:

```ts
interface LingoPrefs {
  focusLang: LanguageCode
  polyglotLangs: LanguageCode[]   // ≥ 2 to start a mix
  packs: PackId[]                 // ≥ 1
  modalities: Modality[]          // ≥ 1
  romanization: 'auto' | 'always' | 'off'
  blitzSec: number
}
```

`sanitizePrefs(unknown)` keeps only known values and falls back to defaults field by field.

## 10. Error handling

| Case | Behavior |
| :--- | :--- |
| IndexedDB unavailable | In-memory persistence + notice; the app stays usable. |
| Persistence write error | Core controller keeps the session going and exposes `error`; the Screen shows a small warning. |
| No speech API | Listening off by default and its toggle disabled; audio buttons disabled with a message; Transcript hint available. |
| No voice for the language | Try the locale anyway, warn about the accent. |
| Empty filter (no packs/modalities) | Start buttons disabled. |

## 11. Verification

- `npx tsc --noEmit -p tsconfig.app.json` and `-p tsconfig.node.json` (`npm run typecheck`).
- `npm run check:boundaries`, `npm run lint`, `npx vitest run` (existing core suite), `npm run build`.
- A one-off data-integrity check (a temporary Vitest file, removed afterwards; 15 checks passed) checks: ≥ 28 entries and 7 per pack per language, unique ids, meanings and blanks; every blank in its example; every CJK blank reading in its example reading; every item has 4 distinct options with the answer included and a chip pool that contains all answer tokens; validator accepts each item's own answer; scaffold levels progress full → faded → blurred → hidden and reset after a lapse; `pickVoice` never picks Cantonese for `zh-CN`; a Polyglot session through the core controller alternates languages.
- Browser smoke test of the production build at 390×844: setup, Recognition, Listening (no-voice fallback), Cloze, Recall chips with token feedback, Polyglot switch cue, summary.
