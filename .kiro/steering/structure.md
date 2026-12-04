---
inclusion: always
---

# Repository Structure & Module Boundaries — MarrowLearn

MarrowLearn is a **Skeleton Crew** project: a lean, reusable core engine (`src/core/`) that powers two distinct derived apps (`src/apps/lingoblitz/` and `src/apps/mentalpulse/`) inside a single PWA Hub (`src/hub/`).

## Directory Layout
```text
.kiro/
  steering/          # Persistent guidance (product.md, tech.md, structure.md)
  specs/             # Spec-driven docs (core-engine/, lingoblitz/, mentalpulse/)
  hooks/             # Automated guardrails (typecheck, tests, boundary checks)
scripts/
  check-core-boundary.mjs  # `npm run check:boundaries`: fails if src/core/ imports src/apps/ or src/hub/
src/
  main.tsx           # App entry & PWA service worker registration
  index.css          # Tailwind CSS entry & base theme tokens
  hub/               # 1 PWA Hub shell: app registry, quick switcher, offline banner, backup UI
    registry.ts      # Registers derived MarrowAppPlugin instances
    HubShell.tsx     # Mobile-first shell + app switcher
  core/              # REUSABLE SKELETON TEMPLATE (app-agnostic)
    types/           # plugin.ts = plugin contract (MarrowAppPlugin, DrillSource, AnswerValidator, HintProvider, InteractionRenderer); progress.ts, session.ts
    definePlugin.ts  # Type-erasing helper so plugins with different item/answer types share one registry
    lib/             # Seedable PRNG (mulberry32) + seeded shuffle
    scheduler/       # SM-2+ adaptive scheduler (sm2Plus.ts) + adaptive queue composer (queue.ts)
    engine/          # Multi-mode session engine: pure state machine, async controller, useSession hook (Adaptive Review, Practice, Speed Blitz)
    storage/         # IndexedDB wrapper isolated by appId + JSON export/import
    analytics/       # Streak, 30-day heatmap, mastery & fluency calculations
    ui/              # Shared mobile-first primitives (BottomSheet, ProgressBar, SessionSummary, Heatmap)
  apps/
    lingoblitz/      # App 1: 7-language adaptive polyglot trainer
      plugin.ts      # MarrowAppPlugin registration
      data/          # Curated decks for EN, ES, FR, DE, JA, KO, ZH (28 entries each) + language/pack metadata
      items.ts       # Entry × modality (Recognition, Listening, Cloze, Recall) → drill items with distractors
      source.ts      # Multi-language & Polyglot Mix DrillSource (filters + round-robin interleave)
      validator.ts   # Choice, word-chip and typed answers (accent/romanization/tone-tolerant)
      hints.ts       # HintProvider: Peek romanization, transcript, example, grammar, starts-with
      scaffold.ts    # Auto-Fade CJK romanization level from SM-2+ progress
      speech.ts      # Web Speech API helper (voice picker, 0.75x / 1.0x, fallback status)
      components/    # LanguageBadge, ReadingLine, AudioControls, ChoiceGrid, ChipBuilder, FeedbackPanel
      renderer.tsx   # InteractionRenderer: the 4 drill modalities + Auto-Fade CJK
      Screen.tsx     # Main component mounted by the Hub: setup, sessions via core controller, summary
    mentalpulse/     # App 2: 6-module procedural math & pattern trainer
      plugin.ts      # MarrowAppPlugin registration
      generators/    # 6 procedural generators (arithmetic, exponents, fractions, factoring, series/telescoping, factorials)
      validator.ts   # Mathematical equivalence validator (fractions/decimals/commutative factors)
      hints.ts       # Progressive "Mental Shortcut" HintProvider
      keypad.tsx     # Context-aware custom mobile keypad (numeric/fraction/percent & algebraic slots)
      renderer.tsx   # InteractionRenderer: math display + keypad + tier progress UI
      Screen.tsx     # Main component mounted by the Hub (drives sessions through the renderer)
```

## Strict Import Boundary Rules (NEVER VIOLATE)
1. **`src/core/**` MUST NOT import anything from `src/apps/**` or `src/hub/**`.**
   - Core must remain 100% domain-agnostic so a developer can drop in a 3rd app without editing `src/core/`.
2. **`src/apps/lingoblitz/**` and `src/apps/mentalpulse/**` MUST NOT import from each other.**
   - Derived apps may only import from `src/core/**` and their own folder.
3. **`src/hub/**` is the ONLY layer allowed to import from both `src/core/**` and `src/apps/*/plugin.ts`.**

## Conventions
- Keep files focused and small; prefer pure functions for engine, generators, and validators.
- Co-locate unit tests next to the modules they test (`*.test.ts`).
- Keep `.kiro/` committed to Git (never add `.kiro/` to `.gitignore`).