// ============================================================================
// Procedural Web Audio sound engine (Worker 2 / sale)
// 100% synthesized — no audio files. Every call is safe when AudioContext is
// unavailable (SSR, tests, old browsers) or the engine is disabled.
// ============================================================================

import type { RarityTier } from '../types/game';
import { TIER_ORDER } from '../types/game';

type Wave = OscillatorType;

interface ToneOpts {
  freq: number;
  freqEnd?: number;
  type?: Wave;
  at?: number; // seconds offset from now
  dur?: number;
  vol?: number;
  attack?: number;
  detune?: number;
  vibrato?: number; // depth in Hz
  filter?: { type: BiquadFilterType; freq: number; q?: number };
  dest?: AudioNode;
}

interface NoiseOpts {
  at?: number;
  dur?: number;
  vol?: number;
  type?: BiquadFilterType;
  freq?: number;
  freqEnd?: number;
  q?: number;
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.6;
  private lastKeystroke = 0;

  setEnabled(enabled: boolean): void {
    this.enabled = !!enabled;
    if (!this.enabled && this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      } catch {
        /* ignore */
      }
    } else {
      this.applyVolume();
    }
  }

  setVolume(volume: number): void {
    const v = Number.isFinite(volume) ? volume : 0.6;
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
  }

  unlock(): void {
    try {
      const ctx = this.ensure(true);
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      // Prime with a silent buffer (iOS Safari)
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
  }

  // -------------------- Internals --------------------

  private applyVolume(): void {
    if (!this.ctx || !this.master) return;
    try {
      const target = this.enabled ? this.volume * 0.55 : 0;
      this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    } catch {
      /* ignore */
    }
  }

  private ensure(force = false): AudioContext | null {
    if (!force && !this.enabled) return null;
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      const master = ctx.createGain();
      master.gain.value = this.enabled ? this.volume * 0.55 : 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.comp = comp;
      return ctx;
    } catch {
      return null;
    }
  }

  /** Returns a running context or null when sound should not play. */
  private live(): AudioContext | null {
    if (!this.enabled || this.volume <= 0) return null;
    const ctx = this.ensure();
    if (!ctx || !this.master || !this.comp) return null;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  }

  private noise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    return buf;
  }

  private tone(ctx: AudioContext, o: ToneOpts): void {
    const t0 = ctx.currentTime + (o.at ?? 0);
    const dur = o.dur ?? 0.15;
    const vol = o.vol ?? 0.3;
    const attack = Math.min(o.attack ?? 0.005, dur * 0.5);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.frequency.value = o.filter.freq;
      f.Q.value = o.filter.q ?? 0.8;
      osc.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(o.dest ?? (this.master as GainNode));
    let lfo: OscillatorNode | null = null;
    if (o.vibrato) {
      lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.value = o.vibrato;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private burst(ctx: AudioContext, o: NoiseOpts): void {
    const t0 = ctx.currentTime + (o.at ?? 0);
    const dur = o.dur ?? 0.3;
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.freq ?? 1200, t0);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + dur);
    f.Q.value = o.q ?? 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol ?? 0.2), t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master as GainNode);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  private echo(ctx: AudioContext, time: number, feedback: number, wet: number): GainNode {
    const input = ctx.createGain();
    const delay = ctx.createDelay(1);
    delay.delayTime.value = time;
    const fb = ctx.createGain();
    fb.gain.value = feedback;
    const out = ctx.createGain();
    out.gain.value = wet;
    input.connect(this.master as GainNode);
    input.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(out);
    out.connect(this.master as GainNode);
    // Let GC collect after tail
    window.setTimeout(() => {
      try {
        input.disconnect();
        fb.disconnect();
        delay.disconnect();
        out.disconnect();
      } catch {
        /* ignore */
      }
    }, 4000);
    return input;
  }

  private safe(fn: (ctx: AudioContext) => void): void {
    try {
      const ctx = this.live();
      if (ctx) fn(ctx);
    } catch {
      /* never let audio break gameplay */
    }
  }

  // -------------------- Public SFX --------------------

  playClick(): void {
    this.safe((ctx) => {
      this.tone(ctx, { freq: 1320, freqEnd: 880, type: 'square', dur: 0.05, vol: 0.12, filter: { type: 'lowpass', freq: 3200 } });
      this.tone(ctx, { freq: 2640, type: 'sine', dur: 0.03, vol: 0.05, at: 0.005 });
    });
  }

  playKeystroke(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastKeystroke < 25) return;
    this.lastKeystroke = now;
    this.safe((ctx) => {
      const f = 1800 + Math.random() * 500;
      this.tone(ctx, { freq: f, freqEnd: f * 0.8, type: 'triangle', dur: 0.035, vol: 0.06 });
      this.burst(ctx, { dur: 0.02, vol: 0.03, type: 'highpass', freq: 4000 });
    });
  }

  playSonarTick(urgent = false): void {
    this.safe((ctx) => {
      const base = urgent ? 1480 : 990;
      this.tone(ctx, { freq: base, freqEnd: base * 0.97, type: 'sine', dur: urgent ? 0.35 : 0.6, vol: urgent ? 0.18 : 0.12, attack: 0.004 });
      this.tone(ctx, { freq: base * 2, type: 'sine', dur: 0.12, vol: 0.04, at: 0.002 });
      if (urgent) this.tone(ctx, { freq: base * 1.5, type: 'triangle', dur: 0.08, vol: 0.05, at: 0.09 });
    });
  }

  playReject(): void {
    this.safe((ctx) => {
      this.tone(ctx, { freq: 180, freqEnd: 110, type: 'sawtooth', dur: 0.28, vol: 0.12, filter: { type: 'lowpass', freq: 900 } });
      this.tone(ctx, { freq: 190, freqEnd: 104, type: 'square', dur: 0.28, vol: 0.07, detune: 30, filter: { type: 'lowpass', freq: 700 } });
      this.burst(ctx, { dur: 0.2, vol: 0.06, type: 'bandpass', freq: 600, freqEnd: 200, q: 2 });
    });
  }

  playDiveLaunch(): void {
    this.safe((ctx) => {
      this.burst(ctx, { dur: 0.9, vol: 0.22, type: 'bandpass', freq: 3200, freqEnd: 180, q: 1.2 });
      this.tone(ctx, { freq: 160, freqEnd: 38, type: 'sine', dur: 0.9, vol: 0.35, attack: 0.02 });
      this.tone(ctx, { freq: 640, freqEnd: 160, type: 'triangle', dur: 0.35, vol: 0.06 });
      // Bubbles
      for (let i = 0; i < 5; i++) {
        const f = 500 + Math.random() * 700;
        this.tone(ctx, { freq: f, freqEnd: f * 1.8, type: 'sine', dur: 0.06, vol: 0.05, at: 0.15 + i * 0.09 + Math.random() * 0.03 });
      }
    });
  }

  playThresholdCross(tier: RarityTier): void {
    this.safe((ctx) => {
      const idx = Math.max(0, TIER_ORDER.indexOf(tier));
      const root = 72 + idx * 2; // climbs with depth tier
      const notes = [root, root + 7, root + 12];
      notes.forEach((n, i) => {
        this.tone(ctx, { freq: midi(n), type: 'sine', dur: 0.5, vol: 0.12, at: i * 0.045 });
        this.tone(ctx, { freq: midi(n + 12), type: 'triangle', dur: 0.25, vol: 0.04, at: i * 0.045 + 0.01 });
      });
    });
  }

  playTierReveal(tier: RarityTier): void {
    this.safe((ctx) => {
      switch (tier) {
        case 'miss':
          this.tone(ctx, { freq: 110, freqEnd: 45, type: 'sine', dur: 0.4, vol: 0.35 });
          this.burst(ctx, { dur: 0.25, vol: 0.1, type: 'lowpass', freq: 300, freqEnd: 80 });
          break;
        case 'plankton':
          this.tone(ctx, { freq: midi(76), type: 'sine', dur: 0.14, vol: 0.18 });
          this.tone(ctx, { freq: midi(81), type: 'sine', dur: 0.22, vol: 0.14, at: 0.08 });
          break;
        case 'too_clever':
          this.tone(ctx, { freq: midi(78), type: 'triangle', dur: 0.1, vol: 0.15 });
          this.tone(ctx, { freq: midi(83), type: 'triangle', dur: 0.1, vol: 0.15, at: 0.09 });
          this.tone(ctx, { freq: 1200, freqEnd: 1900, type: 'sine', dur: 0.18, vol: 0.08, at: 0.2 });
          break;
        case 'schooler':
          [84, 88].forEach((n, i) => {
            this.tone(ctx, { freq: midi(n), type: 'triangle', dur: 0.45, vol: 0.15, at: i * 0.06 });
            this.tone(ctx, { freq: midi(n + 12), type: 'sine', dur: 0.3, vol: 0.05, at: i * 0.06 });
          });
          this.tone(ctx, { freq: midi(91), type: 'sine', dur: 0.5, vol: 0.1, at: 0.16 });
          break;
        case 'rare': {
          [67, 72].forEach((n, i) =>
            this.tone(ctx, { freq: midi(n), type: 'square', dur: 0.12, vol: 0.09, at: i * 0.1, filter: { type: 'lowpass', freq: 2500 } }),
          );
          [72, 76, 79, 84].forEach((n) => {
            this.tone(ctx, { freq: midi(n), type: 'sawtooth', dur: 0.9, vol: 0.07, at: 0.22, attack: 0.02, filter: { type: 'lowpass', freq: 2200 }, vibrato: 2 });
            this.tone(ctx, { freq: midi(n), type: 'triangle', dur: 0.9, vol: 0.06, at: 0.22, detune: 6 });
          });
          this.tone(ctx, { freq: midi(48), type: 'sine', dur: 0.8, vol: 0.2, at: 0.22 });
          break;
        }
        case 'deep_cut': {
          const out = this.echo(ctx, 0.23, 0.42, 0.5);
          [69, 72, 76, 79, 83, 86, 88].forEach((n, i) => {
            this.tone(ctx, { freq: midi(n), type: 'sine', dur: 0.55, vol: 0.1, at: i * 0.085, vibrato: 4, dest: out });
          });
          this.tone(ctx, { freq: midi(45), type: 'triangle', dur: 1.6, vol: 0.12, attack: 0.25, vibrato: 1.5 });
          this.tone(ctx, { freq: midi(57), type: 'sine', dur: 1.6, vol: 0.07, attack: 0.3, detune: 8 });
          break;
        }
        case 'krillion': {
          const out = this.echo(ctx, 0.16, 0.3, 0.35);
          // Retro fanfare run-up
          [72, 76, 79, 84, 79, 84].forEach((n, i) => {
            const isLast = i === 5;
            this.tone(ctx, {
              freq: midi(n),
              type: 'square',
              dur: isLast ? 1.4 : 0.12,
              vol: isLast ? 0.1 : 0.09,
              at: i * 0.11,
              filter: { type: 'lowpass', freq: 3600 },
              vibrato: isLast ? 5 : 0,
              dest: out,
            });
          });
          // Golden chord swell
          [60, 64, 67, 72, 76].forEach((n) => {
            this.tone(ctx, { freq: midi(n), type: 'sawtooth', dur: 1.6, vol: 0.05, at: 0.55, attack: 0.05, filter: { type: 'lowpass', freq: 2600 } });
          });
          this.tone(ctx, { freq: midi(36), type: 'sine', dur: 1.5, vol: 0.25, at: 0.55 });
          // Sparkles
          for (let i = 0; i < 8; i++) {
            this.tone(ctx, { freq: midi(96 + ((i * 5) % 12)), type: 'sine', dur: 0.12, vol: 0.04, at: 0.7 + i * 0.09, dest: out });
          }
          this.burst(ctx, { dur: 0.6, vol: 0.06, type: 'highpass', freq: 6000, at: 0.55 });
          break;
        }
        default:
          break;
      }
    });
  }

  playPufferTick(urgency: number): void {
    this.safe((ctx) => {
      const u = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0));
      const f = 320 + u * 900;
      this.tone(ctx, { freq: f, freqEnd: f * 1.6, type: 'sine', dur: 0.06 + (1 - u) * 0.04, vol: 0.12 + u * 0.08 });
      this.tone(ctx, { freq: f * 0.5, type: 'triangle', dur: 0.04, vol: 0.06 });
    });
  }

  playPufferExplode(): void {
    this.safe((ctx) => {
      this.tone(ctx, { freq: 900, freqEnd: 60, type: 'square', dur: 0.25, vol: 0.18, filter: { type: 'lowpass', freq: 2400 } });
      this.tone(ctx, { freq: 90, freqEnd: 30, type: 'sine', dur: 0.5, vol: 0.4 });
      this.burst(ctx, { dur: 0.6, vol: 0.3, type: 'lowpass', freq: 5000, freqEnd: 300 });
      this.burst(ctx, { dur: 0.35, vol: 0.12, type: 'highpass', freq: 2500, at: 0.08 });
      for (let i = 0; i < 6; i++) {
        const f = 400 + Math.random() * 900;
        this.tone(ctx, { freq: f, freqEnd: f * 2, type: 'sine', dur: 0.05, vol: 0.05, at: 0.12 + i * 0.05 });
      }
    });
  }

  playVictory(): void {
    this.safe((ctx) => {
      const run = [72, 76, 79, 84, 88, 91, 96];
      run.forEach((n, i) => {
        this.tone(ctx, { freq: midi(n), type: 'square', dur: 0.14, vol: 0.08, at: i * 0.08, filter: { type: 'lowpass', freq: 3000 } });
        this.tone(ctx, { freq: midi(n), type: 'sine', dur: 0.2, vol: 0.06, at: i * 0.08 });
      });
      [72, 76, 79, 84].forEach((n) =>
        this.tone(ctx, { freq: midi(n), type: 'triangle', dur: 1.1, vol: 0.08, at: run.length * 0.08, vibrato: 3 }),
      );
      this.tone(ctx, { freq: midi(48), type: 'sine', dur: 1, vol: 0.2, at: run.length * 0.08 });
    });
  }
}

export const soundEngine = new SoundEngine();
export type { SoundEngine };
