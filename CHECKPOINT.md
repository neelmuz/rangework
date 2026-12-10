# Checkpoint
Updated: 2026-12-10   Spec: docs/SPEC.md, docs/PHASES.md

Phases 0 to 9 are done. The app is deployed at https://neelmuz.github.io/rangework/ (GitHub Pages, public repo neelmuz/rangework, main).

Done when (Phase 9): met. Offline smoke test passes (npm run e2e, 6 of 6), PROGRESS.md lists known issues, and the deployed app installs on an Android phone and works in airplane mode. iPhone install is unchecked.

Next step: none required. Open items are in docs/PROGRESS.md under "Known issues after Phase 9" and "Deferred".

Dead ends:
- Pushing from the Claude shell fails with no credentials | the owner pushes with the ! prefix
- A DevTools worker marked redundant after an early visit | Clear site data, then reload online before testing offline