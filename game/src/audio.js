// Pocket Cup — every sound is synthesised with WebAudio, so the game ships
// no audio files and makes no network request.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Create the AudioContext on the first user gesture. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, filterFreq = 1200, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power) {
    this.noise(0.08, 0.25 + power * 0.3, 300);
    this.tone(120, 0.09, 'sine', 0.35, 0, 55);
  }

  pass() {
    this.noise(0.05, 0.16, 500);
  }

  bounce() {
    this.tone(220, 0.06, 'triangle', 0.18, 0, 140);
  }

  post() {
    this.tone(1180, 0.35, 'square', 0.12, 0, 700);
    this.tone(1780, 0.22, 'square', 0.06, 0, 900);
  }

  whistle(long = false) {
    const blows = long ? [0, 0.28, 0.56] : [0];
    for (const at of blows) {
      this.tone(2350, 0.22, 'square', 0.09, at);
      this.tone(2480, 0.22, 'square', 0.05, at);
    }
  }

  click() {
    this.tone(660, 0.05, 'sine', 0.14);
  }

  cheer() {
    // A crowd swell: filtered noise that rises, holds, then falls away.
    this.noise(1.8, 0.5, 900);
    this.noise(1.4, 0.35, 1600, 0.12);
    this.tone(523, 0.5, 'sine', 0.05, 0.05);
    this.tone(659, 0.5, 'sine', 0.05, 0.1);
    this.tone(784, 0.7, 'sine', 0.06, 0.15);
  }

  powerReady() {
    this.tone(440, 0.12, 'sine', 0.16);
    this.tone(660, 0.12, 'sine', 0.16, 0.1);
    this.tone(880, 0.2, 'sine', 0.18, 0.2);
  }
}
