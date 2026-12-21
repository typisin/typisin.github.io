// The bass transient, the upper crack and the pitched tail have independent envelopes.
class JumpSound {
  constructor() {
    this.enabled = true;
    try { this.enabled = localStorage.getItem('bgh-sky-jump-best-sound') !== 'false'; } catch {}
  }

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const ctx = this.ctx = new AudioContext({latencyHint:'interactive'});
        this.master = ctx.createGain();
        this.master.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .22), ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        // Keep the transient independent of the procedural course.
        let seed = 198;
        for (let i = 0; i < data.length; i++) {
          seed = (1664525 * seed + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { this.enabled = false; }
  }

  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 1 : 0, this.ctx.currentTime, .006);
    try { localStorage.setItem('bgh-sky-jump-best-sound', this.enabled); } catch {}
    this.note(660, 990, .12, .16);
  }

  note(hz, to, level, length, delay = 0, type = 'sine') {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const env = c.createGain();
    const noise = type === 'noise';
    const src = noise ? c.createBufferSource() : c.createOscillator();
    if (noise) {
      src.buffer = this.noise;
      const eq = c.createBiquadFilter();
      eq.type = 'bandpass';
      eq.frequency.value = hz;
      src.connect(eq).connect(env);
    } else {
      src.type = type;
      src.frequency.setValueAtTime(hz, t);
      src.frequency.exponentialRampToValueAtTime(to, t + length * .62);
      src.connect(env);
    }
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + .004);
    env.gain.exponentialRampToValueAtTime(.0001, t + length);
    env.connect(this.master);
    src.start(t);
    src.stop(t + length);
  }

  hit(chain, perfect, boost, fever, ignition) {
    this.note(230, 48, .36, .24);
    this.note(2400, 2400, .24, .104, 0, 'noise');
    if (!chain) return;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    const step = chain <= 10 ? chain - 1 : 5 + (chain-11) % 5;
    const pitch = 262 * 2 ** (scale[step]/12);
    this.note(pitch, pitch, .24, .36, .016, 'triangle');
    if (perfect || fever) this.note(pitch*1.5, pitch*1.5, .15, .36, .06);
    if (boost) this.note(170, 1200, .15, .36, .035, 'triangle');
    if (ignition || chain % 5 === 0) {
      [784, 1046, 1568].forEach((f, i) => this.note(f, f, .15, .42, .085+i*.063));
    }
  }

  // A quiet pulse accelerates as the hazard approaches.
  pulse(danger, beat, fever) {
    const bass = fever ? 98 : 65;
    this.note(bass*1.3, bass, .05 + danger*.09, .24, 0, 'triangle');
    if (danger > .48) this.note(260, 110, .09, .15, .115);
    if (fever && beat % 2) this.note(4200, 4200, .095, .125, 0, 'noise');
  }

  finish(win) {
    const notes = win ? [523,659,784,1046] : [294,220,147];
    notes.forEach((f, i) => this.note(f, win ? f : f*.68, .18, .46, .105*i, 'triangle'));
  }
}
