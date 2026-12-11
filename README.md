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

## Using the app

- Settings > Tracks turns flexibility or lifting on or off. An off track has no tab and no plan. Turn it on later and finish its setup there.
- Today shows the week. Lift is an orange square and stretch is a blue circle. Filled is done, outlined is planned.
- Tap any day to see what is planned or what you did. On today and later days you can move a session, skip it, add one, or make it a rest day. The rest of the week adapts.
- "Plan this week" sets how many sessions and which days. "Edit week" opens it again any time. Pick days or use the suggestion.
- With both tracks on, stretch goes on lift days first.
- Lift start screen: Swap shows similar exercises. "Work a different muscle" lets you trade, for example, a triceps slot for a shoulder one. A swap affects that session only.
- Lift start screen: muscle chips pick which muscles to work, and a switch adds a core finisher. Start loads move in 5 lb or 2.5 kg steps and can be typed. In a running session, Swap replaces an exercise until it has a done set.
- Settings > Appearance has six color presets in light and dark. A preset changes the page, cards, text and charts, not only the buttons.
- Lift > Exercise library lists every exercise with a picture, cues, muscles and equipment. A "How to" button on the start list, the add sheet and each session card opens the same picture. The add and swap sheets have a search box.
- In the installed app, press back once on the first screen to see "Press back again to exit". A second press within 2 seconds leaves.
- Stretch has a "Match today’s lift" region that picks stretches for the muscles you lifted. Stretch-only days then suggest regions the pairing has not covered that week.
- Tick "Injury: can’t do this" on an exercise (Settings > Exercises) or a stretch. Plans swap it out, or keep it with an easier note. Settings > Injuries lists flags with a review date. Today asks how it feels once the date passes.
- Lift sets older than a year are rolled into one summary per exercise per session when the app is idle. Records and charts do not change. An old CSV export holds working sets only, in kg.
- Settings > Goals has presets and room for goals of your own.
- "Same weight for every set" is a switch at the top of a lift session and in Settings > Units and lift logging. It is on by default. One weight box per exercise sets every set that is not done. Warm-ups keep their own weights. Turn it off to set each set alone.
- Progress > Log lists every finished lift and stretch session. Open a lift session to see its summary or delete it. Deleting your latest session for an exercise puts its next weight back.
- Settings > About > Speed check times saving on this device. Run it if the app feels slow.
- If a screen stays on "Loading", a startup panel appears after 4 seconds. Settings > About > Startup check shows the last startup timings.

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
