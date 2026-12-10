# Spec v2: tracks, flexible weeks, swaps, colors

Owner requests after the Phase 9 release. This extends `docs/SPEC.md`. Where they differ, this file wins. Phases are in `docs/PHASES.md` under "Phase 10".

## Decisions from the owner

- A track that is off hides its tab but stays toggleable in Settings.
- Weekly counts for lift and stretch are set at the start of each week and change any time.
- A missed or rested day moves its session to the next free day this week. If the week has no room, the session is dropped. The weekly count stays as set.
- A swap across muscle groups affects that day only.
- The installed-app slowness did not reproduce in a browser tab or in a CPU-throttled test. It is not part of this spec. Only cheap, measured speedups on Progress are included (section 9).

## 1. Tracks on and off

- Profile gets `tracks: { lift: boolean, stretch: boolean }` and `setup: { lift: boolean, stretch: boolean }`. Both default to true so existing rows parse and existing users see no change.
- Onboarding gets a first step: "What do you want to use?" with two switches, Flexibility and Lifting, both on by default. At least one must stay on. An off track skips its own onboarding steps and is saved with `setup: false`.
- Settings gets a "Tracks" page with the same two switches. Turning on a track whose `setup` is false opens that track's setup (the same fields as onboarding) and sets `setup: true` on save.
- An off track:
  - has no tab and its routes redirect to Today
  - has no card or dots on Today, and no week target stepper
  - is not planned, and does not appear in Progress
  - keeps all logged data. Turning it on again restores everything.
- Turning off the only other track is blocked with a short message.

## 2. Combined schedule

When both tracks are on, one planner places both. Rules in order:
1. Lift days are placed first with the current rules (preferred days, no adjacent days when it can be avoided, even spread).
2. Stretch goes after lifting on the same day (warm muscles, one gym trip, more full rest days). Stretch days are taken from lift days first.
3. If the stretch target is higher than the lift days, the extra stretch days go on the other open days, spread evenly.
4. If the stretch target is lower than the lift days, the stretch days are spread evenly across the lift days.
5. Done sessions count first. Only today and later are planned.

With one track on, the current single-track planner applies.

## 3. Goals

- Goal tags have two groups of presets: Flexibility (Splits, Kicking, Desk posture, Hips, Hamstrings, Shoulders and upper back, Lower back, Recovery) and Strength (Build strength, Build muscle, Stay consistent, General fitness).
- A text field adds your own goal (up to 30 characters, up to 5 custom goals). A custom goal can be removed.
- The hint is corrected: goals are your own notes and show on Today. Only "Regions to focus on" changes the stretch order.

## 4. A schedule you can change

Each week row stores what you changed:
- `pinned`: sessions you placed on a day by hand (`{ date, track }`).
- `restDates`: days you turned into rest days (all tracks).
- `setUpAt`: when you confirmed the week.

Replanning keeps pinned days, leaves rest dates empty, then fills the remaining count on open days with the combined planner. Past days are never changed.

Actions, on Today and in the day sheet:
- **Rest today** (or any future day). The session planned there moves to the next free day, or is dropped if none is left.
- **Move here** puts a planned session on a chosen future day.
- **Plan lift here** or **Plan stretch here** adds a session to a rest day. It raises the count for the week if needed.
- **Change focus** on the day: the Lift and Stretch screens already let you pick focus or region before you start. Today links to them with one tap.
- Undo: **Restore day** removes a rest date or pin.

## 5. Day view

Tapping a day in the Today week strip opens a sheet.
- Future day: what is planned (lift focus, stretch region), with Move, Rest and Add actions.
- Today: the same, plus start buttons.
- Past day: what you did. Lift: focus, sets, volume, personal records, link to the full summary. Stretch: region, minutes. Check-ins and band changes that day. If nothing was done, "Nothing logged."

## 6. Plan your week

On the first open of a new week, Today shows a banner "Plan this week". It opens a sheet with:
- a stepper for lift sessions and a stepper for stretch sessions
- optional day chips per track to pick exact days
- Save, or "Use the suggestion" which keeps the planner's choice

Both save `setUpAt`. An "Edit week" link on Today opens the same sheet any time.

## 7. Swaps that are easy to follow

On the Lift start screen, Swap opens a sheet:
- Top: up to 3 similar exercises (same main muscle, fits the place and equipment). One line each says why ("Also chest").
- A button "Work a different muscle". It shows 6 plain groups: Chest, Shoulders, Triceps, Biceps, Back, Legs, Core (only groups with a fit). Tapping one shows up to 4 exercises, with "Show more" for the rest.
- Choosing replaces that slot for this session only.
- Hidden exercises never show. Favorites rank first.

## 8. Colors

- Lift is orange and Stretch is blue. These are the existing validated series tokens (`--series-lift`, `--series-stretch`), safe for the common color-vision types.
- Color is never the only cue. Lift uses a square marker and stretch a circle. Done is filled, planned is outlined.
- Used on: Today week strip, Today cards (accent edge and a small label), week target steppers, the day sheet, Lift and Stretch screen headers, and the charts (already).
- Both themes. Text stays in `--ink`. Colors mark shapes and edges only, so text contrast is unchanged.

## 9. Progress speed (cheap, measured)

Memoize the Progress calculations that recompute on every render. Fix the quadratic band series and the sort inside the PR loop. Add a test that the results are unchanged. No claim about the installed-app slowness.

## 10. Out of scope

New data tables, cloud sync, per-day custom exercise plans, swapping stretches into other regions, moving sessions into past days.

## Done when (whole spec)

- `npm run check` and `npm run e2e` pass.
- Each section has tests that fail without the change.
- Axe passes on Today, Settings pages, the day sheet and the swap sheet in both themes.
