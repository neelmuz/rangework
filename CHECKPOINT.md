# Checkpoint
Updated: 2026-12-11   Spec: docs/SPEC_V3.md (Phase 13), docs/PHASES.md

Owner said: auto-approve the plan, run the reviewer and fix, stop only when input is needed.

Done when (SPEC_V3):
- Muscle group and subgroup per lift: met (seed test)
- 250 to 300 lifts, face_pull, preacher_curl, 8+ gym / 4+ home per group: met (253)
- 150+ stretches with muscles: met (153, seed tests, reviewer fixes applied)
- Lift screen chips and core finisher: met (component tests)
- Start load steps 5, typeable, bar note: met (component tests)
- In-session Swap: met (component + e2e)
- Bee icon: met (13g, files and manifest unchanged)
- 6 color presets with palette test: met (presets.test.ts, axe e2e 28 of 28 across presets and themes)
- Paired stretch: met (13j, domain and component tests). Week rebalance: met (13k, queue.test.ts, paired.test.tsx)
- Injury flags: met (13l storage, 13m logic, 13n UI with component tests)
- Compaction after 12 months: met (13o, compact.test.ts equivalence tests)
- check and e2e pass, axe per preset: met (13p: check 72 files 1473 tests, e2e 50 of 50)

This session: commits 94b74d1 (13a+13d), e6bf9a3 (13b+13c), 69fa309 (13e), 5a6ec1e (reviewer fixes), 638bc1f (13f), 13g bee icon (SVG plus make-icons.mjs rasterizer), 13h color presets (+ fixes 87b5336), 13i stretch library (153, no new poses). 13j paired stretch (+ fixes a53a996), 13k week rebalance (+ fixes a0656e9), 13l storage v2 (+ fixes 9c962dd), 13m injury logic (+ fixes eb11b97), 13n injury UI. 13n fixes (5773f39), 13o compaction. Check 1469 tests pass.
- src/domain/strength/muscles.ts: 16 groups in push, pull, legs, core.
- picker.ts: `groups` option, pickFinisher (abs and obliques, no barbell compounds).
- LiftScreen.tsx: muscle chips, "Add muscles from other days", core finisher switch, Core focus.
- SessionRoute.tsx: start load step 5 lb / 2.5 kg, below-bar note, Swap per card.
- data/lift.ts: swapSessionExercise. config/program.ts: BAR_KINDS, BAR_LOADS, START_STEP.
- Last results: npm run check 66 files, 1306 tests pass. e2e session spec 6 of 6.

Decisions not in SPEC.md:
- Presets reuse settings.accent, not a profile colorPreset | the accent setting and Appearance screen already existed. Old ids map: green and teal to sage, rust to terracotta, slate to charcoal.
- Presets share surfaces and tints, and only vary accent pair and chart series | keeps the palette test small. tokens.css preset blocks are generated from presets.ts and a test compares them.
- Bar weight lives in settings (`bar`), not profile | settings already hold logging options.
- Traps are a push group | matches the owner's old shrug placement.
- 13a and 13d share a commit | the stricter coverage test needs the new lifts.
- rack_pull and reverse_pec_deck removed | risky and duplicate. Good mornings moved to hamstrings.

- New stretches have source null and reuse the 45 poses | no new drawings, and no invented citations. New ids are appended to the end of region pools at their level, so existing picks do not change.
- Custom stretches get muscles [] | the library rule applies to seeds only.

- Paired session is a virtual region 'paired', stored as region 0, quick true, paired true | it must not move the rotation or ask for feedback, and logs label it Matched to lift. Pairing uses today's lift sessions (done or active), not the plan.

- Rebalance lives in queue.ts nextUncovered, not week.ts | the day count is unchanged, only which region a stretch-only day suggests. Coverage is regions of stretches in paired sessions of the same calendar week.

- liftSummaries keep only done working and failure sets as {kind, reps, loadKg} per exercise per session | records, e1RM and charts read only those, so 13o can expand a summary back to set logs and get identical results.
- Injury id is "lift:<id>" or "stretch:<id>" | one flag per item, and the key is natural.

- A kept flagged lift shows LIFT_SCALED_NOTE and a half-load hint on the Lift screen and the session card, but the prescription load is not changed | the session plan feeds progression, so scaling it would lower the stored load.
- Injury checkbox lives in Settings > Exercises rows and the stretch library sheet | there is no separate lift detail screen.

- Compaction expands summaries into LiftSet rows inside loadLiftData (loadAllSets) | every reader (charts, PRs, last done, CSV) then sees old sets without changes. Old sets read as kg. Done at app idle, sessions over 365 days old, done sessions only. liftSummaries index gained sessionId (v2 not yet shipped).

Dead ends:
- Pushing from the Claude shell fails with no credentials | owner pushes with `! git push`
- PowerShell alias R and literal `\n` | use node scripts or the Edit tool
- Axe label-content-name-mismatch | aria-label must contain visible text

Risks: the main JS chunk is 803 kB after the catalog grew. Check the Speed check numbers at 13p. Lazy-load the seeds if they are slow.

Next step: owner runs `! git push` for Phase 14, checks the presets, the library and back twice on the phone, and names figures that look wrong.
Open questions: none.

Phase 14 (14a to 14g) is committed locally. Check 1529 tests, e2e 52 of 52.
