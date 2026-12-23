// items.js — the twelve market items, the comeback-weighted item roll (racers at
// the back draw the strong stuff), using an item, and the projectiles and
// dropped peels travelling around the track afterwards.

import { spinKart } from './karts.js';
import { addChain } from './chain.js';

export const ITEMS = {
  chili:   { id: 'chili',   name: 'CHILI BOOST',     icon: '🌶', color: '#ff5252', blurb: 'instant flame boost' },
  coconut: { id: 'coconut', name: 'COCONUT CANNON',  icon: '🥥', color: '#c98d5e', blurb: 'straight shot, spins once' },
  durian:  { id: 'durian',  name: 'DURIAN DROP',     icon: '🍈', color: '#8bc34a', blurb: 'spiky peel left behind you' },
  shield:  { id: 'shield',  name: 'STARFRUIT SHIELD', icon: '⭐', color: '#ffd23f', blurb: 'blocks the next hit' },
  rocket:  { id: 'rocket',  name: 'KETUPAT ROCKET',  icon: '🚀', color: '#4dd0e1', blurb: 'homes on the kart ahead' },
  squall:  { id: 'squall',  name: 'MONSOON SQUALL',  icon: '🌧', color: '#7986ff', blurb: 'rain slows everyone ahead' },
  gong:    { id: 'gong',    name: 'GAMELAN GONG',    icon: '🔔', color: '#ffb43a', blurb: 'shocks nearby rivals' },
  satay:   { id: 'satay',   name: 'SATAY SKEWERS',   icon: '🍢', color: '#ff8a5e', blurb: 'triple shot, spins once' },
  wayang:  { id: 'wayang',  name: 'WAYANG WARP',     icon: '🎭', color: '#b06bff', blurb: 'swap with the kart ahead' },
  firework:{ id: 'firework',name: 'FIREWORK FINALE', icon: '🎆', color: '#ff4d8d', blurb: '3 homing sparklers' },
  lantern: { id: 'lantern', name: 'LAMPION SURGE',   icon: '🏮', color: '#ffb43a', blurb: '+2 links + boost' },
  kite:    { id: 'kite',    name: 'KITE SNATCH',     icon: '🪁', color: '#26c6da', blurb: 'steal item / links ahead' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Comeback table by race position: leaders get defence, the tail gets teeth.
const ROLL_TABLE = [
  ['durian', 'shield', 'chili', 'gong', 'lantern'],                     // 1st
  ['chili', 'coconut', 'durian', 'shield', 'gong'],                     // 2nd
  ['chili', 'coconut', 'satay', 'durian', 'shield'],                    // 3rd
  ['coconut', 'satay', 'rocket', 'chili', 'gong'],                      // 4th
  ['satay', 'rocket', 'chili', 'coconut', 'shield'],                    // 5th
  ['rocket', 'lantern', 'chili', 'wayang', 'kite'],                     // 6th
  ['rocket', 'chili', 'wayang', 'satay', 'firework'],                   // 7th
  ['wayang', 'rocket', 'squall', 'chili', 'firework'],                  // 8th
  ['squall', 'kite', 'rocket', 'firework', 'lantern'],                  // 9th
  ['firework', 'squall', 'wayang', 'rocket', 'chili'],                  // 10th
  ['squall', 'firework', 'wayang', 'chili', 'rocket'],                  // 11th
  ['firework', 'squall', 'chili', 'wayang', 'firework'],                // 12th
];

export function rollItem(position, rnd) {
  const row = ROLL_TABLE[Math.max(0, Math.min(11, position - 1))];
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
  } else if (id === 'gong') {
    // Gamelan shockwave: every rival close enough to hear it spins once.
    race.shockwaves.push({ x: kart.x, y: kart.y, r: 36, life: 0.55, max: 0.55 });
    for (const other of race.karts) {
      if (other !== kart && !other.finished &&
          Math.hypot(other.x - kart.x, other.y - kart.y) < 252) {
        spinKart(other, race.events, 'gong');
      }
    }
  } else if (id === 'satay') {
    for (const spread of [-0.17, 0, 0.17]) {
      const a = kart.angle + spread;
      race.projectiles.push({
        kind: 'satay', owner: kart, x: kart.x + fx * 30, y: kart.y + fy * 30,
        vx: Math.cos(a) * 800 + kart.vx * 0.35, vy: Math.sin(a) * 800 + kart.vy * 0.35,
        life: 2.4, target: null,
      });
    }
  } else if (id === 'wayang') {
    // Shadow-puppet swap: trade places with the kart directly ahead.
    const ahead = race.karts
      .filter((k) => k !== kart && !k.finished && k.total > kart.total)
      .sort((a, b) => a.total - b.total)[0] || null;
    if (ahead) {
      for (const field of ['x', 'y', 'angle', 'vx', 'vy', 'index', 's', 'total', 'lap']) {
        const tmp = kart[field]; kart[field] = ahead[field]; ahead[field] = tmp;
      }
      race.events.push({ type: 'warp', kart, other: ahead });
    } else {
      kart.boostT = Math.max(kart.boostT, 1.2);
    }
  } else if (id === 'firework') {
    const targets = race.karts
      .filter((k) => k !== kart && !k.finished && k.total > kart.total)
      .sort((a, b) => a.total - b.total).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const a = kart.angle + (i - 1) * 0.22;
      race.projectiles.push({
        kind: 'firework', owner: kart, x: kart.x + fx * 30, y: kart.y + fy * 30,
        vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, life: 4.2,
        target: targets[i] || targets[0] || null,
      });
    }
  } else if (id === 'lantern') {
    // Lampion Surge: two free chain links and a boost that grows with them.
    addChain(kart, 2, race.events, 'lantern');
    kart.boostT = Math.max(kart.boostT, 0.8 + kart.chain * 0.08);
  } else if (id === 'kite') {
    // Kite Snatch: dive on the kart ahead and steal what it holds — its item
    // if it has one, two chain links if it does not.
    const ahead = race.karts
      .filter((k) => k !== kart && !k.finished && k.total > kart.total)
      .sort((a, b) => a.total - b.total)[0] || null;
    if (ahead && ahead.item) {
      kart.item = ahead.item;
      ahead.item = null;
      race.events.push({ type: 'kiteSteal', kart, other: ahead, item: kart.item });
    } else if (ahead && ahead.chain > 0) {
      ahead.chain = Math.max(0, ahead.chain - 2);
      if (!ahead.chain) ahead.chainT = 0;
      addChain(kart, 1, race.events, 'kite');
      race.events.push({ type: 'kiteSteal', kart, other: ahead, item: null });
    } else {
      kart.boostT = Math.max(kart.boostT, 1.0);
      race.events.push({ type: 'kiteSteal', kart, other: ahead, item: null });
    }
  }
  return true;
}

export function stepProjectiles(race, dt) {
  for (const p of race.projectiles) {
    p.life -= dt;
    if ((p.kind === 'rocket' || p.kind === 'firework') && p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      const now = Math.atan2(p.vy, p.vx);
      let turn = want - now;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const speed = Math.min(880, Math.hypot(p.vx, p.vy) + 420 * dt);
      const turnRate = p.kind === 'firework' ? 3.4 : 2.6;
      const angle = now + Math.max(-turnRate * dt, Math.min(turnRate * dt, turn));
      p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
      if (Math.random() < 0.75) {
        const color = p.kind === 'firework'
          ? `hsl(${Math.floor(Math.random() * 360)} 95% 65%)` : '#ffd23f';
        race.particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.12, vy: -p.vy * 0.12, life: 0.4, max: 0.4, r: 7, color, kind: 'spark' });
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
