// ============================================================================
// SceneCanvas & SpriteCanvas (Worker 2 / sale)
// SceneCanvas owns the full-viewport background canvas, the RAF loop, the
// camera/sink physics and the FX simulation. It guarantees onSinkComplete
// fires exactly once per sink cycle — even with reduced motion, low-power
// mode, or a hidden tab (via a timer fallback).
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FC } from 'react';
import type { RarityTier, SceneState, SpriteCanvasProps } from '../types/game';
import { TIER_META } from '../types/game';
import { soundEngine } from '../graphics/audio';
import { drawBuddySprite, drawPufferSprite, drawTierIcon } from '../graphics/sprites';
import {
  THRESHOLD_TIERS,
  buddyDrawSize,
  clamp,
  pixelUnit,
  renderOceanScene,
} from '../graphics/oceanRenderer';
import type { FxParticle, FxShockwave, SceneAnim } from '../graphics/oceanRenderer';
import { renderThemedScene, sceneBuddyAnchor, sceneProgressShift } from '../graphics/themedRenderers';

// -------------------- Reduced motion hook --------------------

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function getReduced(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia(REDUCED_QUERY).matches;
  } catch {
    return false;
  }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(getReduced);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(REDUCED_QUERY);
    const onChange = () => setReduced(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);
  return reduced;
}

// -------------------- Simulation state --------------------

interface SinkRun {
  seq: number;
  from: number;
  to: number;
  base: number;
  gain: number;
  start: number;
  dur: number;
  quick: boolean;
  tier: RarityTier | null;
}

interface Sim {
  time: number;
  cam: number;
  vel: number;
  sink: SinkRun | null;
  sinkSeq: number;
  completedSeq: number;
  settledAt: number | null;
  crossed: RarityTier[];
  crossTimes: Partial<Record<RarityTier, number>>;
  particles: FxParticle[];
  shockwaves: FxShockwave[];
  buddyX: number;
  buddyY: number;
  flip: boolean;
  shakeX: number;
  shakeY: number;
  shakeAmp: number;
  bubbleClock: number;
  moteClock: number;
  initialized: boolean;
}

function newSim(): Sim {
  return {
    time: 0,
    cam: 0,
    vel: 0,
    sink: null,
    sinkSeq: 0,
    completedSeq: 0,
    settledAt: null,
    crossed: [],
    crossTimes: {},
    particles: [],
    shockwaves: [],
    buddyX: 0,
    buddyY: 0,
    flip: false,
    shakeX: 0,
    shakeY: 0,
    shakeAmp: 0,
    bubbleClock: 0,
    moteClock: 0,
    initialized: false,
  };
}

const easeInOutCubic = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutCubic = (u: number) => 1 - Math.pow(1 - u, 3);

/** Tier-flavoured sink curves: quick hop for shallow, dramatic plunge for deep. */
function sinkEase(u: number, gain: number): number {
  if (gain >= 900) {
    // Slow tip-over, violent plunge, soft settle
    if (u < 0.15) return 0.02 * easeInOutCubic(u / 0.15);
    if (u < 0.85) return 0.02 + 0.95 * easeInOutCubic((u - 0.15) / 0.7);
    return 0.97 + 0.03 * easeOutCubic((u - 0.85) / 0.15);
  }
  if (gain >= 500) return easeInOutCubic(u);
  return easeOutCubic(u);
}

function sinkDuration(gain: number): number {
  if (gain <= 0) return 1.1;
  return 1.5 + 1.1 * clamp(gain / 1000, 0, 1);
}

const MAX_PARTICLES = 520;
const MAX_PARTICLES_LOW = 140;

// -------------------- SceneCanvas --------------------

export interface SceneCanvasProps {
  scene: SceneState;
  lowPowerMode: boolean;
  onSinkComplete?: () => void;
}

const SCENE_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  width: '100%',
  height: '100%',
  zIndex: 0,
  pointerEvents: 'none',
  display: 'block',
};

export const SceneCanvas: FC<SceneCanvasProps> = ({ scene, lowPowerMode, onSinkComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim>(newSim());
  const sceneRef = useRef<SceneState>(scene);
  const onCompleteRef = useRef<(() => void) | undefined>(onSinkComplete);
  const reducedMotion = usePrefersReducedMotion();
  const calmRef = useRef<{ low: boolean; reduced: boolean }>({ low: lowPowerMode, reduced: reducedMotion });
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 0, h: 0, dpr: 1 });
  const timerRef = useRef<number | null>(null);
  const prevRef = useRef<{ phase: SceneState['phase'] | null; target: number; round: number }>({
    phase: null,
    target: 0,
    round: -1,
  });
  const drawRef = useRef<() => void>(() => undefined);

  sceneRef.current = scene;
  onCompleteRef.current = onSinkComplete;
  calmRef.current = { low: lowPowerMode, reduced: reducedMotion };

  const isCalm = () => calmRef.current.low || calmRef.current.reduced;

  // ---------- FX spawners ----------
  const pushParticle = (pt: FxParticle) => {
    const sim = simRef.current;
    const cap = isCalm() ? MAX_PARTICLES_LOW : MAX_PARTICLES;
    if (sim.particles.length >= cap) sim.particles.shift();
    sim.particles.push(pt);
  };

  const spawnBurst = (x: number, y: number, color: string, count: number, speed: number, kind: FxParticle['kind'], opts?: Partial<FxParticle>) => {
    const p = pixelUnit(sizeRef.current.w, sizeRef.current.h);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      const life = 0.6 + Math.random() * 0.9;
      pushParticle({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s * 0.7,
        life,
        maxLife: life,
        size: p * (0.8 + Math.random() * 1.2),
        color,
        kind,
        drag: 1.6,
        world: true,
        ...opts,
      });
    }
  };

  const spawnShock = (x: number, y: number, color: string, maxRadius: number, life = 0.9) => {
    const sim = simRef.current;
    if (sim.shockwaves.length > 12) sim.shockwaves.shift();
    sim.shockwaves.push({ x, y, radius: 1, maxRadius, life, maxLife: life, color, width: pixelUnit(sizeRef.current.w, sizeRef.current.h) * 2, world: true });
  };

  const crossThreshold = (tier: RarityTier, withSound: boolean) => {
    const sim = simRef.current;
    if (sim.crossed.includes(tier)) return;
    sim.crossed.push(tier);
    sim.crossTimes[tier] = sim.time;
    if (withSound) soundEngine.playThresholdCross(tier);
    const meta = TIER_META[tier];
    const calm = isCalm();
    const { w, h } = sizeRef.current;
    spawnBurst(sim.buddyX, sim.buddyY, meta.color, calm ? 6 : 22, calm ? 40 : 220, 'spark');
    if (!calm) {
      spawnBurst(sim.buddyX, sim.buddyY, '#ffffff', 6, 160, 'star');
      spawnShock(sim.buddyX, sim.buddyY, meta.color, Math.max(w, h) * 0.22, 0.8);
    }
  };

  const settleFx = (tier: RarityTier | null) => {
    const sim = simRef.current;
    const { w, h } = sizeRef.current;
    const calm = isCalm();
    const x = sim.buddyX;
    const y = sim.buddyY;
    const t = tier ?? 'miss';
    const color = TIER_META[t].color;
    const size = buddyDrawSize(w, h);
    if (t === 'miss') {
      spawnBurst(x, y, '#94a3b8', calm ? 3 : 10, 60, 'bubble', { vy: -40, gravity: -30 });
      return;
    }
    if (calm) {
      spawnBurst(x, y, color, 8, 50, 'mote');
      return;
    }
    spawnShock(x, y, color, size * 3.2, 1.0);
    // Fountain
    const count = t === 'krillion' ? 70 : t === 'deep_cut' ? 46 : t === 'rare' ? 36 : 22;
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const s = 160 + Math.random() * 260;
      const life = 0.9 + Math.random() * 0.9;
      pushParticle({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life,
        maxLife: life,
        size: pixelUnit(w, h) * (0.8 + Math.random() * 1.4),
        color: i % 4 === 0 ? '#ffffff' : color,
        kind: i % 5 === 0 ? 'star' : 'spark',
        gravity: 380,
        drag: 0.6,
        world: true,
      });
    }
    if (t === 'krillion') {
      spawnShock(x, y, '#f472b6', Math.max(w, h) * 0.5, 1.4);
      spawnShock(x, y, '#fde047', Math.max(w, h) * 0.35, 1.1);
      spawnBurst(x, y, '#fbbf24', 40, 420, 'star');
      spawnBurst(x, y, '#f472b6', 40, 360, 'spark');
      for (let i = 0; i < 12; i++) {
        const life = 2 + Math.random() * 1.5;
        pushParticle({
          x: x + (Math.random() - 0.5) * size * 3,
          y: y + (Math.random() - 0.2) * size,
          vx: (Math.random() - 0.5) * 20,
          vy: -30 - Math.random() * 40,
          life,
          maxLife: life,
          size: pixelUnit(w, h) * 2,
          color: '#fde047',
          kind: 'crown',
          world: true,
        });
      }
      sim.shakeAmp = Math.max(sim.shakeAmp, pixelUnit(w, h) * 2);
    }
  };

  // ---------- Sink lifecycle ----------
  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const completeSink = (seq: number) => {
    const sim = simRef.current;
    const run = sim.sink;
    if (!run || run.seq !== seq || sim.completedSeq >= seq) return;
    sim.completedSeq = seq;
    clearTimer();
    sim.cam = run.to;
    sim.vel = 0;
    // Any thresholds not yet crossed (quick mode / hidden tab) — one sound only.
    const remaining = THRESHOLD_TIERS.filter((tier) => TIER_META[tier].depthMeters <= run.gain + 0.01 && !sim.crossed.includes(tier));
    remaining.forEach((tier, i) => crossThreshold(tier, i === remaining.length - 1));
    sim.sink = null;
    sim.settledAt = sim.time;
    settleFx(run.tier);
    drawRef.current();
    try {
      onCompleteRef.current?.();
    } catch (err) {
      // Never let a consumer error break the loop
      console.error(err);
    }
  };

  const armTimer = () => {
    const sim = simRef.current;
    const run = sim.sink;
    clearTimer();
    if (!run) return;
    const elapsed = Math.max(0, sim.time - run.start);
    const remain = run.quick ? Math.max(0, run.dur - elapsed) : Math.max(0, run.dur - elapsed) + 0.6;
    const seq = run.seq;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      completeSink(seq);
    }, Math.round(remain * 1000));
  };

  const startSink = (s: SceneState) => {
    const sim = simRef.current;
    const quick = isCalm();
    const gain = Math.max(0, Number.isFinite(s.roundDepthGain) ? s.roundDepthGain : 0);
    const to = Number.isFinite(s.targetDepthMeters) ? s.targetDepthMeters : sim.cam;
    const base = to - gain;
    const seq = ++sim.sinkSeq;
    sim.sink = {
      seq,
      from: quick ? base : Math.min(sim.cam, to),
      to,
      base,
      gain,
      start: sim.time,
      dur: quick ? 0.25 : sinkDuration(gain),
      quick,
      tier: s.activeTier,
    };
    sim.crossed = [];
    sim.crossTimes = {};
    sim.settledAt = null;
    armTimer();
  };

  // Phase / target edge detection
  useEffect(() => {
    const prev = prevRef.current;
    const sim = simRef.current;
    const isNew =
      scene.phase === 'sinking' &&
      (prev.phase !== 'sinking' || prev.target !== scene.targetDepthMeters || prev.round !== scene.roundIndex);
    if (isNew) {
      startSink(scene);
    } else if (scene.phase !== 'sinking' && sim.sink) {
      // Parent moved on without us — drop the run silently and snap.
      clearTimer();
      sim.cam = sim.sink.to;
      sim.sink = null;
      sim.settledAt = sim.time;
    }
    if (scene.phase !== 'sinking' && scene.phase !== 'reveal') {
      sim.settledAt = scene.phase === 'summary' ? sim.settledAt : null;
      if (scene.phase !== 'summary') {
        sim.crossed = [];
        sim.crossTimes = {};
      }
    }
    prevRef.current = { phase: scene.phase, target: scene.targetDepthMeters, round: scene.roundIndex };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.phase, scene.targetDepthMeters, scene.roundIndex]);

  // ---------- Main loop ----------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const sim = simRef.current;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || window.innerWidth));
      const h = Math.max(1, Math.round(rect.height || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, calmRef.current.low ? 1 : 2);
      sizeRef.current = { w, h, dpr };
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      draw();
    };

    const step = (dt: number) => {
      const s = sceneRef.current;
      const { w, h } = sizeRef.current;
      const calm = isCalm();
      const p = pixelUnit(w, h);
      const prevCam = sim.cam;
      sim.time += dt;
      const t = sim.time;

      // --- Camera ---
      const run = sim.sink;
      let sinkU = 1;
      if (run) {
        if (run.quick) {
          sinkU = clamp((t - run.start) / run.dur, 0, 1);
          sim.cam = run.base; // hold still; snap on completion
        } else {
          sinkU = clamp((t - run.start) / run.dur, 0, 1);
          sim.cam = run.from + (run.to - run.from) * sinkEase(sinkU, run.gain);
          // Threshold crossings
          const prog = sim.cam - run.base;
          for (const tier of THRESHOLD_TIERS) {
            const d = TIER_META[tier].depthMeters;
            if (d <= run.gain + 0.01 && prog >= d - 0.5 && !sim.crossed.includes(tier)) crossThreshold(tier, true);
          }
          // Micro-shake on epic drops
          if (run.gain >= 850 && sinkU > 0.35 && sinkU < 0.9) sim.shakeAmp = Math.max(sim.shakeAmp, p * (run.gain >= 1000 ? 1.5 : 0.8));
          if (sinkU >= 1) {
            completeSink(run.seq);
          }
        }
      } else {
        let rest: number;
        if (s.view !== 'playing') rest = 0;
        else if (s.phase === 'reveal' || s.phase === 'summary') rest = s.targetDepthMeters;
        else if (s.currentDepthMeters === 0) rest = 0;
        else rest = s.currentDepthMeters;
        if (!Number.isFinite(rest)) rest = 0;
        if (calm) sim.cam = rest;
        else {
          const k = 1 - Math.exp(-dt * 2.6);
          sim.cam += (rest - sim.cam) * k;
          if (Math.abs(rest - sim.cam) < 0.05) sim.cam = rest;
        }
      }
      const dCam = sim.cam - prevCam;
      sim.vel = dt > 0 ? dCam / dt : 0;

      // --- Buddy placement ---
      const anchor = sceneBuddyAnchor(s.pack, w, h);
      if (s.pack === 'ocean') {
        if (s.view !== 'playing' && !calm) {
          const sw = Math.sin(t * 0.32);
          sim.buddyX = w * 0.5 + sw * w * 0.2;
          sim.flip = Math.cos(t * 0.32) < 0;
          sim.buddyY = anchor.y + Math.sin(t * 1.3) * p * 3;
        } else {
          sim.flip = false;
          sim.buddyX = anchor.x;
          const lead = run && !run.quick ? Math.sin(sinkU * Math.PI) * h * 0.04 : 0;
          sim.buddyY = anchor.y + (calm ? 0 : Math.sin(t * 1.6) * p * 1.5) + lead;
        }
      } else {
        sim.buddyX = anchor.x;
        sim.buddyY = anchor.y;
        sim.flip = false;
      }

      // --- Shake ---
      if (!calm && sim.shakeAmp > 0.05) {
        sim.shakeX = (Math.random() - 0.5) * 2 * sim.shakeAmp;
        sim.shakeY = (Math.random() - 0.5) * 2 * sim.shakeAmp;
        sim.shakeAmp *= Math.exp(-dt * 6);
      } else {
        sim.shakeX = 0;
        sim.shakeY = 0;
        sim.shakeAmp = 0;
      }

      // --- Ambient emitters ---
      if (!calm && w > 0) {
        sim.bubbleClock += dt;
        const sinking = !!run && !run.quick;
        const interval = sinking ? 0.03 : s.pack === 'ocean' && s.view !== 'playing' ? 0.35 : 0.5;
        if (sim.bubbleClock > interval) {
          sim.bubbleClock = 0;
          if (s.pack === 'ocean' && (s.view !== 'party' && !(s.view === 'playing' && s.phase === 'summary'))) {
            const life = 1.2 + Math.random() * 1.2;
            pushParticle({
              x: sim.buddyX + (Math.random() - 0.5) * 20,
              y: sim.buddyY - 6,
              vx: (Math.random() - 0.5) * 20,
              vy: -40 - Math.random() * 50,
              life,
              maxLife: life,
              size: p * (0.6 + Math.random() * 0.8),
              color: '#bae6fd',
              kind: 'bubble',
            });
            if (sinking) {
              const lifeW = 0.6 + Math.random() * 0.5;
              pushParticle({
                x: sim.buddyX + (Math.random() - 0.5) * 30,
                y: sim.buddyY,
                vx: (Math.random() - 0.5) * 30,
                vy: 0,
                life: lifeW,
                maxLife: lifeW,
                size: p * (0.8 + Math.random()),
                color: s.activeTier ? TIER_META[s.activeTier].color : '#38bdf8',
                kind: 'spark',
                world: true,
              });
            }
          } else if (sinking) {
            const lifeW = 0.5 + Math.random() * 0.5;
            pushParticle({
              x: sim.buddyX + (Math.random() - 0.5) * 24,
              y: sim.buddyY + (Math.random() - 0.2) * 20,
              vx: (Math.random() - 0.5) * 30,
              vy: (Math.random() - 0.5) * 30,
              life: lifeW,
              maxLife: lifeW,
              size: p * (0.8 + Math.random()),
              color: s.activeTier ? TIER_META[s.activeTier].color : '#fbbf24',
              kind: 'spark',
              world: true,
            });
          }
        }
        // Midnight-zone bioluminescent bursts from fast motion
        if (s.pack === 'ocean' && sim.cam > 950 && sim.cam < 2700 && Math.abs(sim.vel) > 150) {
          sim.moteClock += dt;
          if (sim.moteClock > 0.05) {
            sim.moteClock = 0;
            const a = Math.random() * Math.PI * 2;
            const r = 30 + Math.random() * 80;
            const life = 0.8 + Math.random() * 0.8;
            pushParticle({
              x: sim.buddyX + Math.cos(a) * r,
              y: sim.buddyY + Math.sin(a) * r,
              vx: Math.cos(a) * 25,
              vy: Math.sin(a) * 25,
              life,
              maxLife: life,
              size: p,
              color: Math.random() < 0.5 ? '#5eead4' : '#a5f3fc',
              kind: 'mote',
              world: true,
            });
          }
        }
      }

      // --- Particles & shockwaves ---
      const shift = sceneProgressShift(s.pack, w, h);
      const sx = shift.dx * dCam;
      const sy = shift.dy * dCam;
      const parts = sim.particles;
      let n = 0;
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i];
        pt.life -= dt;
        if (pt.life <= 0) continue;
        if (pt.drag) {
          const dr = Math.exp(-pt.drag * dt);
          pt.vx *= dr;
          pt.vy *= dr;
        }
        if (pt.gravity) pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt + (pt.world ? sx : 0);
        pt.y += pt.vy * dt + (pt.world ? sy : 0);
        parts[n++] = pt;
      }
      parts.length = n;
      const waves = sim.shockwaves;
      let m = 0;
      for (let i = 0; i < waves.length; i++) {
        const sw = waves[i];
        sw.life -= dt;
        if (sw.life <= 0) continue;
        const u = 1 - sw.life / sw.maxLife;
        sw.radius = sw.maxRadius * easeOutCubic(u);
        if (sw.world) {
          sw.x += sx;
          sw.y += sy;
        }
        waves[m++] = sw;
      }
      waves.length = m;
    };

    const draw = () => {
      const { w, h, dpr } = sizeRef.current;
      if (w <= 0 || h <= 0) return;
      const s = sceneRef.current;
      const calm = isCalm();
      if (!sim.initialized) {
        const anchor = sceneBuddyAnchor(s.pack, w, h);
        sim.buddyX = anchor.x;
        sim.buddyY = anchor.y;
        sim.cam = s.view === 'playing' ? (s.phase === 'reveal' || s.phase === 'summary' ? s.targetDepthMeters : s.currentDepthMeters) || 0 : 0;
        sim.initialized = true;
      }
      const run = sim.sink;
      const crossAges: Partial<Record<RarityTier, number>> = {};
      for (const tier of sim.crossed) {
        const ct = sim.crossTimes[tier];
        if (ct !== undefined) crossAges[tier] = sim.time - ct;
      }
      const anim: SceneAnim = {
        time: sim.time,
        cameraDepth: sim.cam,
        buddyX: sim.buddyX,
        buddyY: sim.buddyY,
        buddyVy: sim.vel,
        sinkProgress: run ? clamp((sim.time - run.start) / run.dur, 0, 1) : 1,
        shakeX: sim.shakeX,
        shakeY: sim.shakeY,
        particles: sim.particles,
        shockwaves: sim.shockwaves,
        lowPower: calm,
        frame: Math.floor(sim.time * (calm ? 3 : 6)),
        isSinking: !!run && !run.quick,
        thresholdsCrossed: sim.crossed,
        revealAge: sim.settledAt !== null ? sim.time - sim.settledAt : -1,
        crossAges,
        buddyFlip: sim.flip,
      };
      try {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        if (s.pack === 'ocean') renderOceanScene(ctx, w, h, s, anim);
        else renderThemedScene(ctx, w, h, s, anim);
      } catch (err) {
        // Keep the loop alive whatever happens in a renderer
        console.error(err);
      }
    };
    drawRef.current = draw;

    let raf = 0;
    let last: number | null = null;
    let lastDraw = 0;
    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      const minInterval = isCalm() ? 1000 / 16 : 0;
      if (last !== null && now - lastDraw < minInterval - 1) return;
      const dt = last === null ? 1 / 60 : clamp((now - last) / 1000, 0, 0.1);
      last = now;
      lastDraw = now;
      step(dt);
      draw();
    };
    const start = () => {
      if (raf) return;
      last = null;
      raf = window.requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => resize());
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    // Re-arm a pending sink fallback (e.g. after StrictMode remount).
    if (sim.sink) armTimer();
    if (!document.hidden) start();

    return () => {
      stop();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimer();
      drawRef.current = () => undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // DPR cap depends on low-power mode: refresh backing store when it toggles.
  useEffect(() => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('resize'));
  }, [lowPowerMode]);

  return <canvas ref={canvasRef} style={SCENE_STYLE} aria-hidden="true" />;
};

// -------------------- SpriteCanvas --------------------

export const SpriteCanvas: FC<SpriteCanvasProps> = ({
  kind,
  buddyId = 'krill',
  tier = 'plankton',
  size = 64,
  animate,
  urgency = 0,
  exploding = false,
  className,
  label,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const px = Math.max(8, Math.round(size));

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;
    const bw = Math.round(px * dpr);
    if (canvas.width !== bw || canvas.height !== bw) {
      canvas.width = bw;
      canvas.height = bw;
    }

    const draw = (frame: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, px, px);
      ctx.imageSmoothingEnabled = false;
      const c = px / 2;
      if (kind === 'buddy') drawBuddySprite(ctx, buddyId, c, c, px * 0.92, frame);
      else if (kind === 'tier') drawTierIcon(ctx, tier, c, c, px * 0.82, frame);
      else drawPufferSprite(ctx, c, c, px * 0.92, frame, urgency, exploding);
    };

    const shouldAnimate = animate !== false && !reduced;
    if (!shouldAnimate) {
      draw(exploding ? 4 : 0);
      return;
    }
    const fps = exploding ? 14 : kind === 'puffer' ? 6 + clamp(urgency, 0, 1) * 8 : 6;
    let raf = 0;
    let startT: number | null = null;
    let lastFrame = -1;
    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      if (startT === null) startT = now;
      const frame = Math.floor(((now - startT) / 1000) * fps);
      if (frame === lastFrame) return;
      lastFrame = frame;
      draw(frame);
    };
    draw(0);
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [kind, buddyId, tier, px, animate, urgency, exploding, reduced]);

  const style: CSSProperties = {
    width: px,
    height: px,
    imageRendering: 'pixelated',
    display: 'inline-block',
    flexShrink: 0,
  };

  return label ? (
    <canvas ref={ref} className={className} style={style} role="img" aria-label={label} />
  ) : (
    <canvas ref={ref} className={className} style={style} aria-hidden="true" />
  );
};

export default SceneCanvas;
