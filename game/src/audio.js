// Synthesized sound: no audio files, every cue built from oscillators and
// filtered noise so the game stays a handful of static files.

let ctx = null;
let thrustGain = null;
let master = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  thrustGain = ctx.createGain();
  thrustGain.gain.value = 0;
  noise.connect(filter).connect(thrustGain).connect(master);
  noise.start();
}

export function setThrustLevel(level) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.08);
}

function tone(freq, dur, type, gainValue, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(gain).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function scanPing(progress) {
  tone(620 + progress * 520, 0.16, 'sine', 0.12);
}

export function discoveryChime() {
  tone(660, 0.22, 'sine', 0.14);
  setTimeout(() => tone(880, 0.26, 'sine', 0.14), 90);
  setTimeout(() => tone(1320, 0.4, 'sine', 0.12), 190);
}

export function sampleBlip() {
  tone(980, 0.12, 'triangle', 0.12, 1240);
}

export function alarmBuzz() {
  tone(180, 0.3, 'sawtooth', 0.1, 120);
}

export function landThud() {
  tone(90, 0.3, 'sine', 0.22, 45);
}

export function scoopHum() {
  tone(240, 0.5, 'sine', 0.05, 320);
}

export function uiClick() {
  tone(520, 0.07, 'square', 0.05);
}
