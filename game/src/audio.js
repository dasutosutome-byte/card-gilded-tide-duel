// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// The context is only created after a user gesture, so the title screen is silent.
let ctx = null, muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.1, delay = 0, freq = 900 } = {}) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  draw()   { noise(0.12, { gain: 0.05, freq: 2400 }); },
  play()   { noise(0.16, { gain: 0.09, freq: 1400 }); tone(520, 0.14, { type: 'triangle', gain: 0.08, slide: 240 }); },
  hit()    { noise(0.2, { gain: 0.16, freq: 420 }); tone(150, 0.22, { type: 'sawtooth', gain: 0.1, slide: -80 }); },
  bigHit() { noise(0.34, { gain: 0.2, freq: 300 }); tone(95, 0.4, { type: 'sawtooth', gain: 0.14, slide: -45 }); tone(660, 0.2, { type: 'triangle', gain: 0.06, delay: 0.03 }); },
  shield() { tone(340, 0.25, { type: 'triangle', gain: 0.1, slide: 180 }); tone(680, 0.3, { type: 'sine', gain: 0.06, delay: 0.05 }); },
  heal()   { [523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: 'sine', gain: 0.09, delay: i * 0.09 })); },
  rot()    { tone(220, 0.35, { type: 'sawtooth', gain: 0.05, slide: -120 }); noise(0.3, { gain: 0.05, freq: 700 }); },
  energy() { tone(880, 0.16, { type: 'triangle', gain: 0.09, slide: 440 }); },
  resonate() { [784, 988, 1175].forEach((f, i) => tone(f, 0.32, { type: 'sine', gain: 0.08, delay: i * 0.06 })); },
  turn()   { tone(392, 0.18, { type: 'triangle', gain: 0.08 }); tone(587, 0.24, { type: 'triangle', gain: 0.08, delay: 0.1 }); },
  hurt()   { tone(196, 0.25, { type: 'square', gain: 0.06, slide: -60 }); },
  win()    { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.42, { type: 'triangle', gain: 0.11, delay: i * 0.14 })); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.1, delay: i * 0.2 })); },
  click()  { tone(700, 0.07, { type: 'triangle', gain: 0.06 }); },
};
