# Checkpoint
Updated: 2026-12-11   Spec: docs/SPEC_V2.md, docs/PHASES.md (Phase 12), docs/PROGRESS.md

Phases 0 to 12 are done and committed on `main`. Phase 11 is pushed (eca7996). Phase 12 is **not pushed**.

Why Phase 12: on the phone, startup was fast (database open 19 ms) but every change on the session screen took seconds to minutes, then Progress showed "Still loading". The code has no write loop. The cause is not proven.

Done when (Phase 12):
- Taps show at once and save in the background, one save per stepper: met in code, unit tests and e2e. Unverified on the phone.
- Session screen reads one session, not all history: met.
- Speed check in Settings > About: met in code and e2e. Numbers from the phone not seen yet.
- Progress > Log of lift and stretch sessions: met.
- Delete finished lift and stretch sessions, restore weights for the latest: met. Discard from the session screen: met.
- Same-weight switch on the session screen, settings page renamed: met.
- Slowness gone on the phone: unknown.

Results: `npm run check` 66 files, 1284 tests pass. `npm run e2e` 18 of 18 (the offline spec failed once on a first run after the build and passed on rerun).

Commits in Phase 12: 14f190c 12a and 12b, 475c557 12c to 12e, then the reviewer fixes and docs commit.

Next step: the owner pushes with `! git push`, waits for the deploy, opens a session and taps around. If it is still slow, run Settings > About > Speed check and send the lines.
Dead ends:
- Pushing from the Claude shell fails with no credentials | the owner pushes with the ! prefix
- A DevTools worker marked redundant after an early visit | Clear site data, then reload online before testing offline
- Slowness on the installed phone app | not reproduced on a throttled profile, a Chrome tab, or a fresh install. Needs a remote trace from the phone
- PowerShell: the alias R is Invoke-History, and `\n` in a normal string is literal | use the Edit tool or real newlines
- Axe label-content-name-mismatch | a button's aria-label must contain its visible text
