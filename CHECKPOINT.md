# Checkpoint
Updated: 2026-12-09T16:10:00-05:00   Spec: docs/SPEC.md (sections 9, 11, 12), docs/PHASES.md Phase 9

Done when (Phase 8): every Settings item works and every screen checked at 360 and 430 px in both themes.
- Every Settings item works: met (tests for each page)
- Screens at 360 and 430 px, both themes: met except the active lift session screen (unverified, needs a started session)
- Reviewer agent for Phase 8: run, fixes applied

This session (tree clean except this file, last commit is the Phase 8 review fixes):
- 7b review fixes and browser pass, then Phase 8a settings (7070282), 8b design pass (5b6bba4), review fixes
- New: accent and text size, Program page, program restart, Exercises page, custom strength exercises, Loading, ErrorBoundary
- docs/PROGRESS.md is current through Phase 8. Next phase there: 9
- Tests: 1167 in 57 files, 0 lint warnings, build 14 precache entries, no demo strings in dist

Decisions not in SPEC.md:
- Restart keeps loads, bodyweight targets, ladder and band levels | SPEC 9 says current loads are the baseline
- Custom exercises: load and reps schemes only | ladders and bands need seed data
- Delete of a custom exercise keeps logged sets | history is not rewritten
- Favorites and hidden apply to the exercise actually done (home version at home) | picker keys on ids

Dead ends:
- Prettier on all of src/data reformatted kick-range-1.2.json | run Prettier on named files only
- python is not installed | use node script files for multi-line edits
- Bash double-quoted node -e with backticks runs them as commands | write a .cjs file in the scratchpad
- Chrome tool output with a URL query string is blocked | return fields, not location.hash
- Window resize does not shrink the viewport | load the app in an iframe of 360 or 430 px and script it
- One long JS call over 40 s times out | run one width and theme per call

Next step: start Phase 9 (offline QA and release). Read docs/PHASES.md "Phase 9" (line 121), then plan mode. It needs Playwright, which is a new dependency, so give the one-line reason in the commit message.

Open questions:
- Phase 9 deploys the app. Hosting choice (GitHub Pages needs a public repo, otherwise Cloudflare Pages) and repo creation are the owner's to decide.
