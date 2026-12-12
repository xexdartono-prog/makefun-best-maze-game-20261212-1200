// Tiny WebAudio synth: every sound is an oscillator envelope, no audio files.
let ctx = null;
export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
export const sfx = {
  step: () => tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015),
  gem: () => { tone(1180, 0.12, 'sine', 0.07); tone(1760, 0.16, 'sine', 0.05, null, 0.06); },
  key: () => { tone(660, 0.12, 'triangle', 0.08); tone(990, 0.18, 'triangle', 0.08, null, 0.1); },
  gate: () => tone(140, 0.4, 'sawtooth', 0.04, 70),
  hurt: () => tone(320, 0.25, 'square', 0.06, 110),
  locked: () => { tone(220, 0.1, 'square', 0.05); tone(196, 0.14, 'square', 0.05, null, 0.11); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.08, null, i * 0.16)),
  click: () => tone(840, 0.06, 'sine', 0.05),
};
