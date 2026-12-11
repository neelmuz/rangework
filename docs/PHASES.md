# Build phases

Paste this into Claude Code to run any phase:

> Read CLAUDE.md, then docs/PROGRESS.md, then the section of docs/PHASES.md for the next phase. Do that phase only. Stop at its stopping point.

Each phase lists what to read, what to build, and what "done" means. Every phase ends with `npm run check` passing, PROGRESS.md updated, and one commit.

---

## Phase 0: scaffold

Read: CLAUDE.md, SPEC 2, 11, 12.

Build:
- Vite React TS project in the repo root. Scripts: `dev`, `build`, `preview`, `test`, `lint`, `typecheck`, `check` (typecheck + lint + test).
- ESLint (typescript-eslint, react-hooks) and Prettier.
- `vite-plugin-pwa` with manifest, placeholder icons, precache of all assets, prompt-type update.
- `src/config/app.ts` with app name and default settings object (typed).
- Theme tokens as CSS custom properties for light and dark, legacy palette for light.
- App shell: HashRouter, five tab routes with placeholder screens, bottom tab bar, safe-area padding.
- GitHub Actions workflow that builds and deploys to GitHub Pages on push to `main`, with Vite `base` from `VITE_BASE`.

Done when: `npm run build` succeeds, `npm run preview` shows the shell, the service worker registers, and a test renders the tab bar.

## Phase 1: data layer and backup

Read: SPEC 10, CLAUDE.md code layout. Read `legacy/model.js` for the Kick Range backup format.

Build:
- Dexie database with the tables in SPEC 10 and a schema version.
- zod schemas for every table and the backup file.
- Repository functions per table (no React).
- Seed loaders for `seed/stretch-library.json` and `seed/strength-exercises.json` (bundled, read-only; custom items in Dexie).
- Backup export, import (validate, preview counts, replace or merge), Kick Range 1.2 importer, CSV export of lift sets.
- Date helper module (local `YYYY-MM-DD`, week start, week index from a start date).

Tests: round-trip export then import; invalid backup errors name the bad section; legacy fixture imports (write a fixture from `legacy/model.js > fresh()` shape); date helpers across DST and year boundaries.

Done when: tests pass. No UI beyond a temporary debug route if useful (remove before commit).

## Phase 2: onboarding and settings

Read: SPEC 3, 9.

Build:
- Onboarding flow (8 steps) writing profile, settings, equipment profile.
- Settings screens for everything in SPEC 9 except items owned by later phases (leave clearly marked stubs that Phase 8 completes).
- Units conversion helpers in `domain/` with tests.
- Persistent storage request after onboarding.

Done when: a fresh install runs onboarding once, settings edit and persist, and tests cover unit conversion and rounding to increments.

## Phase 3: stretch track

Read: SPEC 6. Port from `legacy/adaptive.js`, `legacy/app.js` (session player, timer), `legacy/visuals.js` (pose SVGs), `legacy/editor.js` (routine editor).

Build:
- `domain/stretch`: band logic, routine generation by region and session length, weekly feedback adjustment, Quick full body.
- Stretch tab: today's routine, region picker, library, routine editor, custom stretches.
- Session player with deadline timer, wake lock, chime, vibration, auto-advance setting, cues, pose art.
- Feedback screen.

Tests: port the legacy band math (`levelFor`, `generateDay` time cap) with cases for pain and each rating; session length scaling.

Done when: a full stretch session runs start to finish offline and feedback changes next week's band.

## Phase 4: strength engine (logic only)

Read: TRAINING_RULES 1 to 4, 6, 7. `seed/strength-exercises.json`.

Build in `domain/strength` and `domain/schedule`, no UI:
- Program week and phase from program start date and settings.
- Prescription per exercise: sets, reps, suggested load, failure set flag and mode, rest seconds, warm-up sets.
- Load progression: double progression, phase transition factors, Phase 3 weekly rule, stall deload, rounding to equipment.
- RR ladder rule for bodyweight, band level rule.
- Exercise picker: given focus, location, equipment profile, favorites, hidden, recency: return 3 or 4 exercises, compound first, using `homeAlternatives` at home.
- Lift queue and stretch queue, week targets with overrides, re-planning rules from SPEC 4.
- e1RM, PR detection, weekly sets per muscle.

Tests: a table-driven test for each rule in TRAINING_RULES 2 and 6.2; a simulated 10-week program for one exercise at 3 sessions a week and at 2; queue behavior after missed days and a mid-week target change.

Done when: all rules have passing tests. This phase has the most logic; if the window runs out, finish schedule in a Phase 4b.

## Phase 5: lift session UI

Read: SPEC 7.

Build:
- Start flow: Gym or Home, focus chips, proposed exercises with swap, add, remove, reorder, preview.
- Logging screen: exercise cards, set rows with steppers, done check, rest timer dock, warm-up sets, failure set row, effort rating, notes.
- Session summary with PRs and next-time suggestions.
- Resume an unfinished session after the app is closed.

Done when: a full gym session and a full home session can be logged offline and the next session's prescription reflects the ratings.

## Phase 6: Today tab and week planning UI

Read: SPEC 4, 5.

Build: Today screen, week strip, week target steppers for both tracks, re-planning on app open, banners (backup reminder, check-in due, update ready).

Done when: changing this week's lift target from 3 to 2 mid-week updates the plan, and a missed day shifts the queue rather than skipping a focus.

## Phase 7: progress tab

Read: SPEC 8, TRAINING_RULES 3, 7.

Build: SVG chart primitives (line, bar, calendar heatmap, ring), Consistency, Strength, and Flexibility sections, check-in flow and its schedule.

Done when: charts render from seeded demo data (dev-only seed command) and from real logs, and look right in light and dark themes at 360 px wide.

## Phase 8: customization and design pass

Read: SPEC 9, 12. Use the frontend-design skill if available.

Build: themes, accent presets, text size, favorites and hide, custom strength exercises, program restart, remaining settings. Then a visual pass on every screen: spacing, type scale, empty states, loading and error states, motion with reduced-motion support.

Done when: every Settings item works and every screen has been checked at 360 and 430 px in both themes.

## Phase 9: offline QA and release

Build:
- Playwright smoke test: load, go offline, reload, start and finish a stretch session, log one lift set.
- Accessibility check (axe in Playwright) on each tab.
- Lighthouse PWA and performance check locally; fix issues.
- README section: how to install on Android and iPhone, how to back up.
- Deploy.

Done when: the smoke test passes offline, the deployed URL installs on a phone, and PROGRESS.md lists any known issues.

## Phase 10: tracks, flexible weeks, swaps, colors

Spec: `docs/SPEC_V2.md`. Each sub-phase ends with `npm run check`, the reviewer agent, fixes, and one commit.

- 10a Tracks: profile `tracks` and `setup`, onboarding track step, Settings > Tracks, hidden tabs and cards, route redirects. Done when: turning a track off hides its tab, card, dots and target, and turning it on restores them.
- 10b Colors: lift orange square and stretch blue circle markers on Today, cards, steppers and headers. Done when: the week strip tells lift from stretch with color removed (shape only), in both themes.
- 10c Goals: preset groups, custom goals, corrected hint. Done when: a custom goal saves, shows and can be removed.
- 10d Schedule engine: combined planner, `pinned`, `restDates`, `setUpAt` on weekPlans, replan rules. Done when: rest day moves the session or drops it when the week is full, and stretch lands on lift days first.
- 10e Today UI: day sheet (future, today, past), rest, move, add, restore, plan-this-week sheet and banner. Done when: tapping a past day shows what was done and tapping a future day can move or rest it.
- 10f Swaps: similar list and "Work a different muscle" flow. Done when: a triceps slot can be swapped for a shoulder exercise in three taps and no screen lists every exercise.
- 10g Progress speed: memoize and fix the quadratic loops. Done when: results are unchanged by tests and the loops are linear.
- 10h Close out: e2e and axe for the new screens, README, PROGRESS, CHECKPOINT.

## Phase 11: loading diagnostics, bigger exercise pool, same weight, new look

Done when: a slow first read shows a startup panel within 4 s; Today has no sideways scroll from 320 to 430 px; every muscle group has 5+ gym and 4+ home exercises with triceps at 6+ at the gym; one weight box sets every not-done working set when the setting is on; the soft look is applied with axe clean in both themes; check and e2e pass.

## Phase 12: responsive session, session log, delete, same-weight switch

Done when: a stepper tap or done mark shows at once on the session screen and saves in the background with one save per stepper; the session screen reads one session, not all history; Settings > About has a Speed check; Progress has a Log of lift and stretch sessions; finished sessions can be deleted and the latest session's weights are restored; the same-weight switch is on the session screen; check and e2e pass.

## Phase 13: muscle focus, bigger catalogs, themes, pairing, injuries, compaction

Spec: `docs/SPEC_V3.md`. Sub-phases 13a to 13p follow its task list. Each ends with `npm run check`, the reviewer agent, fixes, and one commit.

Done when: the Done when list in `docs/SPEC_V3.md` is met; check and e2e pass.
