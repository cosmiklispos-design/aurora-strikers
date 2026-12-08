// Aurora Strikers — synthesized sound, no audio files. A tiny WebAudio
// synth: whistle, boot on ball, goal cheer and UI clicks. Created lazily
// on the first user gesture so browsers never block it.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, when = 0, filterFreq = 1200) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  whistle(long = false) {
    // Two-tone referee whistle.
    this.tone(2350, long ? 0.5 : 0.16, 'square', 0.06);
    this.tone(2350, long ? 0.5 : 0.16, 'square', 0.06, long ? 0.55 : 0.2);
    if (long) this.tone(2350, 0.5, 'square', 0.06, 1.1);
  }

  kick() {
    this.noise(0.09, 0.22, 0, 420);
    this.tone(140, 0.1, 'sine', 0.25, 0, 60);
  }

  goal() {
    this.whistle(false);
    // Crowd swell + a little rising chord.
    this.noise(1.4, 0.16, 0.05, 900);
    this.noise(1.1, 0.1, 0.15, 2400);
    this.tone(523, 0.5, 'triangle', 0.1, 0.1);
    this.tone(659, 0.5, 'triangle', 0.1, 0.18);
    this.tone(784, 0.7, 'triangle', 0.12, 0.26);
  }

  click() {
    this.tone(880, 0.06, 'sine', 0.08);
  }
}
