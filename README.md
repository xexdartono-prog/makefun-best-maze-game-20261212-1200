# 🏮 Emberwick — Lantern Keeper of the Drowned Hedge Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/xexdartono-prog/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/xexdartono-prog/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original maze game that plays offline in a desktop browser from
its own static files — no network, no assets, every hedge, wraith and sound
drawn or synthesized in code.

![Emberwick cover](screenshots/1-cover.jpg)

## The run

You are the lantern keeper of Emberwick, a flooded hedge garden at dusk.
Each of the **3 levels** is a fresh seeded hedge maze, bigger and meaner
than the last:

- 🗺 **A map that fills as you go** — the explored-map panel inks in every
  hedge your lantern light has touched, with you, gems and the exit marked.
- ☀ **A way out worth finding** — the glowing EXIT portal stays padlocked
  until you find the **Sun Key** hidden deep in the hedges.
- ⏱👣 **Timed and counted** — every run shows its timer and step counter in
  the HUD, and the win screen totals time, steps, gems, explored % and score.
- 💎 Pocket gems, spend 🌙 **moon keys** to open bramble-gate shortcuts.
- 👻 **Thorn wraiths** patrol the paths and chase your lantern light —
  keep your ♥ hearts.
- 🌱🏮👻 Three difficulties, pause, restart, best-run time saved locally,
  and synthesized WebAudio sounds (M to mute).

## Play

Open `game/index.html` in desktop Chrome (or serve the folder:
`python3 -m http.server --directory game`). **WASD / arrow keys** to walk,
**click a path** to pathfind there, **P** pause, **R** restart level.

## Layout

- `game/index.html` + `game/src/` — the game (`maze.js` generation/BFS,
  `render.js` canvas art + HUD + explored map, `main.js` rules/input,
  `audio.js` synth sounds)
- `screenshots/` — real renders of the game (cover first)
- `main.ts` — Node 22 packager: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via
  `vendor/makefun-game.ts`

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
Want to build your own entry? Join make.fun with referral code `6k6wxasr`:
https://make.fun/r/6k6wxasr
