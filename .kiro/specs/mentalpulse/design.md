# Design — MentalPulse

## Overview

MentalPulse is split into pure, deterministic logic (generators, math engine, validator, hints) and a thin React layer (keypad, math renderer, screen). Only the React layer touches the DOM. All logic is covered by Vitest.

```mermaid
flowchart LR
    Hub["src/hub/registry.ts"] --> Plugin["plugin.ts\nmentalPulsePlugin"]
    Plugin --> Screen["renderer.tsx\nMentalPulseScreen"]
    Screen --> Source["source.ts\nDrillSource"]
    Screen --> Validator["validator.ts\nAnswerValidator"]
    Screen --> Hints["hints.ts\nHintProvider"]
    Screen --> Interaction["renderer.tsx\nMathInteraction (InteractionRenderer)"]
    Interaction --> Keypad["keypad.tsx"]
    Interaction --> MathText["MathText.tsx"]
    Source --> Gens["generators/*.ts (6 modules)"]
    Gens --> Rng["rng.ts"]
    Validator --> Engine["math/ (rational, surd, parser, evaluate)"]
    Contract["contract.ts\n(app-local plugin roles)"] -.-> Source & Validator & Hints & Interaction
    Core["src/core/types.ts\n(unchanged)"] -.-> Plugin & Contract
```

## File layout

```text
src/apps/mentalpulse/
  contract.ts            # Generic DrillSource / AnswerValidator / HintProvider / InteractionRenderer
  types.ts               # MathToken, MathProblem, ModuleId, Tier, KeypadMode, AnswerFormat
  rng.ts                 # Seeded PRNG (mulberry32) + helpers
  math/
    rational.ts          # Exact BigInt rationals
    surd.ts              # Exact sums of c·√r (r square-free)
    parser.ts            # Tokenizer + recursive-descent parser → AST
    evaluate.ts          # Exact evaluation, float evaluation, complexity, equivalence
  generators/
    shared.ts            # Token builders, number formatting, draft type
    arithmetic.ts        # Module 1
    exponents.ts         # Module 2
    fractions.ts         # Module 3
    factoring.ts         # Module 4
    series.ts            # Module 5
    factorials.ts        # Module 6
    index.ts             # MODULES metadata + generateProblem(module, tier, seed)
  source.ts              # DrillSource implementation
  validator.ts           # AnswerValidator implementation
  hints.ts               # HintProvider implementation
  input.ts               # Pure keypad reducer (applyKey), keyboard mapping, key sets per mode
  keypad.tsx             # Numeric / algebraic keypad
  MathText.tsx           # Lightweight math renderer
  renderer.tsx           # MathInteraction + MentalPulseScreen
  plugin.ts              # mentalPulsePlugin + mentalPulseServices
  __tests__/
    generators.test.ts
    validator.test.ts
    hints.test.ts
```

`data/demoProblems.ts` is removed; its `MathToken`/`AnswerFormat` types move to `types.ts`.

## App-local contract (`contract.ts`)

Core only defines `MarrowAppPlugin { manifest, Screen }`. The four PRD roles are defined here as generics with no math-specific types, so they can move to `src/core/types.ts` later without edits:

```ts
export interface DrillRequest { skillId: string; tier: number; seed: number }
export interface DrillSource<TItem> {
  next(request: DrillRequest): TItem
  /** Deterministic successor seed for the next item. */
  nextSeed(seed: number): number
}
export type ValidationStatus = 'correct' | 'wrong' | 'invalid' | 'unsimplified'
export interface ValidationResult { status: ValidationStatus; message?: string }
export interface AnswerValidator<TItem> { validate(item: TItem, raw: string): ValidationResult }
export type HintStage = 1 | 2
export interface Hint { stage: HintStage; title: string; text: string }
export interface HintProvider<TItem> {
  readonly stageCount: number
  getHint(item: TItem, stage: HintStage): Hint
  canReveal(stage: HintStage, revealedStages: number): boolean
}
export interface InteractionProps<TItem> { item: TItem; active: boolean; /* … */ }
export type InteractionRenderer<TItem> = ComponentType<InteractionProps<TItem>>
```

## Problem model (`types.ts`)

```ts
type ModuleId = 'arithmetic' | 'exponents' | 'fractions' | 'factoring' | 'series' | 'factorials'
type Tier = 1 | 2 | 3 | 4 | 5
type KeypadMode = 'numeric' | 'algebraic'
type AnswerFormat = 'number' | 'percent'

type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'frac'; num: readonly MathToken[]; den: readonly MathToken[] }
  | { kind: 'pow'; base: readonly MathToken[]; exp: string }
  | { kind: 'sqrt'; body: readonly MathToken[] }
  | { kind: 'sum'; lower: string; upper: string }

interface MathProblem {
  id: string                 // `${moduleId}:${tier}:${seed}`
  variant: string            // generator variant, e.g. 'nested-radical'
  moduleId: ModuleId; tier: Tier; seed: number
  instruction: string
  prompt: readonly MathToken[]
  keypad: KeypadMode
  format: AnswerFormat
  answer: string             // canonical, simplest form
  answerForm?: 'percent' | 'fraction'  // when the prompt is already an equivalent form
  requireFactored?: boolean
  suffix?: string            // e.g. '%'
  verification?: string      // unsimplified machine expression, used by tests
  hints: readonly [pattern: string, steps: string]
}
```

## Seeded randomness (`rng.ts`)

`mulberry32(seed)` returns a function producing floats in `[0, 1)`. Helpers: `int(min, max)` (inclusive), `pick(array)`, `shuffle(array)` (Fisher–Yates), `chance(p)`. `nextSeed(seed)` mixes the seed with a 32-bit hash step (`Math.imul` + xorshift), so the sequence never repeats a short cycle. All generators receive an `Rng` object and never call `Math.random`.

## Generators

Each module exports `generate(tier, rng): ProblemDraft` (a `MathProblem` without `id/moduleId/tier/seed`). `generateProblem(moduleId, tier, seed)` in `generators/index.ts` builds the RNG, calls the module, and stamps the identity fields. Each tier picks one of its variants with the RNG. Numbers are chosen *backwards from a clean answer* so that the result is always exact:

| Module / tier | Construction that guarantees a clean answer |
| --- | --- |
| Arithmetic T1 | Build pairs `10a+u`, `10b+(10−u)`; or `m − (100k − c)` with small `c`. |
| Arithmetic T2 | `(10n+5)²` with n 1–9 → `n(n+1)·100 + 25`; `ab × 11`. |
| Arithmetic T3 | `(100+d₁)(100+d₂)` with `d ∈ [−12, 12] \ {0}`. |
| Arithmetic T4 | `p% of N` with `N` a multiple of `100/gcd(p,100)` (p from a list incl. 12.5). |
| Arithmetic T5 | Discounts a, b multiples of 5 and price multiple of 400 → integer final price; single-discount `a + b − ab/100` (percent format). |
| Exponents T1 | `a^m · a^n ÷ a^k` with `m+n−k ∈ [2, 4]`, small a. |
| Exponents T2 | `(a^{N+p} ± a^{N+q}) / a^N = a^p ± a^q`. |
| Exponents T3 | `2^{N+1} − 2^N = 2^N`; `a·a^N` written as a sum of `a` copies; `4^m · 8^k = 2^{2m+3k}`; `3^{N+1} − 3^N = 2·3^N`. |
| Exponents T4 | Distinct square-free `a > b` → `√((a+b) ± 2√(ab)) = √a ± √b`; HOTS form `√((a+b) ± √(4ab))`. |
| Exponents T5 | `c^{p/q}` with `c = base^q` (exact); `x^{a/b} · x^{c/d}` and `(x^{a/b})^{c/d}` → reduced `x^(p/q)`. |
| Fractions T1 | `k/d` with d ∈ {2,4,5,8,20,25} → terminating percent. |
| Fractions T2 | Repeating decimal of `k/d`, d ∈ {6,7,9,11,12}, shown with enough digits to see the period, answer `k/d` reduced. |
| Fractions T3 | `(k/d as a mixed percent) of N` with `N` a multiple of `d`. |
| Fractions T4 | Sum of 2–3 special fractions written as fraction / repeating decimal / percent; exact rational sum. |
| Fractions T5 | Three distinct close fractions; answer is the maximum (compared with BigInt cross products). |
| Factoring T1–T4 | Pick the factored side first (`a+b`, `a−b`, `m`, `d`, …), then display the expanded side. |
| Factoring T5 | Factored answer from random `k`, `p`, `q`; numeric `√(n(n+2)+1) = n+1`. |
| Series T1–T2 | Choose first term, difference and count; answer `count × middle` / `(first+last)·count/2`. |
| Series T3–T4 | Closed forms `n/(n+1)`, `1/m − 1/(n+1)`, `n/(2n+1)`, `½(3/2 − 1/(n+1) − 1/(n+2))`, reduced. |
| Series T5 | Upper limit `n = s² − 1` so `√(n+1) − 1 = s − 1` is an integer. |
| Factorials T1–T5 | BigInt arithmetic; `n ≤ 30`, results checked with `Number.isSafeInteger` before formatting. |

Every draft includes `verification` where an unsimplified expression exists (for example `57^2-43^2`, `1/(1*2)+1/(2*3)+…`, `(√2-√1)+(√3-√2)+…`, `20!/17!`). The comparison problem (Fractions T5) and trailing-zero problem (Factorials T5) have no such expression; their tests use brute force.

Hints are written by the generator because only it knows the decomposition. Stage 2 always stops one step before the final number (for example `57² − 43² = (57+43)(57−43) = 100 × 14`).

## Math engine (`math/`)

### Parser

Normalization: strip all whitespace; `−` → `-`; `×`, `·`, `*` → `*`; `÷`, `:` → `/`; `,` → `.`; `{`/`}` → `(`/`)`; the word `sqrt` → `√`. Input longer than 80 characters is rejected.

Grammar (recursive descent, standard precedence):

```text
expr    := term (('+' | '-') term)*
term    := unary (('*' | '/') unary | <implicit> unary)*
unary   := '-' unary | power
power   := postfix ('^' unary)?           // right-associative; 2^-1 allowed
postfix := primary ('!' | '%')*
primary := number | 'x' | 'y' | 'n' | '(' expr ')' | '√' unaryAtom
```

Implicit multiplication applies when the next token can start a primary (`2√3`, `3x`, `(x+1)(x-1)`). AST nodes: `num` (exact rational from the literal text), `var`, `neg`, `bin` (`+ - * / ^`), `sqrt`, `pct`, `fact`.

### Exact evaluation

Values are `Surd` = map from square-free radicand (BigInt) to rational coefficient, i.e. `Σ cᵢ·√rᵢ`. Since square roots of distinct square-free integers are linearly independent over ℚ, this representation is canonical, so exact equality is map equality.

- `+`/`−`: merge coefficients.
- `×`: `(c₁√r₁)(c₂√r₂) = c₁c₂·g·√((r₁/g)(r₂/g))` with `g = gcd(r₁, r₂)`; no factoring needed.
- `÷`: only by a single-term surd (rationalize); otherwise unsupported (→ float path). Division by zero throws `MathDomainError`.
- `^` integer: BigInt power for rationals, square-and-multiply for surds. Guard: `|exponent| ≤ 10 000` and result size ≤ 200 000 bits.
- `^` rational `p/q`: base must be a non-negative rational; exact `q`-th root via BigInt Newton iteration if perfect; `q = 2` falls back to `√`; otherwise unsupported.
- `√`: argument must be a non-negative rational; square-free split by trial division up to 10⁶ (exact for integers ≤ 10¹²; larger perfect squares are detected by integer square root). Negative → `MathDomainError`.
- `!`: non-negative integer ≤ 200. `%`: divide by 100.
- Variables → unsupported (→ float path).

### Float evaluation and equivalence

`equivalent(a, b)`:
1. If both sides evaluate exactly, compare the surd maps.
2. Otherwise evaluate both in `number` arithmetic at three fixed sample points (`x, y, n` = `(1.37, 2.11, 1.73)`, `(2.9, 1.21, 3.3)`, `(0.61, 1.88, 2.47)`), all positive so fractional exponents are defined. Equal when every point is finite and agrees within `1e-9` relative (`1e-12` absolute) tolerance.

### Complexity

`complexity(node)` counts `+ - * / ^ √ !` nodes. A division of two number literals (`3/8`) and a percent literal (`50%`) count as 0; unary minus and parentheses count as 0. The validator accepts an equivalent answer only when `complexity(input) ≤ complexity(canonical)`.

## Validator (`validator.ts`)

`validateAnswer(problem, raw)`:
1. Empty → `invalid`.
2. Numeric mode: input must match `^-?(\d+(\.\d+)?|\d+/\d+|\d+(\.\d+)?%)$` after normalization; else `invalid`.
3. Parse; on syntax error → `invalid` with a format message.
4. Percent format: a bare number literal (optionally negated) is divided by 100.
5. Evaluate; `MathDomainError` → `invalid` ("Undefined: division by zero or root of a negative number"). Input that is neither exactly evaluable nor finite at the sample points (e.g. `9^9^9`, `1000!`) → `invalid` ("Too large or undefined").
6. Not equivalent → `wrong`.
7. `answerForm` set and the input is not written in that form → `unsimplified`.
8. `requireFactored`: factored form (product of ≥ 2 non-constant factors, or a power of a non-constant base) → `correct`, otherwise `unsimplified`. The complexity rule is skipped so `(x+3)(x+3)` is accepted for `(x+3)^2`.
9. Complexity above canonical → `unsimplified` ("Simplify further").
10. Otherwise `correct`.

`mentalPulseValidator: AnswerValidator<MathProblem>` wraps this function.

## Hints (`hints.ts`)

`mentalPulseHints: HintProvider<MathProblem>` returns `{ stage: 1, title: 'Shortcut', text: hints[0] }` and `{ stage: 2, title: 'Key steps', text: hints[1] }`. `canReveal(stage, revealed)` allows stage `s` only when `revealed ≥ s − 1`.

## UI

### Keypad (`keypad.tsx`)

`<Keypad mode onKey submitLabel submitDisabled />`. The 4×4 numeric grid is unchanged (`7 8 9 ⌫ / 4 5 6 / / 1 2 3 % / − 0 . ✓`). In algebraic mode a 5×2 grid of extra keys sits above it: `x y n xʸ √ / ( ) + × AC`. `×` is needed for coefficients such as `2×3^2025` (implicit `23^…` would read as 23). In algebraic mode all keys are `h-11` (44 px) instead of `h-14` to keep the problem card visible on 360 × 640 screens. All buttons call `preventDefault` on `mousedown` so focus never lands on them, and there is no `<input>`.

Input editing is a pure function `applyKey(input, key, mode)` in `input.ts`: numeric mode keeps the prototype's guards (one `/` or `.`, `%` only at the end, leading `-` only); algebraic mode appends with a 40-character cap.

### MathText

Renders `text`, stacked `frac`, `pow` (base + `<sup>`), `sqrt` (√ with an overline body) and `sum` (Σ with limits). Tokens may nest (e.g. a `sqrt` inside a `sqrt`, a `sqrt` inside a `frac`).

### Screen

```text
┌ problem card: [T3 · Module ▾] solved │
│ instruction, prompt, feedback,       │
│ hint 1, hint 2, answer               │
├ answer display + Reveal + hint 1/2   ┤
└ keypad (numeric or algebraic)        ┘
```

The module/tier button opens a full-height picker overlay (6 module rows + T1–T5 segmented control). A permanent chip row would cost ~90 px, which the algebraic keypad cannot spare on a 640 px screen. The choice is saved in `localStorage` (`marrowlearn:mentalpulse:selection`).

`MentalPulseScreen` keeps `{ moduleId, tier, seed }` and asks the drill source for the problem (memoized). Changing module or tier keeps the seed sequence and resets the attempt state. After a correct answer or "Reveal", submit becomes "Next problem", which calls `nextSeed`. The initial seed is fixed per page load (`Date.now() >>> 0`) so reloads show new problems while each problem stays reproducible from its id.

## Error handling

- Generators assert their own invariants (`invariant()` throws) so a broken construction fails in tests instead of reaching the UI.
- Validator never throws: all parser/evaluator errors map to `invalid`.
- Size limits (input length, exponent, bit size, factorial) prevent freezing the UI with inputs such as `9^9^9`.

## Testing strategy

- `generators.test.ts`: for each module × tier, 250 seeds: determinism, id format, 2 non-empty hints, no `NaN|Infinity|undefined` in any text, canonical answer accepted by `validateAnswer`, verification expression equivalent to the answer, exact value finite. Brute-force checks for the comparison and trailing-zero variants. Seeds produce varied prompts.
- `validator.test.ts`: equivalent forms (`0.5`, `1/2`, `50%`, `0,5`, `2/4`), whitespace, Unicode operators, `2^{2025}`, huge-power exactness (`2^2025` vs `2^2025+1`), surd reordering, nested radical denesting, variables and fractional exponents, factored-form rules, unsimplified detection, percent format, and invalid cases (`1/0`, `√-4`, `0^-1`, `2^99999`, `((`, letters, empty).
- `hints.test.ts`: stage gating and content mapping.
