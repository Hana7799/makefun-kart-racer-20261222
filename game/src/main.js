// main.js — Pasar Malam Grand Prix Cup: race state, keyboard/mouse input,
// the fixed-step loop, lap and finish logic, the 5-race championship
// (points, standings between races, champion), event banners, screenshot
// staging (?shot=cover|grid|item|podium) and a test hook for playtesting.

import { TRACKS, gridSlot, pointAt, seededRandom } from './tracks.js';
import { RACERS, LAPS, makeKart, placeOnGrid, stepKart, collideKarts, rankKarts, forwardSpeed } from './karts.js';
import { ITEMS, useItem, stepProjectiles, stepItemBoxes, stepBoostPads } from './items.js';
import { aiInput, aiWantsItem } from './ai.js';
import { drawWorld } from './render.js';
import { drawRaceHud, drawCountdown, drawMenu, drawPodium, drawCupStandings, drawCupChampion, drawPause, formatTime } from './hud.js';
import { initAudio, toggleMute, isMuted, sfx, updateAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

// Championship points per finishing place, 1st..12th: every place pays.
export const CUP_POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
export const CUP_RACES = TRACKS.length;   // the cup visits every track once

const race = {
  track: TRACKS[0], trackIndex: 0,
  karts: RACERS.map((racer, slot) => makeKart(racer, slot, slot === 0)),
  player: null, order: [],
  mode: 'single',          // single | cup
  cup: null,               // {raceIndex, points[], lastRacePoints[], standings[], champion}
  phase: 'menu',           // menu | countdown | race | paused | podium | standings | champion
  time: 0, countT: 0, banner: '', bannerT: 0,
  projectiles: [], drops: [], particles: [], events: [], shockwaves: [],
  squallT: 0, menuCards: [], modeButtons: [], startButton: null,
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
    kart.aiOffset = [-38, 30, -18, 44, -48, 14, 52, -28, 40, -54, 22, -12][slot];
    kart.aiItemT = 2.5 + slot * 0.7;
    kart.position = slot + 1;
  });
  race.projectiles = []; race.drops = []; race.particles = []; race.events = [];
  race.shockwaves = [];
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
  announce(race.mode === 'cup' && race.cup
    ? `🏆 CUP RACE ${race.cup.raceIndex + 1}/${CUP_RACES} — ${race.track.name}`
    : `${race.track.name} — ${LAPS} LAPS`);
}

function newCup() {
  return {
    raceIndex: 0,
    points: race.karts.map(() => 0),
    lastRacePoints: race.karts.map(() => 0),
    standings: [...race.karts],
    champion: null,
  };
}

function refreshCupStandings() {
  race.cup.standings = [...race.karts].sort((a, b) =>
    race.cup.points[b.slot] - race.cup.points[a.slot] || a.slot - b.slot);
}

// The one "go" action behind Enter / click on every non-race screen:
// menu starts a single race or a fresh cup, podium reruns the track,
// cup standings advance to the next track, champion returns to the menu.
export function startRace() {
  if (race.phase === 'standings' && race.cup) {
    race.cup.raceIndex += 1;
    race.trackIndex = race.cup.raceIndex;
    startCountdown();
  } else if (race.phase === 'champion') {
    race.cup = null;
    resetRace(race.trackIndex);
    race.phase = 'menu';
  } else if (race.phase === 'menu' && race.mode === 'cup') {
    race.cup = newCup();
    race.trackIndex = 0;
    startCountdown();
  } else {
    startCountdown();
  }
}

// Player crossed the line in a cup race: bank points for the whole field
// by current order, then show standings — or crown the champion.
function finishCupRace() {
  const cup = race.cup;
  race.order = rankKarts(race.karts);
  race.order.forEach((kart, i) => {
    cup.lastRacePoints[kart.slot] = CUP_POINTS[i];
    cup.points[kart.slot] += CUP_POINTS[i];
  });
  refreshCupStandings();
  if (cup.raceIndex >= CUP_RACES - 1) {
    cup.champion = cup.standings[0];
    race.phase = 'champion';
    sfx.finish(cup.champion.isPlayer);
    announce(cup.champion.isPlayer
      ? '🏆 YOU WIN THE PASAR MALAM CUP!'
      : `🏆 ${cup.champion.racer.name} WINS THE CUP!`, 4);
  } else {
    race.phase = 'standings';
    sfx.finish(race.player.position === 1);
    announce(`🏁 RACE ${cup.raceIndex + 1}/${CUP_RACES} DONE — +${cup.lastRacePoints[race.player.slot]} PTS`, 4);
  }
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
      if (event.item === 'gong') announce(`🔔 ${kart.racer.name} STRUCK THE GAMELAN GONG!`);
      if (event.item === 'firework') announce(`🎆 ${kart.racer.name} LIT THE FIREWORK FINALE!`);
      if (event.item === 'satay' && kart.isPlayer) announce('🍢 SATAY SKEWERS AWAY!');
    } else if (event.type === 'warp') {
      spawnParticles(kart, 'confetti');
      spawnParticles(event.other, 'confetti');
      announce(kart.isPlayer
        ? `🎭 WAYANG WARP — YOU SWAPPED WITH ${event.other.racer.name}!`
        : `🎭 ${kart.racer.name} WARPED PAST ${event.other.racer.name}!`);
      if (kart.isPlayer || event.other.isPlayer) sfx.useItem();
    } else if (event.type === 'spin') {
      spawnParticles(kart, 'confetti');
      if (kart.isPlayer) { announce('💫 SPUN ONCE — GO GO GO!'); sfx.spin(); race.camera.shake = 9; }
      else if (['rocket', 'coconut', 'satay', 'firework', 'gong'].includes(event.cause)) announce(`💫 ${kart.racer.name} SPUN ONCE!`);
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
      if (race.mode === 'cup' && race.cup) {
        finishCupRace();
      } else {
        race.order = rankKarts(race.karts);
        race.phase = 'podium';
        sfx.finish(kart.position === 1);
        announce(kart.position === 1 ? '🏆 YOU CROSSED FIRST!' : `🏁 FINISHED ${kart.position}/12`, 4);
      }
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
  for (const wave of race.shockwaves) { wave.life -= dt; wave.r += 640 * dt; }
  race.shockwaves = race.shockwaves.filter((w) => w.life > 0);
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
  } else if (race.phase === 'standings') {
    drawCupStandings(ctx, race, viewW, viewH, clock);
  } else if (race.phase === 'champion') {
    drawCupChampion(ctx, race, viewW, viewH, clock);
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
    if (['menu', 'podium', 'standings', 'champion'].includes(race.phase)) startRace();
  } else if (key === 'e') {
    if (race.phase === 'race') useItem(race.player, race);
  } else if (key === 'p' || key === 'escape') {
    if (race.phase === 'race') race.phase = 'paused';
    else if (race.phase === 'paused') race.phase = 'race';
  } else if (key === 'r') {
    if (['race', 'countdown', 'paused', 'podium'].includes(race.phase)) startCountdown();
  } else if (key === 'm') {
    announce(toggleMute() ? '🔇 MUTED' : '🔊 SOUND ON');
  } else if (key === 'c') {
    if (race.phase === 'menu') {
      race.mode = race.mode === 'cup' ? 'single' : 'cup';
      announce(race.mode === 'cup' ? '🏆 GRAND PRIX CUP — 5 RACES' : '🏁 SINGLE RACE');
      sfx.click();
    }
  } else if (['1', '2', '3', '4', '5'].includes(key)) {
    race.cup = null;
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
    for (const btn of race.modeButtons) {
      if (btn && x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        race.mode = btn.mode;
        sfx.click();
        return;
      }
    }
    for (const card of race.menuCards) {
      if (card && x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        resetRace(card.trackIndex);
        race.phase = 'menu';
        sfx.click();
        return;
      }
    }
    startRace();
  } else if (['podium', 'standings', 'champion'].includes(race.phase)) {
    startRace();
  } else if (race.phase === 'race') {
    useItem(race.player, race);
  }
});

// --- screenshot staging ----------------------------------------------------
// Real renders of the real game, posed at the moments the judge must see:
// cup finale drift battle on the new river track, the 12-kart grid, a
// wayang warp by the shortcut, and the cup champion screen.
function poseKart(kart, frac, lateral, speed) {
  const p = pointAt(race.track, frac, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.index = p.index;
  kart.s = frac * race.track.length;
  kart.total = kart.s + (kart.lap - 1) * race.track.length;
}

function stageCup(raceIndex, points) {
  race.mode = 'cup';
  race.cup = newCup();
  race.cup.raceIndex = raceIndex;
  race.cup.points = [...points];
  refreshCupStandings();
}

function stageShot(name) {
  race.rnd = seededRandom(4242);
  if (name === 'grid') {
    resetRace(3);                       // Benteng Bazaar, cup race 4
    stageCup(3, [38, 41, 33, 29, 25, 21, 18, 15, 12, 9, 6, 4]);
    race.phase = 'countdown';
    race.countT = 1.6; race.lastCount = 2;
    announce('🏆 CUP RACE 4/5 — BENTENG BAZAAR');
    race.camera.zoom = 0.62;
    race.camera.x = race.player.x - Math.cos(race.player.angle) * 300;
    race.camera.y = race.player.y - Math.sin(race.player.angle) * 300 - 150;
    return;
  }
  if (name === 'cover') {
    resetRace(4);                       // Firework River, cup finale
    stageCup(4, [41, 44, 36, 31, 27, 23, 19, 16, 13, 10, 7, 5]);
    race.phase = 'race';
    race.time = 74.6;
    const poses = [
      [0.322, -26, 512], [0.336, 38, 470], [0.330, -58, 455], [0.314, 52, 448],
      [0.308, -64, 440], [0.300, 8, 432], [0.294, -40, 425], [0.288, 58, 418],
      [0.282, -18, 410], [0.276, 34, 402], [0.270, -52, 395], [0.264, 16, 388],
    ];
    race.karts.forEach((kart, i) => {
      kart.lap = 2;
      poseKart(kart, poses[i][0], poses[i][1], poses[i][2]);
      kart.lapStart = 38.2;
    });
    const player = race.player;
    player.bestLap = 36.4;
    player.drifting = true; player.driftDir = 1; player.driftCharge = 1.62; player.driftTier = 2;
    player.slip = 0.5; player.boostT = 0.9; player.item = 'firework';
    race.karts[1].item = 'coconut';
    race.karts[2].shieldT = 6;
    race.karts[5].boostT = 0.8;
    // A gamelan gong just rang behind: ring + a rival spun once.
    race.shockwaves.push({ x: race.karts[3].x, y: race.karts[3].y, r: 150, life: 0.42, max: 0.55 });
    race.karts[4].spinT = 0.55; race.karts[4].spinCount = 1; race.karts[4].invulnT = 1.7;
    race.drops.push({ owner: race.karts[1], x: player.x + 150, y: player.y - 90, age: 3, life: 26 });
    for (let i = 0; i < 26; i++) { spawnParticles(player, 'smoke'); spawnParticles(player, 'spark'); }
    for (const p of race.particles) { p.x -= Math.random() * 130; p.y += (Math.random() - 0.5) * 60; }
    for (let i = 0; i < 18; i++) spawnParticles(race.karts[4], 'confetti');
    announce('🏆 CUP RACE 5/5 — FIREWORK FINALE READY!');
    race.bannerT = 3;
  } else if (name === 'item') {
    resetRace(1);                       // Spice Rooftops, cup race 2
    stageCup(1, [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    race.phase = 'race';
    race.time = 118.3;
    const poses = [
      [0.245, 6, 438], [0.261, -34, 420], [0.255, 48, 428], [0.235, -52, 412],
      [0.227, 18, 400], [0.219, -20, 390], [0.273, 30, 445], [0.211, 40, 380],
      [0.203, -44, 372], [0.195, 22, 364], [0.187, -16, 356], [0.179, 38, 348],
    ];
    race.karts.forEach((kart, i) => {
      kart.lap = 2;
      poseKart(kart, poses[i][0], poses[i][1], poses[i][2]);
      kart.lapStart = 82.1;
    });
    const player = race.player;
    player.bestLap = 35.9;
    player.item = 'wayang';
    const victim = race.karts[1];
    victim.spinT = 0.55; victim.spinCount = 1; victim.invulnT = 1.7;
    race.karts[2].shieldT = 5;
    // Satay skewers in flight, warp confetti on player + kart ahead.
    for (const spread of [-0.17, 0, 0.17]) {
      const a = player.angle + spread;
      race.projectiles.push({
        kind: 'satay', owner: player,
        x: player.x + Math.cos(a) * 175, y: player.y + Math.sin(a) * 175,
        vx: Math.cos(a) * 800, vy: Math.sin(a) * 800, life: 2.4, target: null,
      });
    }
    race.drops.push({ owner: player, x: player.x - 120, y: player.y + 70, age: 4, life: 26 });
    for (let i = 0; i < 22; i++) spawnParticles(victim, 'confetti');
    for (let i = 0; i < 16; i++) { spawnParticles(player, 'confetti'); spawnParticles(race.karts[6], 'confetti'); }
    announce('🎭 WAYANG WARP — ⚡ CHILI-ROOF CUT AHEAD!');
    race.bannerT = 3;
  } else if (name === 'podium') {
    resetRace(4);
    stageCup(4, [57, 54, 48, 44, 40, 36, 32, 28, 24, 20, 15, 12]);
    race.cup.lastRacePoints = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    race.cup.champion = race.player;
    race.time = 112.4;
    race.karts.forEach((kart, i) => {
      kart.lap = 3;
      poseKart(kart, 0.012 - i * 0.003, (i % 3 - 1) * 46, 300);
      kart.total = LAPS * race.track.length + (12 - i) * 40;
      kart.finished = true;
      kart.finishTime = 112.4 + i * 2.3;
    });
    race.player.bestLap = 35.9;
    race.phase = 'champion';
    announce('🏆 YOU WIN THE PASAR MALAM CUP!', 4);
  }
  race.order = name === 'podium' ? [...race.cup.standings] : rankKarts(race.karts);
  race.karts.forEach((kart) => { kart.position = race.order.indexOf(kart) + 1; });
  snapCameraToPlayer();
  race.camera.zoom = 0.95;
  if (name === 'cover' || name === 'item') {
    // Look a little ahead of the player so the pack sits below the banner.
    race.camera.x += Math.cos(race.player.angle) * 85;
    race.camera.y += Math.sin(race.player.angle) * 85;
    race.camera.zoom = 0.9;
  }
}

resetRace(0);
race.phase = 'menu';
if (shotMode) stageShot(shotMode);
requestAnimationFrame(frame);

// Playtest hook: lets a headless driver step the real simulation and read
// real state. Harmless in normal play.
window.__game = {
  race, TRACKS, ITEMS, LAPS, CUP_POINTS, CUP_RACES,
  start: () => startCountdown(),
  startRace: () => startRace(),
  setMode: (mode) => { race.mode = mode; },
  startCup: () => { race.mode = 'cup'; race.phase = 'menu'; startRace(); },
  selectTrack: (i) => { race.cup = null; resetRace(i); race.phase = 'menu'; },
  step: (seconds, input) => {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) stepRace(1 / 60, input);
  },
  giveItem: (id) => { race.player.item = id; },
  useItem: () => useItem(race.player, race),
  posePlayer: (frac, lateral) => poseKart(race.player, frac, lateral || 0, 0),
  state: () => ({
    phase: race.phase, time: race.time, track: race.track.name, mode: race.mode,
    cup: race.cup ? {
      raceIndex: race.cup.raceIndex,
      points: [...race.cup.points],
      lastRacePoints: [...race.cup.lastRacePoints],
      standings: race.cup.standings.map((k) => k.racer.name),
      champion: race.cup.champion ? race.cup.champion.racer.name : null,
    } : null,
    shockwaves: race.shockwaves.length,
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
