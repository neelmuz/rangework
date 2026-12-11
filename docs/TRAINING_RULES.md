# Training rules

Every rule below is either the owner's program, a recommendation from a cited source, or an app convention. App conventions are labeled as such and must be editable in Settings. Do not present conventions as research findings in UI copy.

## 1. The owner's program (source of truth for the lift track)

Splits (focus days) and exercises. All exist in `seed/strength-exercises.json` with `fromOwnerRoutine: true`.

| Focus | Exercises |
|---|---|
| Push (chest, triceps, shoulders) | Chest press, Overhead shoulder press, Triceps pushdown, Overhead triceps extension, Shrugs, Lateral raises, Dips |
| Legs | Squat, Leg press, Leg extension, Hamstring curl, Deadlift, Calf raise, Hip abduction, Hip adduction |
| Pull (back, biceps) | Row (lat bias), Row (upper back bias), Lat pulldown, Reverse crunch, Biceps curl, Cross-body curl, Wrist curl |

Interpretations to confirm with the owner (listed in PROGRESS.md as open questions):
- "Hips" is read as the hip abduction and adduction machines.
- "Pushdowns/overhead pulls" is read as cable pushdown and overhead cable triceps extension.
- "Biceps curls: vertical, diagonal" is read as a standard supinated curl and a cross-body hammer curl.
- "Rows: lat bias" is elbows close, pulling toward the hip. "UB bias" is elbows wide, pulling toward the lower chest.

Session rule: pick 3 to 4 exercises from the day's focus.

Phases (defaults; editable):

| Phase | Weeks | Sets x reps | Load guidance |
|---|---|---|---|
| 1 | 1 to 2 | 5 x 10 | "Decently easy": about 3 to 4 reps left in the tank on the last set |
| 2 | 3 to 5 | 4 x 8 | Heavier than Phase 1 |
| 3 | 6 onward | 5 x 5 | Heavier again, add a little load each week |

Failure set: every other program week (weeks 2, 4, 6...), add one final set taken to failure. Setting: every other week (default), every week, off.

Program week 1 starts on the date of the first logged lift session, aligned to the week start day.

## 2. Load progression (app conventions, editable)

These rules turn the owner's plan into numbers. They are common coaching conventions, not findings from the sources in section 8.

**Increment classes** (defaults):
- `lower_compound` (squat, deadlift, leg press): 10 lb / 5 kg.
- `upper_compound` (chest press, overhead press, rows, pulldown, dips with load): 5 lb / 2.5 kg.
- `isolation` (everything else): 5 lb / 2.5 kg, or the smallest dumbbell or stack jump the user set.

**Starting load (Phase 1, first session of an exercise):** the user enters a load they judge as easy for 10. No formula. After the session the effort rating sets the next load.

**Phases 1 and 2, double progression per session:**
- All sets hit target reps, rated Easy: next session +2 increments.
- All sets hit target reps, rated Solid: +1 increment.
- All sets hit target reps, rated Hard: hold.
- Missed reps: hold. Missed reps in 2 consecutive sessions: drop 10%, round to increment.

**Phase transitions:**
- Phase 1 to 2: first load = last Phase 1 working load x 1.10, rounded up to an increment (factor editable).
- Phase 2 to 3: first load = last Phase 2 working load x 1.10, rounded up.
- If an exercise was not done during a phase, carry its last known load and apply the factor once.

**Phase 3, weekly linear progression (owner's rule):**
- At most one increase per exercise per calendar week.
- Increase by 1 increment when the most recent session completed all 5 x 5 and was not rated Hard.
- Stall: 2 consecutive sessions with missed reps on the same load: drop 10%, round, and continue.
- When the user changes the week target, these rules still run per exercise, so fewer sessions just means fewer chances to progress.

**Rounding:** round to the nearest achievable load for the equipment (increment class, dumbbell step from home profile).

## 3. Volume and frequency (shown as information, never enforced)

- The 2026 ACSM position stand gives a primary recommendation of progressive resistance training at least twice a week, with high effort, for all major muscle groups. It reports a dose-response for hypertrophy at 10 or more sets per muscle group per week. [ACSM 2026]
- Schoenfeld's expert summary treats about 10 sets per muscle per week as a general minimum for hypertrophy. [Schoenfeld, NSCA]
- App behavior: Progress shows weekly hard sets per muscle group with a reference line at 10. With a Push, Legs, Pull rotation at 3 sessions a week, each muscle is trained about once a week. The app shows that fact; it does not nag.

Counting rule: a working set counts 1 for each primary muscle of the exercise. Warm-up sets count 0.

## 4. Session structure

4.1 **Order**: compound before isolation. ACSM 2009 recommends multi-joint before single-joint and large before small muscle groups; the 2026 update found strength gains were larger for the exercise done first in a session. [ACSM 2009, ACSM 2026]

4.2 **Rest defaults** (editable):
- Phases 1 and 2: 90 s.
- Phase 3: 3 min for compounds, 90 s for isolation.
- Basis: ACSM 2009 suggested 1 to 2 min for moderate loads and 3 to 5 min for heavy loads. The 2026 update found rest length did not change strength outcomes, so these are comfort defaults.

4.3 **Effort**: the 2026 ACSM review found training to failure did not consistently change outcomes, and Refalo 2022 found only a trivial hypertrophy edge for set failure over non-failure. The owner's every-other-week failure set is kept as an owner choice and can be turned off.

4.4 **Failure set safety (app convention)**: true failure only on machines, cables, and isolation exercises. On free-weight squat, deadlift, and overhead press, the final set is labeled "Max reps with good form: stop with 1 rep left" instead. The seed field `failureSetMode` is `"true"` or `"technical"` per exercise.

4.5 **Warm-up sets (app convention)**: in Phase 3, the first compound shows ramp-up sets: empty bar or lightest load x 8, about 50% x 5, about 70% x 3, about 85% x 1. Skip any step below the bar or lightest load.

## 5. Stretching rules

- Frequency: at least 2 to 3 days a week; daily is most effective. [ACSM 2021]
- Intensity: to the point of tightness or slight discomfort, not pain. [ACSM 2021]
- Time: 10 to 30 s holds for most adults; 30 to 60 s may help older adults. [ACSM 2021]
- Legacy defaults (30 s x 2 rounds per side) fit these and stay.
- Stretching and lifting on the same day: short static stretching (60 s or less per muscle group) inside a full warm-up has a trivial effect on strength and power, while longer holds cause practically relevant drops. [Behm 2016, Kay and Blazevich 2012, Chaabene 2019]
  - App rule: default order is lift, then stretch. If the user stretches first, cap holds for muscles trained that day at 30 s x 2.
- Keep the legacy safety notes: no bouncing, stop for pain, pinching, tingling, or dizziness; see a physiotherapist for injuries or persistent pain.

## 6. Home sessions

6.1 **Dumbbell, band, and kettlebell exercises** follow the same phases and load rules as the gym (sections 1 and 2), with increments from the home equipment profile. Bands use levels (light, medium, heavy, extra heavy) as "load".

6.2 **Bodyweight exercises** follow the r/bodyweightfitness Recommended Routine (RR) rule:
- Pick the ladder level you can do for 3 x 5 with good form.
- Add 1 rep per set each session until 3 x 8, then move up one level and restart at 3 x 5.
- Holds: build to 30 s on all 3 sets before moving up.
- Rest about 90 s between sets.
- The owner's phase scheme does not apply to ladder exercises; their sets and reps come from this rule. On failure-set weeks, the last set is max reps with good form.
- Source: RR wiki, 3 sessions a week, full-body, at least one rest day between.

6.3 **Ladders** (in `seed/strength-exercises.json > ladders`). These follow the RR as commonly documented. Before Phase 4 ships, the owner should check them against the current RR wiki page.

6.4 **Home mapping**: each gym exercise has `homeAlternatives` in the seed, in preference order. When building a home session, pick the first alternative whose equipment is in the profile. If none fits, drop the slot and pick another exercise in the same focus.

## 7. Estimated 1RM and PRs

- e1RM (Epley): `load x (1 + reps / 30)`, only for sets with 1 to 10 reps and load > 0. For reps = 1, e1RM = load.
- PR types per exercise: heaviest completed set, most reps at a given load, best e1RM. Bodyweight ladders: highest level reached and most reps at that level.
- Never compare loads across different exercises or across gym and home variants.

## 8. Sources

- [ACSM 2026] ACSM position stand, Resistance training prescription for muscle function, hypertrophy, and physical performance in healthy adults: an overview of reviews. https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823
- [ACSM 2009] ACSM position stand, Progression models in resistance training for healthy adults. Med Sci Sports Exerc 2009;41(3):687-708. https://pubmed.ncbi.nlm.nih.gov/19204579/
- [ACSM 2021] ACSM stretching and flexibility guidelines update. https://www.acsm.org/blog-detail/acsm-certified-blog/2021/03/18/stretching-and-flexibility-guidelines-update
- [Behm 2016] Behm et al., Applied Physiology, Nutrition, and Metabolism, endorsed by CSEP. https://www.mun.ca/hkr/news-articles/getting-the-most-from-your-stretching-routine.php
- [Kay and Blazevich 2012] Effect of acute static stretch on maximal muscle performance: a systematic review. Med Sci Sports Exerc 2012;44(1):154-64. https://pubmed.ncbi.nlm.nih.gov/21659901/
- [Chaabene 2019] Acute effects of static stretching on muscle strength and power. Front Physiol 2019;10:1468. https://www.frontiersin.org/articles/10.3389/fphys.2019.01468/full
- [Refalo 2022] Influence of resistance training proximity-to-failure on skeletal muscle hypertrophy. Sports Med 2023;53(3):649-665. https://pubmed.ncbi.nlm.nih.gov/36334240/
- [Grgic 2022] Effects of resistance training performed to repetition failure or non-failure. J Sport Health Sci 2022;11(2):202-211. https://pmc.ncbi.nlm.nih.gov/articles/PMC9068575
- [Schoenfeld, NSCA] Training for muscle hypertrophy: a summary of expert consensus. https://www.nsca.com/globalassets/events/pdf/nat22/schoenfeld-brad.pdf
- [RR] r/bodyweightfitness Recommended Routine. https://www.reddit.com/r/bodyweightfitness/wiki/kb/recommended_routine/
- Stretch technique sources: the 21 links in `seed/stretch-library.json > sources` (Mayo Clinic, AAOS, ACE, NHS, UW Orthopaedics, GMB, HSS).

## 8. Exercise catalog sources (Phase 11)

The first 61 entries in `seed/strength-exercises.json` are the owner's starter catalog. Phase 11 added 64 more so each muscle group has real swap choices. Which exercises exist and which muscle each one trains follow these sources. Cues are written for this app.

- ExRx.net exercise directory: https://exrx.net/Lists/ExList/ArmWt and the other body-part lists.
- ACE Exercise Library: https://www.acefitness.org/resources/everyone/exercise-library/
- ACE triceps study, for triceps choices (triangle push-up, kickback and dip activated the triceps most; it is a small study of 15 women, so it is a guide, not proof): https://www.acefitness.org/certifiednewsarticle/3008/ace-study-identifies-best-triceps-exercises/

Rules used for new entries:
- Machine, cable and barbell exercises are `gym` and list home alternatives. Dumbbell, bodyweight and bar-only exercises are `both`, so they need no separate home copy. Band exercises are `home`.
- Free-weight barbell lifts that can trap you (bench press, overhead press, Romanian deadlift, hip thrust, skull crusher) use `technical`: stop with one rep left.
- Bench dips can load the front of the shoulder. ACE flags this. The cue tells the user to stop if the shoulder hurts.
- Assisted pull-ups are left out. More assistance is easier, which would reverse the load progression.
- Coverage is checked in `src/data/seed.test.ts`: every swap group has at least 5 gym and 4 home exercises, and triceps has at least 6 at the gym.
