// render.js — draws the night market: ground, road with kerbs and lantern
// strings, the gold/dark lantern gates of the Lantern Chain, stalls and
// boats, both shortcuts, item boxes, boost pads, karts with
// drivers and name tags, projectiles, particles and monsoon rain.
// Everything is canvas shapes; there are no image files.

import { TRACK_WIDTH, SAMPLES } from './tracks.js';
import { gateState } from './chain.js';
import { ITEMS } from './items.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roadPath(ctx, track, offset) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 3) {
    const p = track.samples[i % SAMPLES];
    const x = p.x + p.nx * offset, y = p.y + p.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGround(ctx, race, view) {
  const track = race.track;
  ctx.fillStyle = track.ground;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Checker of darker ground tiles, clipped to the view.
  ctx.fillStyle = track.groundAlt;
  const tile = 190;
  const x0 = Math.floor(view.x / tile) * tile, y0 = Math.floor(view.y / tile) * tile;
  for (let x = x0; x < view.x + view.w; x += tile) {
    for (let y = y0; y < view.y + view.h; y += tile) {
      if (((x / tile) + (y / tile)) % 2 === 0) ctx.fillRect(x, y, tile, tile);
    }
  }
  // Sparkle: water glints / roof tiles / canal light, seeded by position.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let x = x0; x < view.x + view.w; x += 95) {
    for (let y = y0; y < view.y + view.h; y += 95) {
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const f = h - Math.floor(h);
      if (f > 0.55) ctx.fillRect(x + f * 60, y + f * 40, 16, 3);
    }
  }
}

function drawProp(ctx, prop, time) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.rot);
  const r = prop.r;
  if (prop.kind === 'stall') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-r + 4, -r * 0.7 + 6, r * 2, r * 1.4);
    ctx.fillStyle = `hsl(${prop.hue} 65% 42%)`; ctx.fillRect(-r, -r * 0.7, r * 2, r * 1.4);
    ctx.fillStyle = `hsl(${prop.hue} 80% 62%)`;
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * r * 0.4 - r * 0.1, -r * 0.7, r * 0.2, r * 1.4);
    ctx.fillStyle = '#ffe9b0';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-r * 0.7 + i * r * 0.35, r * 0.35, 4.5, 0, 7); ctx.fill(); }
  } else if (prop.kind === 'umbrella') {
    ctx.fillStyle = `hsl(${prop.hue} 75% 55%)`;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
      ctx.closePath();
      ctx.globalAlpha = i % 2 ? 0.75 : 1; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  } else if (prop.kind === 'lantern') {
    const glow = 0.75 + Math.sin(time * 2.4 + prop.seed * 20) * 0.25;
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.7);
    grad.addColorStop(0, `hsla(${prop.hue} 95% 70% / ${0.55 * glow})`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${prop.hue} 90% 62%)`;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.42, r * 0.58, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,0,0.6)'; ctx.lineWidth = 2;
    for (const f of [-0.25, 0, 0.25]) {
      ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(f) * r + 3, r * 0.58, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#7a3b12'; ctx.fillRect(-5, -r * 0.68, 10, 6); ctx.fillRect(-5, r * 0.6, 10, 6);
  } else if (prop.kind === 'boat') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(5, 7, r * 1.5, r * 0.55, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${prop.hue} 55% 38%)`;
    ctx.beginPath();
    ctx.moveTo(-r * 1.5, 0); ctx.quadraticCurveTo(0, -r * 0.75, r * 1.5, 0);
    ctx.quadraticCurveTo(0, r * 0.75, -r * 1.5, 0); ctx.fill();
    ctx.fillStyle = '#e8d9b0'; ctx.fillRect(-r * 0.5, -r * 0.32, r, r * 0.64);
    ctx.fillStyle = `hsl(${(prop.hue + 140) % 360} 80% 55%)`;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, 0); ctx.fill();
  } else if (prop.kind === 'bamboo') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + prop.seed * 5;
      const bx = Math.cos(a) * r * 0.55, by = Math.sin(a) * r * 0.55;
      ctx.fillStyle = i % 2 ? '#2e9e5b' : '#3fbf72';
      ctx.beginPath(); ctx.arc(bx, by, r * 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = '#bff0cd'; ctx.beginPath(); ctx.arc(bx, by, r * 0.13, 0, 7); ctx.fill();
    }
  } else if (prop.kind === 'roof') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-r * 1.3 + 5, -r + 7, r * 2.6, r * 2);
    ctx.fillStyle = `hsl(${prop.hue} 45% 34%)`; ctx.fillRect(-r * 1.3, -r, r * 2.6, r * 2);
    ctx.strokeStyle = `hsl(${prop.hue} 60% 50%)`; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(-r * 1.3, i * r * 0.28); ctx.lineTo(r * 1.3, i * r * 0.28); ctx.stroke();
    }
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
  } else if (prop.kind === 'kite') {
    ctx.fillStyle = `hsl(${prop.hue} 85% 58%)`;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `hsl(${(prop.hue + 180) % 360} 85% 60%)`;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  } else { // crate
    ctx.fillStyle = '#9a6a35'; ctx.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
    ctx.strokeStyle = '#6e4a20'; ctx.lineWidth = 4; ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.7); ctx.lineTo(r * 0.7, r * 0.7);
    ctx.moveTo(r * 0.7, -r * 0.7); ctx.lineTo(-r * 0.7, r * 0.7); ctx.stroke();
    ctx.fillStyle = `hsl(${prop.hue} 85% 58%)`;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawRoad(ctx, race, time) {
  const track = race.track;
  // Shortcuts: packed-earth chords with a painted sign each. A player chain
  // of 3+ lights them gold — the open golden shortcut.
  const golden = (race.player.chain || 0) >= 3;
  ctx.lineCap = 'round';
  for (const cut of track.shortcuts) {
    ctx.strokeStyle = golden ? '#8a6420' : '#6e5636'; ctx.lineWidth = cut.width + 22;
    ctx.beginPath(); ctx.moveTo(cut.ax, cut.ay); ctx.lineTo(cut.bx, cut.by); ctx.stroke();
    ctx.strokeStyle = golden ? '#c9962e' : '#8a6f45'; ctx.lineWidth = cut.width;
    ctx.beginPath(); ctx.moveTo(cut.ax, cut.ay); ctx.lineTo(cut.bx, cut.by); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,176,0.85)'; ctx.lineWidth = 5; ctx.setLineDash([26, 30]);
    ctx.beginPath(); ctx.moveTo(cut.ax, cut.ay); ctx.lineTo(cut.bx, cut.by); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Kerbs: alternating painted blocks just outside the asphalt edge.
  for (const side of [-1, 1]) {
    for (let i = 0; i < SAMPLES; i += 6) {
      const p = track.samples[i];
      const q = track.samples[(i + 6) % SAMPLES];
      ctx.strokeStyle = Math.floor(i / 6) % 2 ? track.kerbA : track.kerbB;
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(p.x + p.nx * side * (TRACK_WIDTH / 2 + 7), p.y + p.ny * side * (TRACK_WIDTH / 2 + 7));
      ctx.lineTo(q.x + q.nx * side * (TRACK_WIDTH / 2 + 7), q.y + q.ny * side * (TRACK_WIDTH / 2 + 7));
      ctx.stroke();
    }
  }
  // Asphalt, then a lighter worn racing band, then centre dashes.
  ctx.lineJoin = 'round';
  roadPath(ctx, track, 0);
  ctx.strokeStyle = track.road; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  roadPath(ctx, track, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'; ctx.lineWidth = TRACK_WIDTH * 0.62; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,214,0.5)'; ctx.lineWidth = 5; ctx.setLineDash([34, 42]);
  roadPath(ctx, track, 0); ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines so the road boundary reads at a glance.
  for (const side of [-1, 1]) {
    roadPath(ctx, track, side * (TRACK_WIDTH / 2 - 4));
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.stroke();
  }

  // Start / finish checker band + gantry posts.
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = TRACK_WIDTH / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14141c' : '#f6f2e6';
      ctx.fillRect(-cell + r * cell, -TRACK_WIDTH / 2 + c * cell, cell, cell);
    }
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    const gx = s0.x + s0.nx * side * (TRACK_WIDTH / 2 + 26);
    const gy = s0.y + s0.ny * side * (TRACK_WIDTH / 2 + 26);
    ctx.fillStyle = '#2a1e4a'; ctx.fillRect(gx - 9, gy - 9, 18, 18);
    ctx.fillStyle = track.accent; ctx.beginPath(); ctx.arc(gx, gy, 11, 0, 7); ctx.fill();
  }
  // Lantern strings along both edges.
  for (let i = 0; i < SAMPLES; i += 18) {
    const p = track.samples[i];
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (TRACK_WIDTH / 2 + 30);
      const y = p.y + p.ny * side * (TRACK_WIDTH / 2 + 30);
      const hue = (i * 7 + (side > 0 ? 140 : 0)) % 360;
      const glow = 0.7 + Math.sin(time * 3 + i) * 0.3;
      ctx.fillStyle = `hsla(${hue} 95% 65% / ${0.28 * glow})`;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
      ctx.fillStyle = `hsl(${hue} 95% 66%)`;
      ctx.beginPath(); ctx.ellipse(x, y, 7, 10, 0, 0, 7); ctx.fill();
    }
  }

  // Shortcut signs again on top of the asphalt so they never hide under it.
  for (const cut of track.shortcuts) {
    const mx = cut.ax + (cut.bx - cut.ax) * 0.55, my = cut.ay + (cut.by - cut.ay) * 0.55;
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = 'rgba(16,12,32,0.92)';
    roundRect(ctx, -132, -21, 264, 42, 10); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; roundRect(ctx, -132, -21, 264, 42, 10); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${golden ? '🏮 GOLDEN CUT' : '⚡ SHORTCUT'} · ${cut.label}`, 0, 1);
    ctx.restore();
  }
}

// The eight lantern gates: two big lanterns on posts over the road, a gold
// band across the asphalt while the gate burns gold, grey and dim when dark.
// Drift a gold gate to grow your chain; a dark gate breaks it (chain.js).
function drawGates(ctx, race, time) {
  for (const gate of race.track.gates) {
    const { gold, flipsIn } = gateState(gate.idx, race.time);
    const half = TRACK_WIDTH / 2 + 24;
    const ax = gate.x + gate.nx * half, ay = gate.y + gate.ny * half;
    const bx = gate.x - gate.nx * half, by = gate.y - gate.ny * half;
    // Band across the road + arch line between the posts.
    ctx.lineCap = 'round';
    ctx.strokeStyle = gold ? 'rgba(255,210,63,0.34)' : 'rgba(120,125,150,0.20)';
    ctx.lineWidth = 30;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = gold ? '#ffd23f' : 'rgba(150,155,180,0.75)';
    ctx.lineWidth = gold ? 6 : 4;
    if (!gold) ctx.setLineDash([12, 12]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
    // Posts + big lanterns, gold and glowing or dark and grey.
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      ctx.fillStyle = '#2a1e4a';
      ctx.fillRect(px - 7, py - 7, 14, 14);
      if (gold) {
        const glow = 0.8 + Math.sin(time * 5 + gate.idx) * 0.2;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, 58);
        grad.addColorStop(0, `rgba(255,210,63,${0.75 * glow})`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(px, py, 58, 0, 7); ctx.fill();
      }
      ctx.fillStyle = gold ? '#ffb43a' : '#565b73';
      ctx.beginPath(); ctx.ellipse(px, py, 17, 23, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = gold ? '#fff3b0' : 'rgba(200,205,230,0.5)';
      ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(90,40,0,0.55)'; ctx.lineWidth = 2;
      for (const f of [-0.45, 0, 0.45]) {
        ctx.beginPath(); ctx.ellipse(px, py, Math.abs(f) * 17 + 3, 23, 0, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = gold ? '#7a3b12' : '#33364d';
      ctx.fillRect(px - 7, py - 28, 14, 7); ctx.fillRect(px - 7, py + 21, 14, 7);
    }
    // Label pill at the gate centre, readable at thumbnail size.
    const label = gold ? `🏮 GATE ${gate.idx + 1} · GOLD ${flipsIn.toFixed(0)}s`
                       : `GATE ${gate.idx + 1} · DARK ${flipsIn.toFixed(0)}s`;
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 26;
    ctx.fillStyle = gold ? 'rgba(58,36,0,0.92)' : 'rgba(16,16,34,0.85)';
    roundRect(ctx, gate.x - w / 2, gate.y - 17, w, 34, 10); ctx.fill();
    ctx.strokeStyle = gold ? '#ffd23f' : 'rgba(150,155,180,0.8)';
    ctx.lineWidth = 3;
    roundRect(ctx, gate.x - w / 2, gate.y - 17, w, 34, 10); ctx.stroke();
    ctx.fillStyle = gold ? '#ffd23f' : '#aab0cc';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, gate.x, gate.y + 1);
  }
}

function drawBoostPads(ctx, race, time) {
  for (const pad of race.track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(0,229,255,${0.30 * pulse})`;
    roundRect(ctx, -46, -34, 92, 68, 12); ctx.fill();
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 4;
    roundRect(ctx, -46, -34, 92, 68, 12); ctx.stroke();
    ctx.fillStyle = '#dffaff';
    for (const ox of [-26, 0, 26]) {
      ctx.beginPath();
      ctx.moveTo(ox - 9, -20); ctx.lineTo(ox + 11, 0); ctx.lineTo(ox - 9, 20);
      ctx.lineTo(ox - 2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#06303a'; ctx.fillText('BOOST', 0, 30);
    ctx.restore();
  }
}

function drawItemBoxes(ctx, race, time) {
  for (const row of race.track.itemRows) {
    for (const box of row.boxes) {
      if (box.taken > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
        roundRect(ctx, box.x - 17, box.y - 17, 34, 34, 8); ctx.stroke();
        continue;
      }
      const bob = Math.sin(time * 3.4 + box.x * 0.02) * 4;
      ctx.save();
      ctx.translate(box.x, box.y + bob);
      ctx.rotate(Math.sin(time * 2 + box.y * 0.01) * 0.16);
      const grad = ctx.createLinearGradient(-20, -20, 20, 20);
      grad.addColorStop(0, '#ffe066'); grad.addColorStop(0.5, '#ff8a1e'); grad.addColorStop(1, '#ff4d8d');
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, -19, -14, 40, 40, 9); ctx.fill();
      ctx.fillStyle = grad;
      roundRect(ctx, -20, -20, 40, 40, 9); ctx.fill();
      ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3.5;
      roundRect(ctx, -20, -20, 40, 40, 9); ctx.stroke();
      ctx.fillStyle = '#2a1400'; ctx.font = 'bold 27px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      ctx.restore();
    }
  }
}

export function drawKart(ctx, kart, time, scale = 1, showTag = true) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.scale(scale, scale);
  let drawAngle = kart.angle + kart.slip;
  if (kart.spinT > 0) drawAngle += (0.9 - kart.spinT) / 0.9 * Math.PI * 2;  // exactly one turn
  // Shadow + boost flames under the body.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, drawAngle, 0, 7); ctx.fill();
  ctx.rotate(drawAngle);
  if (kart.boostT > 0) {
    const flame = 34 + Math.sin(time * 42 + kart.slot) * 11;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff8a1e'); grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-22, -11); ctx.lineTo(-24 - flame, 0); ctx.lineTo(-22, 11); ctx.closePath(); ctx.fill();
  }
  // Wheels with steering hint on the fronts.
  ctx.fillStyle = '#17171f';
  for (const [wx, wy] of [[16, -17], [16, 17], [-17, -18], [-17, 18]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(kart.slip * 0.7);
    roundRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
    ctx.fillStyle = '#cfd4e6'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#17171f';
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler — painted in the racer's colour.
  ctx.fillStyle = kart.racer.dark;
  roundRect(ctx, -26, -17, 20, 34, 6); ctx.fill();                    // rear / spoiler base
  ctx.fillStyle = kart.racer.color;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(26, -15, 8, -16);
  ctx.lineTo(-16, -15); ctx.quadraticCurveTo(-24, 0, -16, 15);
  ctx.lineTo(8, 16); ctx.quadraticCurveTo(26, 15, 30, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(12, -6); ctx.lineTo(12, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.racer.dark;
  roundRect(ctx, -28, -21, 9, 42, 4); ctx.fill();                     // spoiler wing
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.slot + 1), 15, 0);                        // race number
  // Driver: suit, helmet with visor stripe.
  ctx.fillStyle = kart.racer.dark;
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, 7); ctx.fill();
  ctx.fillStyle = kart.racer.color;
  ctx.beginPath(); ctx.arc(-2, 0, 9.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-11, -2.6, 18, 5.2);
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.arc(3.5, 0, 4.6, -1.1, 1.1); ctx.fill();     // visor
  ctx.restore();

  // Shield bubble + held-item badge + name tag (screen-upright).
  if (kart.shieldT > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y); ctx.scale(scale, scale);
    ctx.strokeStyle = `rgba(255,210,63,${0.65 + Math.sin(time * 7) * 0.3})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,63,0.13)';
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
    ctx.restore();
  }
  if (kart.spinT > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y - 34 * scale);
    ctx.font = `${19 * scale}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('💫', Math.cos(time * 14) * 16 * scale, Math.sin(time * 14) * 6 * scale);
    ctx.restore();
  }
  if (!showTag) return;
  ctx.save();
  ctx.translate(kart.x, kart.y - 46 * scale);
  ctx.font = `bold ${14.5 * scale}px system-ui, sans-serif`;
  const label = `${kart.position} ${kart.racer.name}${kart.chain ? ` 🏮×${kart.chain}` : ''}`;
  const w = ctx.measureText(label).width + 16 * scale;
  ctx.fillStyle = kart.chain >= 3 ? 'rgba(74,48,0,0.94)' : kart.isPlayer ? 'rgba(6,80,66,0.92)' : 'rgba(14,14,30,0.82)';
  roundRect(ctx, -w / 2, -11 * scale, w, 22 * scale, 7 * scale); ctx.fill();
  ctx.fillStyle = kart.racer.color;
  ctx.beginPath(); ctx.arc(-w / 2 + 10 * scale, 0, 5 * scale, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 5 * scale, 1);
  if (kart.item) {
    const item = ITEMS[kart.item];
    ctx.font = `${17 * scale}px system-ui, sans-serif`;
    ctx.fillText(item.icon, w / 2 + 13 * scale, 0);
  }
  ctx.restore();
}

function drawProjectilesAndDrops(ctx, race, time) {
  for (const drop of race.drops) {
    ctx.save(); ctx.translate(drop.x, drop.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(3, 5, 19, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fae2e';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a6b14'; ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.stroke();
    }
    ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠', 0, -24 + Math.sin(time * 5) * 2.5);
    ctx.restore();
  }
  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.kind === 'rocket') {
      ctx.fillStyle = '#ff8a1e';
      ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-30 - Math.sin(time * 40) * 7, 0); ctx.lineTo(-16, 6); ctx.fill();
      ctx.fillStyle = '#2fbf9a'; roundRect(ctx, -16, -10, 32, 20, 7); ctx.fill();
      ctx.strokeStyle = '#0d6b52'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(-6, 10); ctx.moveTo(5, -10); ctx.lineTo(5, 10); ctx.stroke();
      ctx.fillStyle = '#e8452c';
      ctx.beginPath(); ctx.moveTo(16, -8); ctx.lineTo(28, 0); ctx.lineTo(16, 8); ctx.fill();
    } else if (p.kind === 'firework') {
      ctx.fillStyle = '#ff4d8d';
      ctx.beginPath(); ctx.moveTo(-12, -5); ctx.lineTo(-26 - Math.sin(time * 46) * 8, 0); ctx.lineTo(-12, 5); ctx.fill();
      ctx.fillStyle = '#ffd23f'; roundRect(ctx, -13, -8, 26, 16, 6); ctx.fill();
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4, 8); ctx.moveTo(4, -8); ctx.lineTo(4, 8); ctx.stroke();
      ctx.fillStyle = '#ff4d8d';
      ctx.beginPath(); ctx.moveTo(13, -7); ctx.lineTo(24, 0); ctx.lineTo(13, 7); ctx.fill();
      ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✦', 0, -14);
    } else if (p.kind === 'satay') {
      ctx.strokeStyle = '#d9b380'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(32, 0); ctx.stroke();
      for (const ox of [-11, 2, 15]) {
        ctx.fillStyle = '#a85b2a';
        roundRect(ctx, ox - 8, -11, 16, 22, 5); ctx.fill();
        ctx.fillStyle = '#c97b3f'; ctx.fillRect(ox - 8, -11, 16, 7);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-54, 0); ctx.stroke();
    } else {
      ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#5d3a1e';
      for (const [ox, oy] of [[-4, -4], [5, -3], [0, 5]]) {
        ctx.beginPath(); ctx.arc(ox, oy, 3, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-34, 0); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    const f = Math.max(0, p.life / p.max);
    ctx.globalAlpha = f * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.kind === 'smoke' ? (1.6 - f) : 1), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Full world render. camera = {x, y, zoom} centred on the player.
export function drawWorld(ctx, race, camera, viewW, viewH, time) {
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  const view = {
    x: camera.x - viewW / 2 / camera.zoom - 80,
    y: camera.y - viewH / 2 / camera.zoom - 80,
    w: viewW / camera.zoom + 160, h: viewH / camera.zoom + 160,
  };
  drawGround(ctx, race, view);
  for (const prop of race.track.props) {
    if (prop.x > view.x - 90 && prop.x < view.x + view.w + 90 &&
        prop.y > view.y - 90 && prop.y < view.y + view.h + 90) {
      drawProp(ctx, prop, time);
    }
  }
  drawRoad(ctx, race, time);
  drawGates(ctx, race, time);
  drawBoostPads(ctx, race, time);
  drawItemBoxes(ctx, race, time);
  drawProjectilesAndDrops(ctx, race, time);
  // Gamelan gong shockwaves: expanding golden rings.
  for (const wave of race.shockwaves || []) {
    const f = Math.max(0, wave.life / wave.max);
    ctx.strokeStyle = `rgba(255,180,58,${0.85 * f})`; ctx.lineWidth = 9 * f + 2;
    ctx.beginPath(); ctx.arc(wave.x, wave.y, wave.r, 0, 7); ctx.stroke();
    ctx.strokeStyle = `rgba(255,233,176,${0.6 * f})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(wave.x, wave.y, wave.r * 0.72, 0, 7); ctx.stroke();
    ctx.font = '30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🔔', wave.x, wave.y - wave.r - 8);
  }
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  drawParticles(ctx, race);
  ctx.restore();

  if (race.squallT > 0) {
    ctx.strokeStyle = 'rgba(170,200,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + time * 900) % (viewW + 120)) - 60;
      const y = ((i * 271 + time * 1400) % (viewH + 80)) - 40;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,60,140,0.16)';
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
