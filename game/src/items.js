// items.js — the six market items, the comeback-weighted item roll (racers at
// the back draw the strong stuff), using an item, and the projectiles and
// dropped peels travelling around the track afterwards.

import { spinKart } from './karts.js';

export const ITEMS = {
  chili:   { id: 'chili',   name: 'CHILI BOOST',     icon: '🌶', color: '#ff5252', blurb: 'instant flame boost' },
  coconut: { id: 'coconut', name: 'COCONUT CANNON',  icon: '🥥', color: '#c98d5e', blurb: 'straight shot, spins once' },
  durian:  { id: 'durian',  name: 'DURIAN DROP',     icon: '🍈', color: '#8bc34a', blurb: 'spiky peel left behind you' },
  shield:  { id: 'shield',  name: 'STARFRUIT SHIELD', icon: '⭐', color: '#ffd23f', blurb: 'blocks the next hit' },
  rocket:  { id: 'rocket',  name: 'KETUPAT ROCKET',  icon: '🚀', color: '#4dd0e1', blurb: 'homes on the kart ahead' },
  squall:  { id: 'squall',  name: 'MONSOON SQUALL',  icon: '🌧', color: '#7986ff', blurb: 'rain slows everyone ahead' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Comeback table by race position: leaders get defence, the tail gets teeth.
const ROLL_TABLE = [
  ['durian', 'shield', 'chili', 'durian', 'shield'],                    // 1st
  ['chili', 'coconut', 'durian', 'shield', 'chili'],                    // 2nd
  ['chili', 'coconut', 'rocket', 'durian', 'shield'],                   // 3rd
  ['coconut', 'rocket', 'chili', 'shield', 'coconut'],                  // 4th
  ['rocket', 'chili', 'coconut', 'squall', 'rocket'],                   // 5th
  ['rocket', 'squall', 'chili', 'rocket', 'coconut'],                   // 6th
  ['squall', 'rocket', 'chili', 'squall', 'rocket'],                    // 7th
  ['squall', 'rocket', 'chili', 'squall', 'chili'],                     // 8th
];

export function rollItem(position, rnd) {
  const row = ROLL_TABLE[Math.max(0, Math.min(7, position - 1))];
  return row[Math.floor(rnd() * row.length)];
}

// Fire the held item. race = {karts, projectiles, drops, events, time}.
export function useItem(kart, race) {
  if (!kart.item || kart.spinT > 0 || kart.finished) return false;
  const id = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  race.events.push({ type: 'useItem', kart, item: id });
  if (id === 'chili') {
    kart.boostT = Math.max(kart.boostT, 1.35);
  } else if (id === 'shield') {
    kart.shieldT = 9;
  } else if (id === 'coconut') {
    race.projectiles.push({
      kind: 'coconut', owner: kart, x: kart.x + fx * 30, y: kart.y + fy * 30,
      vx: fx * 780 + kart.vx * 0.4, vy: fy * 780 + kart.vy * 0.4, life: 2.6, target: null,
    });
  } else if (id === 'durian') {
    race.drops.push({ owner: kart, x: kart.x - fx * 34, y: kart.y - fy * 34, age: 0, life: 26 });
  } else if (id === 'rocket') {
    const ahead = race.karts
      .filter((k) => k !== kart && !k.finished && k.total > kart.total)
      .sort((a, b) => a.total - b.total)[0] || null;
    race.projectiles.push({
      kind: 'rocket', owner: kart, x: kart.x + fx * 30, y: kart.y + fy * 30,
      vx: fx * 620, vy: fy * 620, life: 4.5, target: ahead,
    });
  } else if (id === 'squall') {
    race.squallT = 2.6;
    for (const other of race.karts) {
      if (other !== kart && other.total > kart.total && !other.finished) {
        other.slowT = Math.max(other.slowT, 2.6);
        spinKart(other, race.events, 'squall');
      }
    }
  }
  return true;
}

export function stepProjectiles(race, dt) {
  for (const p of race.projectiles) {
    p.life -= dt;
    if (p.kind === 'rocket' && p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      const now = Math.atan2(p.vy, p.vx);
      let turn = want - now;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const speed = Math.min(880, Math.hypot(p.vx, p.vy) + 420 * dt);
      const angle = now + Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
      p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
      if (Math.random() < 0.75) {
        race.particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.12, vy: -p.vy * 0.12, life: 0.4, max: 0.4, r: 7, color: '#ffd23f', kind: 'spark' });
      }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const kart of race.karts) {
      if (kart === p.owner || kart.finished) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 30) {
        spinKart(kart, race.events, p.kind);
        p.life = 0;
        race.events.push({ type: 'hit', kart, by: p.owner, item: p.kind });
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => p.life > 0);

  for (const drop of race.drops) {
    drop.age += dt;
    if (drop.age < 0.7) continue;               // the dropper gets clear first
    for (const kart of race.karts) {
      if (kart.finished) continue;
      if (Math.hypot(kart.x - drop.x, kart.y - drop.y) < 30) {
        if (spinKart(kart, race.events, 'durian')) drop.life = 0;
        else if (kart.shieldT <= 0 && kart.invulnT > 0) { /* already spinning: peel stays */ }
        else drop.life = 0;
        break;
      }
    }
  }
  race.drops = race.drops.filter((d) => d.age < d.life);
}

// Item boxes: drive through to draw an item; each box reopens after 6 s.
export function stepItemBoxes(race, dt, rnd) {
  for (const row of race.track.itemRows) {
    for (const box of row.boxes) {
      if (box.taken > 0) { box.taken -= dt; continue; }
      for (const kart of race.karts) {
        if (kart.item || kart.finished) continue;
        if (Math.hypot(kart.x - box.x, kart.y - box.y) < 34) {
          box.taken = 6;
          kart.item = rollItem(kart.position, rnd);
          race.events.push({ type: 'pickup', kart, item: kart.item });
          break;
        }
      }
    }
  }
}

export function stepBoostPads(race) {
  for (const pad of race.track.boostPads) {
    for (const kart of race.karts) {
      if (kart.finished) continue;
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostT < 0.55) {
        kart.boostT = Math.max(kart.boostT, 0.85);
        race.events.push({ type: 'padBoost', kart });
      }
    }
  }
}
