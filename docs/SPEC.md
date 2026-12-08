# Product spec

## 1. Goal

One offline phone app for two independent tracks:
- **Stretch**: guided flexibility routines, adapted by region, carried over from Kick Range.
- **Lift**: gym or home strength sessions following the owner's progression, with set logging.

Plus progress tracking for both, and deep customization. Free, no account, installable as a PWA.

## 2. Navigation

Bottom tab bar, five tabs: **Today**, **Stretch**, **Lift**, **Progress**, **Settings**. Active session screens hide the tab bar and show a session dock instead (see legacy `.session-dock`).

## 3. Onboarding (first launch, editable later in Settings)

Steps, one per screen, each skippable with a sensible default:
1. Units: lb (default) or kg. Week start day: Monday (default).
2. Goals: multi-select focus areas for stretching (any of the 7 regions, or "Even across all"). Optional goal tags: "Splits", "Kicking", "Desk posture", "General". Tags only bias region rotation and the home screen copy.
3. Flexibility baseline: port the legacy band picker (7 regions x 4 bands, hints in `seed/stretch-library.json > regions[].bandHints`).
4. Stretch schedule: target sessions per week (1 to 7, default 7) and session length (10, 15, or 20 min, default 15).
5. Lift schedule: target sessions per week (0 to 6, default 3). Optional preferred weekdays.
6. Lifting experience: "New or returning" (default) or "Lifting regularly for 6+ months". Experienced users may start at Phase 2 (see TRAINING_RULES).
7. Home equipment checklist: none, pull-up bar, dip station or sturdy chairs, resistance bands, dumbbells (adjustable or fixed; ask max weight and increment), kettlebell, bench, rings or suspension trainer, barbell and rack. Saved as an equipment profile used to build home sessions.
8. Backup reminder setting and install instructions (Android Chrome: Install app; iPhone Safari: Share, Add to Home Screen). Then request persistent storage.

## 4. Scheduling model

Two independent tracks, each with:
- A **default weekly target** (from onboarding).
- A **per-week override**. The Today and Lift/Stretch tabs show "This week: 3 lift sessions" with a stepper. Changing it re-plans the rest of the current week only.
- Optional preferred weekdays. Without them, the planner spreads remaining sessions across remaining days, avoiding back-to-back lift days when possible.

**Rotation queues, not fixed weekdays.** The next stretch region and the next lift focus come from queues:
- Lift queue: Push, Legs, Pull, repeating. A missed day never skips a focus. The next session is always the next focus in the queue. The user can override the focus at session start; the queue then continues from the chosen focus.
- Stretch queue: cycles through the 7 regions, weighted by goal regions (a goal region appears twice per 7-region cycle; cap the cycle at 9). With a target below 7, the queue simply advances more slowly. A "Quick full body" option always exists (one stretch from each of 5 regions, short holds).

**Day-level flow when both tracks land on the same day:** Today shows "Lift, then stretch" by default. If the user starts stretching first, the stretch session caps holds at 30 s x 2 for regions that today's lift trains and shows a one-line note. Rationale and sources in TRAINING_RULES section 5.

Re-planning triggers: week override change, a missed planned day (detected at app open), a session done on an unplanned day, preferred weekdays edited. Re-planning only moves future planned days within the current week. Past history never changes.

## 5. Today tab

- Date, week number of the strength program, current lift phase label (e.g. "Phase 2 · 4x8").
- Stretch card: today's region, minutes, Start. Or "Done" with a check, or "Rest day" with a "Stretch anyway" link.
- Lift card: next focus (e.g. "Legs"), Start. Or rest.
- Week strip: 7 days with dots for planned and completed stretch and lift sessions.
- Banners (max one at a time): backup reminder, flexibility check-in due, app update available.

## 6. Stretch tab

Port and improve the legacy app:
- Library: 45 legacy stretches from `seed/stretch-library.json` with cues, feel, easier option, avoid, source link, pose SVG (port `legacy/visuals.js`). Custom stretches with the same fields.
- Routine generator: legacy band logic (`legacy/adaptive.js`: `POOLS`, `generateDay`, `levelFor`, weekly feedback adjustment). Keep the rule that manual edits are preserved and a "Suggested routine" button restores generation.
- Session length setting scales hold times and the exercise count (10 min: 3 stretches; 15: 4; 20: 5 or 6). Warm-up length setting: 3 or 5 min.
- Session player: legacy deadline-based timer, wake lock, chime, manual or auto-advance (new setting), side and round labels, cues sheet, progress bar, back and skip. Add vibration on timer end where `navigator.vibrate` exists.
- Post-session feedback: Too easy, Just right, Too hard, plus pain checkbox (legacy). Feeds next week's band.
- Routine editor: reorder by drag handle, change hold time, rounds, sides; add from library; remove.

## 7. Lift tab

### 7.1 Start flow
1. "Where are you training today?" Gym or Home. Ask every time; preselect the last answer.
2. Focus: suggested next focus from the queue, with chips to pick another.
3. Exercise picks: the app proposes 4 exercises for the focus (user setting: 3 or 4). Compound first. Rotation favors exercises done least recently within the focus. For Home, only exercises whose equipment is in the home profile. The user can swap any slot from a filtered list, add, remove, or reorder.
4. Preview: each exercise with today's prescription (sets x reps, suggested load, failure set flag). Start.

### 7.2 Logging screen
- One exercise card at a time, swipe or tap to move between them.
- Set rows prefilled with prescribed reps and suggested load. Each row: load stepper (+/- one increment, long-press for keypad), reps stepper, done check.
- Tapping done starts the rest timer (dock at bottom, big digits, +30 s, skip). Timer end: chime and vibration.
- Warm-up sets suggested above the first compound in Phase 3 (see TRAINING_RULES 4.5). Not counted in volume.
- On failure-set weeks, a final row labeled "To failure" appears with reps blank. Safety rule in TRAINING_RULES 4.4.
- After the last working set: effort rating chips, Easy, Solid, Hard, Missed reps. Required to finish the exercise (one tap).
- Per-exercise notes (e.g. machine seat height) shown on the card and kept between sessions.
- Session summary: duration, total sets, volume, PRs hit, and "next time" suggestions per exercise.

### 7.3 Bodyweight at home
Bodyweight exercises use the r/bodyweightfitness Recommended Routine ladder rule instead of load phases. See TRAINING_RULES 6.

## 8. Progress tab

Three sections, segmented control at the top:
- **Consistency**: month calendar heatmap (two colors: stretch, lift; both days split diagonally), weekly target rings, streak counted in weeks where both weekly targets were met (rest days never break a streak), totals.
- **Strength**: exercise picker; line charts for estimated 1RM (Epley, from sets of 10 reps or fewer), best set load, and session volume; PR list (heaviest load, most reps at a load, best e1RM) with dates; weekly sets per muscle group bar chart with a reference line at 10 sets (TRAINING_RULES 3).
- **Flexibility**: band per region over time (from feedback), plus check-in results. A check-in is prompted every 4 weeks (setting): per region, re-pick the band, and optional measurements: sit-and-reach (in or cm), fingertip-to-floor distance, front split and side split height of hips from the floor. Charts per measurement.

## 9. Customization and personalization (Settings)

- Appearance: light, dark, system; accent color from 6 presets; text size small, default, large.
- Units, week start, increments per increment class, smallest dumbbell jump.
- Program: phase lengths, sets and reps per phase, failure set frequency (every other week, every week, off), exercises per session (3 or 4), rest defaults per phase and exercise kind, phase 2 and 3 load jump factor.
- Program restart: start a new cycle at Phase 1 with current loads as the new baseline.
- Stretch: session length, warm-up length, auto-advance, chime, default hold seconds.
- Exercises: hide, favorite (favorites get picked first), custom strength exercises (name, focus, muscles, equipment, kind, increment class), custom stretches.
- Home equipment profile.
- Data: export backup (JSON), import backup (preview, then replace or merge), import Kick Range 1.2 backup, export lift log as CSV, reset app (typed confirmation).
- About: sources list, safety notes, not-medical-advice line, version.

## 10. Data and backup

- Dexie tables (suggested): `profile`, `settings`, `stretchExercises` (custom only; built-ins come from seed), `stretchRoutines`, `stretchSessions`, `stretchFeedback`, `strengthExercises` (custom only), `exerciseState` (per exercise: current load, phase-local progress, stall count, last increase date, notes), `liftSessions`, `liftSets`, `weekPlans`, `checkIns`, `meta` (schema version, last backup date, program start date).
- Backup file: `{ app, schemaVersion, exportedAt, data: {...} }`, validated by zod on import with a clear error per bad section.
- Kick Range 1.2 importer: the legacy format is `{ version: 1, custom, routines[7], adaptive? }` (see `legacy/model.js > validate`). Map custom stretches, the 7 day routines to region routines, and adaptive levels and feedback to bands.
- Backup reminder banner when the last export is older than 14 days.

## 11. Offline and PWA

- Precache everything. After the first visit the app works in airplane mode, including reload.
- Manifest: name, short name, icons (generate simple SVG-based PNGs at 192 and 512, maskable), `display: standalone`, theme colors per theme.
- Update flow: when a new service worker is waiting, show "Update ready" with a Reload button. Never auto-reload during a session.
- Hosting: GitHub Pages requires a public repo on the free plan. For a private repo use Cloudflare Pages free tier. Set Vite `base` from an env var.

## 12. Design direction

- Calm, legible, gym-friendly. Big tabular numerals for timers, loads, and reps.
- Start from the legacy palette (ink `#20362b`, green `#315d42`, lime `#d9edab`, paper `#f5f6f0`) for the light theme. Build a true dark theme with the same hues, tested for AA contrast.
- System font stack. One type scale, 4 sizes. 8 px spacing grid. Rounded 14 to 24 px cards like legacy.
- Steppers instead of the keyboard for numbers. Bottom sheets instead of modals.
- Respect `prefers-reduced-motion`. Timers use `aria-live="polite"`.

## 13. Out of scope

Accounts, cloud sync, AI coaching, social features, nutrition, video. Do not build them.
