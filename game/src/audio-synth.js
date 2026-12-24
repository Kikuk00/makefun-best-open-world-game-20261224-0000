// Bellward Atlas — all sound is synthesized with WebAudio: the Great Bell's inharmonic toll,
// mini-bell chimes, footsteps, vehicle engines, pickups, UI ticks and a slow music-box loop.
// No audio files, no network. Audio starts on the first user gesture, as browsers require.

export class BellAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicOn = true;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, { type = 'sine', gain = 0.2, attack = 0.01, decay = 0.4, when = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
  }

  noise({ gain = 0.1, decay = 0.15, filterFreq = 800, when = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * decay));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(this.master);
    src.start(t);
  }

  /** The Great Bell: stacked inharmonic partials with a long bronze decay. */
  greatBell() {
    const base = 196; // G3
    for (const [ratio, gain, decay] of [[1, 0.5, 3.2], [2.02, 0.32, 2.4], [2.74, 0.2, 1.8],
      [3.76, 0.14, 1.2], [5.4, 0.07, 0.7], [0.5, 0.28, 3.6]]) {
      this.tone(base * ratio, { gain, decay, attack: 0.005 });
    }
    this.noise({ gain: 0.06, decay: 0.3, filterFreq: 2400 });
  }

  miniBell(pitch = 1) {
    const base = 587 * pitch; // D5-ish, brighter than the Great Bell
    for (const [ratio, gain, decay] of [[1, 0.3, 1.6], [2.76, 0.16, 1.0], [5.4, 0.06, 0.5]]) {
      this.tone(base * ratio, { gain, decay, attack: 0.004 });
    }
  }

  pickup() { this.tone(880, { gain: 0.16, decay: 0.18 }); this.tone(1318, { gain: 0.14, decay: 0.28, when: 0.07 }); }
  coin() { this.tone(1568, { type: 'triangle', gain: 0.14, decay: 0.12 }); this.tone(2093, { type: 'triangle', gain: 0.12, decay: 0.3, when: 0.06 }); }
  uiTick() { this.tone(660, { type: 'triangle', gain: 0.08, decay: 0.08 }); }
  taskDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, { type: 'triangle', gain: 0.16, decay: 0.5, when: i * 0.11 })); }
  bump() { this.noise({ gain: 0.12, decay: 0.12, filterFreq: 300 }); }
  splash() { this.noise({ gain: 0.08, decay: 0.35, filterFreq: 900 }); }
  footstep(running) { this.noise({ gain: running ? 0.05 : 0.03, decay: 0.07, filterFreq: 500 }); }
  checkpoint() { this.tone(1046, { gain: 0.18, decay: 0.3 }); this.tone(1568, { gain: 0.14, decay: 0.4, when: 0.08 }); }

  /** Continuous engine hum whose pitch follows speed; call every frame while driving. */
  setEngine(speedRatio, kind) {
    if (!this.ctx) return;
    if (speedRatio === null) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      return;
    }
    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = kind === 'boat' ? 'sine' : 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    }
    const base = kind === 'glider' ? 90 : kind === 'boat' ? 55 : 70;
    this.engineOsc.frequency.value = base + Math.abs(speedRatio) * 160;
    this.engineGain.gain.value = 0.015 + Math.abs(speedRatio) * 0.05;
  }

  /** Slow music-box waltz in G major, one note per beat; toggled with N. */
  updateMusic(dt) {
    if (!this.ctx || !this.musicOn) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.62;
    const melody = [392, 494, 587, 494, 440, 587, 659, 587, 392, 494, 587, 784, 659, 587, 494, 440];
    const bass = [196, 147, 165, 196];
    const note = melody[this.noteIndex % melody.length];
    this.tone(note, { type: 'triangle', gain: 0.07, decay: 0.9 });
    if (this.noteIndex % 4 === 0) this.tone(bass[(this.noteIndex / 4) % bass.length], { gain: 0.06, decay: 1.6 });
    this.noteIndex++;
  }
}
