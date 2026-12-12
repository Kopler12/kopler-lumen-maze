# Lumen Keeper

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Kopler12/kopler-lumen-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Kopler12/kopler-lumen-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A complete, original maze game that plays offline in a desktop browser.
You are the lantern keeper of a sunken observatory: five flooded floors,
each a procedurally generated maze, each darker and better patrolled than
the one above.

## How to play

Open `game/index.html` in Chrome — no network, no build step, no libraries.

- **Goal:** find the brass key hidden in a dead end, then reach the glowing
  exit portal. The portal stays sealed until the key is in your hand.
- **Move:** WASD / arrow keys, or click a corridor to walk there.
- **Chart:** the minimap fills in as you explore (fog of war), so wrong
  turns are remembered and the way back is earned.
- **Tools that change your route:** throw flares (**F**) to light and chart
  a room, break cracked amber walls (**E**) to cut a corner, and sprint
  (**Shift**, stamina-limited) when a shadow warden drifts close.
- **Cost of a wrong turn:** a warden's touch adds **+10 seconds** and sends
  you back to the last lit lantern checkpoint.
- Every run is **timed and step-counted** against par, with a star rating
  per floor. **P** pauses, **M** mutes the procedural WebAudio sound,
  **R** restarts the floor.

Floors grow from 15×11 to 31×21 with more loops, more wardens and longer
key detours, so the difficulty rises for reasons you can feel.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/maze-generator.js` — seeded recursive-backtracker mazes with
  loops, cracked walls, key/exit/checkpoint placement, BFS pathfinding.
- `game/src/renderer.js` — canvas art: stone floors, mossy walls, portal,
  lantern light and darkness, fireflies. No image assets.
- `game/src/hud.js` — timer, steps, tools, stamina, the filling chart,
  title / pause / level-complete cards.
- `game/src/entities.js` — patrolling wardens, burning flares, dust motes.
- `game/src/levels.js`, `game/src/input.js`, `game/src/audio.js`,
  `game/src/rng.js` — floor definitions, keyboard/mouse, synthesized
  sound, deterministic randomness.
- `game/src/main.js` — game loop, movement tweening, rules, and the
  deterministic `?shot=cover|play|map|win&seed=N` screenshot scenes.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` via
  `vendor/makefun-game.ts` (copied from the competition kit unchanged).
- `screenshots/` — real renders of the game code in headless Chrome.

## License

MIT — see `LICENSE`.
