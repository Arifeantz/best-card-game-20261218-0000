// audio.js — every sound is synthesised with WebAudio; no audio files.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted) return;
  const audio = ensureContext();
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  const t = audio.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

function noiseBurst(start, length, gain = 0.08, lowpass = 900) {
  if (muted) return;
  const audio = ensureContext();
  const frames = Math.floor(audio.sampleRate * length);
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = audio.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(audio.destination);
  source.start(audio.currentTime + start);
}

export const sfx = {
  select() { tone(660, 0, 0.08, 'triangle', 0.05); },
  playCard() { noiseBurst(0, 0.12, 0.06, 2400); tone(392, 0.02, 0.16, 'triangle', 0.09); tone(587, 0.09, 0.2, 'triangle', 0.08); },
  draw() { noiseBurst(0, 0.09, 0.04, 3200); },
  clashWin() { tone(523, 0, 0.18, 'square', 0.05); tone(784, 0.08, 0.26, 'square', 0.05); noiseBurst(0, 0.15, 0.05, 1200); },
  clashLose() { tone(220, 0, 0.3, 'sawtooth', 0.05, 130); noiseBurst(0, 0.2, 0.07, 600); },
  hurt() { tone(160, 0, 0.25, 'sawtooth', 0.08, 90); },
  heal() { tone(880, 0, 0.2, 'sine', 0.06); tone(1175, 0.1, 0.3, 'sine', 0.05); },
  weather() { noiseBurst(0, 0.5, 0.035, 700); tone(330, 0, 0.45, 'sine', 0.03, 495); },
  turn() { tone(440, 0, 0.12, 'triangle', 0.07); tone(440, 0.14, 0.12, 'triangle', 0.07); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.45, 'triangle', 0.1)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.5, 'triangle', 0.09)); },
};
