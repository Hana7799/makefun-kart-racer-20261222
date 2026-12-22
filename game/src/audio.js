// audio.js — every sound is synthesised with WebAudio: engine hum that follows
// the player's speed, countdown beeps, pickup chimes, drift sparks, boost
// whoosh, the one-spin bonk, and a little gamelan-flavoured music loop.
// M toggles mute. Nothing is loaded from anywhere.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;
let musicTimer = 0;
let musicStep = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master);
  o.start(); o.stop(ctx.currentTime + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}

export const sfx = {
  countBeep(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.16); },
  pickup() { tone(660, 0.09, 'triangle', 0.2); setTimeout(() => tone(990, 0.12, 'triangle', 0.2), 70); },
  useItem() { noiseBurst(0.18, 0.16, 1400); },
  boost() { noiseBurst(0.4, 0.22, 700); tone(220, 0.4, 'sawtooth', 0.08, 660); },
  driftTier(tier) { tone(tier >= 2 ? 1320 : 880, 0.14, 'triangle', 0.18, tier >= 2 ? 1760 : 1170); },
  spin() { tone(520, 0.5, 'square', 0.14, 130); noiseBurst(0.25, 0.14, 500); },
  shieldBlock() { tone(1040, 0.2, 'sine', 0.2, 1560); },
  lap() { tone(784, 0.12, 'triangle', 0.2); setTimeout(() => tone(1046, 0.2, 'triangle', 0.2), 110); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 1318] : [392, 494, 587, 784];
    notes.forEach((n, i) => setTimeout(() => tone(n, 0.34, 'triangle', 0.22), i * 150));
  },
  click() { tone(720, 0.06, 'triangle', 0.14); },
};

// Called every frame: engine pitch from speed, music steps on a timer.
export function updateAudio(speedRatio, racing, dt) {
  if (!ctx) return;
  if (engineOsc) {
    engineOsc.frequency.value = 55 + speedRatio * 165;
    engineGain.gain.value = racing && !muted ? 0.028 + speedRatio * 0.03 : 0;
  }
  if (!racing || muted) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.21;
    // Pelog-ish pentatonic loop over a soft gong every eight steps.
    const scale = [262, 294, 349, 392, 466, 523, 587, 698];
    const pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];
    tone(scale[pattern[musicStep % pattern.length]], 0.3, 'sine', 0.055);
    if (musicStep % 8 === 0) tone(131, 1.1, 'sine', 0.09);
    if (musicStep % 2 === 0) noiseBurst(0.03, 0.02, 6000);
    musicStep++;
  }
}
