# Progress

Next phase: **3** (in progress: 3a and 3b done, 3c is next)

### Phase 3 in progress

- 3a done: `src/domain/stretch/` (bands, routine generation, session steps, timer, region suggestion), `src/data/stretch.ts` (save and reset routines, custom stretches, sessions, feedback), `src/features/stretch/plan.ts` and `hooks.ts`.
- 3b done: Stretch home (`StretchScreen`), session player (`SessionRoute`), feedback screen, pose art (`pose.ts`, `PoseGuide.tsx`), deadline timer hook, wake lock, chime and vibration. The tab bar hides in a session. 474 tests pass. Chrome check on `vite preview` with real timers: a 3-step session auto-advanced, the tab bar was hidden, the session was recorded (16 s), "Too hard" saved and the screen said "Next week uses Beginner", no off-origin request, 9 precache entries and an activated service worker. Not checked: real offline reload (the extension cannot go offline).
- 3c next: library, custom stretches, routine editor.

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

### Phase 2: onboarding and settings

- `src/domain/units.ts`: lb and kg conversion, `canonicalKg`, `roundToIncrement` (nearest, up, down, with a tolerance for float noise), `formatWeight`, default increments per unit, increment choices.
- `src/domain/onboarding.ts`: the draft, SPEC 3 defaults, `draftToRows`, home equipment list, `convertEquipmentUnit`. `src/domain/dates.ts` gained `WEEKDAY_NAMES` and `weekdayOrder`.
- `src/data/onboarding.ts` (`completeOnboarding`, runs once), `storage.ts` (`requestPersistence`, asks once), `reset.ts`, `files.ts` (download and read helpers, `exportBackupFile` calls `markBackedUp` after the download).
- `src/features/onboarding/`: 8 skippable steps with Back, Skip, Next and Finish in the bottom third. `src/App.tsx` shows onboarding until `meta.onboardedAt` is set.
- `src/features/settings/`: Settings list and 9 pages: Appearance (theme), Units and increments, Goals and schedule, Stretch, Program (stub), Exercises (stub), Home equipment, Data and backup, About. `src/features/profile/fields.tsx` holds the form pieces that onboarding and Settings share.
- `src/ui/`: Button, Stepper, ChoiceChips and MultiChips, Switch, Sheet, Section, live-query hooks, theme hook.
- Results: `npm run check` passes with 167 tests in 11 files and 0 lint warnings. `npm run build` passes (14 precache entries, 556 KiB, one chunk over 500 kB). The reviewer's 6 bugs for this phase are fixed (see Decisions).
- Browser check in Chrome on `vite preview`: the old service worker showed "Update ready", Reload loaded the new build, onboarding ran 8 steps and finished, the tab bar appeared, a reload skipped onboarding, kilograms and Sunday week start persisted in IndexedDB, theme switched to dark and back, all buttons measured 48 px tall. Not checked in a browser: file export and import, CSV export, reset (these have unit tests). Not checked at 360 px: the window did not resize.

## Decisions

- Phase 2 dependency: `dexie-react-hooks` (live queries so screens update when rows change).
- Increments are stored per unit (`settings.increments.kg` and `.lb`). Switching units never turns a 5 lb jump into 2.27 kg. The smallest dumbbell jump is `profile.equipment.dumbbellStep`. There is no separate setting for it.
- Dumbbell sizes are never converted. They are physical, so they stay in the unit chosen in `profile.equipment.unit` when the display unit changes. A "Dumbbell unit" choice on the equipment screen switches it and restarts the sizes from that unit's defaults. Unticking dumbbells drops the sizes. The helpers are in `src/domain/onboarding.ts` (`normalizeEquipment`, `withEquipmentKeys`, `withDumbbellMax`, `withDumbbellStep`, `withDumbbellUnit`). The earlier converting helper was lossy and is removed.
- `updateProfile` accepts a function that builds the change from the stored row inside the transaction. The equipment fields pass such functions (and `MultiChips` has an `onToggle` prop), so quick taps stack. Other fields still compute from the value on screen, which is fine for human tap speed.
- Restoring a backup asks the browser to keep the data once, if the restored meta has `onboardedAt`. The import ignores the file's `persistAskedAt` and keeps this device's own value.
- `Sheet` reads `onClose` through a ref, so typing in a sheet never moves focus. Focus starts on the control marked `data-autofocus` or on the sheet itself, never on Merge or Replace.
- A failed reset shows the problem and leaves the sheet closed. Data is unchanged.
- `incrementFor` does not use `profile.equipment.dumbbellStep` yet. TRAINING_RULES 2 says isolation lifts use the smallest dumbbell or stack jump. The Phase 4 engine must pass it in.
- `roundToIncrement` throws on a negative value. Phase 4 deload code must never pass one.
- Preferred lift days are stored as weekday positions with 0 as Monday, whatever the week start is. Only the display order changes.
- Settings added `increments`, `stretchWarmupSec` (default 300), `defaultHoldSec` (30) and `backupReminderDays` (14, 30 or 0 for off). They have zod defaults, so older rows and backups still parse. No Dexie version bump.
- `meta.persistAskedAt` records that the app asked for persistent storage, so it asks once.
- `saveSettings`, `setMeta` and `updateProfile` run in a transaction. Without it, two quick changes overwrote each other (a test caught this).
- Skip on an onboarding step keeps whatever the step shows, which is the default if it was untouched.
- Onboarding starts the band picker from `meta.importedBands` when a Kick Range file was imported first.
- Legacy Kick Range merge is offered, since Phase 1 made it safe.
- Stubs, each marked in the UI: accent colors and text size (Phase 8), Program settings (Phase 4), Exercises hide, favorite and custom (Phase 8). Program restart is not in Settings yet (Phase 8). Theme choice works now.
- The JS bundle is 547 kB (166 kB gzip) because the seeds, Dexie and zod are now in it. It all precaches. Code splitting is not needed for an offline app, so it is left.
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
- The backup reminder banner on Today is Phase 6. The setting exists now.
- Check Phase 2 screens at 360 px and 430 px, and confirm file export, import and CSV on a phone. Phase 8 does the full visual pass.
- Phase 2 review nits left: radio chips have no arrow-key handling or roving tabindex, focus does not move to the step heading on Next, `preferredLiftDays` is not limited by `liftTarget`, domain files import types from `data/schemas`.
- Phase 0 and 1 review nits still open: CSV cells that start with `=`, `+`, `-` or `@` are not neutralised for spreadsheets, and the years 0 to 99 date edge case.
