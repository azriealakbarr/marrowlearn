---
inclusion: always
---

# Language Policy — English Only

The entire MarrowLearn system uses **English**. Do not use Indonesian (or any other non-English language) anywhere in the product or codebase.

## Applies to
- All user-facing UI text: labels, buttons, headings, placeholders, toasts, feedback, error messages, empty states.
- Accessibility text: `aria-label`, `alt`, `title`, screen-reader-only text.
- Content data: LingoBlitz meanings, example translations, grammar notes; MentalPulse module names, instructions, hints, and solution steps.
- PWA metadata: `<html lang="en">`, `manifest.webmanifest` `lang: 'en'`, app name/description.
- Code: identifiers, comments, JSDoc, log messages, test names.
- Git: commit messages, branch names, PR titles/descriptions.
- New docs and specs under `.kiro/` (requirements, design, tasks).

## LingoBlitz specifics
- The learner's base language is **English**. Card meanings, example translations, Reverse Recall prompts (English → target language), and grammar notes are written in English.
- Target-language content (Japanese, Korean, Mandarin, Spanish, French, German) stays in its own language and script, of course; only the explanatory/base layer is English.

## Exceptions
- Chatting with the developer may happen in Indonesian; that does not change the language of anything written into the repository.
