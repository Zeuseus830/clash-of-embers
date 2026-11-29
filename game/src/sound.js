// Synthesised sound effects with the Web Audio API — no audio files. A whoosh for a swing, a
// thud for a hit, a bright clink for a block, a bell for the round, a boom for the K.O.
// The context wakes on the first key or click, as browsers require; until then, silence.

let ctx = null;

export function initSound() {
  const wake = () => {
    if (ctx === null) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };
  addEventListener('keydown', wake, { once: false });
  addEventListener('pointerdown', wake, { once: false });
}

function tone(freqFrom, freqTo, seconds, type, gain) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + seconds);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

function noise(seconds, filterFreq, gain, type = 'bandpass') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  swing() { noise(0.09, 900, 0.10); },
  swingHeavy() { noise(0.16, 500, 0.16); },
  hit() { tone(160, 55, 0.12, 'sine', 0.35); noise(0.06, 1800, 0.12); },
  hitHeavy() { tone(120, 38, 0.22, 'sine', 0.5); noise(0.1, 900, 0.2); },
  block() { tone(2400, 1900, 0.07, 'square', 0.08); tone(3400, 2800, 0.05, 'square', 0.05); },
  jump() { noise(0.08, 600, 0.05); },
  bell() { tone(1244, 1240, 0.5, 'sine', 0.18); tone(1866, 1860, 0.35, 'sine', 0.08); },
  ko() { tone(90, 26, 0.7, 'sine', 0.6); noise(0.5, 220, 0.3, 'lowpass'); },
  select() { tone(660, 880, 0.08, 'triangle', 0.12); },
};
