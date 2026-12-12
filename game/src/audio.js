// Procedural WebAudio sound: every effect is a small synthesized tone or
// noise puff, so the game ships with no audio files at all. Sound starts on
// the first user gesture, as browsers require, and M toggles mute.

let audioContext = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (audioContext === null) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return null;
    audioContext = new Factory();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

function tone(freqFrom, freqTo, seconds, type, volume, delaySeconds = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const startAt = ctx.currentTime + delaySeconds;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, startAt);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), startAt + seconds);
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + seconds + 0.02);
}

export function playStep() {
  tone(150 + Math.random() * 40, 90, 0.07, 'triangle', 0.05);
}

export function playBump() {
  tone(95, 60, 0.12, 'sine', 0.12);
}

export function playKeyPickup() {
  tone(880, 880, 0.12, 'sine', 0.12);
  tone(1318, 1318, 0.2, 'sine', 0.12, 0.09);
}

export function playFlareThrow() {
  tone(500, 1400, 0.28, 'sawtooth', 0.035);
}

export function playWallBreak() {
  tone(220, 55, 0.3, 'square', 0.08);
  tone(140, 40, 0.38, 'triangle', 0.14, 0.03);
}

export function playCheckpoint() {
  tone(659, 659, 0.16, 'sine', 0.1);
  tone(988, 988, 0.24, 'sine', 0.1, 0.1);
}

export function playWardenTouch() {
  tone(392, 196, 0.45, 'sawtooth', 0.09);
  tone(370, 185, 0.45, 'sawtooth', 0.09, 0.05);
}

export function playPortalLocked() {
  tone(233, 220, 0.18, 'square', 0.06);
  tone(233, 220, 0.18, 'square', 0.06, 0.2);
}

export function playLevelWin() {
  [523, 659, 784, 1046].forEach((freq, i) => tone(freq, freq, 0.34, 'sine', 0.12, i * 0.13));
}
