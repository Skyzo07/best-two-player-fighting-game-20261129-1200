// Ember Clash — synthesized sound.
// Every sound is made with the Web Audio API at run time: oscillators and
// filtered noise, no audio files. A parry rings higher than a block, a
// counter hit lands with the same thud as any clean hit — the label, not the
// sound, tells you it was a counter.

const MUSIC_STEPS = [
  55.0, 0, 55.0, 65.41, 49.0, 0, 58.27, 73.42,
  55.0, 0, 55.0, 82.41, 49.0, 58.27, 65.41, 73.42,
];

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  unlock() {
    if (this.ctx !== null) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master !== null) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, endFreq, duration, type, gain) {
    if (this.ctx === null || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + duration);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  noise(duration, gain, filterFreq) {
    if (this.ctx === null || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const amp = this.ctx.createGain();
      amp.gain.value = gain;
      source.connect(filter);
      filter.connect(amp);
      amp.connect(this.master);
      source.start(now);
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  punch() {
    this.noise(0.08, 0.5, 900);
    this.tone(160, 60, 0.12, 'sine', 0.5);
  }

  kick() {
    this.noise(0.12, 0.55, 600);
    this.tone(120, 45, 0.18, 'sine', 0.6);
  }

  specialHit() {
    this.noise(0.2, 0.6, 1400);
    this.tone(220, 40, 0.3, 'sawtooth', 0.4);
    this.tone(440, 90, 0.25, 'square', 0.2);
  }

  block() {
    this.tone(1250, 900, 0.06, 'square', 0.18);
    this.noise(0.05, 0.25, 3200);
  }

  // A parry rings higher and brighter than a block: two clear pings, so the
  // timed block sounds like the read it was.
  parry() {
    this.tone(1568, 1568, 0.12, 'square', 0.22);
    this.tone(2093, 2093, 0.18, 'sine', 0.15);
    this.noise(0.06, 0.2, 5200);
  }

  // The fireball's whoosh: a rising sweep with a crackle underneath.
  bolt() {
    this.tone(320, 920, 0.16, 'sawtooth', 0.18);
    this.noise(0.14, 0.3, 2600);
  }

  // The guard shattering: a low crunch and a falling tone, heavier than a
  // block and uglier than a parry — the sound of a defence giving way.
  guardBreak() {
    this.noise(0.18, 0.6, 800);
    this.tone(420, 90, 0.35, 'sawtooth', 0.4);
    this.tone(180, 60, 0.3, 'square', 0.25);
  }

  // The Ember Shove: a short metallic shove — a rising ping over a puff of
  // air — brighter than a block, duller than a parry, so the escape sounds
  // like neither a read nor a failure.
  pushblock() {
    this.noise(0.09, 0.35, 2200);
    this.tone(880, 1320, 0.1, 'square', 0.18);
  }

  swing() {
    this.noise(0.07, 0.16, 1800);
  }

  jump() {
    this.noise(0.09, 0.12, 2400);
    this.tone(300, 520, 0.1, 'sine', 0.08);
  }

  deny() {
    this.tone(220, 180, 0.09, 'square', 0.15);
  }

  bell() {
    this.tone(880, 880, 0.7, 'sine', 0.3);
    this.tone(1318, 1318, 0.55, 'sine', 0.18);
  }

  ko() {
    this.tone(110, 38, 0.9, 'sine', 0.7);
    this.noise(0.5, 0.4, 500);
  }

  select() {
    this.tone(660, 990, 0.08, 'square', 0.15);
  }

  startMusic() {
    if (this.ctx === null || this.musicTimer !== null) return;
    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => this.musicTick(), 210);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  musicTick() {
    if (this.ctx === null || this.muted) return;
    const freq = MUSIC_STEPS[this.musicStep % MUSIC_STEPS.length];
    this.musicStep++;
    if (freq > 0) this.tone(freq, freq, 0.19, 'square', 0.07);
    if (this.musicStep % 2 === 0) this.noise(0.03, 0.05, 6000);
  }
}
