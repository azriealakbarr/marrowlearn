# Requirements — MentalPulse (Procedural Mental Math Trainer)

## Introduction

MentalPulse is the second derived app of MarrowLearn. It trains fast mental calculation in the style of the Indonesian UTBK quantitative section (Penalaran Matematika / Pengetahuan Kuantitatif). Problems are generated procedurally from a seed, so the pool is unlimited, and every generated problem is guaranteed to have a clean, exact answer.

MentalPulse lives entirely in `src/apps/mentalpulse/` and plugs into the Hub through the `MarrowAppPlugin` contract in `src/core/types.ts`. Files in `src/core/` are not modified.

### Scope note on the core contract

`src/core/types.ts` currently exports only `AppManifest`, `AppTheme`, `AppScreenProps` and `MarrowAppPlugin` (`manifest` + `Screen`). The `DrillSource`, `AnswerValidator`, `HintProvider` and `InteractionRenderer` roles named in the PRD do not exist in core yet, and core has no scheduler, storage or session services. Because `src/core/` must not change, MentalPulse defines these four roles as generic, domain-agnostic interfaces in an app-local contract file (`src/apps/mentalpulse/contract.ts`) whose shape can later be lifted into core unchanged.

### Out of scope

- Adaptive tier promotion/demotion, SM-2+ scheduling, IndexedDB persistence and analytics (they depend on core services that do not exist yet). The learner picks the module and tier manually.
- Session modes (Blitz, Weakness Hunter, Boss Mix).

## Glossary

- **Module**: one of the 6 topic areas (Tactical Arithmetic, Exponents & Roots, Special Fractions, Special Factoring, Series & Telescoping, Factorials & Counting).
- **Tier**: difficulty level 1 (basic) to 5 (UTBK HOTS level).
- **Seed**: 32-bit unsigned integer that fully determines a generated problem.
- **Canonical answer**: the answer string produced by a generator, in simplest form (e.g. `9/10`, `2^2025`, `√5+√3`, `(x+7)(x-7)`).
- **Equivalent**: two expressions with the same mathematical value (for every value of the variables `x`, `y`, `n`).
- **Complexity**: number of operations in a parsed expression (see design). A fraction of two number literals and a percent literal count as zero operations.

## Requirements

### Requirement 1 — Procedural problem generation (DrillSource)

**User story:** As a learner, I want an endless supply of fresh problems at my chosen difficulty, so that I never memorize a fixed list.

#### Acceptance criteria

1. WHEN the drill source is asked for a problem with a module, tier (1–5) and seed, THE SYSTEM SHALL return a problem whose prompt, answer and hints are fully determined by those three inputs (same inputs → identical problem).
2. THE SYSTEM SHALL provide one generator for each of the 6 modules, and each generator SHALL support all 5 tiers.
3. WHEN a problem is generated, THE SYSTEM SHALL guarantee that its canonical answer is finite and exact: no division by zero, no `NaN`, no `Infinity`, and no `undefined` text anywhere in the prompt, answer or hints.
4. WHEN a problem is generated, THE SYSTEM SHALL ensure the canonical answer is accepted by the equivalence validator for that problem.
5. WHERE a problem can be expressed as an unsimplified expression, THE SYSTEM SHALL attach that expression as a verification string, and the verification string SHALL be mathematically equivalent to the canonical answer.
6. WHEN the learner moves to the next problem, THE SYSTEM SHALL derive a new seed so consecutive problems differ.

#### Module content (all tiers have numbers chosen so the result is clean)

| Module | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 (HOTS) |
| --- | --- | --- | --- | --- | --- |
| 1. Tactical Arithmetic | Add 4 numbers whose units pair to 10; subtract numbers near a round number | Squares of numbers ending in 5; ×11 | Products of two numbers near base 100 | Percent of a number; price after one discount | Stacked discounts (final price, equivalent single discount) |
| 2. Exponents & Roots | Exponent laws evaluating to a small number | Factor out a common power in a ratio, e.g. `(2^2026 − 2^2024) / 2^2024` | Large-power simplification in power form, e.g. `2^2026 − 2^2025 = 2^2025` | Nested radicals `√((a+b) ± 2√(ab)) = √a ± √b` | Fractional exponents: numeric evaluation and `x^(p/q)` simplification |
| 3. Special Fractions | Fraction ↔ percent for halves, quarters, fifths, eighths | Repeating decimals of 1/6, 1/7, 1/9, 1/11, 1/12 to fractions | Special-fraction percents of a number (e.g. `16⅔% of 240`) | Mixed sums of special fractions, decimals and percents | Fraction comparison (pick the largest) |
| 4. Special Factoring | `a² − b²` numerically | `(m − d)(m + d)` products | `(a ± b)²` squares and `a² + 2ab + b²` | Year-size expressions using the identities | Factor `x² − k²`, `(px)² − (qy)²`, `x² ± 2kx + k²`; `√(n(n+2) + 1)` |
| 5. Series & Telescoping | Arithmetic series via the middle term | Arithmetic series via pairing (first + last) | `Σ 1/(k(k+1))` | `Σ 1/((2k−1)(2k+1))`, `Σ 1/(k(k+2))` | `Σ (√(k+1) − √k)` and `Σ 1/(√k + √(k+1))` |
| 6. Factorials & Counting | Small `n!` and `n!/(n−1)!`-style ratios | `n!/(n−k)!` for larger `n`, `(n+1)! − n!` ratios | `P(n, r)` | `C(n, r)` using symmetry | Pascal's rule `C(n,r) + C(n,r+1)`, trailing zeros of `n!` |

### Requirement 2 — Smart keypad (InteractionRenderer)

**User story:** As a learner on a phone, I want a keypad that only shows the keys my problem needs, so that I can answer one-handed without the OS keyboard.

#### Acceptance criteria

1. THE SYSTEM SHALL render answers through a custom on-screen keypad and SHALL NOT render any focusable text input, so the native OS keyboard never opens.
2. WHEN the current problem uses numeric mode, THE SYSTEM SHALL show the keys `0–9`, `-`, `.`, `/`, `%`, backspace and submit.
3. WHEN the current problem uses algebraic mode, THE SYSTEM SHALL additionally show `x`, `y`, `n`, `^`, `√`, `(`, `)`, `+`, `×` and a clear key.
4. THE SYSTEM SHALL give every key a tap target of at least 44×44 px and keep the layout free of horizontal scrolling at 360–430 px viewport widths.
5. WHILE the app is active, THE SYSTEM SHALL accept the equivalent physical-keyboard keys (digits, operators, `,` as decimal point, `r` for `√`, Enter to submit, Backspace to delete, Escape to clear) and ignore keys that are not available in the current keypad mode.
6. WHEN backspace is held for 450 ms, THE SYSTEM SHALL clear the whole answer.

### Requirement 3 — Equivalence validator (AnswerValidator)

**User story:** As a learner, I want any correct form of the answer to be accepted, so that I am graded on math, not formatting.

#### Acceptance criteria

1. THE SYSTEM SHALL judge answers by mathematical value, not by string comparison.
2. WHEN the expected value is one half, THE SYSTEM SHALL accept `0.5`, `0,5`, `1/2`, `2/4` and `50%` as correct.
3. THE SYSTEM SHALL treat `2^2025`, `2^{2025}` and `2^(2025)` as the same value, and SHALL compare very large integer powers exactly (no floating-point overflow).
4. THE SYSTEM SHALL ignore all whitespace and accept `−` (U+2212), `×`, `·`, `*` and `÷` as the corresponding operators.
5. THE SYSTEM SHALL accept reordered sums and products, e.g. `√3+√5` ≡ `√5+√3` and `(x-7)(x+7)` ≡ `(x+7)(x-7)`.
6. WHEN the answer contains variables, THE SYSTEM SHALL decide equivalence by evaluating both sides at several fixed sample points.
7. WHEN the problem's answer format is percent, THE SYSTEM SHALL read a bare number as a percent (`37.5` ≡ `37.5%` ≡ `3/8`).
8. IF the input cannot be parsed, divides by zero, takes the square root of a negative number, or exceeds the size limits, THEN THE SYSTEM SHALL report it as invalid instead of crashing.
9. IF the input is equivalent but has more operations than the canonical answer (e.g. `2^2026-2^2025` for `2^2025`), THEN THE SYSTEM SHALL report it as unsimplified, not correct.
10. WHERE a problem requires factored form, THE SYSTEM SHALL accept only a product of at least two non-constant factors or a power of a non-constant base (so `(x+3)(x+3)` and `(x+3)^2` are both correct).
12. WHERE the prompt is itself an equivalent form of the answer (e.g. "3/8 as a percent"), THE SYSTEM SHALL require the requested form (percent or fraction) and report other equivalent forms as unsimplified.
11. WHEN the problem uses numeric mode, THE SYSTEM SHALL accept only integer, decimal, fraction and percent literals (optionally negative).

### Requirement 4 — Mental shortcut hints (HintProvider)

**User story:** As a learner who is stuck, I want staged hints that teach the shortcut, so that I learn the trick instead of just seeing the answer.

#### Acceptance criteria

1. THE SYSTEM SHALL provide exactly 2 hint stages for every generated problem.
2. Stage 1 SHALL name the pattern, identity or shortcut that applies (e.g. "Factor out the smaller power").
3. Stage 2 SHALL show the key simplification steps with the problem's own numbers and SHALL stop before the final result.
4. THE SYSTEM SHALL reveal stage 2 only after stage 1 has been revealed.
5. WHEN the learner answers correctly or chooses to reveal the answer, THE SYSTEM SHALL display the canonical answer.

### Requirement 5 — Hub integration

1. THE SYSTEM SHALL export a `MarrowAppPlugin` named `mentalPulsePlugin` with id `mentalpulse`, registered in `src/hub/registry.ts`.
2. THE SYSTEM SHALL let the learner choose any of the 6 modules and any tier 1–5 from the MentalPulse screen, and SHALL remember the choice locally.
3. WHEN the learner has answered wrong at least once, THE SYSTEM SHALL offer a Reveal action that shows the canonical answer and moves on with Next.
4. THE SYSTEM SHALL NOT modify any file in `src/core/`, and MentalPulse files SHALL import only from `src/core/` and `src/apps/mentalpulse/`.
5. All UI text, content, hints, code and tests SHALL be in English.

### Requirement 6 — Verification

1. THE SYSTEM SHALL include Vitest unit tests in `src/apps/mentalpulse/__tests__/`.
2. The generator tests SHALL cover all 6 modules × 5 tiers over many seeds and assert: determinism, finite exact answers, no `NaN`/`Infinity`/`undefined` text, two non-empty hints, answer accepted by the validator, and verification expression equivalent to the answer.
3. The validator tests SHALL cover equivalent formats and edge cases (division by zero, negative roots, malformed input, huge exponents, percent mode, factored form, unsimplified input).
4. `npx tsc --noEmit`, `npx tsc -p tsconfig.app.json --noEmit` and `npx vitest run` SHALL pass.
