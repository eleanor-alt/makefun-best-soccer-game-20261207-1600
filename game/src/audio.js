// audio.js — every sound in Ember Strikers, synthesised with WebAudio.
// One clear job: sound. No audio files, no network, nothing to load.
// The engine starts lazily on the first user gesture (browsers require it).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdLevel = 0; // 0 quiet .. 1 roaring; decays back toward a base hum
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.startCrowdHum();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** A soft looped crowd bed: filtered noise, kept very quiet. */
  startCrowdHum() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.012;
    this.crowdNoise = src;
    src.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    src.start();
  }

  /** Called every frame so the crowd swells after a goal, then settles. */
  update(dt) {
    if (!this.ctx || !this.crowdGain) return;
    this.crowdLevel = Math.max(0.05, this.crowdLevel - dt * 0.25);
    const target = 0.012 + this.crowdLevel * 0.09;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  cheer() {
    this.crowdLevel = 1;
    this.whistle(2);
  }

  /** Short kick thump: a low sine that drops fast. */
  kick(power = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + 60 * power, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    gain.gain.setValueAtTime(0.5 * power, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** Referee whistle: two detuned square waves through a bandpass. */
  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let b = 0; b < blasts; b++) {
      const t = t0 + b * 0.28;
      for (const freq of [2350, 2480]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        gain.gain.setValueAtTime(0.12, t + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      }
    }
  }

  /** Full-time: three long blasts. */
  fullTimeWhistle() {
    this.whistle(3);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend();
    return this.muted;
  }
}
