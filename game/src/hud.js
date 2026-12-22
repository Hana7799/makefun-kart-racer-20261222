// hud.js — everything readable at a glance: race panel (lap, position,
// timers), live standings with gaps, item slot, drift-charge bar, speed,
// minimap with the shortcut, event banner, and the menu / countdown /
// podium screens. Dense and labelled on purpose.

import { roundRect, drawKart } from './render.js';
import { ITEMS, ITEM_IDS } from './items.js';
import { LAPS, forwardSpeed } from './karts.js';
import { TRACKS } from './tracks.js';

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(12,12,34,0.86)';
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

export function drawRaceHud(ctx, race, viewW, viewH, time) {
  const player = race.player;
  const order = race.order;

  // Top-left: race identity + lap/position/timers.
  panel(ctx, 14, 12, 308, 118, `🏮 PASAR MALAM GP · ${race.track.name}`);
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(LAPS, player.lap)}/${LAPS}`, 28, 62);
  ctx.fillStyle = player.position === 1 ? '#7ee83f' : '#ffb43a';
  ctx.fillText(`POS ${player.position}/8`, 178, 62);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`⏱ ${formatTime(race.time)}`, 28, 98);
  ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, 140, 98);
  const ahead = order[player.position - 2];
  const behind = order[player.position];
  ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(ahead ? `▲ ${ahead.racer.name} +${Math.max(0, (ahead.total - player.total) / 46).toFixed(1)}s` : '▲ LEADING THE RACE', 28, 120 - 2);
  ctx.fillStyle = '#ffb3c8';
  ctx.fillText(behind ? `▼ ${behind.racer.name} -${Math.max(0, (player.total - behind.total) / 46).toFixed(1)}s` : '▼ LAST — ITEMS GET STRONGER', 178, 118);

  // Top-right: live standings, all eight, with colour chips.
  const sw = 196, sx = viewW - sw - 14;
  panel(ctx, sx, 12, sw, 34 + 8 * 24, '🏁 LIVE STANDINGS');
  order.forEach((kart, i) => {
    const y = 56 + i * 24;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.30)';
      roundRect(ctx, sx + 6, y - 11, sw - 12, 22, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(sx + 22, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#10101e'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), sx + 22, y + 0.5);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(kart.racer.name, sx + 38, y);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'right';
    const gap = i === 0 ? 'LEADER' : `+${Math.max(0, (order[0].total - kart.total) / 46).toFixed(1)}s`;
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : gap, sx + sw - 12, y);
  });

  // Bottom-left: item slot + drift charge + speed.
  panel(ctx, 14, viewH - 172, 308, 126, '🎁 ITEM  [E / CLICK]');
  const item = player.item ? ITEMS[player.item] : null;
  ctx.fillStyle = item ? item.color : 'rgba(255,255,255,0.14)';
  roundRect(ctx, 28, viewH - 134, 62, 52, 10); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  roundRect(ctx, 28, viewH - 134, 62, 52, 10); ctx.stroke();
  ctx.font = '34px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(item ? item.icon : '·', 59, viewH - 106);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(item ? item.name : 'NO ITEM — HIT A ? BOX', 102, viewH - 122);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(item ? item.blurb : 'back of the pack draws stronger items', 102, viewH - 100);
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
  ctx.fillText(`${Math.round(Math.abs(forwardSpeed(player)) * 0.32)} km/h`, 312, viewH - 84);
  if (player.boostT > 0) {
    ctx.fillStyle = '#ff8a1e'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('🔥 BOOST!', 312, viewH - 108);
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
    roundRect(ctx, viewW / 2 - w / 2, 140, w, 52, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    roundRect(ctx, viewW / 2 - w / 2, 140, w, 52, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(race.banner, viewW / 2, 167);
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
    ctx.fillText(`⚡ ${race.track.shortcut.label} — CUTTING THE LOOP!`, viewW / 2, viewH - 64);
  }

  // Controls strip.
  ctx.fillStyle = 'rgba(10,10,28,0.78)';
  ctx.fillRect(0, viewH - 34, viewW, 34);
  ctx.fillStyle = '#e8ecff'; ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD / ARROWS drive · SHIFT or SPACE drift→boost · E or CLICK use item · P pause · R restart · M mute · 1/2/3 track', viewW / 2, viewH - 17);
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, '🗺 TRACK MAP');
  const b = race.track.bounds;
  const scale = Math.min((w - 26) / (b.maxX - b.minX), (h - 52) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + 24 + (h - 34) / 2 - ((b.minY + b.maxY) / 2) * scale;
  const px = (wx) => ox + wx * scale, py = (wy) => oy + wy * scale;
  ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 4; ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px(race.track.shortcut.ax), py(race.track.shortcut.ay));
  ctx.lineTo(px(race.track.shortcut.bx), py(race.track.shortcut.by));
  ctx.stroke(); ctx.setLineDash([]);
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
  ctx.fillText('⚡ = shortcut', x + 12, y + h - 12);
}

export function drawCountdown(ctx, race, viewW, viewH) {
  const t = race.countT;
  const label = t > 2 ? '3' : t > 1 ? '2' : t > 0 ? '1' : 'GO!';
  ctx.fillStyle = 'rgba(10,10,28,0.45)';
  ctx.fillRect(0, 0, viewW, viewH);
  // Start lights.
  const lit = t > 2 ? 1 : t > 1 ? 2 : t > 0 ? 3 : 0;
  panel(ctx, viewW / 2 - 190, 96, 380, 92, '');
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${race.track.name} · ${LAPS} LAPS · 8 KARTS`, viewW / 2, 122);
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
  ctx.fillText('Hold W to launch · drift the hairpins · grab a ? box · find the ⚡ shortcut', viewW / 2, viewH / 2 + 26);
}

export function drawMenu(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = 'rgba(60,20,0,0.95)'; ctx.lineWidth = 9;
  ctx.strokeText('🏮 PASAR MALAM GRAND PRIX 🏮', viewW / 2, 74);
  ctx.fillText('🏮 PASAR MALAM GRAND PRIX 🏮', viewW / 2, 74);
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('Drift the lantern wharf · outrun 7 rivals · 3 laps · items flip the race', viewW / 2, 118);

  // Three track cards with real outlines.
  const cardW = Math.min(330, viewW / 3 - 34), cardH = 252;
  const startX = viewW / 2 - (cardW * 3 + 36) / 2;
  TRACKS.forEach((track, i) => {
    const x = startX + i * (cardW + 18), y = 146;
    const selected = race.track === track;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.20)' : 'rgba(12,12,34,0.88)';
    roundRect(ctx, x, y, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 4 : 2;
    roundRect(ctx, x, y, cardW, cardH, 16); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${track.name}`, x + cardW / 2, y + 30);
    const b = track.bounds;
    const scale = Math.min((cardW - 44) / (b.maxX - b.minX), 128 / (b.maxY - b.minY));
    const ox = x + cardW / 2 - ((b.minX + b.maxX) / 2) * scale;
    const oy = y + 118 - ((b.minY + b.maxY) / 2) * scale;
    ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 4; ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(ox + track.shortcut.ax * scale, oy + track.shortcut.ay * scale);
    ctx.lineTo(ox + track.shortcut.bx * scale, oy + track.shortcut.by * scale);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = track.accent; ctx.lineWidth = 7; ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((p, j) => {
      if (j % 6) return;
      if (j === 0) ctx.moveTo(ox + p.x * scale, oy + p.y * scale);
      else ctx.lineTo(ox + p.x * scale, oy + p.y * scale);
    });
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#cfe3ff'; ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillText(track.tagline, x + cardW / 2, y + 196);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13.5px system-ui, sans-serif';
    ctx.fillText(`⚡ ${track.shortcut.label} · ${track.boostPads.length} boost pads · ${track.itemRows.length} item rows`, x + cardW / 2, y + 222);
    race.menuCards = race.menuCards || [];
    race.menuCards[i] = { x, y, w: cardW, h: cardH, trackIndex: i };
  });

  // Item legend + how to play.
  const ly = 146 + cardH + 22;
  panel(ctx, viewW / 2 - 520, ly, 1040, 108, '🎁 SIX MARKET ITEMS — the further back you are, the stronger the draw');
  ITEM_IDS.forEach((id, i) => {
    const item = ITEMS[id];
    const x = viewW / 2 - 500 + i * 172;
    ctx.fillStyle = item.color;
    roundRect(ctx, x, ly + 34, 44, 44, 9); ctx.fill();
    ctx.font = '27px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(item.icon, x + 22, ly + 57);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(item.name, x + 52, ly + 48);
    ctx.fillStyle = '#cfe3ff'; ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillText(item.blurb, x + 52, ly + 68);
    ctx.textAlign = 'center';
  });
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.fillStyle = `rgba(47,212,94,${pulse})`;
  roundRect(ctx, viewW / 2 - 250, ly + 124, 500, 56, 15); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO RACE', viewW / 2, ly + 153);
  race.startButton = { x: viewW / 2 - 250, y: ly + 124, w: 500, h: 56 };
}

export function drawPodium(ctx, race, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(9,9,26,0.66)';
  ctx.fillRect(0, 0, viewW, viewH);
  const order = race.order;
  const player = race.player;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = player.position === 1 ? '#ffd23f' : '#ffffff';
  ctx.strokeStyle = 'rgba(40,16,0,0.95)'; ctx.lineWidth = 9;
  const headline = player.position === 1
    ? '🏆 YOU WIN THE PASAR MALAM GP!'
    : `🏁 FINISHED ${player.position}${['st', 'nd', 'rd'][player.position - 1] || 'th'} OF 8`;
  ctx.strokeText(headline, viewW / 2, 66);
  ctx.fillText(headline, viewW / 2, 66);
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`${race.track.name} · ${LAPS} laps · your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, viewW / 2, 106);

  // Podium steps with the top three karts parked on them.
  const steps = [
    { kart: order[1], x: viewW / 2 - 250, h: 92, label: '2nd' },
    { kart: order[0], x: viewW / 2, h: 140, label: '1st' },
    { kart: order[2], x: viewW / 2 + 250, h: 62, label: '3rd' },
  ];
  const baseY = 398;
  for (const step of steps) {
    if (!step.kart) continue;
    ctx.fillStyle = step.label === '1st' ? '#c99612' : step.label === '2nd' ? '#9aa3b8' : '#a86a35';
    roundRect(ctx, step.x - 105, baseY - step.h, 210, step.h, 10); ctx.fill();
    ctx.fillStyle = '#14141f'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(step.label, step.x, baseY - step.h / 2);
    const parked = { ...step.kart, x: step.x, y: baseY - step.h - 42, angle: -0.35, slip: 0, spinT: 0, boostT: step.label === '1st' ? 1 : 0, item: null, shieldT: 0 };
    drawKart(ctx, parked, time, 1.55, false);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(step.kart.racer.name, step.x, baseY - step.h - 104);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
    ctx.fillText(formatTime(step.kart.finishTime), step.x, baseY - step.h - 80);
  }
  // Confetti lanterns.
  for (let i = 0; i < 34; i++) {
    const x = (i * 211 + Math.sin(time * 2 + i) * 24) % viewW;
    const y = (i * 97 + time * 70) % (viewH - 120);
    ctx.fillStyle = `hsl(${(i * 47) % 360} 90% 64%)`;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 9, 0, 0, 7); ctx.fill();
  }

  // Full results table.
  const tx = viewW / 2 - 300, ty = 412;
  panel(ctx, tx, ty, 600, 8 * 24 + 40, '🏁 FINAL RESULTS — crossing the line first is the whole game');
  order.forEach((kart, i) => {
    const y = ty + 48 + i * 24;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(18,194,160,0.32)';
      roundRect(ctx, tx + 8, y - 12, 584, 24, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(tx + 30, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${kart.racer.name}`, tx + 52, y);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff'; ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `+${Math.max(0, (order[0].total - kart.total) / 46).toFixed(1)}s back`, tx + 578, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2fd45e';
  roundRect(ctx, viewW / 2 - 250, ty + 8 * 24 + 48, 500, 44, 14); ctx.fill();
  ctx.fillStyle = '#062b14'; ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText('↻  ENTER / CLICK — RACE AGAIN', viewW / 2, ty + 8 * 24 + 71);
  race.startButton = { x: viewW / 2 - 250, y: ty + 8 * 24 + 48, w: 500, h: 44 };
}

export function drawPause(ctx, viewW, viewH) {
  ctx.fillStyle = 'rgba(9,9,26,0.66)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 56px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('⏸ PAUSED', viewW / 2, viewH / 2 - 60);
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('P resume · R restart race · 1/2/3 change track · M mute', viewW / 2, viewH / 2);
  ctx.fillText('WASD drive · SHIFT drift→boost · E / CLICK item', viewW / 2, viewH / 2 + 36);
}
