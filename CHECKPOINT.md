# Checkpoint
Updated: 2026-12-10   Spec: docs/SPEC_V2.md, docs/PHASES.md (Phase 11), docs/PROGRESS.md

Phases 0 to 11 are done and committed on `main`. Phase 10 is pushed (774f881). Phase 11 is **not pushed**.

Done when (Phase 11): 
- Startup panel after 4 s and Settings > About > Startup check: met in code and tests. Loading cause: unmet, unknown.
- No sideways scroll at 320 to 430 px: met (Playwright).
- Pool: met per swap group (5+ gym, 4+ home, triceps 11 gym). Not met per single muscle (thin: traps, glute med, adductors, forearms, back extensors).
- Same weight setting, on by default: met.
- Soft look with axe clean in both themes: met by axe. Unverified by eye.
- Reviewer fixes applied: met.

Results: `npm run check` 64 files, 1265 tests pass. `npm run e2e` 14 of 14 pass.

Commits in Phase 11: c56c86a 11a and 11b, 6c71656 11d, 4336511 11c, 2db8fc3 11e, then the review fixes and docs commit.

Next step: the owner pushes with `! git push`, waits for the Actions deploy, clears site data, opens the app, and reports the Startup check numbers if loading is slow.

Dead ends:
- Pushing from the Claude shell fails with no credentials | the owner pushes with the ! prefix
- A DevTools worker marked redundant after an early visit | Clear site data, then reload online before testing offline
- Slowness on the installed phone app | not reproduced on a throttled profile, a Chrome tab, or a fresh install. Needs a remote trace from the phone
- PowerShell: the alias R is Invoke-History, and `\n` in a normal string is literal | use the Edit tool or real newlines
- Axe label-content-name-mismatch | a button's aria-label must contain its visible text
