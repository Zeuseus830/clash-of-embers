// All sound is synthesised with WebAudio — no audio files. A tiny bank of
// oscillators and filtered noise covers swings, hits, blocks and the K.O.
// Every call is defensive: if audio is unavailable or still locked behind a
// user gesture, the game simply stays silent instead of throwing.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  // Create or resume the context. Browsers only allow this from a gesture,
  // so callers invoke it on key presses and match starts and accept silence.
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (err) {
      this.ctx = null;
    }
  }

  tone(freq, seconds, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch (err) { /* stay silent */ }
  }

  noise(seconds, { gain = 0.2, from = 3000, to = 300, delay = 0 } = {}) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(from, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + seconds);
      const amp = this.ctx.createGain();
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(this.master);
      src.start(t0);
    } catch (err) { /* stay silent */ }
  }

  swing(big) {
    this.noise(big ? 0.16 : 0.09, { gain: big ? 0.16 : 0.1, from: big ? 900 : 1600, to: 240 });
  }

  hit(big) {
    this.tone(big ? 130 : 170, 0.14, { type: 'sine', gain: 0.5, slideTo: 45 });
    this.noise(0.08, { gain: big ? 0.3 : 0.2, from: 2600, to: 500 });
    if (big) this.tone(70, 0.22, { type: 'triangle', gain: 0.4, slideTo: 34, delay: 0.01 });
  }

  block() {
    this.tone(2200, 0.06, { type: 'square', gain: 0.08, slideTo: 1500 });
    this.noise(0.05, { gain: 0.1, from: 4200, to: 2400 });
  }

  jump() {
    this.tone(280, 0.12, { type: 'sine', gain: 0.07, slideTo: 560 });
  }

  ko() {
    this.tone(220, 0.7, { type: 'sawtooth', gain: 0.3, slideTo: 30 });
    this.noise(0.5, { gain: 0.25, from: 1200, to: 90 });
    this.tone(55, 0.8, { type: 'sine', gain: 0.5, slideTo: 26, delay: 0.05 });
  }

  count(final) {
    if (final) {
      this.tone(880, 0.3, { type: 'square', gain: 0.14 });
      this.tone(1320, 0.34, { type: 'square', gain: 0.1, delay: 0.02 });
    } else {
      this.tone(520, 0.12, { type: 'square', gain: 0.1 });
    }
  }

  ui() {
    this.tone(660, 0.07, { type: 'triangle', gain: 0.12, slideTo: 880 });
  }
}
