// tracks.js — the six night-market circuits: centreline splines, two shortcuts
// and eight lantern gates apiece,
// item-box rows, boost pads and the seeded street dressing around each track.
// One job: describe where the road is. Karts, items and drawing live elsewhere.

export const TRACK_WIDTH = 196;          // full road width in world pixels
export const SAMPLES = 720;              // centreline samples per lap
export const GATE_FRACS = [0.06, 0.18, 0.30, 0.42, 0.54, 0.66, 0.78, 0.90];

// Deterministic little RNG so every visit dresses the same street.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Catmull-Rom through closed control points, resampled evenly by arc length.
function sampleCentreline(points) {
  const raw = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let j = 0; j < 60; j++) {
      const t = j / 60, t2 = t * t, t3 = t2 * t;
      raw.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[cum.length - 1];
  const samples = [];
  let seg = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const d = (i / SAMPLES) * length;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg++;
    const a = raw[seg % raw.length], b = raw[(seg + 1) % raw.length];
    const span = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const f = (d - cum[seg]) / span;
    samples.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, s: d });
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = samples[(i - 1 + SAMPLES) % SAMPLES], b = samples[(i + 1) % SAMPLES];
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m; samples[i].ty = dy / m;       // tangent (direction of travel)
    samples[i].nx = -dy / m; samples[i].ny = dx / m;      // left normal
    const ahead = samples[(i + 26) % SAMPLES];
    samples[i].curve = Math.abs(Math.atan2(ahead.y - samples[i].y, ahead.x - samples[i].x) -
      Math.atan2(samples[i].ty, samples[i].tx));
    if (samples[i].curve > Math.PI) samples[i].curve = 2 * Math.PI - samples[i].curve;
  }
  return { samples, length };
}

function pointAt(track, frac, lateral) {
  const i = ((Math.floor(frac * SAMPLES) % SAMPLES) + SAMPLES) % SAMPLES;
  const p = track.samples[i];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, index: i, angle: Math.atan2(p.ty, p.tx) };
}

// A shortcut is a straight chord between two centreline fractions: driving it
// counts as road and its progress maps between the two fractions, so cutting
// the corner genuinely skips the loop in between.
function makeShortcut(track, fromFrac, toFrac, label) {
  const a = pointAt(track, fromFrac, 0), b = pointAt(track, toFrac, 0);
  return {
    label, ax: a.x, ay: a.y, bx: b.x, by: b.y,
    fromS: fromFrac * track.length, toS: toFrac * track.length,
    width: 118,
  };
}

function dressStreet(track, seed, kinds) {
  const rnd = seededRandom(seed);
  const props = [];
  for (let i = 0; i < 215; i++) {
    const frac = rnd();
    const side = rnd() < 0.5 ? -1 : 1;
    const lateral = side * (TRACK_WIDTH / 2 + 46 + rnd() * 330);
    const p = pointAt(track, frac, lateral);
    // Keep props off every other part of the road too (hairpins fold back).
    let clear = true;
    for (let j = 0; j < SAMPLES; j += 12) {
      const q = track.samples[j];
      if (Math.hypot(q.x - p.x, q.y - p.y) < TRACK_WIDTH / 2 + 34) { clear = false; break; }
    }
    if (!clear) continue;
    props.push({
      kind: kinds[Math.floor(rnd() * kinds.length)],
      x: p.x, y: p.y, r: 20 + rnd() * 30, rot: rnd() * Math.PI * 2,
      hue: Math.floor(rnd() * 360), seed: rnd(),
    });
  }
  return props;
}

function buildTrack(def) {
  const { samples, length } = sampleCentreline(def.points);
  const track = { ...def, samples, length };
  track.shortcuts = def.cuts.map(([from, to, label]) => makeShortcut(track, from, to, label));
  track.shortcut = track.shortcuts[0];   // first cut, kept for labels/minimap
  // Eight lantern gates a lap: the Lantern Chain checkpoints (see chain.js).
  track.gates = GATE_FRACS.map((frac, idx) => {
    const c = pointAt(track, frac, 0);
    const sample = track.samples[c.index];
    return { idx, frac, s: frac * length, x: c.x, y: c.y, angle: c.angle, nx: sample.nx, ny: sample.ny };
  });
  track.itemRows = def.itemRows.map((frac) => {
    const boxes = [];
    for (const lateral of [-64, -32, 0, 32, 64]) {
      const p = pointAt(track, frac, lateral);
      boxes.push({ x: p.x, y: p.y, taken: 0 });
    }
    return { frac, boxes };
  });
  track.boostPads = def.pads.map((frac, i) => {
    const p = pointAt(track, frac, i % 2 ? 34 : -34);
    return { x: p.x, y: p.y, angle: p.angle };
  });
  track.props = dressStreet(track, def.seed, def.propKinds);
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of samples) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  track.bounds = { minX, minY, maxX, maxY };
  return track;
}

export const TRACKS = [
  buildTrack({
    id: 'wharf', name: 'LANTERN WHARF', seed: 1103,
    tagline: 'Harbour hairpins under 200 paper lanterns',
    ground: '#173a5e', groundAlt: '#1d4670', road: '#3b3f57', kerbA: '#e8452c', kerbB: '#f6ead2',
    accent: '#ffb43a', propKinds: ['stall', 'lantern', 'boat', 'crate', 'umbrella'],
    points: [[0, -760], [620, -700], [980, -380], [900, 40], [560, 120], [640, 520], [300, 820], [-260, 860], [-720, 620], [-620, 180], [-940, -60], [-900, -520], [-480, -820]],
    cuts: [[0.315, 0.435, 'FISH-MARKET CUT'], [0.66, 0.775, 'NIGHT-FERRY CUT']],
    itemRows: [0.10, 0.38, 0.62, 0.86], pads: [0.045, 0.27, 0.52, 0.74, 0.95],
  }),
  buildTrack({
    id: 'rooftops', name: 'SPICE ROOFTOPS', seed: 2207,
    tagline: 'Zigzag over chili-and-clove roofs',
    ground: '#2c1e4a', groundAlt: '#37265c', road: '#45405e', kerbA: '#ffcf3f', kerbB: '#8e2de2',
    accent: '#ff7a59', propKinds: ['roof', 'lantern', 'stall', 'kite', 'umbrella'],
    points: [[0, -820], [560, -780], [860, -420], [520, -180], [880, 160], [700, 620], [180, 700], [-60, 380], [-520, 640], [-880, 380], [-760, -80], [-980, -460], [-520, -760]],
    cuts: [[0.205, 0.335, 'CHILI-ROOF CUT'], [0.60, 0.72, 'CLOVE-ROOF CUT']],
    itemRows: [0.08, 0.34, 0.58, 0.84], pads: [0.05, 0.25, 0.48, 0.70, 0.93],
  }),
  buildTrack({
    id: 'canal', name: 'BAMBOO CANAL', seed: 3311,
    tagline: 'Fast sweepers, bamboo and barges',
    ground: '#123d33', groundAlt: '#184c3f', road: '#3a4550', kerbA: '#2fd4a7', kerbB: '#f6ead2',
    accent: '#ffe066', propKinds: ['bamboo', 'boat', 'lantern', 'stall', 'crate'],
    points: [[0, -700], [700, -640], [1020, -200], [820, 300], [380, 420], [520, 820], [-40, 900], [-560, 760], [-520, 300], [-900, 60], [-860, -420], [-420, -700]],
    cuts: [[0.42, 0.545, 'BARGE-GAP CUT'], [0.76, 0.875, 'BAMBOO-SLUICE CUT']],
    itemRows: [0.12, 0.40, 0.66, 0.88], pads: [0.06, 0.29, 0.55, 0.78, 0.96],
  }),
  buildTrack({
    id: 'benteng', name: 'BENTENG BAZAAR', seed: 4417,
    tagline: 'Fortress walls, rampart hairpins',
    ground: '#3d2b1a', groundAlt: '#48341f', road: '#4a4238', kerbA: '#ffb43a', kerbB: '#7a3b12',
    accent: '#ffcf3f', propKinds: ['stall', 'lantern', 'crate', 'umbrella', 'kite'],
    points: [[0, -780], [640, -740], [940, -420], [760, -80], [980, 320], [760, 700], [240, 780], [-60, 460], [-560, 700], [-920, 420], [-840, -120], [-980, -520], [-520, -800]],
    cuts: [[0.235, 0.355, 'RAMPART CUT'], [0.64, 0.76, 'BASTION CUT']],
    itemRows: [0.09, 0.36, 0.60, 0.85], pads: [0.04, 0.26, 0.50, 0.72, 0.94],
  }),
  buildTrack({
    id: 'river', name: 'FIREWORK RIVER', seed: 5521,
    tagline: 'Moonlit S-bends under a sky of sparklers',
    ground: '#141b3d', groundAlt: '#1a2349', road: '#3d3a55', kerbA: '#ff4d8d', kerbB: '#f6ead2',
    accent: '#ff4d8d', propKinds: ['boat', 'lantern', 'kite', 'umbrella', 'stall'],
    points: [[-200, -820], [480, -860], [920, -560], [980, -80], [620, 240], [860, 640], [340, 880], [-300, 800], [-640, 420], [-380, 80], [-820, -180], [-900, -620], [-620, -860]],
    cuts: [[0.30, 0.42, 'SPARKLER CUT'], [0.68, 0.80, 'MOON-BRIDGE CUT']],
    itemRows: [0.11, 0.39, 0.64, 0.87], pads: [0.05, 0.28, 0.53, 0.76, 0.95],
  }),
  buildTrack({
    id: 'moonfest', name: 'MOONFEST HARBOUR', seed: 6637,
    tagline: 'Golden gates over the festival harbour',
    ground: '#10283e', groundAlt: '#16334e', road: '#3d3a55', kerbA: '#ffd23f', kerbB: '#e8452c',
    accent: '#ffd23f', propKinds: ['lantern', 'boat', 'stall', 'kite', 'umbrella'],
    points: [[0, -840], [580, -800], [940, -480], [820, -60], [980, 340], [640, 760], [120, 860], [-180, 520], [-620, 720], [-940, 360], [-780, -140], [-980, -560], [-520, -820]],
    cuts: [[0.26, 0.375, 'MOON-GATE CUT'], [0.68, 0.795, 'TIDE-LANTERN CUT']],
    itemRows: [0.10, 0.37, 0.62, 0.86], pads: [0.045, 0.27, 0.52, 0.74, 0.95],
  }),
];

// Nearest road information for a world point: centreline sample, distance to
// the road centre, and arc-length progress. The shortcut chord competes with
// the centreline and wins when the kart is closer to it.
export function roadInfoAt(track, x, y, nearIndex) {
  let best = null;
  const search = (i) => {
    const p = track.samples[i];
    const d = Math.hypot(p.x - x, p.y - y);
    if (!best || d < best.dist) best = { index: i, dist: d, s: p.s, onCut: false };
  };
  if (nearIndex == null) {
    for (let i = 0; i < SAMPLES; i += 2) search(i);
    const c = best.index;
    for (let k = -3; k <= 3; k++) search(((c + k) % SAMPLES + SAMPLES) % SAMPLES);
  } else {
    for (let k = -46; k <= 46; k++) search(((nearIndex + k) % SAMPLES + SAMPLES) % SAMPLES);
  }
  let bestCut = null;
  track.shortcuts.forEach((cut, cutIndex) => {
    const abx = cut.bx - cut.ax, aby = cut.by - cut.ay;
    const t = Math.max(0, Math.min(1, ((x - cut.ax) * abx + (y - cut.ay) * aby) / (abx * abx + aby * aby)));
    const cx = cut.ax + abx * t, cy = cut.ay + aby * t;
    const cutDist = Math.hypot(x - cx, y - cy);
    if (cutDist < best.dist && t > 0.02 && t < 0.98 && (!bestCut || cutDist < bestCut.dist)) {
      bestCut = {
        index: Math.floor(((cut.fromS + (cut.toS - cut.fromS) * t) / track.length) * SAMPLES) % SAMPLES,
        dist: cutDist, s: cut.fromS + (cut.toS - cut.fromS) * t, onCut: true, cutT: t,
        cutIndex, cutLabel: cut.label,
      };
    }
  });
  return bestCut || best;
}

export function gridSlot(track, slot) {
  // Two columns behind the start line, pole position closest to it.
  const row = Math.floor(slot / 2), col = slot % 2;
  const back = 70 + row * 86;
  const i = ((SAMPLES - Math.floor((back / track.length) * SAMPLES)) % SAMPLES + SAMPLES) % SAMPLES;
  const p = track.samples[i];
  const lateral = col === 0 ? -44 : 44;
  return {
    x: p.x + p.nx * lateral, y: p.y + p.ny * lateral,
    angle: Math.atan2(p.ty, p.tx), index: i, s: -back,
  };
}

export { pointAt };
