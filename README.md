# 🏮 PASAR MALAM GRAND PRIX CUP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hana7799/makefun-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hana7799/makefun-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Outrun 11 rivals for the Lantern Crown across a 5-race championship.**

A complete kart racer set in a lantern-lit night market: 5 tracks
(Lantern Wharf, Spice Rooftops, Bamboo Canal, Benteng Bazaar, Firework
River), 12 karts on the grid, 3 laps a race, 10 market items with
comeback-weighted draws, a named shortcut on every track (5 in all),
boost pads, item-box rows, drift charging into spark and flame boosts,
hits that spin you exactly once, live 12-racer standings with gaps, a
minimap, synthesized engine/music/SFX, and a Grand Prix Cup mode:
5 races, points for every place (15/12/10/9/8/7/6/5/4/3/2/1),
standings between races, and a champion podium at the end.

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts   # then open the printed local address
```

- **WASD / arrow keys** — drive
- **Shift / Space + steer** — drift; release to fire the charged boost
- **E / click** — use the held item
- **1–5 / click** — pick a track, **C** — Single Race / Grand Prix Cup
- **Enter / click** — race, next cup race, back to menu
- **P** pause · **R** restart race · **T** reset to road · **M** mute

## Items (the further back you are, the stronger the draw)

🌶 Chili Boost · 🥥 Coconut Cannon · 🍈 Durian Drop ·
⭐ Starfruit Shield · 🚀 Ketupat Rocket · 🌧 Monsoon Squall ·
🔔 Gamelan Gong · 🍢 Satay Skewers · 🎭 Wayang Warp · 🎆 Firework Finale

## Source layout

- `game/src/tracks.js` — the 5 circuits, splines, shortcuts, item rows, pads
- `game/src/karts.js` — 12 racers, driving physics, drift/boost, one-spin hits
- `game/src/items.js` — 10 item definitions, comeback roll, projectiles/drops
- `game/src/ai.js` — rival racing lines, braking, drifting, item spite
- `game/src/render.js` — night-market world, road, props, karts, effects
- `game/src/hud.js` — lap/position/standings/item/drift/minimap, menu, cup, podium
- `game/src/audio.js` — WebAudio engine, music loop and sound effects
- `game/src/main.js` — race + cup state, input, lap/finish logic, screenshot poses
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier

MIT licensed. Original names, art and sounds; no commercial game assets.
