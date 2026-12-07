// Pocket Cup — every sound is synthesized with WebAudio. No audio files, no
// network: kicks are pitched sine thumps, whistles are square waves, cheers
// are shaped noise, and the Thunder Shot gets a low sawtooth rumble.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.25, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
  }

  kick() {
    this.tone(150, 0.14, 'sine', 0.5, 48);
    this.noise(0.06, 0.12, 500);
  }

  thud() {
    this.tone(110, 0.1, 'sine', 0.3, 60);
  }

  click() {
    this.tone(660, 0.05, 'square', 0.08);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) this.tone(2350, 0.32, 'square', 0.07, 2250, i * 0.42);
  }

  cheer() {
    this.noise(1.4, 0.3, 800);
    this.noise(1.1, 0.2, 1400, 0.08);
    this.tone(523, 0.5, 'triangle', 0.06, 784, 0.05);
  }

  thunder() {
    this.noise(0.5, 0.4, 300);
    this.tone(90, 0.4, 'sawtooth', 0.25, 40);
  }

  parry() {
    this.tone(220, 0.12, 'sine', 0.35, 90);
    this.noise(0.08, 0.15, 700);
  }
}
