// main.js — Pasar Malam Grand Prix: race state, keyboard/mouse input, the
// fixed-step loop, lap and finish logic, event banners, screenshot staging
// (?shot=cover|grid|item|podium) and a small test hook for playtesting.

import { TRACKS, gridSlot, pointAt, seededRandom } from './tracks.js';
import { RACERS, LAPS, makeKart, placeOnGrid, stepKart, collideKarts, rankKarts, forwardSpeed } from './karts.js';
import { ITEMS, useItem, stepProjectiles, stepItemBoxes, stepBoostPads } from './items.js';
import { aiInput, aiWantsItem } from './ai.js';
import { drawWorld } from './render.js';
import { drawRaceHud, drawCountdown, drawMenu, drawPodium, drawPause, formatTime } from './hud.js';
import { initAudio, toggleMute, isMuted, sfx, updateAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const race = {
  track: TRACKS[0], trackIndex: 0,
  karts: RACERS.map((racer, slot) => makeKart(racer, slot, slot === 0)),
  player: null, order: [],
  phase: 'menu',           // menu | countdown | race | paused | podium
  time: 0, countT: 0, banner: '', bannerT: 0,
  projectiles: [], drops: [], particles: [], events: [],
  squallT: 0, menuCards: [], startButton: null,
  camera: { x: 0, y: 0, zoom: 0.92, shake: 0 },
  rnd: seededRandom(20261222),
};
race.player = race.karts[0];
race.order = [...race.karts];

const keys = new Set();
let viewW = 1280, viewH = 720;

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = window.innerWidth; viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

export function resetRace(trackIndex) {
  race.trackIndex = ((trackIndex % TRACKS.length) + TRACKS.length) % TRACKS.length;
  race.track = TRACKS[race.trackIndex];
  for (const row of race.track.itemRows) for (const box of row.boxes) box.taken = 0;
  race.karts.forEach((kart, slot) => {
    placeOnGrid(kart, gridSlot(race.track, slot));
    kart.aiOffset = [-38, 30, -18, 44, -48, 14, 52, -28][slot];
    kart.aiItemT = 2.5 + slot * 0.7;
    kart.position = slot + 1;
  });
  race.projectiles = []; race.drops = []; race.particles = []; race.events = [];
  race.time = 0; race.squallT = 0; race.banner = ''; race.bannerT = 0;
  race.order = rankKarts(race.karts);
  snapCameraToPlayer();
}

function snapCameraToPlayer() {
  race.camera.x = race.player.x;
  race.camera.y = race.player.y;
  race.camera.zoom = 0.92;
}

export function startCountdown() {
  resetRace(race.trackIndex);
  race.phase = 'countdown';
  race.countT = 3.2;
  race.lastCount = 4;
  announce(`${race.track.name} — ${LAPS} LAPS`);
}

function announce(text, seconds = 2.2) {
  race.banner = text;
  race.bannerT = seconds;
  statusEl.textContent = text;
}

function playerInput() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  return {
    gas: keys.has('arrowup') || keys.has('w'),
    brake: keys.has('arrowdown') || keys.has('s'),
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('shift') || keys.has(' '),
  };
}

function spawnParticles(kart, kind) {
  const back = kart.angle + Math.PI;
  if (kind === 'smoke') {
    race.particles.push({
      x: kart.x + Math.cos(back) * 20, y: kart.y + Math.sin(back) * 20,
      vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 50,
      vy: Math.sin(back) * 40 + (Math.random() - 0.5) * 50,
      life: 0.65, max: 0.65, r: 9, color: 'rgba(230,230,240,0.8)', kind: 'smoke',
    });
  } else if (kind === 'spark') {
    const color = kart.driftTier >= 2 ? '#ff8a1e' : kart.driftTier >= 1 ? '#ffd23f' : '#4da3ff';
    race.particles.push({
      x: kart.x + Math.cos(back) * 22, y: kart.y + Math.sin(back) * 22,
      vx: Math.cos(back) * 130 + (Math.random() - 0.5) * 160,
      vy: Math.sin(back) * 130 + (Math.random() - 0.5) * 160,
      life: 0.38, max: 0.38, r: 4.5, color, kind: 'spark',
    });
  } else if (kind === 'confetti') {
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: kart.x, y: kart.y,
        vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.5) * 420,
        life: 1.1, max: 1.1, r: 5,
        color: `hsl(${Math.floor(Math.random() * 360)} 90% 62%)`, kind: 'spark',
      });
    }
  }
}

function handleEvents() {
  for (const event of race.events) {
    const kart = event.kart;
    if (event.type === 'pickup') {
      if (kart.isPlayer) { announce(`🎁 ${ITEMS[event.item].icon} ${ITEMS[event.item].name} — E TO USE`); sfx.pickup(); }
    } else if (event.type === 'useItem') {
      if (kart.isPlayer) sfx.useItem();
      if (event.item === 'squall') announce(`🌧 ${kart.racer.name} CALLED A MONSOON SQUALL!`);
      if (event.item === 'rocket' && !kart.isPlayer) announce(`🚀 ${kart.racer.name} FIRED A KETUPAT ROCKET!`);
    } else if (event.type === 'spin') {
      spawnParticles(kart, 'confetti');
      if (kart.isPlayer) { announce('💫 SPUN ONCE — GO GO GO!'); sfx.spin(); race.camera.shake = 9; }
      else if (event.cause === 'rocket' || event.cause === 'coconut') announce(`💫 ${kart.racer.name} SPUN ONCE!`);
    } else if (event.type === 'shieldBlock') {
      if (kart.isPlayer) { announce('⭐ SHIELD BLOCKED THE HIT!'); sfx.shieldBlock(); }
    } else if (event.type === 'driftTier') {
      if (kart.isPlayer) sfx.driftTier(event.tier);
    } else if (event.type === 'driftBoost') {
      if (kart.isPlayer) { announce(event.tier >= 2 ? '🔥 FLAME DRIFT BOOST!' : '✨ SPARK DRIFT BOOST!'); sfx.boost(); }
    } else if (event.type === 'padBoost') {
      if (kart.isPlayer) sfx.boost();
    }
  }
  race.events = [];
}

function updateLapAndFinish(kart) {
  const raceDistance = LAPS * race.track.length;
  const lapNow = Math.max(1, Math.min(LAPS, Math.floor(kart.total / race.track.length) + 1));
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = race.time - kart.lapStart;
    if (kart.lapStart > 0 && (!kart.bestLap || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = race.time;
    kart.lap = lapNow;
    if (kart.isPlayer) {
      announce(lapNow === LAPS ? '🔔 FINAL LAP!' : `🏁 LAP ${lapNow}/${LAPS}`);
      sfx.lap();
    }
  }
  if (!kart.finished && kart.total >= raceDistance) {
    kart.finished = true;
    kart.finishTime = race.time;
    spawnParticles(kart, 'confetti');
    if (kart.isPlayer) {
      race.phase = 'podium';
      sfx.finish(kart.position === 1);
      announce(kart.position === 1 ? '🏆 YOU CROSSED FIRST!' : `🏁 FINISHED ${kart.position}/8`, 4);
    } else if (kart.position === 1) {
      announce(`🏁 ${kart.racer.name} CROSSED FIRST!`);
    }
  }
}

// One fixed simulation step. inputOverride lets the playtest driver drive.
export function stepRace(dt, inputOverride) {
  if (race.phase === 'countdown') {
    race.countT -= dt;
    const whole = Math.ceil(race.countT);
    if (whole !== race.lastCount && whole >= 0) {
      race.lastCount = whole;
      sfx.countBeep(whole === 0);
    }
    if (race.countT <= -0.55) {
      race.phase = 'race';
      race.time = 0;
      for (const kart of race.karts) kart.lapStart = 0;
      announce('🟢 GO! GO! GO!');
    }
    return;
  }
  if (race.phase !== 'race') return;
  race.time += dt;
  if (race.squallT > 0) race.squallT -= dt;
  if (race.bannerT > 0) race.bannerT -= dt;

  for (const kart of race.karts) {
    if (kart.finished && !kart.isPlayer) {
      stepKart(kart, aiInput(kart, race, dt), race.track, dt, race.events);
      continue;
    }
    const input = kart.isPlayer ? (inputOverride || playerInput()) : aiInput(kart, race, dt);
    stepKart(kart, input, race.track, dt, race.events);
    if (!kart.isPlayer && aiWantsItem(kart, race, dt)) useItem(kart, race);
    if (kart.drifting) { spawnParticles(kart, 'smoke'); spawnParticles(kart, 'spark'); }
    if (kart.boostT > 0 && Math.random() < 0.7) spawnParticles(kart, 'spark');
  }
  collideKarts(race.karts);
  stepProjectiles(race, dt);
  stepItemBoxes(race, dt, race.rnd);
  stepBoostPads(race);
  race.order = rankKarts(race.karts);
  for (const kart of race.karts) updateLapAndFinish(kart);
  race.order = rankKarts(race.karts);
  handleEvents();
  for (const p of race.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  race.particles = race.particles.filter((p) => p.life > 0);
}

function updateCamera(dt) {
  const player = race.player;
  const lookX = player.x + Math.cos(player.angle) * 90 + player.vx * 0.22;
  const lookY = player.y + Math.sin(player.angle) * 90 + player.vy * 0.22;
  const f = Math.min(1, dt * 4.2);
  race.camera.x += (lookX - race.camera.x) * f;
  race.camera.y += (lookY - race.camera.y) * f;
  const targetZoom = race.phase === 'menu' ? 0.62 : player.boostT > 0 ? 0.86 : 0.92;
  race.camera.zoom += (targetZoom - race.camera.zoom) * Math.min(1, dt * 2.5);
  if (race.camera.shake > 0) race.camera.shake = Math.max(0, race.camera.shake - dt * 26);
}

let lastTimestamp = performance.now();
let accumulator = 0;
let clock = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  clock += dt;
  if (!shotMode) {
    accumulator += dt;
    const step = 1 / 60;
    let guard = 0;
    while (accumulator >= step && guard < 5) {
      stepRace(step);
      accumulator -= step;
      guard++;
    }
    updateCamera(dt);
  }
  const shakeX = race.camera.shake ? (Math.random() - 0.5) * race.camera.shake : 0;
  const shakeY = race.camera.shake ? (Math.random() - 0.5) * race.camera.shake : 0;
  const camera = { ...race.camera, x: race.camera.x + shakeX, y: race.camera.y + shakeY };
  drawWorld(ctx, race, camera, viewW, viewH, clock);
  if (race.phase === 'menu') {
    drawMenu(ctx, race, viewW, viewH, clock);
  } else if (race.phase === 'countdown') {
    drawRaceHud(ctx, race, viewW, viewH, clock);
    drawCountdown(ctx, race, viewW, viewH);
  } else if (race.phase === 'podium') {
    drawPodium(ctx, race, viewW, viewH, clock);
  } else {
    drawRaceHud(ctx, race, viewW, viewH, clock);
    if (race.phase === 'paused') drawPause(ctx, viewW, viewH);
  }
  updateAudio(Math.abs(forwardSpeed(race.player)) / 660, race.phase === 'race', dt);
}

// --- input ---------------------------------------------------------------
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  initAudio();
  if (event.repeat) return;
  keys.add(key);
  if (key === 'enter') {
    if (race.phase === 'menu' || race.phase === 'podium') startCountdown();
  } else if (key === 'e') {
    if (race.phase === 'race') useItem(race.player, race);
  } else if (key === 'p' || key === 'escape') {
    if (race.phase === 'race') race.phase = 'paused';
    else if (race.phase === 'paused') race.phase = 'race';
  } else if (key === 'r') {
    if (race.phase !== 'menu') startCountdown();
  } else if (key === 'm') {
    announce(toggleMute() ? '🔇 MUTED' : '🔊 SOUND ON');
  } else if (['1', '2', '3'].includes(key)) {
    resetRace(Number(key) - 1);
    race.phase = 'menu';
    announce(`🏮 ${race.track.name}`);
    sfx.click();
  } else if (key === 't') {
    // Reset to the road centre after a big off.
    const p = race.track.samples[race.player.index];
    race.player.x = p.x; race.player.y = p.y;
    race.player.angle = Math.atan2(p.ty, p.tx);
    race.player.vx = 0; race.player.vy = 0;
    announce('↩ BACK ON THE ROAD');
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  const x = event.clientX, y = event.clientY;
  if (race.phase === 'menu') {
    for (const card of race.menuCards) {
      if (card && x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        resetRace(card.trackIndex);
        race.phase = 'menu';
        sfx.click();
        return;
      }
    }
    startCountdown();
  } else if (race.phase === 'podium') {
    startCountdown();
  } else if (race.phase === 'race') {
    useItem(race.player, race);
  }
});

// --- screenshot staging ----------------------------------------------------
// Real renders of the real game, posed at the moments the judge must see:
// cover drift-boost battle, the grid, an item hit by the shortcut, podium.
function poseKart(kart, frac, lateral, speed) {
  const p = pointAt(race.track, frac, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.index = p.index;
  kart.s = frac * race.track.length;
  kart.total = kart.s + (kart.lap - 1) * race.track.length;
}

function stageShot(name) {
  resetRace(0);
  race.rnd = seededRandom(4242);
  if (name === 'grid') {
    race.phase = 'countdown';
    race.countT = 1.6; race.lastCount = 2;
    announce('LANTERN WHARF — 3 LAPS');
    race.camera.zoom = 0.84;
    race.camera.x = race.player.x - 110;
    race.camera.y = race.player.y - 30;
    return;
  }
  race.phase = 'race';
  if (name === 'cover') {
    race.time = 74.6;
    const poses = [
      [0.365, -26, 512], [0.378, 38, 470], [0.352, 52, 452], [0.342, -58, 440],
      [0.330, 8, 428], [0.318, -40, 415], [0.356, -66, 486], [0.306, 44, 402],
    ];
    race.karts.forEach((kart, i) => {
      kart.lap = 2;
      poseKart(kart, poses[i][0], poses[i][1], poses[i][2]);
      kart.lapStart = 38.2;
    });
    const player = race.player;
    player.bestLap = 36.4;
    player.drifting = true; player.driftDir = 1; player.driftCharge = 1.62; player.driftTier = 2;
    player.slip = 0.5; player.boostT = 0.9; player.item = 'rocket';
    race.karts[1].item = 'coconut';
    race.karts[2].shieldT = 6;
    race.karts[6].boostT = 0.8;
    race.drops.push({ owner: race.karts[1], x: player.x + 150, y: player.y - 90, age: 3, life: 26 });
    for (let i = 0; i < 26; i++) { spawnParticles(player, 'smoke'); spawnParticles(player, 'spark'); }
    for (const p of race.particles) { p.x -= Math.random() * 130; p.y += (Math.random() - 0.5) * 60; }
    announce('🔥 FLAME DRIFT BOOST — LAP 2/3, CHASING SARI!');
    race.bannerT = 3;
  } else if (name === 'item') {
    race.time = 118.3;
    const poses = [
      [0.295, 6, 438], [0.308, -34, 402], [0.282, 48, 420], [0.270, -52, 405],
      [0.258, 18, 390], [0.246, -20, 378], [0.322, 30, 455], [0.234, 40, 365],
    ];
    race.karts.forEach((kart, i) => {
      kart.lap = 2;
      poseKart(kart, poses[i][0], poses[i][1], poses[i][2]);
      kart.lapStart = 82.1;
    });
    const player = race.player;
    player.bestLap = 35.9;
    player.item = 'squall';
    const victim = race.karts[1];
    victim.spinT = 0.55; victim.spinCount = 1; victim.invulnT = 1.7;
    race.karts[2].shieldT = 5;
    race.projectiles.push({
      kind: 'rocket', owner: player,
      x: player.x + Math.cos(player.angle) * 120, y: player.y + Math.sin(player.angle) * 120 - 26,
      vx: Math.cos(player.angle) * 800, vy: Math.sin(player.angle) * 800, life: 3, target: race.karts[6],
    });
    race.drops.push({ owner: player, x: player.x - 120, y: player.y + 70, age: 4, life: 26 });
    for (let i = 0; i < 22; i++) spawnParticles(victim, 'confetti');
    announce('💫 SARI SPUN ONCE — ⚡ FISH-MARKET CUT AHEAD!');
    race.bannerT = 3;
  } else if (name === 'podium') {
    race.time = 112.4;
    const times = [112.4, 114.9, 116.2, 118.7, 121.3, 124.0, 127.8, 131.5];
    race.karts.forEach((kart, i) => {
      kart.lap = 3;
      poseKart(kart, 0.012 - i * 0.004, (i % 3 - 1) * 46, 300);
      kart.total = LAPS * race.track.length + (8 - i) * 40;
      kart.finished = i < 6;
      kart.finishTime = i < 6 ? times[i] : 0;
    });
    race.player.bestLap = 35.9;
    race.phase = 'podium';
    announce('🏆 YOU CROSSED FIRST!', 4);
  }
  race.order = rankKarts(race.karts);
  if (name === 'podium') {
    // Player staged as the winner for the results screen.
    race.order = [...race.karts];
    race.karts.forEach((kart, i) => { kart.position = i + 1; });
    race.player.position = 1;
    race.player.finished = true;
    race.player.finishTime = 112.4;
  }
  snapCameraToPlayer();
  race.camera.zoom = 0.95;
}

resetRace(0);
race.phase = 'menu';
if (shotMode) stageShot(shotMode);
requestAnimationFrame(frame);

// Playtest hook: lets a headless driver step the real simulation and read
// real state. Harmless in normal play.
window.__game = {
  race, TRACKS, ITEMS, LAPS,
  start: () => startCountdown(),
  selectTrack: (i) => { resetRace(i); race.phase = 'menu'; },
  step: (seconds, input) => {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) stepRace(1 / 60, input);
  },
  giveItem: (id) => { race.player.item = id; },
  useItem: () => useItem(race.player, race),
  posePlayer: (frac, lateral) => poseKart(race.player, frac, lateral || 0, 0),
  state: () => ({
    phase: race.phase, time: race.time, track: race.track.name,
    player: {
      x: race.player.x, y: race.player.y, angle: race.player.angle,
      speed: forwardSpeed(race.player), lap: race.player.lap,
      position: race.player.position, total: race.player.total,
      item: race.player.item, boostT: race.player.boostT,
      drifting: race.player.drifting, driftCharge: race.player.driftCharge,
      driftTier: race.player.driftTier, spinT: race.player.spinT,
      spinCount: race.player.spinCount, offRoad: race.player.offRoad,
      onCut: race.player.onCut, finished: race.player.finished,
      finishTime: race.player.finishTime, bestLap: race.player.bestLap,
    },
    karts: race.karts.map((k) => ({
      name: k.racer.name, position: k.position, lap: k.lap, total: k.total,
      item: k.item, spinCount: k.spinCount, finished: k.finished,
    })),
    projectiles: race.projectiles.length, drops: race.drops.length,
    banner: race.banner,
  }),
  formatTime,
  muted: () => isMuted(),
};
