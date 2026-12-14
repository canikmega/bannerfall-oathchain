// Synthesized WebAudio: horns, steel, bowstrings, ember and the oath-chime.
// No audio files, no network.
let ctx = null, master = null;
export function initSound() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.12),
  move: () => { noise(0.12, 0.06, 500); tone(220, 0.1, 'triangle', 0.05, 180); },
  sword: () => { noise(0.14, 0.2, 2600); tone(1400, 0.12, 'square', 0.05, 700); },
  bow: () => { tone(900, 0.16, 'sawtooth', 0.06, 300); noise(0.1, 0.08, 1800, 0.05); },
  ember: () => { noise(0.35, 0.18, 700); tone(160, 0.3, 'sawtooth', 0.08, 60); },
  heal: () => { tone(523, 0.25, 'sine', 0.12); tone(784, 0.35, 'sine', 0.12, null, 0.12); },
  miss: () => noise(0.12, 0.1, 3200),
  death: () => tone(320, 0.5, 'triangle', 0.16, 70),
  chain: () => { tone(1175, 0.3, 'sine', 0.1); tone(1568, 0.4, 'sine', 0.08, null, 0.08); },
  horn: () => { tone(196, 0.7, 'sawtooth', 0.1); tone(294, 0.7, 'sawtooth', 0.08, null, 0.05); },
  victory: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.13, null, i * 0.2)),
};
