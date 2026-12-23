// hud.js — everything readable at a glance: race panel (lap, position,
// timers, cup points), the big Lantern Chain counter, live standings with
// gaps and chain links, item slot, drift-charge
// bar, speed, minimap with the shortcut, event banner, and the menu /
// countdown / podium / cup-standings / champion screens. Dense and
// labelled on purpose.

import { roundRect, drawKart } from './render.js';
import { ITEMS, ITEM_IDS } from './items.js';
import { LAPS, forwardSpeed } from './karts.js';
import { TRACKS } from './tracks.js';
import { nextGate, chainSpeedBonus } from './chain.js';

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(12,12,34,0.94)';
  roundRect(ctx, x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.75)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 13); ctx.stroke();
  if (title) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 13, y + 16);
  }
}

// Shrink a bold label until it fits its card, so nothing ever clips.
function fitFont(ctx, text, maxWidth, startPx) {
  let px = startPx;
  ctx.font = `bold ${px}px system-ui, sans-serif`;
  while (px > 9 && ctx.measureText(text).width > maxWidth) {
    px -= 0.5;
    ctx.font = `bold ${px}px system-ui, sans-serif`;
  }
  return px;
}

export function drawRaceHud(ctx, race, viewW, viewH, time) {
  const player = race.player;
  const order = race.order;
  const cup = race.mode === 'cup' && race.cup;

  // Top-left: race identity + lap/position/timers (+ cup points).
  panel(ctx, 14, 12, 322, cup ? 144 : 118,
    cup ? `🏆 CUP RACE ${race.cup.raceIndex + 1}/${TRACKS.length} · ${race.track.name}`
        : `🏮 LANTERN CHAIN GP · ${race.track.name}`);
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(LAPS, player.lap)}/${LAPS}`, 28, 62);
  ctx.fillStyle = player.position === 1 ? '#7ee83f' : '#ffb43a';
  ctx.fillText(`POS ${player.position}/12`, 182, 62);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`⏱ ${formatTime(race.time)}`, 28, 98);
  ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, 140, 98);
  const ahead = order[player.position - 2];
  const behind = order[player.position];
  ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(ahead ? `▲ ${ahead.racer.name} +${Math.max(0, (ahead.total - player.total) / 46).toFixed(1)}s` : '▲ LEADING THE RACE', 28, 118);
  ctx.fillStyle = '#ffb3c8';
  ctx.fillText(behind ? `▼ ${behind.racer.name} -${Math.max(0, (player.total - behind.total) / 46).toFixed(1)}s` : '▼ LAST — ITEMS GET STRONGER', 182, 118);
  if (cup) {
    const leader = race.cup.standings[0];
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`🏆 CUP PTS ${race.cup.points[player.slot]} · LEADER ${leader.racer.name} ${race.cup.points[leader.slot]}`, 28, 140);
  }

  // Top-centre: the Lantern Chain counter — the mechanic, big and labelled.
  {
    const gate = nextGate(race.track, player, race.time);
    const cw = 356, cx = viewW / 2 - cw / 2;
    panel(ctx, cx, 12, cw, 74, '');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = player.chainFlashT > 0 ? '#fff3b0' : '#ffd23f';
    ctx.font = 'bold 31px system-ui, sans-serif';
    ctx.fillText(player.chain > 0 ? `🏮 LANTERN CHAIN ×${player.chain}` : '🏮 LANTERN CHAIN ×0', viewW / 2, 38);
    ctx.fillStyle = gate.gold ? '#7ee83f' : '#ffb3c8';
    const gateText = gate.gold
      ? `NEXT GATE ${gate.idx + 1} GOLD ${gate.flipsIn.toFixed(1)}s — DRIFT IT!`
      : `NEXT GATE ${gate.idx + 1} DARK ${gate.flipsIn.toFixed(1)}s — WAIT / CUT!`;
    const sub = player.chain > 0
      ? `+${chainSpeedBonus(player)} SPEED${player.chain >= 3 ? ' · GOLDEN CUT OPEN' : ''} · ${gateText}`
      : gateText;
    fitFont(ctx, sub, cw - 24, 14.5);
    ctx.fillText(sub, viewW / 2, 68);
    // Chain timer bar: links fade if you stop feeding them.
    if (player.chain > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      roundRect(ctx, cx + 18, 78, cw - 36, 5, 3); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      roundRect(ctx, cx + 18, 78, (cw - 36) * Math.max(0, Math.min(1, player.chainT / 16)), 5, 3); ctx.fill();
    }
  }

  // Top-right: live standings, all twelve, with colour chips.
  const sw = 196, sx = viewW - sw - 14;
  panel(ctx, sx, 12, sw, 32 + 12 * 22, cup ? `🏆 CUP ${race.cup.raceIndex + 1}/${TRACKS.length} · LIVE` : '🏁 LIVE STANDINGS');
  order.forEach((kart, i) => {
    const y = 52 + i * 22;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.30)';
      roundRect(ctx, sx + 6, y - 10, sw - 12, 20, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(sx + 22, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#10101e'; ctx.font = 'bold 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), sx + 22, y + 0.5);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(kart.racer.name + (kart.chain ? ` 🏮${kart.chain}` : ''), sx + 38, y);
    ctx.font = '12.5px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'right';
    const gap = race.phase === 'countdown' ? 'READY' : i === 0 ? 'LEADER' : `+${Math.max(0, (order[0].total - kart.total) / 46).toFixed(1)}s`;
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : gap, sx + sw - 12, y);
  });

  // Bottom-left: item slot + drift charge + speed.
  panel(ctx, 14, viewH - 172, 322, 126, '🎁 ITEM  [E / CLICK]');
  const item = player.item ? ITEMS[player.item] : null;
  ctx.fillStyle = item ? item.color : 'rgba(255,255,255,0.14)';
  roundRect(ctx, 28, viewH - 134, 62, 52, 10); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  roundRect(ctx, 28, viewH - 134, 62, 52, 10); ctx.stroke();
  ctx.font = '34px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(item ? item.icon : '·', 59, viewH - 106);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  fitFont(ctx, item ? item.name : 'NO ITEM — HIT A ? BOX', 158, 17);
  ctx.fillText(item ? item.name : 'NO ITEM — HIT A ? BOX', 102, viewH - 122);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(item ? item.blurb : 'back draws stronger items', 102, viewH - 100);
  // Drift charge bar: blue sparks then orange flames.
  const charge = Math.min(1, player.driftCharge / 1.35);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(player.drifting ? (player.driftTier >= 2 ? '🔥 DRIFT BOOST READY — RELEASE!' : player.driftTier >= 1 ? '✨ SPARK BOOST READY' : '💨 DRIFTING… CHARGING') : 'DRIFT [SHIFT] → RELEASE FOR BOOST', 28, viewH - 72);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 28, viewH - 64, 200, 13, 6); ctx.fill();
  const grad = ctx.createLinearGradient(28, 0, 228, 0);
  grad.addColorStop(0, '#4da3ff'); grad.addColorStop(0.5, '#ffd23f'); grad.addColorStop(1, '#ff5252');
  ctx.fillStyle = grad;
  if (charge > 0.01) { roundRect(ctx, 28, viewH - 64, 200 * charge, 13, 6); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(Math.abs(forwardSpeed(player)) * 0.32)} km/h`, 326, viewH - 84);
  if (player.boostT > 0) {
    ctx.fillStyle = '#ff8a1e'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('🔥 BOOST!', 326, viewH - 108);
  }
  if (player.shieldT > 0) {
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`⭐ SHIELD ${player.shieldT.toFixed(0)}s`, 102, viewH - 80);
  }

  drawMinimap(ctx, race, viewW - 214, viewH - 214, 200, 168);

  // Centre event banner (pickups, spins, lap calls).
  if (race.banner && race.bannerT > 0 && race.phase === 'race') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.bannerT);
    ctx.font = 'bold 30px system-ui, sans-serif';
    const w = ctx.measureText(race.banner).width + 44;
    ctx.fillStyle = 'rgba(12,12,34,0.88)';
    roundRect(ctx, viewW / 2 - w / 2, 168, w, 52, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    roundRect(ctx, viewW / 2 - w / 2, 168, w, 52, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(race.banner, viewW / 2, 195);
    ctx.restore();
  }
  if (player.wrongWay) {
    ctx.fillStyle = '#ff5252'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ WRONG WAY!', viewW / 2, viewH / 2 - 90);
  }
  if (player.offRoad && race.phase === 'race') {
    ctx.fillStyle = 'rgba(255,180,58,0.95)'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(player.onCut ? '⚡ SHORTCUT!' : 'OFF ROAD — SLOWED', viewW / 2, viewH - 64);
  } else if (player.onCut) {
    ctx.fillStyle = '#7ee83f'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${player.chain >= 3 ? '🏮 GOLDEN CUT' : '⚡'} ${player.cutLabel || race.track.shortcut.label} — CUTTING THE LOOP!`, viewW / 2, viewH - 64);
  }

  // Controls strip.
  ctx.fillStyle = 'rgba(10,10,28,0.78)';
  ctx.fillRect(0, viewH - 34, viewW, 34);
  ctx.fillStyle = '#e8ecff'; ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD / ARROWS drive · SHIFT or SPACE drift→boost · E or CLICK use item · P pause · R restart · M mute · 1-6 track · C cup', viewW / 2, viewH - 17);
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, '🗺 TRACK MAP');
  const b = race.track.bounds;
  const scale = Math.min((w - 26) / (b.maxX - b.minX), (h - 52) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + 24 + (h - 34) / 2 - ((b.minY + b.maxY) / 2) * scale;
  const px = (wx) => ox + wx * scale, py = (wy) => oy + wy * scale;
  ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 4; ctx.setLineDash([4, 4]);
  for (const cut of race.track.shortcuts) {
    ctx.beginPath();
    ctx.moveTo(px(cut.ax), py(cut.ay));
    ctx.lineTo(px(cut.bx), py(cut.by));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const gate of race.track.gates) {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(px(gate.x), py(gate.y), 3.2, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.samples.forEach((p, i) => {
    if (i % 6) return;
    if (i === 0) ctx.moveTo(px(p.x), py(p.y)); else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.closePath(); ctx.stroke();
  const s0 = race.track.samples[0];
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(px(s0.x) - 4, py(s0.y) - 4, 8, 8);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 6 : 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#10101e'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('⚡ = 2 shortcuts · ● = gates', x + 12, y + h - 12);
}

export function drawCountdown(ctx, race, viewW, viewH) {
  const t = race.countT;
  const label = t > 2 ? '3' : t > 1 ? '2' : t > 0 ? '1' : 'GO!';
  ctx.fillStyle = 'rgba(10,10,28,0.45)';
  ctx.fillRect(0, 0, viewW, viewH);
  // Start lights.
  const lit = t > 2 ? 1 : t > 1 ? 2 : t > 0 ? 3 : 0;
  panel(ctx, viewW / 2 - 230, 96, 460, 92, '');
  ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cup = race.mode === 'cup' && race.cup;
  const head = cup
    ? `🏆 CUP RACE ${race.cup.raceIndex + 1}/${TRACKS.length} · ${race.track.name} · ${LAPS} LAPS · 12 KARTS`
    : `${race.track.name} · ${LAPS} LAPS · 12 KARTS`;
  fitFont(ctx, head, 436, 21);
  ctx.fillText(head, viewW / 2, 122);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = t <= 0 ? '#2fd45e' : i < lit ? '#ff3b30' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(viewW / 2 - 52 + i * 52, 160, 19, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillStyle = t <= 0 ? '#2fd45e' : '#ffffff';
  ctx.strokeStyle = 'rgba(10,10,28,0.9)'; ctx.lineWidth = 10;
  ctx.strokeText(label, viewW / 2, viewH / 2 - 40);
  ctx.fillText(label, viewW / 2, viewH / 2 - 40);
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Hold W to launch · 🏮 drift GOLD gates to chain speed · dark gate breaks it · ⚡ 2 shortcuts', viewW / 2, viewH / 2 + 26);
}

export function drawMenu(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = 'rgba(60,20,0,0.95)'; ctx.lineWidth = 9;
  ctx.strokeText('🏮 LANTERN CHAIN GRAND PRIX 🏮', viewW / 2, 50);
  ctx.fillText('🏮 LANTERN CHAIN GRAND PRIX 🏮', viewW / 2, 50);
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  fitFont(ctx, '6 tracks · 12 karts · 12 comeback items · 12 shortcuts · 🏮 drift GOLD gates to chain speed — a DARK gate breaks the chain', viewW - 40, 19);
  ctx.fillText('6 tracks · 12 karts · 12 comeback items · 12 shortcuts · 🏮 drift GOLD gates to chain speed — a DARK gate breaks the chain', viewW / 2, 88);

  // Mode toggle: single race on the picked track, or the 6-race cup.
  const modes = [
    { mode: 'single', label: '🏁 SINGLE RACE' },
    { mode: 'cup', label: '🏆 LANTERN CHAIN CUP — 6 RACES' },
  ];
  race.modeButtons = modes.map((m, i) => {
    const w = 340, h = 44, x = viewW / 2 - 348 + i * 356, y = 104;
    const selected = race.mode === m.mode;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.92)' : 'rgba(12,12,34,0.88)';
    roundRect(ctx, x, y, w, h, 13); ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = selected ? 3.5 : 2;
    roundRect(ctx, x, y, w, h, 13); ctx.stroke();
    ctx.fillStyle = selected ? '#3a2400' : '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(m.label, x + w / 2, y + h / 2 + 1);
    return { x, y, w, h, mode: m.mode };
  });

  // Six track cards with real outlines.
  const cardW = Math.min(202, viewW / 6 - 15), cardH = 224;
  const startX = viewW / 2 - (cardW * 6 + 70) / 2;
  TRACKS.forEach((track, i) => {
    const x = startX + i * (cardW + 14), y = 160;
    const selected = race.track === track;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.20)' : 'rgba(12,12,34,0.88)';
    roundRect(ctx, x, y, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 4 : 2;
    roundRect(ctx, x, y, cardW, cardH, 16); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    fitFont(ctx, `${i + 1} · ${track.name}`, cardW - 18, 19);
    ctx.fillText(`${i + 1} · ${track.name}`, x + cardW / 2, y + 24);
    if (race.mode === 'cup') {
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`CUP RACE ${i + 1}`, x + cardW / 2, y + 42);
    }
    const b = track.bounds;
    const scale = Math.min((cardW - 40) / (b.maxX - b.minX), 104 / (b.maxY - b.minY));
    const ox = x + cardW / 2 - ((b.minX + b.maxX) / 2) * scale;
    const oy = y + 104 - ((b.minY + b.maxY) / 2) * scale;
    ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 4; ctx.setLineDash([5, 5]);
    for (const cut of track.shortcuts) {
      ctx.beginPath();
      ctx.moveTo(ox + cut.ax * scale, oy + cut.ay * scale);
      ctx.lineTo(ox + cut.bx * scale, oy + cut.by * scale);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = track.accent; ctx.lineWidth = 7; ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((p, j) => {
      if (j % 6) return;
      if (j === 0) ctx.moveTo(ox + p.x * scale, oy + p.y * scale);
      else ctx.lineTo(ox + p.x * scale, oy + p.y * scale);
    });
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#cfe3ff';
    fitFont(ctx, track.tagline, cardW - 16, 12);
    ctx.fillText(track.tagline, x + cardW / 2, y + 168);
    ctx.fillStyle = '#ffd23f';
    fitFont(ctx, `⚡ ${track.shortcuts[0].label}`, cardW - 16, 12.5);
    ctx.fillText(`⚡ ${track.shortcuts[0].label}`, x + cardW / 2, y + 184);
    fitFont(ctx, `⚡ ${track.shortcuts[1].label}`, cardW - 16, 12.5);
    ctx.fillText(`⚡ ${track.shortcuts[1].label}`, x + cardW / 2, y + 202);
    ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`🏮 ${track.gates.length} gates · ${track.boostPads.length} pads · ${LAPS} laps`, x + cardW / 2, y + 218);
    race.menuCards = race.menuCards || [];
    race.menuCards[i] = { x, y, w: cardW, h: cardH, trackIndex: i };
  });

  // Item legend (2 rows of 6) + how to play.
  const ly = 398;
  panel(ctx, viewW / 2 - 520, ly, 1040, 140, '🎁 TWELVE MARKET ITEMS — the further back you are, the stronger the draw');
  ITEM_IDS.forEach((id, i) => {
    const item = ITEMS[id];
    const x = viewW / 2 - 504 + (i % 6) * 172;
    const y = ly + 34 + Math.floor(i / 6) * 54;
    ctx.fillStyle = item.color;
    roundRect(ctx, x, y, 42, 42, 9); ctx.fill();
    ctx.font = '26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(item.icon, x + 21, y + 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    fitFont(ctx, item.name, 118, 12);
    ctx.fillText(item.name, x + 50, y + 13);
    ctx.fillStyle = '#cfe3ff';
    fitFont(ctx, item.blurb, 118, 11);
    ctx.fillText(item.blurb, x + 50, y + 31);
    ctx.textAlign = 'center';
  });
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.fillStyle = `rgba(47,212,94,${pulse})`;
  roundRect(ctx, viewW / 2 - 280, ly + 152, 560, 54, 15); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(race.mode === 'cup' ? '▶  START THE 6-RACE CUP' : '▶  CLICK OR PRESS ENTER TO RACE', viewW / 2, ly + 180);
  race.startButton = { x: viewW / 2 - 280, y: ly + 152, w: 560, h: 54 };
  ctx.fillStyle = '#cfe3ff'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('1-6 pick track · C toggle cup / single · WASD drive · SHIFT drift gold gates→chain · E item · P pause · M mute', viewW / 2, ly + 228);
}

function drawSteps(ctx, race, top3, sublabels, viewW, baseY, time) {
  const steps = [
    { kart: top3[1], x: viewW / 2 - 250, h: 80, label: '2nd' },
    { kart: top3[0], x: viewW / 2, h: 118, label: '1st' },
    { kart: top3[2], x: viewW / 2 + 250, h: 54, label: '3rd' },
  ];
  for (const step of steps) {
    if (!step.kart) continue;
    ctx.fillStyle = step.label === '1st' ? '#c99612' : step.label === '2nd' ? '#9aa3b8' : '#a86a35';
    roundRect(ctx, step.x - 105, baseY - step.h, 210, step.h, 10); ctx.fill();
    ctx.fillStyle = '#14141f'; ctx.font = 'bold 32px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(step.label, step.x, baseY - step.h / 2);
    const parked = { ...step.kart, x: step.x, y: baseY - step.h - 38, angle: -0.35, slip: 0, spinT: 0, boostT: step.label === '1st' ? 1 : 0, item: null, shieldT: 0 };
    drawKart(ctx, parked, time, 1.5, false);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(step.kart.racer.name, step.x, baseY - step.h - 96);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
    ctx.fillText(sublabels(step.kart), step.x, baseY - step.h - 74);
  }
  // Confetti lanterns.
  for (let i = 0; i < 34; i++) {
    const x = (i * 211 + Math.sin(time * 2 + i) * 24) % viewW;
    const y = (i * 97 + time * 70) % 560;
    ctx.fillStyle = `hsl(${(i * 47) % 360} 90% 64%)`;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 9, 0, 0, 7); ctx.fill();
  }
}

function headline(ctx, text, viewW, y, color, px = 50) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fitFont(ctx, text, viewW - 60, px);
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(40,16,0,0.95)'; ctx.lineWidth = 9;
  ctx.strokeText(text, viewW / 2, y);
  ctx.fillText(text, viewW / 2, y);
}

export function drawPodium(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.66)';
  ctx.fillRect(0, 0, viewW, viewH);
  const order = race.order;
  const player = race.player;
  headline(ctx, player.position === 1
    ? '🏆 YOU WIN THE LANTERN CHAIN GP!'
    : `🏁 FINISHED ${player.position}${['st', 'nd', 'rd'][player.position - 1] || 'th'} OF 12`,
    viewW, 48, player.position === 1 ? '#ffd23f' : '#ffffff');
  ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'center';
  ctx.fillText(`${race.track.name} · ${LAPS} laps · your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, viewW / 2, 86);

  drawSteps(ctx, race, order, (k) => formatTime(k.finishTime), viewW, 322, time);

  // Full results table, all twelve.
  const tx = viewW / 2 - 300, ty = 336;
  panel(ctx, tx, ty, 600, 12 * 20 + 36, '🏁 FINAL RESULTS — crossing the line first is the whole game');
  order.forEach((kart, i) => {
    const y = ty + 42 + i * 20;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.32)';
      roundRect(ctx, tx + 8, y - 10, 584, 20, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(tx + 30, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${kart.racer.name}`, tx + 52, y);
    ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `+${Math.max(0, (order[0].total - kart.total) / 46).toFixed(1)}s back`, tx + 578, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2fd45e';
  roundRect(ctx, viewW / 2 - 250, ty + 12 * 20 + 44, 500, 44, 14); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText('↻  ENTER / CLICK — RACE AGAIN', viewW / 2, ty + 12 * 20 + 67);
  race.startButton = { x: viewW / 2 - 250, y: ty + 12 * 20 + 44, w: 500, h: 44 };
}

// Between cup races: points just earned + the championship table.
export function drawCupStandings(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.70)';
  ctx.fillRect(0, 0, viewW, viewH);
  const cup = race.cup;
  headline(ctx, `🏆 CUP STANDINGS — AFTER RACE ${cup.raceIndex + 1}/${TRACKS.length}`, viewW, 54, '#ffd23f');
  ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'center';
  const next = TRACKS[cup.raceIndex + 1];
  ctx.fillText(`${race.track.name} done · you banked +${cup.lastRacePoints[race.player.slot]} pts · next: ${next ? next.name : '—'}`, viewW / 2, 94);

  const tx = viewW / 2 - 330, ty = 118;
  panel(ctx, tx, ty, 660, 12 * 30 + 44, '🏆 CHAMPIONSHIP — 15 pts for a win, every place pays');
  cup.standings.forEach((kart, i) => {
    const y = ty + 50 + i * 30;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.32)';
      roundRect(ctx, tx + 8, y - 14, 644, 28, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(tx + 34, y, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${kart.racer.name}`, tx + 56, y);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`race ${cup.raceIndex + 1}: P${kart.position} · +${cup.lastRacePoints[kart.slot]} pts`, tx + 300, y);
    ctx.font = 'bold 21px system-ui, sans-serif'; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'right';
    ctx.fillText(`${cup.points[kart.slot]} PTS`, tx + 636, y);
  });
  ctx.textAlign = 'center';
  const pulse = 0.8 + Math.sin(time * 4) * 0.2;
  ctx.fillStyle = `rgba(47,212,94,${pulse})`;
  roundRect(ctx, viewW / 2 - 300, ty + 12 * 30 + 56, 600, 52, 14); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(next ? `▶  ENTER / CLICK — RACE ${cup.raceIndex + 2}/${TRACKS.length}: ${next.name}` : '▶  ENTER / CLICK — FINAL RESULTS', viewW / 2, ty + 12 * 30 + 83);
  race.startButton = { x: viewW / 2 - 300, y: ty + 12 * 30 + 56, w: 600, h: 52 };
}

// End of the cup: champion on the top step, full points table below.
export function drawCupChampion(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.70)';
  ctx.fillRect(0, 0, viewW, viewH);
  const cup = race.cup;
  const champ = cup.standings[0];
  headline(ctx, champ.isPlayer
    ? '🏆 YOU WIN THE LANTERN CHAIN CUP!'
    : `🏆 ${champ.racer.name} WINS THE LANTERN CHAIN CUP!`,
    viewW, 48, '#ffd23f');
  ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'center';
  ctx.fillText(`6 races · 6 tracks · 12 karts · you finished P${cup.standings.indexOf(race.player) + 1} with ${cup.points[race.player.slot]} pts · your best lantern chain ×${race.player.chainBest || 0}`, viewW / 2, 86);

  drawSteps(ctx, race, cup.standings, (k) => `${cup.points[k.slot]} PTS`, viewW, 322, time);

  const tx = viewW / 2 - 300, ty = 336;
  panel(ctx, tx, ty, 600, 12 * 20 + 36, '🏆 FINAL CUP STANDINGS — champion of the night market');
  cup.standings.forEach((kart, i) => {
    const y = ty + 42 + i * 20;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.32)';
      roundRect(ctx, tx + 8, y - 10, 584, 20, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(tx + 30, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${kart.racer.name}`, tx + 52, y);
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'right';
    ctx.fillText(`${cup.points[kart.slot]} PTS`, tx + 578, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2fd45e';
  roundRect(ctx, viewW / 2 - 250, ty + 12 * 20 + 44, 500, 44, 14); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText('↻  ENTER / CLICK — BACK TO MENU', viewW / 2, ty + 12 * 20 + 67);
  race.startButton = { x: viewW / 2 - 250, y: ty + 12 * 20 + 44, w: 500, h: 44 };
}

export function drawPause(ctx, viewW, viewH) {
  ctx.fillStyle = 'rgba(9,9,26,0.66)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 56px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('⏸ PAUSED', viewW / 2, viewH / 2 - 60);
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('P resume · R restart race · 1-6 change track · C cup/single · M mute', viewW / 2, viewH / 2);
  ctx.fillText('WASD drive · SHIFT drift→boost · E / CLICK item', viewW / 2, viewH / 2 + 36);
}
