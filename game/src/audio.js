// Sound, synthesized live with WebAudio — no audio files, no network.
// Every effect is a short oscillator/noise burst; the music is a tiny
// step sequencer (bass + hats + a lead stab) that starts on first input.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.musicTimer = null;
    this.step = 0;
  }

  // Browsers only allow audio after a user gesture; call from any key/click.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  tone({ freq = 440, freqEnd = null, type = 'sine', dur = 0.1, vol = 0.3, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.now() + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.1, vol = 0.3, low = 400, high = 4000, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.now() + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (low + high) / 2;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0);
  }

  punch() { this.noise({ dur: 0.09, vol: 0.5, low: 150, high: 900 }); this.tone({ freq: 160, freqEnd: 60, type: 'triangle', dur: 0.12, vol: 0.5 }); }
  kick() { this.noise({ dur: 0.12, vol: 0.55, low: 100, high: 700 }); this.tone({ freq: 120, freqEnd: 45, type: 'triangle', dur: 0.16, vol: 0.55 }); }
  block() { this.tone({ freq: 900, freqEnd: 700, type: 'square', dur: 0.05, vol: 0.15 }); this.noise({ dur: 0.05, vol: 0.2, low: 2000, high: 5000 }); }
  whiff() { this.noise({ dur: 0.08, vol: 0.12, low: 800, high: 2500 }); }
  jump() { this.tone({ freq: 300, freqEnd: 620, type: 'sine', dur: 0.12, vol: 0.15 }); }
  fireball() { this.noise({ dur: 0.35, vol: 0.3, low: 300, high: 1800 }); this.tone({ freq: 220, freqEnd: 880, type: 'sawtooth', dur: 0.3, vol: 0.12 }); }
  uppercut() { this.tone({ freq: 200, freqEnd: 900, type: 'sawtooth', dur: 0.18, vol: 0.25 }); this.noise({ dur: 0.15, vol: 0.2, low: 500, high: 3000 }); }
  dash() { this.noise({ dur: 0.18, vol: 0.25, low: 400, high: 2200 }); }
  ko() {
    this.tone({ freq: 520, freqEnd: 40, type: 'sawtooth', dur: 0.7, vol: 0.4 });
    this.noise({ dur: 0.5, vol: 0.4, low: 100, high: 800 });
    this.tone({ freq: 1040, freqEnd: 1040, type: 'sine', dur: 0.25, vol: 0.2, when: 0.05 });
  }
  bell() { this.tone({ freq: 1244, dur: 0.5, vol: 0.3 }); this.tone({ freq: 1866, dur: 0.4, vol: 0.15, when: 0.02 }); }
  round() { this.tone({ freq: 660, dur: 0.12, vol: 0.25 }); this.tone({ freq: 880, dur: 0.2, vol: 0.25, when: 0.12 }); }
  ui() { this.tone({ freq: 700, freqEnd: 900, type: 'sine', dur: 0.07, vol: 0.2 }); }

  // --- music: 16-step loop, 132 BPM. Bass riff + hats + sparse lead. ---
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const bpm = 132;
    const stepDur = 60 / bpm / 4;
    // A-minor-ish riff, one bar of 16 steps.
    const bass = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 58.3, 0, 73.4, 0];
    const lead = [0, 0, 440, 0, 0, 523.25, 0, 0, 0, 0, 392, 0, 0, 659.25, 0, 0];
    const tick = () => {
      if (!this.ctx) return;
      const i = this.step % 16;
      if (bass[i]) this.tone({ freq: bass[i], type: 'triangle', dur: stepDur * 1.8, vol: 0.22 });
      if (lead[i]) this.tone({ freq: lead[i], type: 'square', dur: stepDur * 1.4, vol: 0.06 });
      if (i % 4 === 2) this.noise({ dur: 0.03, vol: 0.08, low: 6000, high: 9000 });
      this.step++;
      this.musicTimer = setTimeout(tick, stepDur * 1000);
    };
    tick();
  }
}
