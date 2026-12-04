# PRD v2 — MarrowLearn (Kiroween: Skeleton Crew)

> **Execution Flow:** **1. PRD (Finalized)** → 2. Prototype → 3. Template → 4. Implementation  
> **Competition Category:** Skeleton Crew (1 Lean Core Template + 2 Distinct Derived Apps)  
> **Team & Stack:** Solo — TypeScript (strict), React, Vite, Tailwind CSS, 1 Mobile-First Responsive PWA Hub (100% Offline-First)

---

## 1. Vision & Problem Statement

### Problem
Building a serious *adaptive micro-learning* app for mobile (offline-first, smart rescheduling, multiple practice modes, weakness analytics, and one-handed controls) requires complex engine infrastructure. Developers often end up rebuilding the *scheduler*, *session state machine*, *persistence*, *telemetry*, and *PWA shell* from scratch every time they move to a new learning domain.

### Solution — **MarrowLearn**
**MarrowLearn** is a PWA *skeleton code template* built on **TypeScript + React + Vite + Tailwind CSS**. Its contract is lean, yet it is powerful enough to support complex educational apps. By plugging in an **`AppManifest`**, **`DrillSource`**, **`AnswerValidator`**, **`HintProvider`**, and **`InteractionRenderer`**, a developer can create learning apps that differ greatly in domain, item structure, and mobile interaction mechanics.

### Proof of Versatility (2 Complex Derived Apps)
| Aspect | App 1: **LingoBlitz** | App 2: **MentalPulse** |
| :--- | :--- | :--- |
| **Domain** | 7 Languages (EN, ES, FR, DE, JA, KO, ZH) | Fast Mental Math & Advanced Patterns (6 Modules) |
| **Item Source** | **Structured Multi-Language Deck** + Sentence/Cloze Templates | **Parametric Procedural Generators** + Step-by-Step Trick Generator |
| **Mobile Interaction Modalities** | Swipe Card, Audio Listening (*Web Speech*), Tap-to-Assemble Word Chips, Reverse Recall | Context-Aware Custom Keypad (Numeric/Fraction/Percent & Algebraic Slot Input) |
| **Adaptive System** | Item-level SM-2+ + Auto-Fade Romanization/Pinyin + Polyglot Mix | Skill-Node Mastery (Tier 1–5) + Fluency Speed Rating + Equivalence Validator |

---

## 2. Architecture: Core Skeleton vs Derived Apps

```mermaid
flowchart TD
    Hub["1 PWA Hub Shell\n(App Switcher + Offline Cache + Installable Manifest)"]
    Core["MarrowLearn Core Engine\n(Adaptive SM-2+ Scheduler, Multi-Mode Session Runner,\nWeakness Remediation, Telemetry, IndexedDB Storage, Analytics)"]
    Contract["Plugin Contract\n(AppManifest, DrillSource, AnswerValidator,\nHintProvider, InteractionRenderer)"]
    App1["App 1: LingoBlitz\n7 Languages + Multi-Modal Drills\n+ Web Speech + Script Scaffolding"]
    App2["App 2: MentalPulse\n6 Procedural Math Modules\n+ Smart Keypad + Equivalence Validator"]

    Hub --> Core
    Core --> Contract
    Contract --> App1
    Contract --> App2
```

### A. Responsibilities of `src/core/` (Shared Engine)
1. **Adaptive Scheduler Engine (SM-2+ & Skill Graph):**
   * Supports both **item-level** tracking (vocabulary/sentences) and **skill-node level** tracking (math modules/tiers).
   * **Smart Queue Composer:** Mixes *due reviews* + *new items* + *weakness remediation* (topics with the highest *error rate* are prioritized automatically).
   * **Fluency & Mastery Scoring:** Combines accuracy, *response time ms*, hint usage, and *combo streak*.
2. **Multi-Mode Session Engine:**
   * Generic state machine: `setup` → `active` → `hint` → `feedback` → `summary`.
   * Supports 4 built-in modes for every app:
     * **Adaptive Drill:** Guided session based on the review schedule and level.
     * **Blitz (Time-Attack):** Chase score & combo within a time limit (60s / 120s / 180s).
     * **Weakness Hunter:** Focus on the items/skills with the worst performance.
     * **Boss Mix:** Mixed exam across topics/languages without *scaffolding*.
3. **Offline Persistence Layer (`IndexedDB` + JSON Backup):**
   * Isolated namespace per `appId` (`lingoblitz`, `mentalpulse`).
   * Stores item/skill progress, session history, a *30-day activity heatmap*, *streak*, and an **Export/Import JSON** feature (100% local).
4. **Mobile-First PWA Shell (Tailwind CSS):**
   * *1 PWA Hub* with a *quick switcher* so judges only need to open 1 URL on their phone.
   * *Thumb-friendly layout*, *safe-area insets*, optional *haptic feedback*, *offline badge*, and automatic per-app *theme CSS variables*.

### B. Responsibilities of `src/apps/<appId>/` (Isolated Plugins)
* Core is **forbidden** from importing any file from `src/apps/*` (this rule is enforced automatically by a **Kiro Agent Hook**).
* Each app only needs to register a `MarrowAppPlugin` object in the Hub registry.

---

## 3. Detailed Derived App Specifications

### App 1 — **LingoBlitz** (7-Language Adaptive Polyglot Trainer)
* **Base language:** English (all meanings, translations, prompts, and grammar notes are written in English).
* **7 Supported Languages:**
  1. **English** (`en-US`)
  2. **Spanish** (`es-ES`)
  3. **French** (`fr-FR`)
  4. **German** (`de-DE`)
  5. **Japanese** (`ja-JP` — Kanji/Kana + Romaji)
  6. **Korean** (`ko-KR` — Hangul + Romanization)
  7. **Mandarin** (`zh-CN` — Hanzi + Pinyin + Tone)
* **Complex Systems & Features:**
  1. **4 Practice Modalities in 1 Session:**
     * *Flashcard Swipe & Flip* (recall rating: Again / Hard / Good / Easy).
     * *Listening Drill* (play audio first via the *Web Speech API* with a **0.75× Slow** / **1.0× Normal** speed option, then choose the meaning/spelling).
     * *Sentence Cloze / Word-Chip Builder* (complete a sentence or assemble word pieces with one-handed *tap chips*).
     * *Reverse Recall* (English → Target Language).
  2. **Smart Script Scaffolding (JA, KO, ZH only):**
     * Manual *Romaji / Romanization / Pinyin* toggle, plus **Auto-Fade Scaffolding**: once a card's mastery reaches a high level, the Latin reading is hidden automatically so the user truly reads the native script.
  3. **Grammar & Nuance Hint Drawer:**
     * Every card carries a short contextual note (e.g. German gender articles `der/die/das`, Spanish `el/la`, French `le/la`, Japanese/Korean particles, or Mandarin tone notes).
  4. **Topic Packs & Polyglot Mix:**
     * Structured categories per language (*Core Essentials*, *Verbs & Action*, *Travel & Daily*, *Numbers & Time*), plus a **Polyglot Mix** mode (practice several chosen languages mixed in one session!).

---

### App 2 — **MentalPulse** (Advanced Mental Math & Pattern Trainer)
* **6 Procedural Modules (Each with Tiers 1–5):**
  1. **Fast Arithmetic & Estimation:** Chained addition/subtraction, fast multiplication (e.g. ×11, ×25, ×5, difference of squares $48 \times 52$), fast division, and estimation.
  2. **Exponents & Power Laws:** Special squares/cubes ($11^2$–$35^2$, $2^n$), exponent laws ($a^m \cdot a^n$, $a^m / a^n$, $(a^m)^n$, zero/negative exponents), and simple roots.
  3. **Special Fraction, Decimal, & Percent Conversions:** 3-way conversion for key fractions ($\frac{1}{2}, \frac{1}{3}, \frac{1}{4}, \frac{1}{5}, \frac{1}{6}, \frac{1}{7}, \frac{1}{8}, \frac{1}{9}, \frac{1}{11}, \frac{1}{12}, \frac{1}{16}$ and their multiples) plus fast percent/discount applications.
  4. **Special Algebraic Factoring:**
     * Difference of squares: $a^2 - b^2 = (a-b)(a+b)$
     * Perfect squares: $a^2 \pm 2ab + b^2 = (a \pm b)^2$
     * Sum/difference of cubes: $a^3 \pm b^3 = (a \pm b)(a^2 \mp ab + b^2)$
     * Monic & non-monic quadratic factoring: $x^2 + bx + c$
  5. **Number Series & Patterns (including *Telescoping Series*):**
     * Arithmetic, geometric, second-order difference, alternating patterns, and Fibonacci variants.
     * **Telescoping Series:** e.g. $\sum_{k=1}^{n} \frac{1}{k(k+1)}$, $\sum_{k=1}^{n} \frac{1}{k(k+2)}$, or $\sum_{k=1}^{n} (\sqrt{k+1}-\sqrt{k})$ with fraction/number final-answer input.
  6. **Factorials & Fast Simplification:** Values of $0!$–$10!$, factorial ratios $\frac{n!}{(n-k)!}$, fast combinations/permutations $\binom{n}{k}$, and number of trailing zeros (simple cases).
* **Complex Systems & Features:**
  1. **Context-Aware Custom Mobile Keypad (Zero Native Keyboard Popup):**
     * *Numeric / Fraction / Percent Pad:* `0–9`, `.`, `/`, `-`, `%`, `⌫`, `Submit`.
     * *Algebraic Slot / Expression Pad:* Structured factoring input (e.g. `( [x] [±] [a] )( [x] [±] [b] )` or symbol chips `x`, `y`, `^2`, `+`, `-`, `(`, `)`) so input is fast, comfortable one-handed on a phone, and typo-free.
  2. **Equivalence Answer Validator:**
     * Accepts mathematically equivalent answer forms: e.g. `1/2`, `0.5`, `50%` (according to the target format), or commutative factor order `(x-3)(x+3)` ≡ `(x+3)(x-3)`.
  3. **Progressive "Mental Shortcut" Hint System:**
     * **Hint button (Staged 1 → 2)**: Hint 1 gives a pattern/identity clue (e.g. *"Split into $\frac{1}{k} - \frac{1}{k+1}$"*), Hint 2 shows the full reduction steps (*telescoping cancellation*) after answering.
  4. **Adaptive Tiering & Fluency Breakdown:**
     * Automatically promote a tier when accuracy ≥ 85% & response time meets the *fluency* target; demote/repeat the pattern when accuracy < 60%.
     * Analytics screen shows **Mastery per Module (6 bars/radar)** + average response speed.

---

## 4. Functional Requirements (EARS Format — Ready for `.kiro/specs/`)

### 4.1 Core Skeleton & PWA Hub
* **REQ-CORE-01:** WHEN a plugin implementing `MarrowAppPlugin` is registered in the Hub, THE SYSTEM SHALL mount its theme, drill modes, session engine, and isolated storage namespace without modifying any file in `src/core/`.
* **REQ-CORE-02:** WHEN a user completes a drill item, THE SYSTEM SHALL update the item/skill mastery state using response correctness, response latency, and hint usage, and persist the updated state to local IndexedDB within 100ms.
* **REQ-CORE-03:** WHEN a user selects *Weakness Hunter* mode, THE SYSTEM SHALL prioritize items or skill nodes with the lowest mastery confidence or highest recent error rate.
* **REQ-PWA-01:** WHEN the PWA Hub is opened offline after initial visit, THE SYSTEM SHALL run both LingoBlitz and MentalPulse (including all 7 language decks and 6 math generators) with zero network requests.
* **REQ-PWA-02:** WHEN rendered on mobile viewports (360px–430px), THE SYSTEM SHALL keep all primary controls within thumb-reachable areas with minimum 44×44px tap targets and zero horizontal scroll.

### 4.2 LingoBlitz (App 1)
* **REQ-LB-01:** WHEN a user selects one or more of the 7 supported languages (EN, ES, FR, DE, JA, KO, ZH), THE SYSTEM SHALL compose a drill queue across the selected languages and active topic packs.
* **REQ-LB-02:** WHEN a card in Japanese, Korean, or Mandarin reaches high mastery confidence and Auto-Fade Scaffolding is enabled, THE SYSTEM SHALL hide its romanization/pinyin by default until tapped.
* **REQ-LB-03:** WHEN a user triggers audio playback on a card, THE SYSTEM SHALL synthesize speech in the card's BCP-47 locale at the selected speed (0.75× or 1.0×) via Web Speech API, or gracefully indicate unavailability if unsupported.
* **REQ-LB-04:** WHEN a Sentence Cloze / Word-Chip drill is active, THE SYSTEM SHALL allow assembling answers via single-tap word chips and provide immediate token-level feedback.

### 4.3 MentalPulse (App 2)
* **REQ-MP-01:** WHEN a MentalPulse session requests an item for any of the 6 modules (Arithmetic, Exponents, Fractions/Decimals/Percents, Special Algebraic Factoring, Number/Telescoping Series, Factorials), THE SYSTEM SHALL procedurally generate a deterministic-seeded problem calibrated to the user's current module tier (1–5) along with its progressive mental-shortcut hints.
* **REQ-MP-02:** WHEN answering any MentalPulse problem on mobile, THE SYSTEM SHALL render a context-aware custom keypad (numeric/fraction/percent or algebraic expression/slot pad) without invoking the native OS keyboard.
* **REQ-MP-03:** WHEN validating an algebraic or fractional answer, THE SYSTEM SHALL evaluate mathematical equivalence (e.g., simplified fractions, commutative factors `(a+b)(a-b)` ≡ `(a-b)(a+b)`) rather than naive string matching.
* **REQ-MP-04:** WHEN a user maintains ≥85% accuracy within the fluency time target across a skill window, THE SYSTEM SHALL promote the module to the next tier and record the milestone.

---

## 5. Solo Scope Strategy (Ambitious but Still Finished on Time)

To keep feature ambition high while solo execution stays clean and unblocked:
* **7-Language Data (*LingoBlitz*):** Focus on **curation quality** (e.g. 25–35 structured items + cloze sentences + grammar notes per language = ~200+ total items that are clean, accurate, and demo-ready for all 7 languages), with a JSON/TS schema that is very easy to extend.
* **6 Math Modules (*MentalPulse*):** Because they are **procedural**, 1 clean generator per module produces thousands of unlimited problem variations + automated unit tests to ensure there are no broken problems or wrong answers!
* **Math Rendering:** Use a *lightweight clean math formatter* (Unicode superscripts/subscripts + CSS/Tailwind stacked fraction components + the $\sum$ symbol) so it stays 100% lightweight on phones with no large bundle cost.

---

## 6. `.kiro/` Artifact Plan (Maximizing the Kiro Judging Score)

| `.kiro/` File | Role |
| :--- | :--- |
| `.kiro/steering/product.md` | MarrowLearn vision, LingoBlitz's 7 languages, MentalPulse's 6 modules, Skeleton Crew target. |
| `.kiro/steering/tech.md` | TS strict, React + Vite + Tailwind CSS + `vite-plugin-pwa`, IndexedDB, Web Speech, no backend. |
| `.kiro/steering/structure.md` | Strict boundaries: `src/core/` vs `src/apps/lingoblitz/` vs `src/apps/mentalpulse/` vs `src/hub/`. |
| `.kiro/steering/language.md` | English-only policy for UI, content, code, and docs. |
| `.kiro/specs/core-engine/` | `requirements.md`, `design.md`, `tasks.md` for the Skeleton Core & Plugin Contract. |
| `.kiro/specs/lingoblitz/` | `requirements.md`, `design.md`, `tasks.md` for the 7-language multi-modal app. |
| `.kiro/specs/mentalpulse/` | `requirements.md`, `design.md`, `tasks.md` for the 6-module procedural math app + equivalence validator. |
| `.kiro/hooks/` | 1) Auto-typecheck & unit test generator when files in `src/core/` or `generators/` are saved; 2) Boundary check ensuring `src/core/` never imports `src/apps/`. |

---

## 7. Status & Next Steps
This PRD v2 locks in:
* Name: **MarrowLearn** (*LingoBlitz* + *MentalPulse*)
* Stack: **TypeScript + React + Vite + Tailwind CSS**
* Demo format: **1 Mobile-First PWA Hub** (offline-first)
* Language: **English** across the entire system

**Stage 2: Prototype** is ready to start — in this stage we can directly design:
1. **Mobile UI/UX Structure (Wireframes & Screen Flow)** for the Hub, *LingoBlitz* (4 modes + 7 languages), and *MentalPulse* (6 modules + smart keypad), **plus**
2. **Core TypeScript Contract (`types.ts` / plugin architecture)** before we lock it in as the **Template (Stage 3)** and **Implementation (Stage 4)**.
