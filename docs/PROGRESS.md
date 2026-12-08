# Progress

Next phase: **1**

## Completed phases

### Phase 0: scaffold

- Kit unpacked into the repo root. Git repo started on `main`. No remote. Repo-local git identity is set to the owner.
- Vite, React 19, TypeScript strict, React Router `HashRouter`.
- Scripts: `dev`, `build`, `preview`, `test`, `lint`, `typecheck`, `check`, `icons`.
- ESLint flat config with typescript-eslint and react-hooks. Prettier config.
- `vite-plugin-pwa` with `registerType: 'prompt'`, precache of all built assets, manifest, 3 placeholder icons.
- `src/config/app.ts` holds the app name and typed default settings.
- `src/styles/tokens.css` holds light and dark tokens. `src/styles/global.css` holds the reset and reduced-motion rule.
- Shell: five tab routes with placeholder screens, bottom tab bar with safe-area padding, "Update ready" banner.
- `.github/workflows/deploy.yml` builds and deploys to GitHub Pages on push to `main`, with `VITE_BASE` set from the repo name.
- Results: `npm run check` has 3 tests passing and 0 lint warnings. `npm run build` precaches 14 entries. In Chrome on `vite preview`, the shell rendered and the service worker was `activated`.

## Decisions

- Placeholder icons are drawn by `scripts/make-icons.mjs` with Node `zlib`. No image dependency. Phase 8 replaces them.
- Dexie, zod and Playwright are not installed yet. Phases 1 and 9 add them.
- `vite.config.ts` repeats the app name and theme colors from `src/config/app.ts` and `tokens.css`. The config file cannot import app code.
- Dark theme values were picked by eye for the same hues. A measured AA contrast check is not done yet. Phase 8 does it.
- GitHub Pages on the free plan needs a public repo (SPEC 11). Use Cloudflare Pages for a private repo.
- Dependency reasons: react, react-dom, react-router-dom (app and HashRouter); vite, @vitejs/plugin-react, vite-plugin-pwa (build and PWA); vitest, jsdom, @testing-library/react, @testing-library/jest-dom (tests); eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, eslint-config-prettier, prettier (lint and format); typescript, @types/node, @types/react, @types/react-dom (types).

## Open questions for the owner

- TRAINING_RULES 1: confirm the readings of "Hips", "overhead pulls", "vertical, diagonal" curls, and the two row biases.
- TRAINING_RULES 6.3: check the bodyweight ladders against the current RR wiki before Phase 4 ships.
- App name: working name Rangework. Change in `src/config/app.ts`.

## Deferred

- GitHub repo creation and first push (owner).
- `npm audit` reports 4 moderate issues in dev dependencies. Not reviewed.
