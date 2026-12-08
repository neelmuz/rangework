# Rangework build kit

Build kit for rebuilding Kick Range 1.2.0 as an offline PWA with a strength track.

## What is here

- `CLAUDE.md`: rules Claude Code reads every session.
- `docs/SPEC.md`: what the app does, screen by screen.
- `docs/TRAINING_RULES.md`: your program, progression math, and the sources behind each rule.
- `docs/PHASES.md`: ten small build phases, each sized for one Pro usage window.
- `docs/PROGRESS.md`: Claude Code's running log and the open questions for you.
- `seed/stretch-library.json`: the 45 stretches, sources, and band pools extracted from your APK.
- `seed/strength-exercises.json`: 61 strength exercises (your routine, home alternatives, bodyweight ladders).
- `legacy/`: the original web code from the APK, for porting.
- `.claude/settings.json`: repo-only permissions. Your user-level settings in `~/.claude` still apply.

## How to run it

1. Make an empty repo. Public if you want free GitHub Pages hosting; private works with Cloudflare Pages free tier.
2. Copy these files into the repo root and commit.
3. Answer the open questions in `docs/PROGRESS.md` (edit the file).
4. Open Claude Code in the repo and paste:
   > Read CLAUDE.md, then docs/PROGRESS.md, then the section of docs/PHASES.md for the next phase. Do that phase only. Stop at its stopping point.
5. Review, then repeat step 4 for the next phase.
