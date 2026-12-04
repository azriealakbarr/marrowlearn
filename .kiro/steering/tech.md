---
inclusion: always
---

# Technical Stack & Engineering Standards — MarrowLearn

## Core Stack
- **Language:** TypeScript (strict mode enabled, zero `any` unless justified and documented)
- **Framework:** React + Vite
- **Styling:** Tailwind CSS (mobile-first utility classes + CSS variables for per-app theming)
- **Icons:** `lucide-react`
- **Offline Storage:** IndexedDB via `idb` (isolated namespace per `appId`, with JSON export/import backup)
- **PWA:** `vite-plugin-pwa` (Workbox precache for 100% offline execution, installable `manifest.webmanifest`)
- **Testing:** Vitest (`npx vitest run`)

## Hard Architectural Constraints
1. **100% Client-Side & Offline-First:** Zero backend servers, zero external API calls, zero login/auth. All language decks, procedural math generators, audio synthesis, and user progress must work offline after initial load.
2. **Zero Heavy Media Assets:**
   - Audio pronunciation in LingoBlitz uses the browser's native **Web Speech API** (`window.speechSynthesis`) with graceful fallback when unavailable.
   - Math notation in MentalPulse uses lightweight Unicode + CSS/Tailwind fraction/sigma/exponent components (no heavy LaTeX runtime bundles unless strictly lightweight).
3. **Mobile-First PWA Ergonomics (360px–430px primary viewport):**
   - Use `min-h-dvh` / `h-dvh` and respect `env(safe-area-inset-bottom)` / `env(safe-area-inset-top)`.
   - All primary interactive controls must have a minimum tap target of **44×44px** and sit comfortably in thumb-reachable zones.
   - Zero horizontal overflow (`overflow-x-hidden`).
   - MentalPulse **must** use its built-in context-aware custom keypad and **never** trigger the native mobile OS keyboard.
4. **Deterministic & Testable Logic:**
   - Adaptive scheduler (SM-2+), procedural math generators (all 6 modules), and mathematical equivalence validators must be pure, deterministic (seedable), and covered by Vitest unit tests.

## Verification Commands
Before finalizing any PR or task, verify:
- Typecheck: `npx tsc --noEmit`
- Unit tests: `npx vitest run`
- Production build (including PWA service worker): `npm run build`