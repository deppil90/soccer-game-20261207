# Harbour Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/deppil90/soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/deppil90/soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original five-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600): **Coral Tide** vs **Ember Rovers** on the harbour green. Two 45-minute halves, passing, shooting, sprinting with stamina, a pressing defence, goalkeepers, a reacting crowd and a full-time result.

## Play

Serve `game/` with any static server and open it in a desktop browser — no network requests, no build step:

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrow keys** — move the highlighted player
- **Space** — pass to a teammate
- **X** — shoot at goal
- **Shift** — sprint (drains stamina)
- **Click the pitch** — pass toward that spot
- **Enter** — kick off / play again · **P** — pause · **M** — mute

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`, no libraries)
- `screenshots/` — 4 screenshots taken from the game's own code (`?shot=` scenes in `shots.json`)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny local static server

## Build the entry output

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
