# 🏮 LANTERN CHAIN GRAND PRIX

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hana7799/makefun-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hana7799/makefun-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Drift the golden gates. Never break the chain.**

Eight lantern gates stand over every track, burning gold and going dark in
a rolling wave. Drift (or boost) through a **gold gate** and your Lantern
Chain grows — every link adds top speed, and at three links the **golden
shortcut** opens: wider, faster, and it carries your chain past the gates
it skips. Cross a **dark gate**, get spun, or let the chain timer fade and
the lanterns go out. Rivals build chains of their own, drift the gold
gates to feed them, and snatch your links with a kite.

A complete kart racer set in a lantern-lit night market: 6 tracks
(Lantern Wharf, Spice Rooftops, Bamboo Canal, Benteng Bazaar, Firework
River, Moonfest Harbour), 12 karts on the grid, 3 laps a race, 12 market
items with comeback-weighted draws, two named shortcuts on every track
(12 in all), 8 lantern gates a lap, boost pads, item-box rows, drift
charging into spark and flame boosts, hits that spin you exactly once,
live 12-racer standings with gaps and chain links, a minimap, synthesized
engine/music/SFX, and a Lantern Chain Cup mode: 6 races, points for every
place (15/12/10/9/8/7/6/5/4/3/2/1), standings between races, and a
champion podium at the end.

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts   # then open the printed local address
```

- **WASD / arrow keys** — drive
- **Shift / Space + steer** — drift; release to fire the charged boost.
  Drift through a gold lantern gate to grow your chain
- **E / click** — use the held item
- **1–6 / click** — pick a track, **C** — Single Race / Lantern Chain Cup
- **Enter / click** — race, next cup race, back to menu
- **P** pause · **R** restart race · **T** reset to road · **M** mute

## Items (the further back you are, the stronger the draw)

🌶 Chili Boost · 🥥 Coconut Cannon · 🍈 Durian Drop ·
⭐ Starfruit Shield · 🚀 Ketupat Rocket · 🌧 Monsoon Squall ·
🔔 Gamelan Gong · 🍢 Satay Skewers · 🎭 Wayang Warp · 🎆 Firework Finale ·
🏮 Lampion Surge (+2 chain links) · 🪁 Kite Snatch (steal item/links ahead)

## Source layout

- `game/src/tracks.js` — the 6 circuits, splines, 12 shortcuts, 8 gates/track
- `game/src/chain.js` — the Lantern Chain: gate cycle, links, breaks, speed
- `game/src/karts.js` — 12 racers, driving physics, drift/boost, one-spin hits
- `game/src/items.js` — 12 item definitions, comeback roll, projectiles/drops
- `game/src/ai.js` — rival racing lines, gold-gate drifting, item spite
- `game/src/render.js` — night-market world, gates, road, props, karts, effects
- `game/src/hud.js` — chain counter, lap/position/standings/item/drift/minimap, menu, cup, podium
- `game/src/audio.js` — WebAudio engine, music loop and sound effects
- `game/src/main.js` — race + cup state, input, lap/finish logic, screenshot poses
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier

MIT licensed. Original names, art and sounds; no commercial game assets.
