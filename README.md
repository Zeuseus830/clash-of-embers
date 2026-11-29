# Clash of Embers

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Zeuseus830/clash-of-embers/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Zeuseus830/clash-of-embers/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

This game is an entry in the make.fun bounty at https://make.fun/bounty/best-two-player-fighting-game-20261129-1200.

A two-player fighting game on one keyboard, drawn on a 2D canvas. Bram, a
forge smith with a heavy hammer, faces Sable, a duelist with a needle
rapier, in a best-of-three-rounds match under a 60-second clock.

## Play it

```
node serve.ts
```

then open http://localhost:8080. Pick a mode on the title screen:

- **1** — one player against the AI
- **2** — two players sharing the keyboard

| Action       | Player 1 (Bram) | Player 2 (Sable) |
| ------------ | --------------- | ---------------- |
| Move         | A / D           | Arrow keys ◀ ▶   |
| Jump         | W               | ▲                |
| Block        | S               | ▼                |
| Light attack | F               | K                |
| Heavy attack | G               | L                |
| Special      | H               | M                |

Holding **away** from your opponent also blocks. A blocked hit is stopped
except for a little chip damage, and every move has its own reach and
startup / active / recovery timing — the bright streak in the air while a
move is active is exactly as long as the move's reach, so spacing is a
skill you can read off the screen.

## The fighters

- **Bram** is slow and strong. His Forge Slam reaches 92 pixels and hits
  for 13, but it starts slowly and leaves him open; his Ember Whirl spins
  the hammer so it threatens both sides at once.
- **Sable** is fast and precise. Her Needle Flick is out in five frames,
  her Lunging Thrust carries her forward, and her Slipstream Dash covers
  ground in a blink — but each hit is lighter than Bram's.

## How it is put together

One job per file, all under `game/src/`:

- `config.js` — the tuning table: stage, physics, rounds, both fighters
  and every move's numbers.
- `combat.js` — fighter state machines, move phases, hit and block
  resolution, chip damage, knockback, particles and damage numbers.
- `ai.js` — the computer opponent: it reads distance and reach, blocks,
  anti-airs jump-ins and occasionally jumps in itself.
- `input.js` — keyboard handling for both players.
- `sound.js` — WebAudio-synthesised swings, hits, blocks and the K.O.
- `render.js` — all canvas drawing: stage, fighters, reach streaks, the
  HUD, banners, title and match-end screens.
- `shots.js` — the still scenes behind `?shot=title|fight|block|ko`,
  used to capture the screenshots in `screenshots/`.
- `main.js` — the match state machine and the fixed-step game loop.
- `random.js` — a seeded random source so AI matches replay exactly.

`main.ts` at the root is the hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's dossier library (`vendor/makefun-game.ts`, the kit's own file,
unchanged). Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

Gameplay randomness is seeded (`?seed=`), a demo of two AIs runs at
`?demo=1`, and `?speed=` multiplies the simulation rate for testing.
