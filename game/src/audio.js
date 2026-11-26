// audio.js — all sound is synthesised with WebAudio, no audio files.
// One job: engine hum, wind, ring chimes, landing thud and alarms, with a
// master mute. Audio only starts after the pilot's first gesture, as browsers
// require; before that every call is a safe no-op.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    windSource: null,
    windGain: null,
    muted: false,
    started: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function startAudio(audio) {
  if (audio.started) return;
  if (!ensureContext(audio)) return;
  audio.started = true;
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  startEngine(audio);
  startWind(audio);
}

function startEngine(audio) {
  const ctx = audio.ctx;
  audio.engineOsc = ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 62;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  audio.engineGain = ctx.createGain();
  audio.engineGain.gain.value = 0.0;
  audio.engineOsc.connect(filter);
  filter.connect(audio.engineGain);
  audio.engineGain.connect(audio.master);
  audio.engineOsc.start();
  const wobble = ctx.createOscillator();
  wobble.type = 'sine';
  wobble.frequency.value = 11;
  const wobbleGain = ctx.createGain();
  wobbleGain.gain.value = 5;
  wobble.connect(wobbleGain);
  wobbleGain.connect(audio.engineOsc.frequency);
  wobble.start();
}

function startWind(audio) {
  const ctx = audio.ctx;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  audio.windSource = ctx.createBufferSource();
  audio.windSource.buffer = buffer;
  audio.windSource.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.6;
  audio.windGain = ctx.createGain();
  audio.windGain.gain.value = 0.0;
  audio.windSource.connect(filter);
  filter.connect(audio.windGain);
  audio.windGain.connect(audio.master);
  audio.windSource.start();
}

// Called every frame while flying: the engine follows the throttle.
export function updateEngineSound(audio, plane) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  audio.engineOsc.frequency.setTargetAtTime(58 + plane.throttle * 46 + plane.speed * 0.12, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(0.028 + plane.throttle * 0.05, t, 0.1);
  audio.windGain.gain.setTargetAtTime(0.008 + (plane.speed / 200) * 0.05, t, 0.2);
}

function tone(audio, frequency, duration, type, volume, when) {
  if (!audio.started || !audio.ctx) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = frequency;
  const gain = ctx.createGain();
  const start = ctx.currentTime + (when || 0);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume || 0.16, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playRingSound(audio, clean) {
  tone(audio, clean ? 880 : 660, 0.5, 'sine', 0.18, 0);
  tone(audio, clean ? 1318 : 880, 0.6, 'sine', 0.14, 0.09);
}

export function playPickupSound(audio) {
  tone(audio, 523, 0.25, 'triangle', 0.16, 0);
  tone(audio, 784, 0.35, 'triangle', 0.16, 0.08);
}

export function playDeliverSound(audio) {
  tone(audio, 659, 0.3, 'triangle', 0.16, 0);
  tone(audio, 988, 0.5, 'triangle', 0.16, 0.1);
  tone(audio, 1318, 0.6, 'sine', 0.12, 0.2);
}

export function playLandSound(audio) {
  tone(audio, 120, 0.4, 'sine', 0.3, 0);
  tone(audio, 392, 0.3, 'triangle', 0.12, 0.15);
}

export function playThudSound(audio) {
  tone(audio, 90, 0.35, 'sine', 0.32, 0);
}

export function playCrashSound(audio) {
  tone(audio, 220, 0.7, 'sawtooth', 0.2, 0);
  tone(audio, 55, 0.9, 'sine', 0.32, 0.05);
}

export function playAlarmSound(audio) {
  tone(audio, 1046, 0.12, 'square', 0.06, 0);
  tone(audio, 1046, 0.12, 'square', 0.06, 0.2);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

// The audio object exposes one small verb per game event, so the other
// modules never touch the WebAudio graph directly.
export function attachVerbs(audio) {
  audio.ring = (clean) => playRingSound(audio, clean);
  audio.pickup = () => playPickupSound(audio);
  audio.deliver = () => playDeliverSound(audio);
  audio.land = () => playLandSound(audio);
  audio.thud = () => playThudSound(audio);
  audio.crash = () => playCrashSound(audio);
  audio.alarm = () => playAlarmSound(audio);
  return audio;
}
