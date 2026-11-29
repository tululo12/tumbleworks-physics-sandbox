// audio.js: tiny synthesised sounds — no audio files, no network.
// Everything is an oscillator or filtered noise through WebAudio.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  unlock() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  noise(dur, vol = 0.2, lowpass = 1200) {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = lowpass;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      src.start(t0);
    } catch {
      // Ignore.
    }
  }

  click() { this.tone(660, 0.06, 'triangle', 0.08); }
  thud(power) {
    const v = Math.min(0.22, 0.04 + power / 4000);
    this.tone(90 + Math.min(60, power / 20), 0.12, 'sine', v, 55);
  }
  shatter() { this.noise(0.25, 0.16, 5200); this.tone(1180, 0.18, 'triangle', 0.06, 420); }
  explosion() { this.noise(0.7, 0.3, 900); this.tone(70, 0.5, 'sine', 0.22, 32); }
  star() {
    this.tone(880, 0.14, 'sine', 0.12);
    setTimeout(() => this.tone(1318, 0.2, 'sine', 0.12), 110);
  }
}
