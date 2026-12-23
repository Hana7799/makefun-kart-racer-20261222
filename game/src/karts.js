// karts.js — the twelve racers and how a kart moves: throttle, steering with
// grip, drift that charges a boost, Lantern Chain speed (chain.js), boost
// flames, and a hit that spins the kart exactly once — and breaks its chain.

import { TRACK_WIDTH, roadInfoAt } from './tracks.js';

export const RACERS = [
  { name: 'YOU', driver: 'You', color: '#12c2a0', dark: '#0a7a66', skill: 1.0 },
  { name: 'SARI', driver: 'Sari', color: '#ff4d8d', dark: '#b81e5c', skill: 0.985 },
  { name: 'BIMO', driver: 'Bimo', color: '#ff8a1e', dark: '#b85a05', skill: 0.975 },
  { name: 'RATNA', driver: 'Ratna', color: '#ffd23f', dark: '#b8910a', skill: 0.965 },
  { name: 'JOKO', driver: 'Joko', color: '#4da3ff', dark: '#1d5fb8', skill: 0.955 },
  { name: 'DEWI', driver: 'Dewi', color: '#b06bff', dark: '#6f35b8', skill: 0.945 },
  { name: 'AGUS', driver: 'Agus', color: '#ff5252', dark: '#b81e1e', skill: 0.935 },
  { name: 'MAYA', driver: 'Maya', color: '#7ee83f', dark: '#43940f', skill: 0.925 },
  { name: 'RINA', driver: 'Rina', color: '#26c6da', dark: '#00838f', skill: 0.915 },
  { name: 'EKO', driver: 'Eko', color: '#e040fb', dark: '#8e24aa', skill: 0.905 },
  { name: 'TARI', driver: 'Tari', color: '#c0ca33', dark: '#827717', skill: 0.895 },
  { name: 'GALIH', driver: 'Galih', color: '#a1887f', dark: '#5d4037', skill: 0.885 },
];

export const LAPS = 3;
export const TOP_SPEED = 470;       // world px per second, on the road
export const BOOST_SPEED = 660;

export function makeKart(racer, slot, isPlayer) {
  return {
    racer, slot, isPlayer,
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, slip: 0,
    index: 0, s: 0, total: 0, lap: 1, position: slot + 1,
    item: null, shieldT: 0, boostT: 0, spinT: 0, spinCount: 0, invulnT: 0, slowT: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    offRoad: false, onCut: false, finished: false, finishTime: 0,
    bestLap: 0, lapStart: 0, wrongWay: false, aiOffset: 0, aiItemT: 2 + slot,
    wheelSpin: 0, smokeT: 0,
    chain: 0, chainBest: 0, chainT: 0, chainFlashT: 0, cutIndex: -1, cutLabel: '',
  };
}

export function placeOnGrid(kart, slotPose) {
  kart.x = slotPose.x; kart.y = slotPose.y; kart.angle = slotPose.angle;
  kart.vx = 0; kart.vy = 0; kart.index = slotPose.index;
  kart.s = slotPose.s; kart.total = slotPose.s;
  kart.lap = 1; kart.finished = false; kart.finishTime = 0;
  kart.item = null; kart.shieldT = 0; kart.boostT = 0; kart.spinT = 0;
  kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
  kart.bestLap = 0; kart.lapStart = 0;
  kart.chain = 0; kart.chainBest = 0; kart.chainT = 0; kart.chainFlashT = 0;
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

// One physics step. input = {gas, brake, steer (-1..1), drift}.
// events collects one-shot happenings (boost fired, tier up) for sound/HUD.
export function stepKart(kart, input, track, dt, events) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;

  const road = roadInfoAt(track, kart.x, kart.y, kart.index);
  kart.index = road.index;
  kart.onCut = road.onCut;
  kart.cutIndex = road.onCut ? road.cutIndex : -1;
  kart.cutLabel = road.onCut ? road.cutLabel : '';
  // An open golden shortcut (chain >= 3) runs wider: the lanterns light the
  // whole chord, so its edges stop counting as off-road.
  const cutHalf = track.shortcut.width / 2 + (kart.chain >= 3 ? 38 : 0);
  kart.offRoad = road.dist > (road.onCut ? cutHalf : TRACK_WIDTH / 2);
  // Unwrap arc length so total progress never jumps at the start line.
  let delta = road.s - kart.s;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  if (Math.abs(delta) < 260) kart.total += delta;
  kart.s = road.s;

  const spinning = kart.spinT > 0;
  if (spinning) kart.spinT -= dt;
  if (kart.invulnT > 0) kart.invulnT -= dt;
  if (kart.shieldT > 0) kart.shieldT -= dt;
  if (kart.slowT > 0) kart.slowT -= dt;
  if (kart.boostT > 0) kart.boostT -= dt;

  // --- drift: hold drift + steer at speed to charge; release to boost ---
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwd > 190 && !spinning;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0; kart.driftTier = 0;
  }
  if (kart.drifting) {
    if (!input.drift || fwd < 120 || spinning) {
      // Release: tier 1 = spark boost, tier 2 = flame boost.
      if (kart.driftTier >= 1 && !spinning) {
        kart.boostT = Math.max(kart.boostT, kart.driftTier >= 2 ? 1.15 : 0.62);
        events.push({ type: 'driftBoost', kart, tier: kart.driftTier });
      }
      kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
    } else {
      kart.driftCharge += dt * (0.95 + Math.abs(input.steer) * 0.5);
      const tier = kart.driftCharge > 1.35 ? 2 : kart.driftCharge > 0.65 ? 1 : 0;
      if (tier > kart.driftTier) {
        kart.driftTier = tier;
        events.push({ type: 'driftTier', kart, tier });
      }
    }
  }

  // --- steering: sharper while drifting, scaled by speed ---
  const speedFactor = Math.max(0, Math.min(1, Math.abs(fwd) / 240));
  const turnRate = (kart.drifting ? 2.18 : 1.78) * speedFactor;
  if (!spinning) kart.angle += input.steer * turnRate * dt * (fwd < 0 ? -1 : 1);
  kart.slip += (((kart.drifting ? kart.driftDir * 0.52 : 0)) - kart.slip) * Math.min(1, dt * 9);

  // --- throttle / brake / drag ---
  // Lantern Chain: every link is +9 top speed (cap +90); an open golden
  // shortcut adds +40 more while you are on the chord.
  const chainBonus = Math.min(kart.chain || 0, 10) * 9 +
    (kart.onCut && kart.chain >= 3 ? 40 : 0);
  let top = (kart.boostT > 0 ? BOOST_SPEED : TOP_SPEED * (kart.isPlayer ? 1 : kart.racer.skill)) + chainBonus;
  if (kart.offRoad && kart.boostT <= 0) top = Math.min(top, 215);
  if (kart.slowT > 0) top = Math.min(top, 240);
  if (spinning) top = 60;
  if (!spinning && input.gas) fwd += (kart.boostT > 0 ? 560 : 385) * dt;
  if (!spinning && input.brake) fwd -= (fwd > 20 ? 620 : 260) * dt;
  const drag = kart.offRoad ? 1.15 : 0.32;
  fwd -= fwd * drag * dt;
  if (fwd > top) fwd = Math.max(top, fwd - 520 * dt);
  if (fwd < -150) fwd = -150;
  if (spinning) fwd *= Math.max(0, 1 - dt * 2.4);

  // Grip: kill sideways velocity, less of it while drifting (that is the slide).
  const grip = kart.drifting ? 2.1 : 8.5;
  lat *= Math.max(0, 1 - grip * dt);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += fwd * dt * 0.06;

  const tangent = track.samples[kart.index];
  kart.wrongWay = fwd > 90 && (fx * tangent.tx + fy * tangent.ty) < -0.55 && !kart.onCut;
  return road;
}

// A hit spins the kart exactly once: one full turn over 0.9 s, then a short
// grace period so chained items cannot stun-lock it.
export function spinKart(kart, events, cause) {
  if (kart.spinT > 0 || kart.invulnT > 0 || kart.finished) return false;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    kart.invulnT = 1.2;
    events.push({ type: 'shieldBlock', kart, cause });
    return false;
  }
  kart.spinT = 0.9;
  kart.spinCount += 1;
  if (kart.chain > 0) {   // a spin snuffs the lanterns
    kart.chain = 0; kart.chainT = 0;
    events.push({ type: 'chainBreak', kart, cause: 'spin' });
  }
  kart.invulnT = 1.7;
  kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
  kart.boostT = 0;
  events.push({ type: 'spin', kart, cause });
  return true;
}

// Soft kart-to-kart bumps: push apart, trade a little speed, never spin.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 40) {
        const push = (40 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.45; a.vy += uy * rel * 0.45;
          b.vx -= ux * rel * 0.45; b.vy -= uy * rel * 0.45;
        }
      }
    }
  }
}

export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
  return order;
}
