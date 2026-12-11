# Project rules

App name: **NMJAMSFit** (display name, set in `src/config/app.ts`, `vite.config.ts` and `index.html`). The database name, backup file ID and repo are still `rangework` on purpose, so data and backups keep working. This is a rebuild of the owner's Kick Range 1.2.0 flexibility app, now with a strength training track. One user, on a phone, often offline at the gym.

## Read before any work

1. `docs/PROGRESS.md` to see which phase is next.
2. `docs/PHASES.md`, only the section for that phase.
3. `docs/SPEC.md` and `docs/TRAINING_RULES.md` sections that the phase names. Do not read whole files when a section is enough.
4. `legacy/` holds the original app. Read a legacy file only when a phase says to port from it.

## Stack

This app deviates from the owner's default stack (Next.js, Supabase, Anthropic SDK) because it must be free, offline-first, and have no server or account.

- Vite + React + TypeScript (`strict: true`).
- `vite-plugin-pwa` (Workbox precache of every built asset, `registerType: 'prompt'`).
- Dexie over IndexedDB for all storage. `fake-indexeddb` in tests.
- zod for every persisted shape and for backup import.
- Vitest for unit tests. One Playwright smoke test for offline reload (Phase 9).
- React Router with `HashRouter` so static hosting needs no rewrites.
- Styling: CSS custom properties plus CSS modules. No UI kit, no Tailwind.
- Charts: small hand-written SVG components. No chart library.
- No Anthropic SDK and no AI features, so there is no model config file.

Do not add a dependency without a one-line reason in the commit message.

## Hard constraints

- Zero runtime network calls. No CDNs, web fonts, analytics, or remote images. Everything ships in the bundle.
- All user data stays on the device. No sign-in.
- Mobile first: design at 360 to 430 px wide, touch targets at least 48 px, primary actions in the bottom third of the screen.
- Call `navigator.storage.persist()` once after onboarding.

## Code layout

```
src/
  config/        app name, defaults, increments, phase lengths
  domain/        pure TypeScript logic, no React, no Dexie. Fully unit tested.
    schedule/    weekly targets, rotation queues, re-planning
    strength/    phases, prescriptions, load progression, failure sets, e1RM, PRs
    stretch/     band logic, routine generation (ported from legacy/adaptive.js)
  data/          Dexie db, zod schemas, repositories, migrations, backup import/export
  features/      React screens grouped by tab: today, stretch, lift, progress, settings, onboarding
  ui/            shared components (Button, Stepper, Sheet, Timer, Chart primitives)
seed/            JSON seeds copied into src at build time
```

Rules:
- UI never computes a prescription, schedule, or progression. It calls `domain/`.
- Every Dexie table has a matching zod schema. Validate on read of backups and on import.
- Dates: store local calendar dates as `YYYY-MM-DD` strings. Use one helper module for date math. Week starts Monday unless the user changes it.
- Weights are stored in the unit the user logged, plus a canonical kg value. Display converts.

## Phase protocol (Pro plan usage windows)

- Do only the current phase. Stop at its stopping point even if usage remains.
- Before finishing: run `npm run check` (typecheck, lint, test). Fix failures.
- Update `docs/PROGRESS.md`: what was built, decisions made, anything deferred, next phase number.
- Commit with a message that names the phase.
- If a phase is too large for one window, finish a coherent sub-part, record where you stopped in PROGRESS.md, and stop.
- If the spec is ambiguous, pick the simpler option, note it under "Decisions" in PROGRESS.md, and continue. Ask the owner only when a choice would be expensive to undo.

## UI copy style

The owner wants plain, direct text. In all UI strings and docs:
- No em or en dashes as punctuation. Use periods, commas, or colons.
- Sentence case for headings and buttons.
- Short declarative sentences. No hype words ("crush", "unlock", "level up").
- Safety text is factual, not alarming. Keep the legacy safety notes (see `legacy/app.js`, `safety()`).
- The app is general fitness guidance, not medical advice. Say this once in Settings > About, not on every screen.
