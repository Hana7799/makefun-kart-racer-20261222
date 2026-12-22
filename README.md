# 🏮 PASAR MALAM GRAND PRIX

![make.fun](https://img.shields.io/badge/make.fun-best--kart--racer--game--20261222--1600-ffb43a)
![repo](https://img.shields.io/badge/GitHub-Hana7799%2Fmakefun--kart--racer--20261222-12c2a0)

**Drift the lantern wharf, outrun 7 rivals, and cross the line first.**

A complete kart racer set in a lantern-lit night market: 3 tracks
(Lantern Wharf, Spice Rooftops, Bamboo Canal), 8 karts on the grid,
3 laps a race, 6 market items with comeback-weighted draws, a named
shortcut on every track, boost pads, item-box rows, drift charging into
spark and flame boosts, hits that spin you exactly once, live standings
with gaps, a minimap, synthesized engine/music/SFX, and a podium finish.

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts   # then open the printed local address
```

- **WASD / arrow keys** — drive
- **Shift / Space + steer** — drift; release to fire the charged boost
- **E / click** — use the held item
- **1 / 2 / 3** — pick a track, **Enter / click** — race
- **P** pause · **R** restart · **T** reset to road · **M** mute

## Items (the further back you are, the stronger the draw)

🌶 Chili Boost · 🥥 Coconut Cannon · 🍈 Durian Drop ·
⭐ Starfruit Shield · 🚀 Ketupat Rocket · 🌧 Monsoon Squall

## Source layout

- `game/src/tracks.js` — the 3 circuits, splines, shortcuts, item rows, pads
- `game/src/karts.js` — racers, driving physics, drift/boost, one-spin hits
- `game/src/items.js` — item definitions, comeback roll, projectiles/drops
- `game/src/ai.js` — rival racing lines, braking, drifting, item spite
- `game/src/render.js` — night-market world, road, props, karts, effects
- `game/src/hud.js` — lap/position/standings/item/drift/minimap, menu, podium
- `game/src/audio.js` — WebAudio engine, music loop and sound effects
- `game/src/main.js` — race state, input, lap/finish logic, screenshot poses
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier

MIT licensed. Original names, art and sounds; no commercial game assets.
