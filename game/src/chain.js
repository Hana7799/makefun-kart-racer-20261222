// chain.js — the Lantern Chain, this cup's signature mechanic. Eight lantern
// gates stand over every track. Each gate burns GOLD for part of a 7-second
// cycle (a wave rolls gate to gate) and goes DARK for the rest. Drift (or
// boost) through a gold gate and your chain grows: every link adds top
// speed, and at three links the golden shortcut opens — wider, faster, and
// the chord carries your chain safely past the gates it skips. Cross a dark
// gate, spin, or let the chain timer run out and the lanterns go out:
// chain back to zero. Rivals chain too, and their items can break yours.

export const GATE_PERIOD = 7;      // seconds per gold/dark cycle
export const GATE_GOLD = 4.4;      // gold window inside the cycle
export const CHAIN_MAX = 12;
export const CHAIN_TIME = 16;      // seconds a link buys before it fades
export const CHAIN_OPEN_AT = 3;    // links that open the golden shortcut

// Gate idx at race time t: gold or dark, and how long until it flips.
export function gateState(idx, time) {
  const phase = ((time + idx * (GATE_PERIOD / 8)) % GATE_PERIOD + GATE_PERIOD) % GATE_PERIOD;
  const gold = phase < GATE_GOLD;
  return { gold, flipsIn: gold ? GATE_GOLD - phase : GATE_PERIOD - phase };
}

// The next gate ahead of a kart (by arc length), with its live state.
export function nextGate(track, kart, time) {
  let best = null;
  for (const gate of track.gates) {
    let ahead = gate.s - kart.s;
    if (ahead <= 0) ahead += track.length;
    if (!best || ahead < best.ahead) best = { ...gate, ahead, ...gateState(gate.idx, time) };
  }
  return best;
}

export function chainSpeedBonus(kart) {
  return Math.min(kart.chain || 0, 10) * 9;   // +9 top speed per link, cap +90
}

export function breakChain(kart, events, cause) {
  if (!kart.chain) return false;
  kart.chain = 0;
  kart.chainT = 0;
  events.push({ type: 'chainBreak', kart, cause });
  return true;
}

export function addChain(kart, links, events, via) {
  kart.chain = Math.min(CHAIN_MAX, (kart.chain || 0) + links);
  kart.chainBest = Math.max(kart.chainBest || 0, kart.chain);
  kart.chainT = CHAIN_TIME;
  kart.chainFlashT = 0.9;
  events.push({ type: 'chainUp', kart, chain: kart.chain, via });
}

// Per-step chain bookkeeping for one kart: timer fade + gate crossings.
// prevTotal is the kart's total before this step's physics. Crossing a gate
// on the shortcut chord does not count — the cut skips those gates, which
// is exactly what an open golden shortcut is for.
export function stepChain(kart, race, prevTotal, dt, events) {
  if (kart.chainFlashT > 0) kart.chainFlashT -= dt;
  if (kart.chain > 0 && !kart.finished) {
    kart.chainT -= dt;
    if (kart.chainT <= 0) breakChain(kart, events, 'fade');
  }
  if (kart.finished || kart.onCut || kart.offRoad) return;
  const length = race.track.length;
  for (const gate of race.track.gates) {
    const lapBase = Math.floor(prevTotal / length) * length;
    for (const at of [lapBase + gate.s, lapBase + length + gate.s]) {
      if (prevTotal < at && kart.total >= at) {
        const { gold } = gateState(gate.idx, race.time);
        if (gold && (kart.drifting || kart.boostT > 0)) {
          addChain(kart, 1, events, 'gate');
          kart.boostT = Math.max(kart.boostT, 0.32 + kart.chain * 0.03);
        } else if (gold) {
          if (kart.chain > 0) kart.chainT = CHAIN_TIME;   // lit gate keeps it alive
          events.push({ type: 'gateLit', kart, gate: gate.idx });
        } else {
          breakChain(kart, events, 'darkGate');
        }
      }
    }
  }
}
