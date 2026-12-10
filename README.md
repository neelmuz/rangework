# Rangework

Flexibility and strength training that works offline. Rebuilt from Kick Range 1.2.0. All data stays on your device. There is no account and no server.

## Install on your phone

Open the app URL once while online. After that it works in airplane mode.

Android (Chrome):

1. Open the URL.
2. Open the browser menu.
3. Tap Install app, then Install.

iPhone (Safari):

1. Open the URL in Safari. Other iPhone browsers cannot install it.
2. Tap Share.
3. Tap Add to Home Screen, then Add.

When an update is ready, the app shows "Update ready" with a Reload button. It never reloads during a session.

## Back up your data

Your data lives only in this browser's storage on this device. Clearing site data or uninstalling the app deletes it.

1. Open Settings, then Data and backup.
2. Tap Export backup. Save the file somewhere outside the phone, such as cloud storage or email to yourself.
3. To restore, go to Import and choose the file under Backup file. The app shows what is inside before anything changes. Pick Merge or Replace.

Settings also has a CSV export of your lift log. The app can import Kick Range 1.2 backups.

## Develop

```
npm install
npm run dev        # local server
npm run check      # typecheck, lint, unit tests
npm run e2e        # offline smoke test and accessibility checks (builds first)
npm run build      # production build in dist/
```

The first `npm run e2e` needs Chromium: `npx playwright install chromium`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`. It runs the checks, builds with the base path set to the repo name, and publishes to GitHub Pages. In the repo, set Settings > Pages > Source to GitHub Actions.

## Project docs

- `CLAUDE.md`: rules for Claude Code sessions.
- `docs/SPEC.md`: what the app does, screen by screen.
- `docs/TRAINING_RULES.md`: the program, progression math, and sources.
- `docs/PHASES.md`: build phases.
- `docs/PROGRESS.md`: running log, decisions, and known issues.
- `legacy/`: the original web code, kept for reference.
