// Generated WebAudio ambience and effects. No audio files, no network.

export class ValeAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.padTimer = 0;
  }

  ensureStarted() {
    if (this.context || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(frequency, seconds, type = 'sine', volume = 0.16, slideTo = null) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  pickup() { this.tone(880, 0.16, 'sine', 0.14, 1320); }
  coin() { this.tone(1175, 0.12, 'triangle', 0.12, 1568); }
  swing() { this.tone(320, 0.1, 'sawtooth', 0.05, 140); }
  hit() { this.tone(180, 0.14, 'square', 0.1, 90); }
  hurt() { this.tone(240, 0.22, 'sawtooth', 0.12, 120); }
  dash() { this.tone(520, 0.16, 'sine', 0.07, 940); }
  bell() { this.tone(659, 1.4, 'sine', 0.2); this.tone(988, 1.1, 'sine', 0.1); }
  quest() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.14), i * 110)); }
  craft() { this.tone(440, 0.25, 'triangle', 0.13, 660); }
  board() { this.tone(392, 0.2, 'triangle', 0.12, 587); }

  /** A slow pentatonic pad that drifts under the whole game. */
  updateAmbience(dt, nightFactor) {
    if (!this.context || this.muted) return;
    this.padTimer -= dt;
    if (this.padTimer > 0) return;
    this.padTimer = 3.6;
    const scale = nightFactor > 0.5 ? [220, 262, 330, 392] : [262, 330, 392, 494];
    const note = scale[Math.floor(Math.random() * scale.length)];
    this.tone(note, 3.4, 'sine', 0.045);
    this.tone(note * 2, 2.6, 'sine', 0.018);
  }
}
