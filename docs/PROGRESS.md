# Progress

Next phase: **2**

## Completed phases

### Phase 0: scaffold

- Kit unpacked into the repo root. Git repo started on `main`. No remote. Repo-local git identity is set to the owner.
- Vite, React 19, TypeScript strict, React Router `HashRouter`.
- Scripts: `dev`, `build`, `preview`, `test`, `lint`, `typecheck`, `check`, `icons`.
- ESLint flat config with typescript-eslint and react-hooks. Prettier config.
- `vite-plugin-pwa` with `registerType: 'prompt'`, precache of all built assets, manifest, 3 placeholder icons.
- `src/config/app.ts` holds the app name and typed default settings.
- `src/styles/tokens.css` holds light and dark tokens. `src/styles/global.css` holds the reset and reduced-motion rule.
- Shell: five tab routes with placeholder screens, bottom tab bar with safe-area padding, "Update ready" banner.
- `.github/workflows/deploy.yml` builds and deploys to GitHub Pages on push to `main`, with `VITE_BASE` set from the repo name.
- Results: `npm run check` has 3 tests passing and 0 lint warnings. `npm run build` precaches 14 entries. In Chrome on `vite preview`, the shell rendered and the service worker was `activated`.

### Phase 1: data layer and backup

- `src/domain/dates.ts`: local `YYYY-MM-DD` helpers (add, diff, week start, weekday index, program week). Day math uses `Date.UTC`, so DST cannot shift a day.
- `src/data/schemas.ts`: one zod schema per table (13), the backup envelope, and `SCHEMA_VERSION = 1`.
- `src/data/db.ts`: Dexie database `rangework`, version 1, 13 tables. `src/data/repos.ts`: validated table access plus settings and meta helpers.
- `src/data/seed.ts`: validated, bundled seeds (45 stretches, 7 regions, 61 strength exercises, 6 ladders) and merged reads with custom rows.
- `src/data/backup.ts`: export, parse with per-section errors, import preview, replace or merge import in one transaction. `legacyImport.ts` reads Kick Range 1.2 files. `csv.ts` exports lift sets. `migrations.ts` rejects newer schema versions.
- Results: `npm run check` passes with 55 tests in 6 files and 0 lint warnings. `npm run build` still precaches 14 entries. No UI changed. The reviewer's 6 data-safety findings are fixed (see Decisions).

## Decisions

- Placeholder icons are drawn by `scripts/make-icons.mjs` with Node `zlib`. No image dependency. Phase 8 replaces them.
- Dexie and zod were added in Phase 1 (storage and validation), with fake-indexeddb for tests. Playwright is added in Phase 9.
- `vite.config.ts` repeats the app name and theme colors from `src/config/app.ts` and `tokens.css`. The config file cannot import app code.
- Dark theme values were picked by eye for the same hues. A measured AA contrast check is not done yet. Phase 8 does it.
- GitHub Pages on the free plan needs a public repo (SPEC 11). Use Cloudflare Pages for a private repo.
- Phase 0 dependency reasons: react, react-dom, react-router-dom (app and HashRouter); vite, @vitejs/plugin-react, vite-plugin-pwa (build and PWA); vitest, jsdom, @testing-library/react, @testing-library/jest-dom (tests); eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, eslint-config-prettier, prettier (lint and format); typescript, @types/node, @types/react, @types/react-dom (types).
- Default units are lb, as SPEC 3 says. Phase 0 had kg.
- Seeds are imported as JSON modules and validated at load. They enter the bundle once a screen imports them, so the precache count is unchanged.
- Merge import means the incoming row wins on the same key and other rows stay. Replace clears only the tables the file carries. A Rangework file must carry all 13 tables (an empty list is fine) and may not carry unknown ones, so a truncated file is rejected instead of wiping data.
- A Kick Range file owns three tables: `stretchExercises`, `stretchRoutines`, `stretchFeedback`. Replace clears only those. It never writes a profile. Its start date goes to `meta.stretchStartDate`. Its bands update the profile if one exists, else they are kept in `meta.importedBands` for onboarding to offer.
- A Kick Range file without an adaptive block marks all 7 routines as manual and has no patches.
- Import checks every row against its table schema twice, at parse and again at apply.
- `exportBackup` no longer writes `meta.lastBackupAt`. The caller runs `markBackedUp()` after the file is saved, so the 14-day reminder cannot clear for an export that never reached disk. Export reads all tables in one read transaction.
- Dates must be real days (`2026-02-31` fails). Date-times must start with `YYYY-MM-DDT` and parse. `loadKg` is required whenever `load` is set, and must match `load` and `unit` within 0.05 kg.
- `weekIndex` returns 0 before the start date. The legacy `currentWeek` returned at least 1. Callers must handle 0.
- Legacy day index 0 to 6 maps to region 0 to 6, as the seed note says. Feedback ids are `legacy-w<week>-r<region>`.
- Seed strength exercises with no `homeAlternatives` (40 home or both exercises) default to an empty list.
- Tests run in the America/New_York zone so DST cases cross a real transition.
- Program week counts 7-day blocks from the start date, as legacy `currentWeek` did. Week 1 starts on the start date, not on a Monday.
- The `weekPlans`, `exerciseState`, `profile` and `checkIns` shapes are first guesses. Phases 4 to 7 may extend them with a Dexie version bump and a migration step.

## Open questions for the owner

- TRAINING_RULES 1: confirm the readings of "Hips", "overhead pulls", "vertical, diagonal" curls, and the two row biases.
- TRAINING_RULES 6.3: check the bodyweight ladders against the current RR wiki before Phase 4 ships.
- App name: working name Rangework. Change in `src/config/app.ts`.

## Deferred

- GitHub repo creation and first push (owner).
- `npm audit` reports 4 moderate issues in dev dependencies. Not reviewed.
- Download and file-picker UI for backup and CSV export (later phases). The backup reminder banner is Phase 6.
