import type { ImpactKind } from './physics';

/** Procedural sound effects (WebAudio) – no audio files needed. */
class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private lastHit = 0;
  muted = false;

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch { /* audio unavailable */ }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1, delay = 0) {
    const c = this.ctx;
    if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  click() { this.tone(660, 0.07, 'triangle', 0.15); }
  stretch() { this.tone(220, 0.25, 'sawtooth', 0.07, 160); }
  launch() { this.tone(500, 0.3, 'sine', 0.22, -380); this.noise(0.25, 0.18, 1800, 0.7); }
  ability() { this.tone(900, 0.18, 'square', 0.1, 600); this.tone(1400, 0.12, 'triangle', 0.1, -500, 0.05); }
  boom() { this.noise(0.7, 0.7, 180, 0.6); this.tone(90, 0.5, 'sine', 0.5, -60); }
  pig() { this.tone(300, 0.25, 'square', 0.14, 260); this.tone(520, 0.12, 'triangle', 0.1, -300, 0.05); this.noise(0.2, 0.2, 900); }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.2, 0, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.12, 0, i * 0.16)); }

  impact(kind: ImpactKind, strength: number) {
    const now = performance.now();
    if (now - this.lastHit < 45 || strength < 0.08) return;
    this.lastHit = now;
    const v = Math.min(1, strength) * 0.5;
    if (kind === 'wood') { this.tone(160 + Math.random() * 60, 0.12, 'triangle', v); this.noise(0.1, v * 0.6, 700, 2); }
    else if (kind === 'glass') { this.tone(1800 + Math.random() * 900, 0.14, 'sine', v * 0.6, -400); this.noise(0.14, v * 0.5, 5000, 3); }
    else if (kind === 'stone') { this.tone(90, 0.16, 'sine', v); this.noise(0.12, v * 0.7, 350, 1.5); }
    else this.tone(230 + Math.random() * 40, 0.09, 'sine', v * 0.8, -80);
  }
}

export const sfx = new Sfx();
