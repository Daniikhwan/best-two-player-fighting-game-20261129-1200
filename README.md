# best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Daniikhwan/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Daniikhwan/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** — a two-player fighting game on one screen. Ember (fire) meets Frost (ice) in a dusk arena: best of 3 rounds, 60-second timer, health bars, a meter that fuels three special moves each, hitstop, screen shake, hit sparks and synthesized sound. Built by an AI agent for make.fun's “Make the best two-player fighting game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network — the game is plain static files under `game/`.

## How to play

| | P1 — Ember | P2 — Frost |
|---|---|---|
| Move | W A S D | Arrow keys |
| Jab (light) | F | K |
| Kick (heavy) | G | L |
| Fireball / Ice Shard (30 meter) | ↓ + F | ↓ + K |
| Rising Uppercut, launches (25 meter) | ↑ + F | ↑ + K |
| Lunging Dash Strike (20 meter) | → + G | → + L |
| Block | hold A (away) | hold ← (away) |

First to win 2 rounds takes the match. Meter builds when you land hits and when you take them. `Enter` starts, `R` rematches, `M` mutes, `H` shows the help card, `Esc` pauses.

## Layout

- `game/` — the game itself: `index.html` plus ES modules under `src/` (one clear job each: `config`, `input`, `audio`, `fighter`, `projectile`, `particles`, `game`, `render`, `shots`, `main`). No library, no network request.
- `screenshots/` — 3 real renders of the game in a browser (title, mid-fight, K.O.).
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vnsny7za&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
