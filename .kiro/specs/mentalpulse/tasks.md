# Implementation Tasks — MentalPulse

- [x] 1. App-local contract and problem types
  - [x] 1.1 Create `contract.ts` with generic `DrillSource`, `AnswerValidator`, `HintProvider`, `InteractionRenderer` (no math-specific types). _Req 5.3_
  - [x] 1.2 Create `types.ts` with `MathToken` (text, frac, pow, sqrt, sum), `MathProblem`, `ModuleId`, `Tier`, `KeypadMode`, `AnswerFormat`. _Req 1.1_
  - [x] 1.3 Create `rng.ts` (mulberry32, `int`, `pick`, `shuffle`, `chance`, `nextSeed`). _Req 1.1, 1.6_

- [x] 2. Exact math engine (`math/`)
  - [x] 2.1 `rational.ts`: BigInt rationals (normalize, add, sub, mul, div, pow, compare, integer root). _Req 3.3_
  - [x] 2.2 `surd.ts`: sums of `c·√r` with square-free split and canonical equality. _Req 3.5_
  - [x] 2.3 `parser.ts`: normalization, tokenizer, recursive-descent parser with implicit multiplication. _Req 3.4_
  - [x] 2.4 `evaluate.ts`: exact evaluation with size guards, float evaluation at sample points, `equivalent`, `complexity`, `isFactoredForm`. _Req 3.1–3.10_

- [x] 3. Equivalence validator
  - [x] 3.1 Rewrite `validator.ts` as `validateAnswer` + `mentalPulseValidator` (numeric-literal gate, percent format, domain errors, factored form, complexity check). _Req 3_

- [x] 4. Procedural generators (Tier 1–5 each)
  - [x] 4.1 `generators/shared.ts`: token builders, formatting helpers, `invariant`, `ProblemDraft`.
  - [x] 4.2 Module 1 `arithmetic.ts`. _Req 1.2_
  - [x] 4.3 Module 2 `exponents.ts`. _Req 1.2_
  - [x] 4.4 Module 3 `fractions.ts`. _Req 1.2_
  - [x] 4.5 Module 4 `factoring.ts`. _Req 1.2_
  - [x] 4.6 Module 5 `series.ts`. _Req 1.2_
  - [x] 4.7 Module 6 `factorials.ts`. _Req 1.2_
  - [x] 4.8 `generators/index.ts`: `MODULES` metadata and `generateProblem`. _Req 1.1_

- [x] 5. Services
  - [x] 5.1 `source.ts`: `mentalPulseSource: DrillSource<MathProblem>`. _Req 1.1, 1.6_
  - [x] 5.2 `hints.ts`: `mentalPulseHints: HintProvider<MathProblem>` with stage gating. _Req 4_

- [x] 6. UI
  - [x] 6.1 Extend `MathText.tsx` for nested `frac`, `pow`, `sqrt`, `sum`.
  - [x] 6.2 Rebuild `keypad.tsx` with numeric and algebraic modes; pure `applyKey` / keyboard mapping in `input.ts`. _Req 2_
  - [x] 6.3 Rebuild `renderer.tsx`: `MathInteraction` (InteractionRenderer) and `MentalPulseScreen` with module/tier picker, staged hints, reveal and next. _Req 2, 4.4, 4.5, 5.2, 5.3_
  - [x] 6.4 Update `plugin.ts` (manifest + `mentalPulseServices`), remove `data/demoProblems.ts`, confirm registration in `src/hub/registry.ts`. _Req 5.1_

- [x] 7. Unit tests (`src/apps/mentalpulse/__tests__/`)
  - [x] 7.1 `generators.test.ts`: all 6 modules × 5 tiers over many seeds. _Req 6.2_
  - [x] 7.2 `validator.test.ts`: equivalent formats and edge cases. _Req 6.3_
  - [x] 7.3 `hints.test.ts`: two stages and gating. _Req 4_

- [x] 8. Verification
  - [x] 8.1 `npx tsc --noEmit` and `npx tsc -p tsconfig.app.json --noEmit` pass. _Req 6.4_
  - [x] 8.2 `npx vitest run` passes. _Req 6.4_
  - [x] 8.3 `npx oxlint` and `npm run build` pass; `git diff --stat src/core` is empty. _Req 5.3_
