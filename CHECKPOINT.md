# Checkpoint
Updated: 2026-12-10   Spec: docs/SPEC_V2.md, docs/PHASES.md (Phase 10), docs/PROGRESS.md

Phases 0 to 10 are done and committed on `main`. Phase 10 is **not pushed**, so https://neelmuz.github.io/rangework/ still runs Phase 9.

Done when (Phase 10, from docs/SPEC_V2.md): met in code and tests.
- Tracks on or off with later setup, hidden tab for an off track: met (10a).
- Lift orange square, stretch blue circle: met (10b).
- More goals plus your own: met (10c).
- Moveable schedule, rest day, combined lift and stretch plan: met (10d, 10e).
- Tap a day for plan or history, Plan this week sheet: met (10e).
- Swap similar, then a different muscle: met (10f).
- Progress speedups: met as code and equivalence tests (10g). Not measured on the owner's phone.
- Unverified: all of it on the owner's phone and on the live site. The installed-app slowness is not reproduced and not fixed.

Results: `npm run check` 1250 tests in 63 files pass. `npm run e2e` 10 of 10 pass (offline, axe on the new sheets, week setup).

Commits since Phase 9: 106373d spec, 598478b 10a, 046ab78 10b and 10c, d8a8908 10d, a52c8b6 10e, b79bf81 10f, 8298ed0 10g, a2b22dc 10h part 1, then the docs commit.

Next step: the owner pushes and checks the phone (steps in the final message of the session, repeated in docs/PROGRESS.md "Known issues after Phase 10").

Dead ends:
- Pushing from the Claude shell fails with no credentials | the owner pushes with the ! prefix
- A DevTools worker marked redundant after an early visit | Clear site data, then reload online before testing offline
- Slowness on the installed phone app | not reproduced on a throttled profile, a Chrome tab, or a fresh install. Needs a remote trace from the phone
- PowerShell: the alias R is Invoke-History, and `\n` in a normal string is literal | use the Edit tool or real newlines
- Axe label-content-name-mismatch | a button's aria-label must contain its visible text
