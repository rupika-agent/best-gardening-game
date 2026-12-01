// Moonpetal Garden — synthesized sound effects.
// Every sound is built with the Web Audio API at run time: short oscillator blips and
// filtered noise, no audio files, no network. Audio starts only after the first user
// gesture (browsers require it), and M toggles mute.

export function createSoundBank() {
  return {
    context: null,
    muted: false,
    ensure() {
      if (!this.context) {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        if (!AudioContext) return null;
        this.context = new AudioContext();
      }
      if (this.context.state === 'suspended') void this.context.resume();
      return this.context;
    },
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
    // One short tone: frequency slides from `from` to `to` over `duration` seconds.
    tone(from, to, duration, type = 'sine', volume = 0.12) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    // A burst of filtered noise, used for water splashes.
    noise(duration, volume = 0.1, filterFreq = 1800) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(now);
    },
    plant() {
      this.tone(320, 180, 0.12, 'triangle', 0.12);
    },
    water() {
      this.noise(0.28, 0.12, 1400);
      this.tone(520, 260, 0.18, 'sine', 0.05);
    },
    harvest() {
      this.tone(523, 523, 0.09, 'triangle', 0.12);
      window.setTimeout(() => this.tone(659, 659, 0.09, 'triangle', 0.12), 70);
      window.setTimeout(() => this.tone(784, 784, 0.14, 'triangle', 0.12), 140);
    },
    coin() {
      this.tone(988, 988, 0.08, 'square', 0.05);
      window.setTimeout(() => this.tone(1319, 1319, 0.16, 'square', 0.05), 80);
    },
    pest() {
      this.tone(220, 90, 0.2, 'sawtooth', 0.07);
    },
    error() {
      this.tone(160, 110, 0.15, 'square', 0.05);
    },
    seasonChange() {
      this.tone(392, 392, 0.12, 'sine', 0.1);
      window.setTimeout(() => this.tone(523, 523, 0.12, 'sine', 0.1), 110);
      window.setTimeout(() => this.tone(659, 659, 0.2, 'sine', 0.1), 220);
    },
    click() {
      this.tone(700, 500, 0.05, 'triangle', 0.06);
    },
  };
}
