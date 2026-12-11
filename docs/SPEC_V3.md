# Spec: muscle focus, bigger catalogs, themes, pairing, injuries, compaction (Phase 13)

Goal: sessions are planned by muscle group, both catalogs grow, the look can be re-colored, lift and stretch days pair up, injuries never block a session, and long-term storage stays small.

Done when:
- [ ] Every lift has a muscle group and a subgroup (push, pull, legs, core). `npm test -- seed` checks it.
- [ ] Lift catalog has 250 to 300 entries, including `face_pull` and `preacher_curl`. Every muscle group has 8+ gym and 4+ home exercises. A seed test checks this.
- [ ] Stretch library has 150+ entries. Every stretch lists the muscle groups it targets, and every muscle group has 3+ stretches. A seed test checks this.
- [ ] The Lift screen shows the subgroup's muscles as chips. Toggling chips changes the proposed exercises. A core finisher can be added. Component tests check this.
- [ ] The start load + button on a barbell squat at 0 lb gives 5 lb. The value can be typed. Below the bar weight, a note shows instead of a snap. Component tests check this.
- [ ] Each exercise in a running lift session has a Swap button. Swapping keeps the sets logged for the other exercises. An e2e spec checks this.
- [ ] The app icon is a honey bee: `public/icon.svg` and all three PNGs.
- [ ] Settings > Appearance offers 6 color presets. A unit test checks, per preset and theme, that lift and stretch colors meet contrast 3:1 against the card and stay apart under protan, deutan and tritan simulation.
- [ ] On a day with lift and stretch, the stretch routine targets the muscles of that lift, and the user can swap to the regular routine. Stretch-only days in that week favor regions the lift days did not cover. Domain tests check this.
- [ ] An exercise or stretch can be flagged as injured. Flagged items are swapped for an alternative, or else shown with scaled guidance. Flags last until cleared, and an optional review date prompts a check-in. Tests check this.
- [ ] Lift sets older than 12 months (365 days) are rolled into one summary per exercise per session. PRs, e1RM and charts give the same results before and after. Backup export and import include summaries. Tests check this.
- [ ] `npm run check` and `npm run e2e` pass. Axe is clean for every preset in both themes.

Out of scope:
- A free color picker.
- Body-area injury flags (a flag is per exercise or per stretch).
- New pose drawings beyond 10. New stretches reuse an existing pose where one is close.
- Compacting stretch sessions (they are small and have no per-set rows).
- Any server, account, sync or network call.

Decisions: decision | choice | reason
- Storage | all data stays on the phone in IndexedDB | no server by design. A backup export is the only copy elsewhere.
- Subgroups | push, pull, legs, core | the rotation stays push, legs, pull. Core is pickable and offered as a 1 to 2 move finisher.
- Muscle groups | chest, shoulders, triceps (push); back, biceps, forearms, rear delts (pull); quads, hamstrings, glutes, calves, adductors (legs); abs, obliques, lower back (core) | covers the main groups the owner named. A group is derived from `primaryMuscles[0]`.
- Muscle pick | the subgroup's muscles show as chips, and any muscle from any subgroup can be toggled | the default is one tap and an arms day is still possible.
- Lift catalog | 250 to 300, researched for coverage, text written fresh | no copied text, and the plain style holds.
- Stretch library | 150+ | the owner asked for a large pool. Pairing and injury swaps need 3+ per muscle group.
- Start load | step 5 lb or 2.5 kg, typeable, bar weight setting (45, 35, 15 lb, none; 20, 15, 10 kg, none) | lighter bars exist. A note is softer than a snap.
- In-session swap | Swap button per exercise card, reusing `SwapSheet` | machines get taken mid-session.
- Icon | honey bee, flat, two or three colors from the default preset | it matches the soft look.
- Colors | 6 muted presets: sage (default), dusty rose, slate blue, terracotta, plum, charcoal | each preset gets lift and stretch colors checked by hand and by test.
- Pairing | stretch targets the regions the lift worked, and stretch-only days fill the rest | this is a cool-down, and the week stays balanced.
- Injury | swap first, else scale | nothing is impossible.
- Injury span | until cleared, optional review date | injuries heal on their own timeline.
- Compaction | per-set rows over 12 months old become summaries | charts and PRs keep working, and size stays flat.
- Spec location | `docs/SPEC_V3.md` with Phase 13 in `docs/PHASES.md` | matches the repo's SPEC_V2 convention.

Inputs: `seed/strength-exercises.json` (125), `seed/stretch-library.json` (45, 7 regions, 4 bands), `src/domain/strength/swap.ts` (`MUSCLE_GROUPS`), `src/domain/strength/picker.ts`, `src/features/lift/SessionRoute.tsx`, `src/features/lift/SwapSheet.tsx`, `src/domain/strength/increments.ts`, `src/styles/tokens.css`, `src/data/db.ts` (Dexie version 1, 13 tables), `src/data/schemas.ts` (`SCHEMA_VERSION = 1`), `src/data/backup.ts`, `src/domain/schedule/week.ts`, `src/domain/stretch/routine.ts`.
Outputs: updated seeds and src files, `docs/PHASES.md` Phase 13, `docs/PROGRESS.md`, `README.md`, `CHECKPOINT.md`.

Tasks (each ends with `npm run check`, the reviewer agent, fixes, one commit naming the sub-phase):
1. 13a Muscle taxonomy: a `MUSCLE_GROUPS` table with a subgroup per group, `focus` enum gains `core`, core lifts move to `core`. | files: `src/domain/strength/muscles.ts` (new), `swap.ts`, `picker.ts`, `schemas.ts`, `seed/strength-exercises.json` | check: unit test that every `primaryMuscles[0]` in the seed maps to a group
2. 13b Picker by muscles: `pickExercises` takes a muscle set, covers each chosen group, and can append a core finisher of 1 to 2 moves. | files: `picker.ts`, `picker.test.ts` | check: tests for push default, arms mix, finisher
3. 13c Lift screen chips: muscle chips under the subgroup, toggle across subgroups, core finisher switch, muscles shown on cards. | files: `src/features/lift/LiftScreen.tsx`, `plan.ts` | check: `start.test.tsx` cases
4. 13d Lift catalog growth: to 250 to 300 entries with home alternatives and cues written fresh. | files: `seed/strength-exercises.json`, `src/data/seed.test.ts` | check: seed test counts per group, `face_pull` and `preacher_curl` present, all alternative ids resolve, ids unique
5. 13e Start load stepper: 5 lb or 2.5 kg step, typeable value, bar weight setting in profile, note below the bar. | files: `SessionRoute.tsx`, `increments.ts`, `schemas.ts` (profile `barWeight` optional), settings screen | check: component test that 0 then + gives 5, typing 62.5 saves
6. 13f In-session swap: a Swap button on each exercise card in a running session. It is disabled once that exercise has a done set. The swap keeps other exercises' sets. | files: `SessionRoute.tsx`, `SwapSheet.tsx` | check: component test and a step in `e2e/session.spec.ts`
7. 13g Bee icon: new `public/icon.svg`, then `npm run icons` for the PNGs. | files: `public/icon*` | check: files exist, and the manifest lists them
8. 13h Color presets: 6 presets as token sets for light and dark, a picker in Settings > Appearance, `settings.accent` (the existing accent field; old ids map to the nearest preset), a palette test. | files: `src/styles/tokens.css`, `src/styles/presets.ts` (new), settings screens | check: palette unit test (contrast and CVD distance), axe per preset in e2e
9. 13i Stretch library growth: 150+ stretches with a `muscles` field, region pools extended, poses reused, at most 10 new poses. | files: `seed/stretch-library.json`, `src/features/stretch/pose.ts`, `schemas.ts` | check: seed test, 3+ stretches per muscle group, every pose key resolves
10. 13j Paired stretch: on a lift and stretch day, build the routine from the lift's muscle groups, with a "Use regular routine" swap. | files: `src/domain/stretch/routine.ts`, `src/features/stretch/plan.ts` | check: domain tests (legs day gives hip and posterior-leg stretches)
11. 13k Week rebalance: stretch-only days in a week favor regions not covered by paired days. | files: `src/domain/schedule/queue.ts` (week.ts is unchanged), `src/features/stretch/plan.ts` | check: domain test of a week with 3 lift days
12. 13l Storage v2: Dexie version 2 adds `injuries` and `liftSummaries`, a migration, zod schemas, backup support, `SCHEMA_VERSION = 2`. | files: `db.ts`, `schemas.ts`, `migrations.ts`, `backup.ts` | check: migration test from a v1 backup fixture, backup round trip
13. 13m Injury logic: flagged items are left out of picks and routines. Each one is swapped for the nearest alternative of the same muscle, or else kept with scaled guidance (load at 50%, pain-free range, a supported variant, or the stretch's `easy` text). | files: `src/domain/injury.ts` (new), `picker.ts`, `routine.ts` | check: unit tests
14. 13n Injury UI: an "Injury: can't do this" checkbox on exercise and stretch detail, Settings > Injuries list with clear and review date, a check-in card on Today when the review date has passed. | files: features lift, stretch, settings, today | check: component tests
15. 13o Compaction: on start, when idle, roll `liftSets` over 12 months old into `liftSummaries`. PR, e1RM and chart readers use both. | files: `src/data/compact.ts` (new), progress readers, `src/data/csv.ts` and `files.ts` (export summaries too), merge import (readers dedupe a session that has both raw sets and a summary) | check: test that PRs and chart series match before and after compaction
16. 13p Close out: e2e for chips, swap and presets, axe per preset, README, PROGRESS, CHECKPOINT. | files: `e2e/`, docs | check: `npm run check`, `npm run e2e`

Risks:
- Catalog growth slows the picker or startup. The seed loads once. Keep the Speed check numbers within 20% of Phase 12.
- Muscle tags written by hand drift. Seed tests enforce the counts and that every id resolves.
- Color-blind safety by eye is unreliable. The palette test simulates CVD (Machado 2009 matrices) and asserts a minimum distance.
- The Dexie version 2 upgrade on the phone. The migration is additive only, and the backup import accepts v1 files.
