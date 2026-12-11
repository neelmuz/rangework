# Progress

Read this first when picking the project back up. Last updated 2026-12-11. The phase log and decisions below are history. This top part is the current state.

## Where things stand

- Rangework is an offline PWA for flexibility and lifting, one user, phone first. Live: https://neelmuz.github.io/rangework/ (GitHub Pages, repo `neelmuz/rangework`).
- Phases 0 to 14 are built and pushed. `main` is at 0dafa9e, "Phase 14g: reviewer fixes and close out".
- Last results: `npm run check` 1529 tests pass. `npm run e2e` 52 of 52 (the offline spec failed once under load and passed on rerun).
- The owner said speed feels fine after Phase 13.

## Running and deploying

- Project path: `C:\Users\Neel Muzumdar\Documents\Apps_in_Dev\Rangework`.
- `npm run dev`, `npm run check` (typecheck, lint, unit tests), `npm run build`, `npm run icons`.
- e2e: `node_modules/.bin/playwright test` (the `npm run e2e -- args` form breaks on the space in the path).
- Preset CSS: after editing `src/styles/presets.ts`, run `node --experimental-strip-types scripts/make-preset-css.mjs`.
- Deploy: push to `main` runs `.github/workflows/deploy.yml`. Claude cannot push (no credentials). The owner runs `! git push`.
- Working rules: plan mode for multi-file work, reviewer agent after each sub-phase, apply its fixes in a second commit, never push, commit messages end with the Co-Authored-By line.

## Where to look in the code

- `src/domain/`: pure logic (schedule, strength, stretch, injury). `src/data/`: Dexie, zod schemas, backup, compaction (`compact.ts`).
- `src/features/lift/`: lift screens. `liftPose.ts` holds the figure patterns and the id-to-pattern rules. `HowTo.tsx` and `LiftLibraryScreen.tsx` are the how-to views.
- `src/ui/figure/`: shared body renderer for lift and stretch pictures.
- `src/styles/presets.ts` and `tokens.css`: color presets. `useBackToExit.ts`: back twice to exit.
- `seed/`: 253 lifts, 153 stretches.

## Dead ends

- Pushing from the Claude shell fails with no credentials.
- Long node heredocs fail on Windows. Write a script file with the Write tool.
- axe `label-content-name-mismatch`: an aria-label must contain the visible text.
- Stroking each limb piece drew rings at the joints. Limbs are drawn twice as one group (edge, then fill).

## Not yet tested

- On the phone: full-page presets, Exercise library and How to, new figures, back twice to exit (only unit-tested with simulated events).
- Several lift figures share a pattern (leg press, dip variants, nordic curl). Not every lift picture was checked by eye.
- Startup speed was fine at 866 kB. Lazy-loading the seeds is the fallback if that changes.

## Next step

The owner checks Phase 14 on the phone and names figures that look wrong. Fix them in `src/features/lift/liftPose.ts` (`MOVES` and `RULES`).

## Completed phases

### Phase 14: whole-page presets, exercise search and how-to, new figures, back twice to exit

Why: after Phase 13 the owner reported that presets only colored the buttons, the add-exercise sheet had no search, lifts had no how-to, and the stretch figures looked childish.

- 14a: presets now set paper, card, line, ink, muted, fill and shadow. `scripts/make-preset-css.mjs` writes the preset blocks of `tokens.css` from `presets.ts`. The two lift and stretch washes derive from the chart colors with color-mix. `theme-color` follows the page.
- 14b: `SearchField` and `matchesQuery` in `src/ui`. Used by the add sheet, the swap sheet's muscle list and the library.
- 14c: cues for the 38 lifts that had none. A seed test needs 2 or more per lift.
- 14d: one renderer, `src/ui/figure/Figure.tsx`, for stretches and lifts. Lift patterns are in `features/lift/liftPose.ts` (about 50, solved from hand, foot, shoulder and hip points). `moveIdFor` maps a lift id, or a custom lift's name, to a pattern.
- 14e: `/lift/library`, `HowTo` toggle, `LiftGuide`.
- 14f: `useBackToExit`. A base history entry sits under the app. Tab bar links replace their entry. Only in the installed app.
- Verified: check 1529 tests, e2e 52 of 52 (one offline run failed once under load and passed on rerun).
- Not verified: back twice to exit on a real phone, and every lift figure by eye. Several patterns are shared, for example the leg press and dip variants. The owner names any that look wrong.

### Phase 13: bigger library, presets, paired stretch, injuries, compaction

Spec: `docs/SPEC_V3.md`. Sub-phases 13a to 13p, each committed with a reviewer-fix commit.

- Library: 253 lifts with muscle groups, 153 stretches with muscles. Seed tests enforce counts and ids.
- Lift screen: muscle chips, core finisher, typeable start loads, in-session Swap.
- Look: bee icon, six color presets with a contrast and color-blind palette test.
- Stretch: paired session matched to today's lift, week rebalance by coverage.
- Injuries: Dexie v2 tables `injuries` and `liftSummaries` (additive, v1 backups still import). Flags swap items out of plans, else show an easier note.
- Compaction: `src/data/compact.ts`. Sessions over 365 days old, one small transaction each. Readers expand summaries, so PRs and charts are the same. Warm-up and not-done sets are dropped.
- Close-out: `npm run check` and `npm run e2e` results are in CHECKPOINT.md. New e2e: `chips.spec.ts`, injury axe in `a11y.spec.ts`.
- Deferred: the main JS chunk is about 866 kB (244 kB gzip). It loads once and is precached. The Speed check measures saves, not startup, so no before and after number exists for the bigger seed. Check it on the phone. Lazy-loading the seeds is the next step if startup is slow.
- Not pushed. The owner pushes.

### Phase 12: responsive session, session log, delete, findable same-weight switch

Why: on the phone, startup was fast (database open 19 ms) but every change on the session screen took seconds to minutes, and Progress then showed "Still loading".

- 12a measure: a Dexie timing layer (`data/db.ts`) records every database operation. Operations over 50 ms are kept (last 50) and shown in the startup panel and in Settings > About > Speed check. Speed check writes and reads a scratch database (`data/speedCheck.ts`), deletes it, and lists row counts of the real tables. Startup helper moved to `src/lib/diag.ts` so `data/` no longer imports `ui/`.
- 12b session responsiveness: `features/lift/useSessionEdits.ts` lays pending edits over the stored sets, so a tap shows at once. Quick taps on one stepper save as one change after 300 ms. Saves run one at a time. A pending weight is saved before a done mark. Everything waiting is saved on Finish, when the app is hidden and on unmount. A failed save drops the edit and shows a message. The screen reads one session (`loadSessionData`), not all history. The rest timer is its own component (`RestTimer.tsx`), so its ticks do not re-render the set list. The catalog helpers are cached.
- 12c delete: `finishSession` stores `stateBefore` on the session. `deleteLiftSession` puts the earlier weights back only when no later finished session has that exercise. Notes are kept. Sessions finished before this update keep their weights when deleted. `deleteStretchSession` leaves feedback and band levels alone. Summary has "Delete session". The session screen has "Discard session".
- 12d log: Progress > Log lists lift and stretch sessions, newest first, by month, 30 at a time. Lift rows open the summary with a "Back to log" link. Stretch rows open a sheet with Delete.
- 12e: "Same weight for every set" is a switch at the top of the session screen. The settings page is now "Units and lift logging".
- Axe found one real problem: `role="status"` on a list removed its list semantics. The Speed check result is a status region around the list.
- Reviewer fixes: Finish stops with a message when a save failed. A failed save takes back only what it carried. Remove, add and discard go through the same queue, so they cannot overtake a pending change. Summary delete no longer races its own redirect. A later session with no kept state blocks the weight restore. Log order within a day is lift first. The session screen reads only its own exercise states.
- Results: `npm run check` 66 files, 1284 tests pass. `npm run e2e` 18 of 18 on the second full run. The offline spec failed once on a first run right after the build and passed on rerun.

#### Known issues after Phase 12

- The cause of the minutes-long delay is not proven. 12b removes the screen's wait on storage and its full-history reads, but if storage itself is slow on the phone the saves still lag behind the screen. Run Settings > About > Speed check and read the numbers.
- Taps shown at once and not yet saved are lost if the browser kills the page in the 300 ms window. Done marks save without that wait.
- Deleting a finished lift session does not recompute weights from history. It restores the earlier state only for the latest session of an exercise.
- Deleting an older session first leaves a later session whose kept state still holds the older progression. Deleting that later session then puts it back. This is accepted.
- The Progress tab still reads all history for the other sections. Log reads two tables only.
### Phase 11: loading diagnostics, Today fit, exercise pool, same weight, new look

- 11a loading: nothing is claimed fixed. `index.html` starts a timeline (`window.__rw`) before the bundle. `openDb()` records open timings, and a blocked or versionchange event is logged and closes the old connection. After 4 s of "Loading" a panel shows elapsed time, the marks, a raw IndexedDB probe, storage numbers, service worker state, and Try again and Copy details buttons. Settings > About has "Startup check" with the last timeline.
- 11b Today fit: cause was `button { min-width: 48px }` in `global.css` with seven week columns. The strip uses `minmax(0, 1fr)` and day buttons have `min-width: 0`. A Playwright check asserts no sideways scroll at 320, 360, 390, 412 and 430 px on the main screens.
- 11c exercise pool: 61 to 125 exercises. Every swap group has at least 5 gym and 4 home exercises. Triceps has 11 at the gym. Counts are per swap group. Sources are ExRx.net, the ACE Exercise Library and the ACE triceps study (TRAINING_RULES section 8). Cues are written for this app. Bench dip gets a shoulder caution. `forearm_extensors` joined the Biceps swap group. `seed.test.ts` checks counts per group, ids, equipment keys and home alternatives. Picker tests keep a fixed fixture of the first 61.
- 11d same weight: setting `sameLoadAllSets`, on by default (Settings > Units, "Logging a lift"). One weight box per load exercise sets every not-done working set. Warm-ups keep their own weights. Done sets never change.
- 11e look: soft shadows, 20 px cards, tinted lift and stretch cards, filled primary and tinted secondary buttons with a press state, SVG stepper icons, tab bar icons with an active pill, sheet handle and slide-up. Axe is clean in both themes. Sheet fade was removed because axe read mid-fade colors as low contrast.
- Results: `npm run check` 64 files, 1265 tests pass. `npm run e2e` 14 of 14.

#### Known issues after Phase 11

- Loading on the installed phone app: cause unknown. Read Settings > About > Startup check, or the panel that appears after 4 s, and report the numbers.
- The 11e look was not checked by eye on a phone or in screenshots. Only axe and tests ran. Expect small spacing fixes.
- Coverage is per swap group, not per single muscle. Small muscles inside a group are thin: upper traps (2 gym), glute med, adductors, forearm flexors and extensors, back extensors. A swap for these still offers other exercises from the group.
- Reviewer fixes applied: probe no longer creates the database, startup panel lines time out after 2 s, the shared weight box hides when no set is left, startup is saved once, back extension uses a load scheme, walking lunge and step-up use technical failure. Dexie closes on versionchange by default, so no extra handler was added. `ui/startup.ts` is imported by `data/db.ts`, a layer overlap left as is.
- New exercises change which exercises the default proposal picks for new sessions. Logged history is unaffected.
- Home alternatives for new gym exercises were chosen by muscle and equipment, not tested in a real workout.
### Phase 10: flexible schedule, tracks, goals, swaps (spec: docs/SPEC_V2.md)

- 10a tracks on or off: `profile.tracks` and `profile.setup` (zod defaults, no Dexie bump). Onboarding step 1 and Settings > Tracks have the switches, and the last track cannot be turned off. An off track has no tab, no route, no Today card, no stepper, no plan, nothing in Progress and no check-in banner. Settings > Tracks has "Finish flexibility setup" and "Finish lifting setup" for a track set up later.
- 10b colors: lift is orange and a square, stretch is blue and a circle (`--series-lift`, `--series-stretch`). Filled is done, outlined is planned. Color is never the only cue. Applied to the week strip, cards, steppers, screen titles and the day sheet.
- 10c goals: 8 flexibility presets and 4 strength presets, plus up to 5 goals of your own (30 characters, no duplicates in any case). A goal over 30 characters is rejected with a message, not cut. Goal edits run against the stored profile, so quick taps do not overwrite each other.
- 10d schedule engine: the week row stores `pinned`, `blocked` and `setUpAt`. `planWeek` keeps pins, never uses blocked days, and with both tracks on puts stretch on lift days first. Actions in `src/data/weekPlan.ts`: `restDay`, `restoreDay`, `placeSession` (move or add), `skipSession`, `setupWeek`, `confirmWeek`. A rest day moves the session to the next free day this week, or drops it if there is no room. The weekly count stays. Pins and blocks before today are forgotten.
- 10e Today: tap a day for a sheet. Future and today show what is planned with Move, Skip, Add and Make it a rest day. Past days show lift and stretch done, a summary link, check-ins, or "Nothing logged." A "Plan this week" banner shows until the week is saved. "Edit week" opens the same sheet with count steppers and day chips, and "Use the suggestion".
- 10f swaps: Swap shows up to 3 exercises of the same muscle ("Also triceps"). "Work a different muscle" shows the groups that have a fit (Chest, Shoulders, Triceps, Biceps, Back, Legs, Core), then up to 4 exercises with Show more. A swap changes that session's list only.
- 10g Progress speed: `prTimeline` replays each day once. `checkInOn` no longer sorts inside the weekly loop. `StrengthView` memoizes its work. Tests compare against the old logic. This was not measured on the owner's phone.
- 10h: e2e adds `week.spec.ts` (plan the week, rest a day, reload; turn a track off) and axe scans of the day sheet, plan sheet, swap sheet, muscle groups and Tracks page. Axe found one real problem: pick buttons were named "Use X" while their text said X. They now use the visible text as the name (add and swap sheets).
- Reviews: two reviewer passes (10a to 10c, then 10d to 10g). All findings were fixed except the ones under Known issues.
- Results: `npm run check` passes with 1250 tests in 63 files. `npm run e2e` passes 10 of 10.

#### Known issues after Phase 10

- Slowness on the installed phone app (a minute or two per page, taps ignored, per the owner) was not reproduced. A Chrome tab on the same phone is fast, and a throttled profile of the live site showed no idle long tasks. Cause unknown. The Phase 10 speedups are cheap wins, not a fix. If it continues, record a remote trace: USB debugging on, `chrome://inspect` on a computer, Performance panel while tapping a tab.
- The week strip has no marker for a rest day. The day sheet says "Rest day."
- Merging an old backup (no `tracks` or `setup`) turns both tracks on for the merged profile. Replace does the same. This is expected for replace.
- Dark-theme contrast of the new markers was not computed. The tokens were validated in Phase 8.
- CI does not run e2e. Not checked: install on an iPhone. `npm audit` shows 4 moderate dev issues.
### Phase 9: offline QA and release

- 9a: `npm run e2e` runs Playwright (Chromium, 360 and 430 px) against the production build. `e2e/offline.spec.ts`: onboarding, wait for the service worker, reload, go offline, reload, quick stretch session to the end, one lift set that survives a reload. `e2e/a11y.spec.ts`: axe (WCAG 2 A and AA tags) on Today, Stretch, Lift, Progress, Settings and the active lift session, light and dark. Serious and critical findings fail the test.
- Axe found two problems, both fixed. The Today week dots had `aria-label` on plain spans (now `role="img"`). The lift set button was named "Mark Set 1 done" while its text said "Mark done" (now "Mark done, Set 1"). This closes the unchecked active lift session screen from Phase 8.
- 9b: Lighthouse mobile run on `vite preview`. Before: performance 90, accessibility 98, best practices 100, SEO 82. Fixes: meta description, `public/robots.txt`, onboarding body is a `main` landmark. After: 100 in all four. Left as is: `valid-source-maps`, `unused-javascript`, render-blocking and dependency-tree insights (not scored).
- Deploy: public repo `neelmuz/rangework`, GitHub Pages from Actions, `main` at 4308ef7 (run succeeded). URL: https://neelmuz.github.io/rangework/. Worker scope is `/rangework/` and the precache holds 9 entries.
- Bug found on the live site: the service worker was registered only after onboarding, so a first visit that stopped early had nothing cached. Fixed in 4308ef7 by mounting `UpdateProvider` around every state. `e2e/offline.spec.ts` now waits for the worker before onboarding and fails without the fix.
- Checked by hand after the fix: offline reload in desktop Chrome after Clear site data. On a Samsung Galaxy S26+ (Android, Chrome): installed, and the app works with airplane mode on. The install was slow once and needed a retry. Not checked: iPhone.
- 9c: README now covers install on Android and iPhone, backup and restore, development commands and deploy.
- Results: `npm run check` passes with 1167 tests in 57 files. `npm run e2e` passes 6 of 6.
- Lighthouse command, run by hand and not saved in the repo: `npx lighthouse http://localhost:4180/ --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo` against `npm run preview -- --port 4180`. The first run used `--preset=perf`, which is not the standard mobile run.

#### Known issues after Phase 9

- Not checked: install on an iPhone. Lighthouse 12 has no PWA category, so installability is not scored.
- A browser that kept state from before 4308ef7 may need Clear site data once. A stale worker can show as redundant and fail offline.
- Lighthouse leftovers, not scored: `valid-source-maps`, `unused-javascript` (one bundle over 500 kB, no code splitting), render-blocking and dependency-tree insights.
- `npm audit` reports 4 moderate issues in dev dependencies. Not reviewed.
- CI does not run e2e.
- The older Deferred list below still applies.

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

### Phase 3: stretch track

- `src/domain/stretch/`: `bands.ts` (band 0 to 3, `levelFor`, `adjust`), `routine.ts` (`generateRoutine`, `generateQuickFullBody`, `pickIds`, `totalSeconds`, the time cap), `session.ts` (`warmupIdsFor`, `buildSteps`), `timer.ts` (deadline maths, `formatClock`), `suggest.ts` (`suggestRegion`).
- `src/data/stretch.ts`: manual routines, custom stretches (checked, one message per bad field, delete also cleans routines), sessions, feedback.
- `src/features/stretch/`: `StretchScreen` (region picker, routine card, Start), `SessionRoute` (player), `FeedbackScreen`, `LibraryScreen`, `CustomStretchForm`, `EditorScreen`, `PoseGuide` plus `pose.ts`, hooks for the deadline timer and wake lock, `signals.ts` (chime, vibration), `plan.ts` (builds what a screen shows).
- Settings: the warm-up stepper is now 0 to 300 s in steps of 60.
- Results: `npm run check` passes with 536 tests in 23 files and 0 lint warnings. `npm run build` passes (14 precache entries, 606 KiB). The reviewer's Phase 3 bugs are fixed (see Decisions).
- Chrome check on `vite preview` with real timers: a 3-step session auto-advanced, the tab bar was hidden, the session was recorded (16 s), "Too hard" saved and the screen said "Next week uses Beginner", no off-origin request, 9 precache entries and an activated service worker. The library listed 45 stretches, search and the detail view worked, the editor added a stretch. Not checked in a browser: a real offline reload (the extension cannot go offline), saving in the editor, the custom stretch form, and widths of 360 and 430 px.

### Phase 4: strength engine (logic only)

- `src/config/program.ts`: the owner program as editable numbers (`ProgramConfig`, defaults, bodyweight conventions, bar weights). `Settings.program` carries it with a zod default, so old rows and backups parse.
- `exerciseState` gains optional `phase` and `lastWorkingLoad`. `domain/dates.ts` gains `calendarWeekIndex` and `sameCalendarWeek`.
- `src/domain/strength/`: `program` (program week, phase, failure week, rest), `increments`, `prescription` (sets, reps, load, rest, failure set, phase jump), `progression` (double progression, phase 3 weekly rule, stalls, bands, ladders, bodyweight reps), `warmup`, `e1rm` (e1RM, records, PR detection), `volume` (weekly sets per muscle), `picker`.
- `src/domain/schedule/`: `queue` (lift and stretch rotations, `nextInQueue`, `upcoming`) and `week` (`planWeek`).
- The Stretch tab's "today's region" now comes from the stretch queue. Phase 3's `suggestRegion` is gone.
- Results: `npm run check` passes with 923 tests in 34 files and 0 lint warnings, stable over three runs. `npm run build` passes (14 precache entries, 607 KiB). No UI changed, so there is no browser check. The reviewer's Phase 4 findings are fixed (see Decisions).
- Tests: every line of TRAINING_RULES 2 and 6.2 is table-driven. A 10-week program for `chest_press` runs through the real rules at 3 sessions a week (Mon, Wed, Fri) and at 2 (Mon, Thu), compared with hand-worked tables. Extra runs: all Hard, all Easy, a miss and stall run, a skipped phase, a missed week, kg, and a Sunday week start. Queue tests cover missed days and a pick by hand. Week plan tests cover a missed planned day, a session on an unplanned day, and a target change from 3 to 2 and back.

### Phase 5: lift session UI

- Start screen on the Lift tab: place chips (last place preselected), focus chips (rotation suggestion first), proposed exercises with their prescription, swap, add, remove and reorder, Start in the bottom third.
- Logging screen (`/lift/session/:id`): load and reps steppers (tap a value to type it, `NumberSheet`), done check, warm-up and failure rows, starting load, band and ladder level chips, notes kept between sessions, rest timer (+30 s, skip, chime and vibrate by setting), effort chips, add and remove a set, Finish blocked until rated.
- Summary (`/lift/summary/:id`): time, work sets, volume, records, next-time prescriptions. Resume and discard (with confirm) on the Lift tab.
- Data layer in `src/data/lift.ts` and `src/data/liftContext.ts`. Finishing a session saves exercise state through `progressExercise`, so the next prescription follows the rating.
- Checks: `npm run check` 40 files, 1039 tests pass. `npm run build` passes, 14 precache entries.
- Checked in Chrome on the built app: start, set the load, mark a set done, rest timer runs, tab bar hidden in session, reload then Resume restores the done set, no off-origin requests. Not checked: real offline reload (Phase 9).

### Phase 5 review fixes

- The rest chime now unlocks audio on the done tap. The rest label names the exercise.
- Discarding the only session clears `meta.liftStartDate`.
- Done sets have no Remove button. `toggleDone` flips a set inside one transaction.
- The summary finds ladder names for seed exercises.
- A note-only `exerciseState` row counts as no state (`hasProgress`), so a note does not change the first prescription.
- The exercise detail line on the start sheet uses a colon, not a middle dot.
- Left for later: zod parse and done-set handling in `setExerciseLevel`, note save on a debounce, whole-table reload on each tap.
- Checks: 1046 tests pass, build passes.

### Phase 6: Today tab and week planning

- `src/domain/schedule/today.ts`: `effectiveTarget`, `buildWeekRow` (runs `planWeek` for both tracks into one `weekPlans` row), `weekStrip`, `dayStatus`, `phaseLabel`. `src/domain/banners.ts`: `backupDue`, `checkInDue`, `pickBanner`, `CHECK_IN_WEEKS` (4).
- `src/data/weekPlan.ts`: `replanWeek(today)` (one transaction, same inputs give the same row), `setWeekTarget`, `clearWeekTarget`.
- `src/features/today/`: Today screen (week number and phase label, one banner at most, week strip, lift card, stretch card, "Lift, then stretch" line) and `WeekTarget` stepper. The stepper also sits on the Lift and Stretch tabs.
- `src/ui/update.tsx` and `updateContext.ts`: the service worker is registered once in a provider. Today shows the update banner inline. Other tabs keep the floating one.
- The domain `WeekPlan` type is now `PlannedWeek`, so it no longer clashes with the zod type.
- Results: `npm run check` passes with 1067 tests in 43 files and 0 lint warnings. `npm run build` passes, 14 precache entries.
- Done-when tests: a target change from 3 to 2 mid-week drops one planned day and 3 brings it back. A missed planned day moves the session to a later day and the next focus stays Legs.
- Not checked in a browser (no Chrome run this phase). Not checked at 360 and 430 px.

### Phase 8b: design pass

- Dark theme contrast measured: `--ink` 15.1 and `--muted` 8.6 on `--paper`, `--muted` 7.6 on `--card`, `--danger` 7.8 on `--card`. Light: `--ink` 11.9, `--muted` 5.6 on `--paper`, `--danger` 6.9 on `--card`. All pass 4.5:1. The comment in `tokens.css` now says so.
- `ui/Loading.tsx` replaces `return null` while a live read loads, in 19 places. It stays blank for 300 ms, then says "Loading".
- `ui/ErrorBoundary.tsx` wraps the routes, keyed by path. It shows "Something went wrong" with Reload and a link to Settings > Data and backup.
- Checked in Chrome on `vite dev` with demo data, in iframes at 360 and 430 px, light and dark. A script measured horizontal overflow and touch targets under 47 px on 21 routes (Today, Stretch home, library, add stretch, editor, Lift home, Progress three sections and check-in, all nine Settings pages plus the Settings home, Exercises add form) and on the stretch session, quick session, lift summary and all 8 onboarding steps. Result: no overflow anywhere. Two touch target problems, both fixed: the About source links (21 px) and the backup file input (21 px). A re-run showed 0.
- Looked at by eye at 360 px: Today (dark), Program (dark), Exercises (dark), Appearance with Rust and Large text (dark), Progress Flexibility with Rust accent (light).
- Not checked: the active lift session screen (needs a started session), and a real phone. Phase 9 covers a phone.
- Motion: the existing reduced-motion block already shortens every transition and animation. No new motion was added.
- Results: `npm run check` passes with 1163 tests in 57 files and 0 lint warnings. `npm run build` passes with 14 precache entries.

### Phase 8 review fixes

- Editing a custom exercise keeps its home swaps and ladder, and starts its stored progress over when the tracking scheme or load jump class changes.
- Deleting a custom exercise also deletes its stored progress. It is refused while a session in progress uses it, and the Exercises page shows the reason.
- The Exercises copy says favorites and hidden apply to the exercise actually done, so at home the home version is the one to mark.
- Reset program numbers shows a status line. The Program page says a new length applies to the current week too.
- Left as is: a restart keeps loads without a deload, as SPEC 9 says ("current loads as the new baseline"). A planned but unstarted session for today keeps its old prescription. The error boundary remounts the route on each path change, which also clears an error.
- Checks: 1167 tests in 57 files pass, 0 lint warnings.

### Phase 8a: remaining settings

- Appearance: `accent` (green, teal, blue, plum, rust, slate) and `textSize` (small, default, large) in settings. `useTheme` sets `data-accent` and `data-text` on the root. `tokens.css` has the accent steps for light and dark and scales the root font size to 93.75 percent or 112.5 percent. Every accent passes 4.5:1 for `--on-green` on `--green`, for `--green` on `--paper` and `--card`, and for `--ink` on `--lime`, in both themes. Chart series colors do not change with the accent.
- Program page (`features/settings/ProgramSettings.tsx`): phase 1 and 2 lengths, sets and reps for the three phases, exercises per session, failure set frequency, four rest times, the two load jump factors, and a reset to defaults. Changes read the stored program inside a transaction, so quick taps stack.
- Program restart: `restartProgram` in `data/lift.ts` and the rule in `domain/strength/restart.ts`. It sets `liftStartDate` to today, and each exercise keeps its load as the baseline with phase 1, no stalls and no last increase date. Ladder and band levels and bodyweight targets stay. History stays. It refuses while a session is active. A confirm sheet guards it.
- Exercises page (`ExercisesSettings.tsx`, `CustomStrengthForm.tsx`, `data/strengthCustom.ts`): list by focus with search, favorite and hide toggles, add, edit and delete for custom exercises, and a link to the stretch library. `favoriteExercises` and `hiddenExercises` are settings fields, so backups carry them. `pickInput` in `features/lift/plan.ts` passes them to the picker. Deleting a custom exercise also takes it off both lists.
- The smallest dumbbell jump was already in Settings > Home equipment (`dumbbellStep`).
- The `Stub` component is gone, because no settings page is a stub now.
- Results: `npm run check` passes with 1160 tests in 56 files and 0 lint warnings. `npm run build` passes with 14 precache entries, and `dist` has no "Load demo data" string.
- Not checked in a browser yet: the new pages. 8b does the screen pass.

### Phase 7b: Flexibility and check-ins

- Setting `checkInWeeks` (0, 4, 6, 8, default 4) in `config/app.ts` and `settingsSchema`. Settings > Stretch has a chip row for it. `checkInDue` takes the weeks and returns false for 0. `CHECK_IN_WEEKS` is gone. The Today banner links to `/progress/check-in`.
- `domain/stretch/bands.ts`: `levelFrom(baseline, feedback, fromWeek, week)` and `bandInWeek`. `levelFor` is `levelFrom` from week 1. `bandForRegion` in `features/stretch/plan.ts` now takes `today` and uses the latest check-in on or before it. `StretchContext` has `checkIns`.
- `domain/progress/flexibility.ts`: `bandSeries`, `measurementSeries` (converts in and cm), `nextCheckInDate`, `MEASUREMENTS`.
- `data/checkIns.ts`: `saveCheckIn`, one row per day, in a transaction.
- `features/progress/`: route `/progress/*`, `CheckInScreen` (step 1 bands via `BandFields`, step 2 optional measurements), `FlexibilityView` (check-in status and button, a band chart per region, a chart per measurement with data).
- Results: `npm run check` passes with 1145 tests in 53 files and 0 lint warnings. `npm run build` passes with 14 precache entries, and `dist` has no "Load demo data" string.
- Review fixes: the band chart axis shows 0 to 3 because the band names were clipped. The check-in copy says feedback "up to this week" stops counting. The Today banner ignores future-dated check-ins. `latestCheckIn` is replaced by `checkInOn`. The demo loader shows an error instead of failing silently.
- Chrome on `vite dev` at the app column width, demo data: Flexibility looked right in dark and light. A real check-in saved one row, and the Stretch tab showed the re-picked band.
- Not checked in a browser: real logged sessions (only demo data and tests so far), and a viewport truly narrower than the app column.

### Phase 7a: charts, Consistency and Strength

- `src/domain/progress/`: `consistency` (`dayKinds`, `monthGrid`, `shiftMonth`, `weekSummaries`, `streakWeeks`, `totals`) and `strength` (`exercisesWithHistory`, `sessionSeries`, `prTimeline`, `muscleWeek`).
- `src/ui/charts/`: `LineChart`, `BarChart`, `CalendarHeatmap`, `Ring`, a "Show table" toggle on each, and scale helpers. Plain SVG with a fixed viewBox, so there is no resize code. Colors come from `--series-lift` and `--series-stretch` in `tokens.css`.
- Series colors: lift orange (#e8601c light, #e76624 dark) and stretch blue (#257de0 light, #338ced dark). Both modes pass `validate_palette.js` against the card surface (lightness, chroma, CVD, 3:1 contrast). The brand green failed the chroma floor, so it is not a series color.
- `src/features/progress/`: a segmented control (Consistency, Strength) kept in `?s=`. Consistency has this week's rings, the streak, a month heatmap and totals. Strength has an exercise picker, three line charts, a records list and hard sets per muscle for a chosen week with a line at 10.
- `src/data/demo.ts` and `features/settings/DemoData.tsx`: a deterministic demo history (10 weeks) behind a "Load demo data" button in Settings > Data. The button renders only when `import.meta.env.DEV` is true. A test covers both cases, and `dist` has no demo strings. The seed sets the weekly targets to 3 lifts and 4 stretches.
- Results: `npm run check` passes with 1123 tests in 51 files and 0 lint warnings. `npm run build` passes with 14 precache entries.
- Chrome on `vite dev` at about 360 px, demo data: Consistency and Strength looked right in dark and in light. This found two bugs, both fixed: a both-tracks day drew as a black dot, and the axes read 88.2 and 132.3 lb because ticks were chosen in kg.
- Not checked in a browser: real logs (only demo data and unit tests so far), and a viewport that is truly narrower than the app column.

### Phase 6 review fixes

- Today's date is state (`useToday`). It refreshes at local midnight and when the tab becomes visible or focused, so an app left open overnight drops the missed day and rolls to the new week.
- The week target stepper shows the tapped value until the stored one changes, so quick taps stack.
- The lift card says "Resume lift" while a session is active.
- `replanWeek` skips the write when the row is unchanged.
- Backup and onboarding timestamps are converted to local dates before the day count.
- The inline update banner is replaced by the floating prompt while Today data loads, so the prompt never goes missing.
- Tests: the missed-day tests check the exact days (Wednesday planned, then gone on Thursday, and with preferred days). The component test runs on a fixed Wednesday and checks the strip dots for 3 to 2. New tests for `useToday` and "Resume lift".
- Checks: 1071 tests in 44 files pass, 0 lint warnings, build passes (14 precache entries).
- Left for later: a replan after a session finishes on another tab still waits for Today to open, and `weekStart` changes leave the old week's row behind.

## Decisions

- Generated routines are computed, not stored. A `stretchRoutines` row means "the user edited this region". A row with `manual: false` (from a Kick Range import) is ignored. "Suggested routine" deletes the row. A change to session length or warm-up applies at once, so there is no weekly sync step.
- The band for a region is `levelFor(profile.bands[region], feedback, week)`. The week is `weekIndex(meta.stretchStartDate, today)`, at least 1. Feedback in week N changes the band from week N+1, as in legacy. One rating per region per week (`w<week>-r<region>`). A second rating replaces the first.
- Today's region (until the Phase 4 queue): the region after the last normal session, wrapping 6 to 0. With no history, the first goal region, else 0. Quick sessions do not move it. Goal weighting and weekly targets are Phase 4.
- Session length: 10, 15 and 20 minutes give 3, 4 and 5 stretches. Seed pools hold 4 or 5 stretches, so a longer session fills from easier bands first, then harder ones. Holds are 30, 30, 40, 45 s by band. Dynamic stretches keep their own seconds. The legacy cap takes 5 s off the first row above 30 s until warm-up plus stretches fit, and stops when nothing is left to trim. The cap is the session length (`minutes * 60`), not the legacy fixed 1140 s. With the default 300 s warm-up, a 10-minute session cannot fit (3 stretches need at least 360 s plus 300 s), so it runs about 11 minutes. Shorten the warm-up in Settings for a tighter fit.
- Warm-up is one 60 s step per minute of `stretchWarmupSec`, up to 5, using the legacy warm-up ids by region. Settings values above 300 act as 300.
- Quick full body: the first stretch of the band pool for regions 0, 1, 2, 4, 5, 20 s holds, 1 round. It is not editable, has no feedback screen, and records a session with `quick: true`. `stretchSessions.quick` is optional, and missing means false.
- Timer: stores a deadline, ticks every 200 ms and on `visibilitychange`, so a tab that was throttled catches up. Finish records the session once (a guard stops a double tap, or the timer ending while it saves, from writing a second row), and stops the timer first. Pause after the deadline ends the step like a tick. Auto-advance (setting, default on) starts the next step at 0. With it off the timer waits at 0:00 with Repeat and Next. Next and Back load the step but do not start it. Chime is a 660 Hz oscillator made on the device. Vibration uses `navigator.vibrate` when it exists. The wake lock is asked for while the timer runs and again after the tab returns.
- The clock is a `role="timer"` element, which does not announce each second. SPEC 12 says timers use `aria-live="polite"`, but an `output` or live clock would read out every tick. A hidden status line speaks the step name and side when the step changes, and "Time is up." when a step waits at 0.
- Feedback saves again when pain is ticked after a rating. `saveFeedback` reuses the row for the same week and region, including one imported from Kick Range (`legacy-w...` ids), so there is one rating each.
- Session progress is not saved if the user leaves mid-session (as in legacy). A finished session writes a `stretchSessions` row with the real elapsed seconds.
- Pose art is a typed coordinate table plus a React component. It builds SVG as JSX, with no HTML strings. It sits on a fixed light card so it reads in both themes. Tests check that all 45 seed stretches have their own drawing and that every point is inside the picture.
- The routine editor reorders with Up and Down buttons. SPEC says drag handle. Buttons are accessible and easy to test. Drag can come in Phase 8. Hold time is 5 to 600 s in steps of 5, rounds 1 to 10, and a routine holds up to 60 rows (legacy limits). Save is off until something changes. A routine that matches the suggestion is not an edit: saving it deletes the stored edit, so the routine keeps following the band (an earlier version froze it). Save errors say what to check instead of showing the raw check message.
- A stretch with sides like "30s each leg" keeps them. The editor offers the three standard side choices plus the row's own.
- A custom stretch's default hold time comes from Settings. Delete is for custom stretches only.
- The feedback screen computes "Next week uses ..." from the rating just saved. Reading it from live data showed the old band for a moment (a flaky test caught this).
- The seed text "Cat–cow mobility" had an en dash. It is now "Cat-cow mobility", to follow the UI style rule.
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
- Phase 9: CI runs `check` and `build` only. `npm run e2e` is local, because it builds the app again and needs a Chromium download.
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

- Program week 1 is the calendar week (from the week start day) that holds the first logged lift session, not 7-day blocks. Phase 5 must set `meta.programStartDate` when the first lift session is logged. Onboarding sets it to today for now, which the stretch fallback also reads.
- The engine is pure. `progressExercise` returns the new state and writes nothing. Phase 5 saves it. `ExerciseProgress.load` is the load for next time, `lastWorkingLoad` is what was lifted.
- A "miss" is a session where a required set was missing or below the target reps, or the user rated it "missed". Only the first `targetSets` working sets are checked. Warm-up sets and the extra failure set never count. On a bodyweight failure week the last set is the max-reps set, so only 2 of 3 sets must hit the target, even if the last set was logged as a plain working set. Phase 5 should still log it as kind `failure`, so volume and records see it for what it is.
- Phase jump uses the load actually lifted last (not the load stored for next time), times 1.10, rounded up. A skipped phase gets the factor once. A rise in phase 1 or 2 does not count as the one increase for phase 3's week.
- Two misses in a row drop the load 10 percent to the nearest increment and reset the count. On a small load, where 10 percent is under half an increment, the nearest point is the same load, so one full increment comes off instead (25 lb goes to 20, a 40 lb squat goes to 30). Nothing goes below one increment. Misses count only on the same load and in the same phase, so a phase jump, a deload or a load the user chose starts the count again. The same goes for a changed band, ladder level or target.
- Dumbbell increments use the home dumbbell jump only for exercises done with dumbbells (and a bench) alone. A gym lift that lists cable or barbell does not. This closes the Phase 2 deferred item.
- Bands: Easy or Solid after a hit session raises one level, Hard holds, two misses lower one level, a phase jump raises one level (cap 3). In phase 3 a band rises at most once per calendar week, like loads (TRAINING_RULES 6.1 says bands follow the same rules).
- Bodyweight ladders: add a rep per set until 3 x 8, then move up and restart at 5. Holds go 10 s to 30 s in 5 s steps, then move up. Two misses: back to the start target, or down one level if already there. These are my reading of the RR rule where the text is silent.
- Bodyweight exercises with no ladder (7 in the seed) add a rep per set up to 12, then hold. There is no next level to move to.
- Picker: favorites first, then least recently done, then catalog order. About half the picks are compounds, and compounds are listed first. Home slots map each gym exercise to its first alternative that fits. A home exercise needs every item of equipment it lists. A slot's recency covers the gym exercise and its alternatives, so a home session and a gym session rotate together.
- The stretch queue puts a goal region's second turn three places later and never next to its twin. The cycle is at most 9, so only the first two goals double. With no history the first region is region 0, whatever the goals.
- `planWeek`: remaining = target minus done, never more than the open days. Preferred weekdays win. Otherwise days from the last plan that are still open stay put, and new days are the closest to even spacing from the first open day. For lifting, back-to-back days are avoided whenever there is room, counting a lift already done. A planned day that has passed is simply gone, so its session moves later.
- Warm-up sets (phase 3, first compound): the lightest load for 8, then about 50, 70 and 85 percent for 5, 3 and 1. The lightest load is the empty bar (45 lb or 20 kg) for barbell lifts and one increment otherwise. `warmupSets` makes the ramp and `withWarmups(items, ctx)` puts it on the first compound of a phase 3 session. If that first compound is bodyweight, bands, or has no load yet, no other exercise gets warm-ups.
- A load exercise logged with load 0 or no load (for example assisted or bodyweight dips) creates no progress state and keeps asking for a starting load. Use the ladder version (`rr_dip`) for bodyweight work. Weighted dips track normally.
- Bodyweight exercises with no ladder (the 7 `reps` ones) have no PR type. They progress through the rep ceiling. A reps PR can be added in Phase 7 if wanted.
- `planWeek` treats a target that is not a finite number as 0. It does not count a lift on the last day of the previous week when avoiding back-to-back lifts.
- PRs: nothing is flagged the first time an exercise is done. A tie is not a record. Records are per exercise id, in kg, so gym and home variants never mix.

- Phase 5: `meta.liftStartDate` is set when the first lift session starts and drives the program week. `programStartDate` stays as the stretch fallback.
- Phase 5: each session exercise stores a `plan` snapshot, and finishing judges the session by it.
- Phase 5: bands and bodyweight sets store load 0 and loadKg 0. Levels live in the plan.
- Phase 5: the working load for progression is the load of the first done working set.
- Phase 5: an exercise with done sets needs an effort rating before Finish. An exercise with no done working set is left unchanged.
- Phase 5: the picker gets empty favorite and hidden sets until Phase 8.
- Phase 5: one active session at a time. Number entry opens by tapping the value, not by long press.

- Phase 6: the plan is replanned when the Today tab opens and when its inputs change (finished sessions, targets, preferred days, week start). Finishing a session on another tab replans the next time Today is open. Nothing else reads the stored plan yet.
- Phase 6: a quick stretch session counts as a stretch day.
- Phase 6: stretch has no preferred days, so its days are spread.
- Phase 6: the backup banner measures from `lastBackupAt`, else from the onboarding date. The check-in banner measures from the last check-in, else the stretch start date. Both banners are links until Phase 7 adds the check-in flow.
- Phase 6: the lift week override allows 0 to 6 and stretch 0 to 7, while the profile default for stretch is 1 to 7.

- Phase 7a: past weeks are judged against the current default targets, since past defaults are not stored. A stored per-week override still applies to its week.
- Phase 7a: the streak counts the current week once both targets are met. An open week never breaks it. A week with both targets at 0 counts as met.
- Phase 7a: a quick stretch session counts as a stretch day on the heatmap, rings and streak.
- Phase 7a: charts take values in the display unit, so gridlines are round in lb and in kg. The stored values stay kg.
- Phase 7a: session volume sums load x reps over working and failure sets. Warm-ups do not count. Two sessions on one day merge into one point.
- Phase 7a: the e1RM line is empty for sets above 10 reps. Bodyweight exercises with no load show "no load to chart".
- Phase 7b: a check-in's re-picked bands become the new baseline from the week after the check-in week. Feedback from that week and earlier stops counting.
- Phase 7b: the band chart has one point per program week and does not mark check-ins separately. A step to the re-picked band shows the check-in.
- Phase 7b: the measurement unit defaults to the last check-in's unit, else inches for lb users and centimeters for kg users. Charts show the last check-in's unit and convert older points.
- Phase 8a: a restart keeps bodyweight targets and ladder and band levels. They are the baseline, like the load.
- Phase 8a: deleting a custom exercise leaves its logged sets. History shows the id where the name was.
- Phase 8a: a custom exercise supports load and reps schemes only. Ladders and bands need seed data.
- Phase 8a: a custom load exercise uses a true failure set, and a reps exercise uses a technical one.
- Phase 7b: demo check-in ids differ from `checkin-DATE`. Saving a real check-in on the same date replaces them.

## Open questions for the owner

- TRAINING_RULES 1: confirm the readings of "Hips", "overhead pulls", "vertical, diagonal" curls, and the two row biases.
- TRAINING_RULES 6.3: check the bodyweight ladders against the current RR wiki before Phase 4 ships.
- Bodyweight conventions in `src/config/program.ts` that the text does not state: the ceiling of 12 reps for exercises with no ladder, holds starting at 10 s in 5 s steps, and the two-miss step-back rules. Say if the RR wiki reads differently.
- Bands move up a level at each phase jump. Say if bands should stay where they are.
- App name: working name Rangework. Change in `src/config/app.ts`.

## Deferred

- GitHub repo creation and first push (owner).
- `npm audit` reports 4 moderate issues in dev dependencies. Not reviewed.
- SPEC 4 "stretch first caps holds at 30 s x 2 for muscles lifted today" is not built. Today only shows "Lift, then stretch."
- `planWeek` reads preferred days as Monday-based even with a Sunday week start. The profile stores them that way, so it is consistent, but check the Settings labels.
- Check Phase 2 screens at 360 px and 430 px, and confirm file export, import and CSV on a phone. Phase 8 does the full visual pass.
- Phase 5 saves exercise state and sets `programStartDate` on the first lift session. Phase 6 runs `planWeek` on app open and stores `weekPlans`. The picker, warm-up placement and exercises-per-session setting are wired in Phase 5.
- The "lift, then stretch" rule (30 s by 2 holds for muscles trained that day, SPEC 4) needs the lift schedule. It belongs with Phases 4 and 6.
- Phase 3 notes left open: a catch-up auto-advance starts the next step from the time of the tick, so background time is not carried over. Quick sessions are stored with `region: 0` and `quick: true`. `durationSec` includes paused time. Warm-up ids missing from the lookup are skipped in `buildSteps` but still counted in `totalSeconds` (the seed has them all).
- Phase 3 gaps: no drag handle in the editor, no saved session progress, and warm-up cannot be edited per routine. Not checked at 360 and 430 px.
- Phase 2 review nits left: radio chips have no arrow-key handling or roving tabindex, focus does not move to the step heading on Next, `preferredLiftDays` is not limited by `liftTarget`, domain files import types from `data/schemas`.
- Phase 0 and 1 review nits still open: CSV cells that start with `=`, `+`, `-` or `@` are not neutralised for spreadsheets, and the years 0 to 99 date edge case.
