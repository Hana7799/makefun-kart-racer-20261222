// ai.js — rival drivers: follow the racing line with a personal lateral
// offset, brake for curvature, drift the sharp ones, drift the gold lantern
// gates to build their own Lantern Chain, take a shortcut when it is on, and
// fire items with a little spite (a kite snatch breaks your chain). Rubber-banding is gentle:
// a rival far behind finds a few percent, a runaway leader loses a few.

import { SAMPLES } from './tracks.js';
import { forwardSpeed } from './karts.js';
import { nextGate } from './chain.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function aiInput(kart, race, dt) {
  const track = race.track;
  const speed = Math.max(0, forwardSpeed(kart));
  const look = Math.floor(14 + speed * 0.075);
  // Some rivals commit to a shortcut when its entry is just ahead — even
  // slots take the first cut, odd slots the second, so both stay busy.
  const cut = kart.onCut && kart.cutIndex >= 0
    ? track.shortcuts[kart.cutIndex]
    : track.shortcuts[kart.slot % track.shortcuts.length];
  const cutEntryS = cut.fromS;
  let sNow = kart.s;
  let toCut = cutEntryS - sNow;
  if (toCut < -track.length / 2) toCut += track.length;
  if (toCut > track.length / 2) toCut -= track.length;
  const wantsCut = kart.slot % 2 === 0 && toCut > -40 && toCut < 620 && !kart.onCut;

  let tx, ty;
  if (kart.onCut) {
    tx = cut.bx; ty = cut.by;
  } else if (wantsCut && toCut < 300) {
    tx = cut.ax; ty = cut.ay;
  } else {
    const i = ((kart.index + look) % SAMPLES + SAMPLES) % SAMPLES;
    const p = track.samples[i];
    // Racing line: swing wide before a bend, clip the inside through it.
    const bend = track.samples[((kart.index + 34) % SAMPLES + SAMPLES) % SAMPLES];
    const bendSign = Math.sign(bend.tx * p.ty - bend.ty * p.tx) || 1;
    const offset = kart.aiOffset + bendSign * Math.min(46, bend.curve * 130);
    tx = p.x + p.nx * Math.max(-68, Math.min(68, offset));
    ty = p.y + p.ny * Math.max(-68, Math.min(68, offset));
  }

  // Dodge dropped durians that sit right on the line.
  for (const drop of race.drops) {
    const dx = drop.x - kart.x, dy = drop.y - kart.y;
    const d = Math.hypot(dx, dy);
    if (d < 150 && d > 1) {
      const ahead = (dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle)) / d;
      if (ahead > 0.7) { tx -= (dy / d) * 90; ty += (dx / d) * 90; }
    }
  }

  // Lantern Chain: a gold gate just ahead is worth drifting for — rivals
  // centre up on it and lower their drift threshold, same as the player.
  const gate = nextGate(track, kart, race.time || 0);
  const gateSoon = gate.gold && gate.ahead < 720 && !kart.onCut;
  if (gateSoon) { tx = tx * 0.45 + gate.x * 0.55; ty = ty * 0.45 + gate.y * 0.55; }

  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(want, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const curveAhead = track.samples[((kart.index + 30) % SAMPLES + SAMPLES) % SAMPLES].curve;
  const cornerSpeed = 470 - Math.min(215, curveAhead * 460);
  const rubber = race.player
    ? Math.max(-0.035, Math.min(0.05, (race.player.total - kart.total) / 26000))
    : 0;
  const targetSpeed = cornerSpeed * (kart.racer.skill + rubber) * (kart.boostT > 0 ? 1.4 : 1);

  return {
    gas: speed < targetSpeed + 30,
    brake: speed > targetSpeed + 95 && Math.abs(diff) > 0.35,
    steer,
    drift: (Math.abs(diff) > 0.52 && speed > 300 && curveAhead > 0.34) ||
      (gateSoon && Math.abs(diff) > 0.30 && speed > 255),
  };
}

// Rivals hold an item for a beat, then use it when it can matter.
export function aiWantsItem(kart, race, dt) {
  if (!kart.item) return false;
  kart.aiItemT -= dt;
  if (kart.aiItemT > 0) return false;
  kart.aiItemT = 1.6 + (kart.slot % 3);
  if (kart.item === 'coconut' || kart.item === 'rocket' ||
      kart.item === 'satay' || kart.item === 'firework') {
    return race.karts.some((k) => k !== kart && k.total > kart.total && k.total - kart.total < 900);
  }
  if (kart.item === 'durian') {
    return race.karts.some((k) => k !== kart && kart.total - k.total > 0 && kart.total - k.total < 700);
  }
  if (kart.item === 'gong') {
    return race.karts.some((k) => k !== kart &&
      Math.hypot(k.x - kart.x, k.y - kart.y) < 230);
  }
  if (kart.item === 'kite') {
    return race.karts.some((k) => k !== kart && k.total > kart.total &&
      k.total - kart.total < 1400 && (k.item || k.chain >= 2));
  }
  if (kart.item === 'wayang') {
    return race.karts.some((k) => k !== kart && k.total > kart.total && k.total - kart.total < 1600);
  }
  return true;
}
