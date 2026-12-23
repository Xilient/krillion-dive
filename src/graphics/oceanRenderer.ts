// ============================================================================
// Ocean scene renderer (Worker 2 / sale)
// Draws the full descent: sky & trawler, rolling waves, six smoothly blended
// depth biomes, world-space milestones, rarity threshold lines, the active
// Dive Buddy with juice, particles and shockwaves.
// All world objects are positioned deterministically from (depth, hash) tiles,
// so the whole ocean scrolls consistently with the camera at any frame rate.
// ============================================================================

import type { RarityTier, SceneState } from '../types/game';
import { TIER_META } from '../types/game';
import {
  drawAnglerSilhouette,
  drawBoatSprite,
  drawBuddySprite,
  drawCloudSprite,
  drawFishSilhouette,
  drawJellyfishSprite,
  drawSeagullSprite,
  drawTitanicSilhouette,
  mixColor,
  withAlpha,
} from './sprites';

// -------------------- Shared animation contracts --------------------

export type FxParticleKind = 'spark' | 'bubble' | 'ember' | 'star' | 'crown' | 'mote' | 'streak';

export interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // remaining seconds
  maxLife: number;
  size: number;
  color: string;
  kind: FxParticleKind;
  gravity?: number;
  drag?: number;
  /** When true the particle scrolls with the ocean camera (world-anchored). */
  world?: boolean;
}

export interface FxShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
  world?: boolean;
}

export interface SceneAnim {
  time: number; // seconds
  cameraDepth: number; // meters (scene progress units)
  buddyX: number;
  buddyY: number;
  buddyVy: number; // meters / second
  sinkProgress: number; // 0..1 during a sink, 1 when settled
  shakeX: number;
  shakeY: number;
  particles: FxParticle[];
  shockwaves: FxShockwave[];
  lowPower: boolean;
  frame: number; // sprite animation frame counter
  isSinking: boolean;
  thresholdsCrossed: RarityTier[];
  /** Seconds since the current sink settled (negative/undefined when not settled). */
  revealAge?: number;
  /** Seconds-since-crossing per tier, used for the gentle flash decay. */
  crossAges?: Partial<Record<RarityTier, number>>;
  buddyFlip?: boolean;
}

export const THRESHOLD_TIERS: RarityTier[] = ['plankton', 'schooler', 'rare', 'deep_cut', 'krillion'];

// -------------------- Math helpers (shared with themed renderers) --------------------

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
export function makeRng(seed: number): () => number {
  let a = (Math.floor(seed * 9301 + 49297) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function valueNoise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 101.3), hash(i + 1 + seed * 101.3), u);
}

/** Size of one "art pixel" in CSS px for procedural shapes. */
export function pixelUnit(w: number, h: number): number {
  return Math.max(2, Math.round(Math.min(w, h) / 230));
}

export function oceanPixelsPerMeter(h: number): number {
  return clamp(h / 1500, 0.34, 0.85);
}

/** Screen y (CSS px) where the camera depth sits in the ocean scene. */
export function oceanAnchorY(h: number): number {
  return Math.round(h * 0.42);
}

export function buddyDrawSize(w: number, h: number): number {
  return Math.round(clamp(Math.min(w, h) * 0.1, 52, 104));
}

export const MONO = '"Courier New", ui-monospace, SFMono-Regular, Menlo, monospace';

// -------------------- Shared drawing helpers --------------------

export function pixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  weight = 700,
  shadow = 'rgba(2,6,23,0.85)',
): void {
  ctx.font = `${weight} ${Math.round(size)}px ${MONO}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillText(text, rx + Math.max(1, Math.round(size / 12)), ry + Math.max(1, Math.round(size / 12)));
  }
  ctx.fillStyle = color;
  ctx.fillText(text, rx, ry);
}

export function pixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: number, color: string): void {
  ctx.fillStyle = color;
  const rows = Math.ceil(r / p);
  for (let j = -rows; j < rows; j++) {
    const yy = (j + 0.5) * p;
    const half = Math.sqrt(Math.max(0, r * r - yy * yy));
    const hw = Math.round(half / p) * p;
    if (hw <= 0) continue;
    ctx.fillRect(Math.round(cx - hw), Math.round(cy + j * p), hw * 2, p);
  }
}

export function softGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (r <= 0 || alpha <= 0.002) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(0.45, withAlpha(color, alpha * 0.35));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: FxParticle[], p: number): void {
  ctx.save();
  for (const pt of particles) {
    const a = clamp(pt.life / Math.max(0.0001, pt.maxLife), 0, 1);
    if (a <= 0) continue;
    const s = Math.max(1, Math.round(pt.size));
    const x = Math.round(pt.x);
    const y = Math.round(pt.y);
    switch (pt.kind) {
      case 'bubble':
        ctx.strokeStyle = withAlpha(pt.color, 0.75 * a);
        ctx.lineWidth = Math.max(1, p * 0.5);
        ctx.strokeRect(x - s, y - s, s * 2, s * 2);
        ctx.fillStyle = withAlpha('#ffffff', 0.6 * a);
        ctx.fillRect(x - s + 1, y - s + 1, Math.max(1, s * 0.6), Math.max(1, s * 0.6));
        break;
      case 'ember':
        ctx.fillStyle = withAlpha(pt.color, 0.25 * a);
        ctx.fillRect(x - s * 2, y - s * 2, s * 4, s * 4);
        ctx.fillStyle = withAlpha(pt.color, a);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        break;
      case 'star': {
        ctx.fillStyle = withAlpha(pt.color, a);
        ctx.fillRect(x - s / 2, y - s * 1.5, s, s * 3);
        ctx.fillRect(x - s * 1.5, y - s / 2, s * 3, s);
        ctx.fillStyle = withAlpha('#ffffff', a);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        break;
      }
      case 'crown': {
        const u = Math.max(1, Math.round(s / 2));
        ctx.fillStyle = withAlpha(pt.color, a);
        ctx.fillRect(x - u * 2.5, y, u * 5, u * 2);
        ctx.fillRect(x - u * 2.5, y - u * 2, u, u * 2);
        ctx.fillRect(x - u * 0.5, y - u * 2, u, u * 2);
        ctx.fillRect(x + u * 1.5, y - u * 2, u, u * 2);
        ctx.fillStyle = withAlpha('#f472b6', a);
        ctx.fillRect(x - u * 0.5, y, u, u);
        break;
      }
      case 'mote':
        ctx.fillStyle = withAlpha(pt.color, 0.2 * a);
        ctx.fillRect(x - s * 1.5, y - s * 1.5, s * 3, s * 3);
        ctx.fillStyle = withAlpha(pt.color, 0.8 * a);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        break;
      case 'streak':
        ctx.fillStyle = withAlpha(pt.color, 0.5 * a);
        ctx.fillRect(x, y - s * 3, Math.max(1, p * 0.5), s * 6);
        break;
      case 'spark':
      default:
        ctx.fillStyle = withAlpha(pt.color, a);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        break;
    }
  }
  ctx.restore();
}

export function drawShockwaves(ctx: CanvasRenderingContext2D, waves: FxShockwave[], p: number): void {
  ctx.save();
  for (const sw of waves) {
    const a = clamp(sw.life / Math.max(0.0001, sw.maxLife), 0, 1);
    if (a <= 0 || sw.radius <= 0) continue;
    ctx.strokeStyle = withAlpha(sw.color, 0.7 * a);
    ctx.lineWidth = Math.max(1, sw.width * a + p * 0.5);
    ctx.beginPath();
    // Stepped polygon for a pixel-ish ring
    const n = Math.max(16, Math.round(sw.radius / 3));
    for (let i = 0; i <= n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const px = Math.round((sw.x + Math.cos(ang) * sw.radius) / p) * p;
      const py = Math.round((sw.y + Math.sin(ang) * sw.radius * 0.55) / p) * p;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Floating `"ANSWER" ▼` tag next to the buddy. */
export function drawAnswerTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  time: number,
  p: number,
  w: number,
): void {
  const label = `"${text.toUpperCase().slice(0, 28)}"`;
  const fs = clamp(Math.round(p * 6), 12, 18);
  ctx.save();
  ctx.font = `700 ${fs}px ${MONO}`;
  const tw = ctx.measureText(label).width;
  const bw = Math.round(tw + p * 6);
  const bh = Math.round(fs + p * 4);
  const bob = Math.round(Math.sin(time * 2.4) * p);
  let bx = Math.round(x);
  if (bx + bw > w - p * 2) bx = Math.round(w - p * 2 - bw);
  if (bx < p * 2) bx = p * 2;
  const by = Math.round(y - bh / 2 + bob);
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = color;
  ctx.fillRect(bx, by, bw, p);
  ctx.fillRect(bx, by + bh - p, bw, p);
  ctx.fillRect(bx, by, p, bh);
  ctx.fillRect(bx + bw - p, by, p, bh);
  pixelText(ctx, label, bx + bw / 2, by + bh / 2 + 1, fs, '#f8fafc', 'center', 700, '');
  // ▼ pointer
  const ax = bx + p * 3;
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) ctx.fillRect(ax - (2 - i) * p, by + bh + i * p, (5 - i * 2) * p, p);
  ctx.restore();
}

function drawBuddyWithTilt(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  anim: SceneAnim,
  size: number,
  tilt: number,
): void {
  ctx.save();
  ctx.translate(anim.buddyX, anim.buddyY);
  ctx.rotate(tilt);
  drawBuddySprite(ctx, state.buddyId, 0, 0, size, anim.frame, !!anim.buddyFlip);
  ctx.restore();
}

/** Radial golden-magenta supernova for ONE IN A KRILLION (gentle, never strobing). */
export function drawSupernova(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, w: number, h: number, time: number): void {
  const grow = smoothstep(0, 0.9, age);
  const fade = 0.55 * (1 - smoothstep(0.4, 3.5, age)) + 0.18;
  const pulse = 1 + 0.06 * Math.sin(time * Math.PI); // 0.5 Hz breathing
  const R = Math.max(w, h) * 0.55 * grow * pulse;
  if (R <= 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(255,240,180,${0.6 * fade})`);
  g.addColorStop(0.25, `rgba(251,191,36,${0.42 * fade})`);
  g.addColorStop(0.55, `rgba(236,72,153,${0.22 * fade})`);
  g.addColorStop(1, 'rgba(236,72,153,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  // Rotating god-rays
  const rays = 14;
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  for (let i = 0; i < rays; i++) {
    ctx.rotate((Math.PI * 2) / rays);
    ctx.fillStyle = i % 2 ? `rgba(251,191,36,${0.1 * fade})` : `rgba(244,114,182,${0.08 * fade})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(R * 1.1, -R * 0.06);
    ctx.lineTo(R * 1.1, R * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawAmbientMotes(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, p: number, colors: string[], count: number): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const sp = 4 + hash(i * 3.1) * 10;
    const x = hash(i * 7.7) * w + Math.sin(time * 0.25 + i) * 18;
    const y = mod(hash(i * 1.3) * h - time * sp, h + 20) - 10;
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.6 + i * 1.7));
    const col = colors[i % colors.length];
    const s = Math.max(1, Math.round(p * (0.6 + hash(i) * 0.8)));
    ctx.fillStyle = withAlpha(col, a * 0.25);
    ctx.fillRect(Math.round(x - s * 1.5), Math.round(y - s * 1.5), s * 3, s * 3);
    ctx.fillStyle = withAlpha(col, a);
    ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  }
  ctx.restore();
}

export function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength: number): void {
  if (strength <= 0) return;
  const r = Math.hypot(w, h) * 0.6;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${clamp(strength, 0, 0.9)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function tierColor(tier: RarityTier | null | undefined): string {
  return tier ? TIER_META[tier].color : '#38bdf8';
}

// -------------------- Ocean palette --------------------

const DEPTH_STOPS: Array<[number, string]> = [
  [-80, '#2f8fc4'],
  [0, '#1d6fa3'],
  [80, '#0f4c75'],
  [300, '#0b2e52'],
  [340, '#0b2545'],
  [1000, '#07162e'],
  [1100, '#061124'],
  [2500, '#030916'],
  [2700, '#030712'],
  [4200, '#030712'],
  [5200, '#060610'],
  [7000, '#08050c'],
  [99999, '#08050c'],
];

function depthColor(d: number): string {
  if (d <= DEPTH_STOPS[0][0]) return DEPTH_STOPS[0][1];
  for (let i = 1; i < DEPTH_STOPS.length; i++) {
    const [d1, c1] = DEPTH_STOPS[i];
    if (d <= d1) {
      const [d0, c0] = DEPTH_STOPS[i - 1];
      return mixColor(c0, c1, (d - d0) / (d1 - d0));
    }
  }
  return DEPTH_STOPS[DEPTH_STOPS.length - 1][1];
}

const SKY_STOPS: Array<[number, string]> = [
  [0, '#1e40af'],
  [0.45, '#3b82f6'],
  [0.75, '#93c5fd'],
  [0.9, '#fbcfe8'],
  [1, '#fde68a'],
];

function skyColor(t: number): string {
  for (let i = 1; i < SKY_STOPS.length; i++) {
    if (t <= SKY_STOPS[i][0]) {
      const [a, ca] = SKY_STOPS[i - 1];
      const [b, cb] = SKY_STOPS[i];
      return mixColor(ca, cb, (t - a) / (b - a));
    }
  }
  return SKY_STOPS[SKY_STOPS.length - 1][1];
}

const MILESTONES: Array<{ depth: number; text: string; major?: boolean }> = [
  { depth: 200, text: 'sunlight fading' },
  { depth: 500, text: 'emperor penguins dive this deep' },
  { depth: 670, text: 'pressure: 67x the surface' },
  { depth: 800, text: 'siphonophore drift zone' },
  { depth: 1000, text: 'THE MIDNIGHT ZONE', major: true },
  { depth: 1600, text: 'anglerfish territory' },
  { depth: 2200, text: 'giant squid territory' },
  { depth: 3000, text: 'THE ABYSSAL ZONE', major: true },
  { depth: 3800, text: 'the Titanic rests here — 3,800m' },
  { depth: 5000, text: 'hydrothermal vent fields' },
  { depth: 6000, text: 'THE HADAL ZONE', major: true },
];

// -------------------- Main ocean renderer --------------------

interface View {
  w: number;
  h: number;
  p: number;
  ppm: number;
  t: number;
  cam: number;
  anchorY: number; // screen y where cameraDepth sits
  dMin: number;
  dMax: number;
  low: boolean;
  yAt: (d: number) => number;
}

type Mode = 'landing' | 'dive' | 'ambient';

function sceneMode(state: SceneState): Mode {
  if (state.view === 'playing') return state.phase === 'summary' ? 'ambient' : 'dive';
  if (state.view === 'party') return 'ambient';
  return 'landing';
}

function wallWidth(d: number, side: number, w: number): number {
  if (d < 850) return 0;
  const ramp = smoothstep(850, 1500, d);
  const widen = 1 + smoothstep(2500, 6000, d) * 0.7;
  const n = valueNoise(d / 140, side + 1) * 0.65 + valueNoise(d / 28, side + 7) * 0.35;
  return ramp * widen * (w * 0.06 + n * w * 0.08);
}

export function renderOceanScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: SceneState,
  anim: SceneAnim,
): void {
  const w = width;
  const h = height;
  if (w <= 0 || h <= 0) return;
  const mode = sceneMode(state);
  const p = pixelUnit(w, h);
  const ppm = oceanPixelsPerMeter(h);
  const anchorY = oceanAnchorY(h);
  const cam = anim.cameraDepth;
  const yAt = (d: number) => anchorY + (d - cam) * ppm;
  const v: View = {
    w,
    h,
    p,
    ppm,
    t: anim.time,
    cam,
    anchorY,
    dMin: cam - anchorY / ppm,
    dMax: cam + (h - anchorY) / ppm,
    low: anim.lowPower,
    yAt,
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(anim.shakeX), Math.round(anim.shakeY));

  const surfaceY = yAt(0) - h * 0.2;

  drawWaterBands(ctx, v, surfaceY);
  if (surfaceY > -p * 20) drawSky(ctx, v, surfaceY);
  drawLightShafts(ctx, v, surfaceY);
  drawKelp(ctx, v);
  drawBubblesAndSnow(ctx, v);
  drawJellies(ctx, v);
  drawSiphonophores(ctx, v);
  drawSquidTentacles(ctx, v);
  drawTitanic(ctx, v);
  drawLeviathanEyes(ctx, v, anim);
  drawCanyonWalls(ctx, v);
  drawVents(ctx, v);
  drawAnglers(ctx, v);
  drawPlanktonField(ctx, v, anim);
  drawFishSchools(ctx, v, anim, mode);
  if (surfaceY > -p * 20) drawSurface(ctx, v, surfaceY, mode);
  if (mode !== 'ambient') drawMilestones(ctx, v);

  if (mode === 'dive') {
    if (state.phase === 'sinking' || state.phase === 'reveal') drawThresholds(ctx, v, state, anim);
  }

  drawShockwaves(ctx, anim.shockwaves, p);

  if (mode !== 'ambient') {
    drawActiveBuddy(ctx, v, state, anim, mode);
  }
  drawParticles(ctx, anim.particles, p);

  ctx.restore();

  // Screen-space overlays (no shake)
  const deepness = clamp(cam / 3000, 0, 1);
  if (cam > 4200) {
    const hg = ctx.createLinearGradient(0, h, 0, h * 0.55);
    const k = smoothstep(4200, 5500, cam);
    hg.addColorStop(0, `rgba(190,18,60,${0.14 * k})`);
    hg.addColorStop(1, 'rgba(190,18,60,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
  }
  drawVignette(ctx, w, h, 0.18 + deepness * 0.42);

  if (mode === 'ambient') {
    ctx.fillStyle = 'rgba(2,6,23,0.22)';
    ctx.fillRect(0, 0, w, h);
    drawAmbientMotes(ctx, w, h, anim.time, p, ['#67e8f9', '#a78bfa', '#38bdf8', '#f0abfc'], anim.lowPower ? 18 : 46);
  } else if (mode === 'landing' && state.view !== 'landing') {
    ctx.fillStyle = 'rgba(2,6,23,0.32)';
    ctx.fillRect(0, 0, w, h);
  }
}

// -------------------- Layers --------------------

function drawWaterBands(ctx: CanvasRenderingContext2D, v: View, surfaceY: number): void {
  const band = Math.max(v.p * 3, Math.round(v.h / 64));
  const start = Math.max(0, Math.floor(surfaceY / band) * band);
  for (let y = start; y < v.h; y += band) {
    const d = v.cam + (y + band / 2 - v.anchorY) / v.ppm;
    ctx.fillStyle = depthColor(d);
    ctx.fillRect(0, y, v.w, band + 1);
  }
}

function drawSky(ctx: CanvasRenderingContext2D, v: View, surfaceY: number): void {
  const { w, p, t } = v;
  const band = Math.max(p * 2, Math.round(v.h / 70));
  const top = surfaceY - v.h * 0.62; // the sky extends above the screen as the camera rises
  for (let y = 0; y < surfaceY; y += band) {
    const tt = clamp((y - top) / (surfaceY - top), 0, 1);
    ctx.fillStyle = skyColor(tt);
    ctx.fillRect(0, y, w, Math.min(band, surfaceY - y) + 1);
  }

  // Sun with rotating corona
  const sx = w * 0.78;
  const sy = surfaceY - v.h * 0.2;
  if (sy > -v.h * 0.2) {
    const sr = Math.max(p * 8, Math.min(w, v.h) * 0.055);
    ctx.save();
    softGlow(ctx, sx, sy, sr * 4.2, '#fde68a', 0.45);
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.08);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 ? 'rgba(254,243,199,0.18)' : 'rgba(253,224,71,0.14)';
      ctx.beginPath();
      ctx.moveTo(sr * 1.15, -p);
      ctx.lineTo(sr * (2.4 + 0.3 * Math.sin(t + i)), -p * 2.5);
      ctx.lineTo(sr * (2.4 + 0.3 * Math.sin(t + i)), p * 2.5);
      ctx.lineTo(sr * 1.15, p);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    pixelCircle(ctx, sx, sy, sr * 1.18, p, '#fcd34d');
    pixelCircle(ctx, sx, sy, sr, p, '#fde68a');
    pixelCircle(ctx, sx, sy, sr * 0.72, p, '#fff7ed');
  }

  // Distant island silhouette with a palm
  const ix = w * 0.14;
  const iw = Math.max(p * 30, w * 0.22);
  const ih = Math.max(p * 6, v.h * 0.035);
  ctx.fillStyle = '#3b5b85';
  for (let x = 0; x < iw; x += p) {
    const u = x / iw;
    const hh = Math.round((Math.sin(u * Math.PI) * 0.8 + Math.sin(u * Math.PI * 3) * 0.12) * ih / p) * p;
    if (hh > 0) ctx.fillRect(Math.round(ix + x), Math.round(surfaceY - hh), p, hh);
  }
  ctx.fillStyle = '#2d4a70';
  const px = ix + iw * 0.55;
  const ptop = surfaceY - ih - p * 8;
  ctx.fillRect(Math.round(px), Math.round(ptop), p, Math.round(ih + p * 8 - ih * 0.6));
  for (let k = -3; k <= 3; k++) ctx.fillRect(Math.round(px + k * p), Math.round(ptop - Math.abs(k) * p * 0.5 + (Math.abs(k) > 1 ? p : 0)), p, p);

  // Clouds (3 parallax layers)
  const layers = v.low ? 2 : 3;
  for (let L = 0; L < layers; L++) {
    const count = 2 + L;
    const speed = 3 + L * 7;
    const scale = p * (0.9 + L * 0.5);
    for (let i = 0; i < count; i++) {
      const seed = L * 13 + i * 3.7;
      const span = w + 60 * scale;
      const cx = mod(hash(seed) * span + t * speed, span) - 30 * scale;
      const cy = surfaceY - v.h * (0.42 - L * 0.08) + hash(seed + 1) * v.h * 0.12;
      ctx.globalAlpha = 0.55 + L * 0.18;
      drawCloudSprite(ctx, cx, cy, scale, Math.floor(hash(seed + 2) * 3), L === 0 ? '#e0e7ff' : '#f8fafc');
    }
  }
  ctx.globalAlpha = 1;

  // Seagulls
  const gulls = v.low ? 2 : 4;
  for (let i = 0; i < gulls; i++) {
    const span = w + 200;
    const dir = i % 2 ? -1 : 1;
    const gx = mod(hash(i * 5.1) * span + t * (24 + i * 6) * dir, span) - 100;
    const gy = surfaceY - v.h * (0.12 + hash(i * 2.3) * 0.2) + Math.sin(t * 1.3 + i) * p * 4;
    drawSeagullSprite(ctx, gx, gy, p * (1 + (i % 2) * 0.3), Math.floor(t * 6 + i * 1.3), dir < 0);
  }
}

function waveY(v: View, surfaceY: number, x: number, layer: number): number {
  const { t, p } = v;
  return (
    surfaceY +
    layer * p * 3 +
    Math.sin(x * 0.018 + t * (0.9 + layer * 0.35) + layer * 1.7) * p * 1.8 +
    Math.sin(x * 0.047 - t * 1.4 + layer) * p * 0.9
  );
}

function drawSurface(ctx: CanvasRenderingContext2D, v: View, surfaceY: number, mode: Mode): void {
  const { w, p, t } = v;
  const step = p * 2;
  const colors = ['#2f8fc4', '#2479ad', '#1d6fa3'];
  const drawWave = (layer: number) => {
    const depthPx = p * 10;
    for (let x = 0; x < w + step; x += step) {
      const y = Math.round(waveY(v, surfaceY, x, layer) / p) * p;
      ctx.fillStyle = colors[layer];
      ctx.fillRect(x, y, step, depthPx + layer * p * 3);
      // Foam crests
      const crest = Math.sin(x * 0.018 + t * (0.9 + layer * 0.35) + layer * 1.7);
      if (crest > 0.55) {
        ctx.fillStyle = layer === 2 ? '#e0f2fe' : 'rgba(224,242,254,0.75)';
        ctx.fillRect(x, y, step, p);
        if (crest > 0.85 && (Math.floor(x / step) + Math.floor(t * 3)) % 3 === 0) ctx.fillRect(x, y - p, p, p);
      }
      // Sun glitter
      if (layer === 2 && Math.abs(x - w * 0.78) < w * 0.18) {
        const g = hash(Math.floor(x / step) * 1.7 + Math.floor(t * 4));
        if (g > 0.82) {
          ctx.fillStyle = 'rgba(254,243,199,0.85)';
          ctx.fillRect(x, y + p * 2 + Math.round(g * 4) * p, step, p);
        }
      }
    }
  };

  drawWave(0);

  // Fishing trawler bobbing on the back wave
  const bx = mode === 'landing' ? w * 0.66 : w * 0.74;
  const scale = Math.max(2, Math.round(p * 1.1));
  const by = waveY(v, surfaceY, bx, 0) + Math.sin(t * 1.6) * p * 0.8 + p * 2;
  // Smoke puffs
  const puffs = v.low ? 3 : 6;
  for (let i = 0; i < puffs; i++) {
    const age = mod(t * 0.35 + i / puffs, 1);
    const sx = bx + 8 * scale - age * p * 22 + Math.sin(age * 6 + i) * p * 2;
    const sy = by - 20 * scale - age * p * 30;
    const r = Math.round((p * 2 + age * p * 5) / p) * p;
    ctx.fillStyle = `rgba(226,232,240,${0.55 * (1 - age)})`;
    ctx.fillRect(Math.round(sx - r / 2), Math.round(sy - r / 2), r, r);
  }
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.sin(t * 1.6 + 0.6) * 0.04);
  drawBoatSprite(ctx, 0, 0, scale, Math.floor(t * 5));
  ctx.restore();
  // Wake ripples
  for (let i = 0; i < 5; i++) {
    const age = mod(t * 0.6 + i / 5, 1);
    const wx = bx - 22 * scale - age * p * 40;
    ctx.fillStyle = `rgba(240,249,255,${0.6 * (1 - age)})`;
    ctx.fillRect(Math.round(wx), Math.round(by + p), Math.round(p * (3 + age * 6)), p);
  }

  drawWave(1);
  drawWave(2);
}

function drawLightShafts(ctx: CanvasRenderingContext2D, v: View, surfaceY: number): void {
  const intensity = 1 - smoothstep(0, 420, v.cam);
  if (intensity <= 0.01) return;
  const { w, h, t, p } = v;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = v.low ? 4 : 7;
  const top = Math.max(0, surfaceY);
  for (let i = 0; i < rays; i++) {
    const base = (i + 0.5) * (w / rays) + Math.sin(t * 0.25 + i * 1.3) * w * 0.04;
    const wTop = w * (0.03 + hash(i) * 0.03);
    const slant = w * 0.18;
    const len = h * 0.9;
    const a = (0.045 + 0.03 * Math.sin(t * 0.7 + i * 2.1)) * intensity;
    const g = ctx.createLinearGradient(0, top, 0, top + len);
    g.addColorStop(0, `rgba(186,230,253,${a})`);
    g.addColorStop(1, 'rgba(186,230,253,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(base, top);
    ctx.lineTo(base + wTop, top);
    ctx.lineTo(base + wTop * 2.4 + slant, top + len);
    ctx.lineTo(base + slant, top + len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Caustic shimmer just below the waves
  if (surfaceY > -h * 0.3) {
    ctx.save();
    const rows = v.low ? 4 : 8;
    for (let r = 0; r < rows; r++) {
      const ry = surfaceY + p * 16 + r * p * 9;
      if (ry < 0 || ry > h) continue;
      for (let x = 0; x < w; x += p * 6) {
        const s = Math.sin(x * 0.03 + t * 1.6 + r * 1.9) + Math.sin(x * 0.011 - t * 0.9 + r);
        if (s > 1.2) {
          ctx.fillStyle = `rgba(224,242,254,${0.16 * intensity * (1 - r / rows)})`;
          ctx.fillRect(x, Math.round(ry + Math.sin(x * 0.05 + t) * p), p * 4, p);
        }
      }
    }
    ctx.restore();
  }
}

function forTiles(v: View, size: number, salt: number, minD: number, maxD: number, margin: number, cb: (start: number, rnd: () => number, idx: number) => void): void {
  const lo = Math.max(minD, v.dMin - margin);
  const hi = Math.min(maxD, v.dMax + margin);
  if (hi < lo) return;
  const i0 = Math.floor(lo / size);
  const i1 = Math.floor(hi / size);
  for (let i = i0; i <= i1; i++) cb(i * size, makeRng(i * 131 + salt * 7919), i);
}

function drawKelp(ctx: CanvasRenderingContext2D, v: View): void {
  if (v.dMin > 720) return;
  const { w, p, t } = v;
  const stalks = v.low ? 3 : 5;
  const bottom = 720;
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < stalks; i++) {
      const seed = side * 17 + i * 3.3;
      const baseX = p * 3 + i * Math.max(p * 7, w * 0.028) + hash(seed) * p * 4;
      const x0 = side ? w - baseX : baseX;
      const topD = 25 + hash(seed + 1) * 140;
      const segPx = p * 3;
      const yTop = Math.max(v.yAt(topD), -segPx);
      const yBot = Math.min(v.yAt(bottom), v.h + segPx);
      for (let y = yTop; y < yBot; y += segPx) {
        const d = v.cam + (y - v.anchorY) / v.ppm;
        const fromTop = (d - topD) / (bottom - topD);
        const amp = p * 5 * (1 - fromTop) + p;
        const off = Math.sin(t * 0.9 + d * 0.018 + seed) * amp;
        const alpha = 1 - smoothstep(380, bottom, d);
        if (alpha <= 0.02) continue;
        const sx = Math.round((x0 + off) / p) * p;
        ctx.fillStyle = withAlpha(mixColor('#15803d', '#0b3b2a', smoothstep(0, 600, d)), alpha);
        ctx.fillRect(sx, Math.round(y), Math.max(p, Math.round(p * 1.5)), segPx);
        const segIdx = Math.round((d - topD) / 8);
        if (segIdx % 3 === 0) {
          const dir = segIdx % 2 ? 1 : -1;
          ctx.fillStyle = withAlpha(mixColor('#22c55e', '#14532d', smoothstep(0, 600, d)), alpha);
          ctx.fillRect(sx + (dir > 0 ? p : -p * 3), Math.round(y), p * 3, p);
          ctx.fillRect(sx + (dir > 0 ? p * 2 : -p * 4), Math.round(y + p), p * 3, p);
        }
      }
      // Bulb at the top
      if (yTop > -segPx) {
        ctx.fillStyle = '#4ade80';
        const off = Math.sin(t * 0.9 + topD * 0.018 + seed) * (p * 6);
        ctx.fillRect(Math.round((x0 + off) / p) * p - p, Math.round(v.yAt(topD)) - p, p * 3, p * 2);
      }
    }
  }
}

function drawBubblesAndSnow(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p, t } = v;
  // Rising bubbles (sunlight + twilight)
  forTiles(v, 90, 53, 0, 1600, 90, (start, rnd) => {
    const n = v.low ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const bx = rnd() * w;
      const ph = rnd();
      const sz = rnd();
      const d = start + 90 - mod(ph * 90 + t * 14, 90);
      const y = v.yAt(d);
      const x = bx + Math.sin(t * 2 + ph * 9) * p * 2;
      const local = mod(ph * 90 + t * 14, 90) / 90;
      const a = Math.sin(local * Math.PI) * 0.55 * (1 - smoothstep(900, 1600, d));
      const s = Math.max(p, Math.round((p * (1 + sz * 1.5)) / p) * p);
      ctx.strokeStyle = `rgba(186,230,253,${a})`;
      ctx.lineWidth = Math.max(1, p / 2);
      ctx.strokeRect(Math.round(x), Math.round(y), s, s);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, p / 2), Math.max(1, p / 2));
    }
  });
  // Marine snow / pressure specks
  forTiles(v, 60, 41, 200, 99999, 60, (start, rnd) => {
    const n = v.low ? 2 : 5;
    for (let k = 0; k < n; k++) {
      const bx = rnd() * w;
      const ph = rnd();
      const local = mod(ph * 60 + t * 3.5, 60);
      const d = start + local;
      const y = v.yAt(d);
      const x = bx + Math.sin(t * 0.4 + ph * 20) * p * 3;
      const a = Math.sin((local / 60) * Math.PI) * 0.45 * smoothstep(200, 450, d);
      const hadal = d > 4200;
      ctx.fillStyle = hadal ? (k % 2 ? `rgba(45,212,191,${a})` : `rgba(251,113,133,${a * 0.8})`) : `rgba(226,232,240,${a})`;
      const s = Math.max(1, Math.round(p * 0.75));
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
  });
}

function drawFishSchools(ctx: CanvasRenderingContext2D, v: View, anim: SceneAnim, mode: Mode): void {
  const { w, p, t } = v;
  const palette = ['#7dd3fc', '#e2e8f0', '#fb923c', '#fde047', '#5eead4'];
  forTiles(v, 140, 11, 15, 700, 160, (start, rnd) => {
    if (rnd() > (mode === 'landing' ? 0.95 : 0.75)) return;
    const cd = start + rnd() * 140;
    const dir = rnd() < 0.5 ? 1 : -1;
    const speed = 18 + rnd() * 30;
    const span = w + 260;
    const baseX = rnd() * span;
    const count = v.low ? 4 : 6 + Math.floor(rnd() * 7);
    const col = mixColor(palette[Math.floor(rnd() * palette.length)], '#1e3a5f', smoothstep(100, 700, cd));
    const cx = mod(baseX + dir * t * speed, span) - 130;
    const cy = v.yAt(cd);
    if (cy < -80 || cy > v.h + 80) return;
    const scale = Math.max(1, Math.round(p * (0.8 + rnd() * 0.5)));
    for (let j = 0; j < count; j++) {
      const ox = (rnd() - 0.5) * 110;
      const oy = (rnd() - 0.5) * 50;
      let x = cx + ox + Math.sin(t * 2.1 + j) * p * 2;
      let y = cy + oy + Math.sin(t * 1.6 + j * 1.7) * p * 1.5;
      // Dart away from the buddy
      const dx = x - anim.buddyX;
      const dy = y - anim.buddyY;
      const dist = Math.hypot(dx, dy) || 1;
      const R = 130;
      if (dist < R) {
        const push = ((R - dist) / R) ** 1.5;
        x += (dx / dist) * push * 70;
        y += (dy / dist) * push * 45;
      }
      drawFishSilhouette(ctx, x, y, scale, Math.floor(t * 8 + j), col, dir < 0);
    }
  });
}

function drawJellies(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p, t } = v;
  const cols = ['#f0abfc', '#67e8f9', '#fda4af', '#c4b5fd'];
  forTiles(v, 230, 23, 280, 2000, 200, (start, rnd) => {
    if (rnd() > 0.65) return;
    const d = start + rnd() * 230;
    const seed = rnd() * 10;
    const x = rnd() * w * 0.8 + w * 0.1 + Math.sin(t * 0.2 + seed) * p * 10;
    const y = v.yAt(d) + Math.sin(t * 0.8 + seed) * p * 6;
    if (y < -80 || y > v.h + 80) return;
    const col = cols[Math.floor(rnd() * cols.length)];
    const scale = Math.max(2, Math.round(p * (1 + rnd() * 0.6)));
    const a = smoothstep(280, 400, d);
    softGlow(ctx, x, y - scale * 4, scale * 14, col, 0.22 * a);
    ctx.globalAlpha = a;
    drawJellyfishSprite(ctx, x, y, scale, Math.floor(t * 3 + seed * 4), col);
    ctx.globalAlpha = 1;
  });
}

function drawSiphonophores(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p, t } = v;
  forTiles(v, 380, 31, 520, 1400, 200, (start, rnd) => {
    if (rnd() > 0.75) return;
    const d = start + rnd() * 380;
    const span = w + 500;
    const x0 = mod(rnd() * span + t * (6 + rnd() * 6), span) - 400;
    const y0 = v.yAt(d);
    if (y0 < -100 || y0 > v.h + 100) return;
    const n = v.low ? 18 : 34;
    for (let k = 0; k < n; k++) {
      const x = x0 + k * p * 4;
      const y = y0 + Math.sin(k * 0.32 + t * 1.1) * p * 6;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(k * 0.45 - t * 2.2));
      ctx.fillStyle = `rgba(103,232,249,${0.18 * glow})`;
      ctx.fillRect(Math.round(x - p * 1.5), Math.round(y - p * 1.5), p * 4, p * 4);
      ctx.fillStyle = `rgba(165,243,252,${0.5 + 0.5 * glow})`;
      ctx.fillRect(Math.round(x), Math.round(y), p, p);
      if (k % 4 === 0) {
        ctx.fillStyle = `rgba(103,232,249,${0.35 * glow})`;
        ctx.fillRect(Math.round(x), Math.round(y + p * 2), Math.max(1, p / 2), p * 3);
      }
    }
  });
}

function drawCanyonWalls(ctx: CanvasRenderingContext2D, v: View): void {
  if (v.dMax < 850) return;
  const { w, h, p, t } = v;
  const step = p * 3;
  for (let side = 0; side < 2; side++) {
    for (let y = 0; y < h; y += step) {
      const d = v.cam + (y + step / 2 - v.anchorY) / v.ppm;
      const ww = wallWidth(d, side, w);
      if (ww < 1) continue;
      const rock = d > 4200 ? mixColor('#0d1424', '#1a0a12', smoothstep(4200, 6000, d)) : mixColor('#0f1d33', '#0a0f1c', smoothstep(1000, 4000, d));
      const edge = d > 4200 ? '#3b1220' : mixColor('#1e3a5f', '#141d2e', smoothstep(1000, 4000, d));
      const wq = Math.round(ww / p) * p;
      ctx.fillStyle = rock;
      if (side === 0) {
        ctx.fillRect(0, y, wq, step);
        ctx.fillStyle = edge;
        ctx.fillRect(wq - p, y, p, step);
      } else {
        ctx.fillRect(w - wq, y, wq, step);
        ctx.fillStyle = edge;
        ctx.fillRect(w - wq, y, p, step);
      }
    }
    // Glowing mineral flecks embedded in the abyssal rock (world-anchored)
    forTiles(v, 16, 97 + side, 2400, 99999, 20, (start, rnd) => {
      if (rnd() > 0.55) return;
      const d = start + rnd() * 16;
      const ww = wallWidth(d, side, w);
      if (ww < p * 4) return;
      const fx = side === 0 ? rnd() * (ww - p * 2) : w - rnd() * (ww - p * 2);
      const y = v.yAt(d);
      const tw = 0.45 + 0.4 * Math.sin(t * 1.6 + rnd() * 20);
      const col = rnd() < 0.5 ? '#f472b6' : '#22d3ee';
      const a = tw * smoothstep(2400, 2800, d);
      ctx.fillStyle = withAlpha(col, a * 0.3);
      ctx.fillRect(Math.round(fx - p), Math.round(y - p), p * 3, p * 3);
      ctx.fillStyle = withAlpha(col, a);
      ctx.fillRect(Math.round(fx), Math.round(y), p, p);
    });
  }
}

function drawAnglers(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p, t } = v;
  forTiles(v, 260, 61, 1150, 2900, 120, (start, rnd) => {
    if (rnd() > 0.6) return;
    const d = start + rnd() * 260;
    const seed = rnd() * 10;
    const flip = rnd() < 0.5;
    const x = w * (0.12 + rnd() * 0.76) + Math.sin(t * 0.15 + seed) * p * 8;
    const y = v.yAt(d) + Math.sin(t * 0.5 + seed) * p * 3;
    if (y < -60 || y > v.h + 60) return;
    const scale = Math.max(2, Math.round(p * 1.4));
    const lure = rnd() < 0.5 ? '#67e8f9' : '#a3e635';
    const flicker = 0.55 + 0.3 * Math.sin(t * 1.4 + seed * 3);
    const lx = x + (flip ? -1 : 1) * (19.5 - 11) * scale;
    const ly = y + (3 - 9) * scale;
    softGlow(ctx, lx, ly, scale * 12, lure, 0.4 * flicker);
    drawAnglerSilhouette(ctx, x, y, scale, Math.floor(t * 2 + seed), lure, flip);
  });
}

function drawPlanktonField(ctx: CanvasRenderingContext2D, v: View, anim: SceneAnim): void {
  const { w, p, t } = v;
  const motion = clamp(Math.abs(anim.buddyVy) / 400, 0, 1);
  forTiles(v, 50, 71, 950, 2700, 30, (start, rnd) => {
    const n = v.low ? 2 : 5;
    for (let k = 0; k < n; k++) {
      const d = start + rnd() * 50;
      const x = rnd() * w + Math.sin(t * 0.3 + k) * p * 2;
      const y = v.yAt(d);
      const ph = rnd();
      const dist = Math.hypot(x - anim.buddyX, y - anim.buddyY);
      const prox = clamp(1 - dist / 170, 0, 1);
      const zone = smoothstep(950, 1150, d) * (1 - smoothstep(2500, 2700, d));
      const a = zone * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.9 + ph * 12)) + prox * (0.35 + 0.5 * motion));
      const col = ph < 0.5 ? '#5eead4' : '#a5f3fc';
      if (prox > 0.2) {
        ctx.fillStyle = withAlpha(col, a * 0.3);
        ctx.fillRect(Math.round(x - p * 1.5), Math.round(y - p * 1.5), p * 4, p * 4);
      }
      ctx.fillStyle = withAlpha(col, Math.min(1, a));
      ctx.fillRect(Math.round(x), Math.round(y), p, p);
    }
  });
}

function drawSquidTentacles(ctx: CanvasRenderingContext2D, v: View): void {
  const center = 2200;
  if (v.dMax < center - 500 || v.dMin > center + 500) return;
  const { w, p, t } = v;
  const baseY = v.yAt(center);
  ctx.save();
  // Huge dim eye peeking from the right
  const ex = w - p * 6;
  const ey = baseY - p * 18;
  softGlow(ctx, ex, ey, p * 30, '#7f1d1d', 0.25);
  pixelCircle(ctx, ex, ey, p * 9, p, '#2a0a12');
  pixelCircle(ctx, ex, ey, p * 6, p, '#4c0519');
  const pupil = 0.5 + 0.5 * Math.sin(t * 0.2);
  ctx.fillStyle = '#020617';
  ctx.fillRect(Math.round(ex - p * 4), Math.round(ey - p * pupil * 1.5), p * 5, Math.max(p, Math.round(p * pupil * 3)));
  const tentacles = v.low ? 2 : 4;
  for (let i = 0; i < tentacles; i++) {
    const n = 30;
    let prevX = w + p * 8;
    let prevY = baseY + i * p * 10;
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      const x = w + p * 8 - u * w * (0.45 + i * 0.07);
      const y = baseY + i * p * 10 + Math.sin(k * 0.28 + t * 0.7 + i * 1.3) * p * 10 * u + Math.sin(t * 0.3 + i) * p * 6;
      const th = Math.max(p, Math.round((p * 5 * (1 - u) + p) / p) * p);
      ctx.fillStyle = `rgba(76,5,25,${0.85 - u * 0.3})`;
      ctx.fillRect(Math.round((prevX + x) / 2 - th / 2), Math.round((prevY + y) / 2 - th / 2), th + p, th);
      ctx.fillRect(Math.round(x - th / 2), Math.round(y - th / 2), th + p, th);
      if (k % 3 === 0 && th > p * 2) {
        ctx.fillStyle = 'rgba(253,164,175,0.35)';
        ctx.fillRect(Math.round(x), Math.round(y + th / 2 - p), p, p);
      }
      prevX = x;
      prevY = y;
    }
  }
  ctx.restore();
}

function drawTitanic(ctx: CanvasRenderingContext2D, v: View): void {
  const center = 3800;
  if (v.dMax < center - 400 || v.dMin > center + 400) return;
  const { w, p, t } = v;
  const y = v.yAt(center) - p * 4;
  const x = w * 0.5 + Math.sin(t * 0.05) * w * 0.04;
  const scale = Math.max(p, Math.round((w * 0.62) / 96));
  softGlow(ctx, x, y, w * 0.45, '#38bdf8', 0.12);
  drawTitanicSilhouette(ctx, x, y - 1, scale, '#2a4566');
  drawTitanicSilhouette(ctx, x, y, scale, '#15243a');
  // Rusticles & drifting silt
  for (let i = 0; i < 10; i++) {
    const age = mod(t * 0.12 + i / 10, 1);
    const sx = x - w * 0.28 + hash(i) * w * 0.56;
    const sy = y - age * scale * 14;
    ctx.fillStyle = `rgba(148,163,184,${0.25 * (1 - age)})`;
    ctx.fillRect(Math.round(sx), Math.round(sy), p, p);
  }
}

function drawVents(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p, t } = v;
  forTiles(v, 320, 81, 4200, 99999, 260, (start, rnd) => {
    if (rnd() > 0.85) return;
    const side = rnd() < 0.5 ? 0 : 1;
    const d = start + rnd() * 320;
    const ww = wallWidth(d, side, w);
    const vx = side === 0 ? ww + p * 4 : w - ww - p * 4;
    const vy = v.yAt(d);
    if (vy < -v.h * 0.4 || vy > v.h + 60) return;
    const seed = rnd();
    // Chimney
    for (let s = 0; s < 4; s++) {
      const cw = p * (3 + s * 1.5);
      ctx.fillStyle = s % 2 ? '#1c1917' : '#292524';
      ctx.fillRect(Math.round(vx - cw / 2), Math.round(vy + s * p * 4), Math.round(cw), p * 4);
    }
    ctx.fillStyle = '#44403c';
    ctx.fillRect(Math.round(vx - p * 2), Math.round(vy - p), p * 4, p);
    // Hot mouth glow
    const heat = 0.7 + 0.2 * Math.sin(t * 1.3 + seed * 9);
    softGlow(ctx, vx, vy, p * 22, '#f43f5e', 0.45 * heat);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(Math.round(vx - p), Math.round(vy - p), p * 2, p);
    // Erupting plume: embers -> teal smoke
    const n = v.low ? 6 : 14;
    for (let k = 0; k < n; k++) {
      const age = mod(t * 0.42 + k / n + seed, 1);
      const px = vx + Math.sin(age * 7 + k) * p * 5 * age + (side === 0 ? 1 : -1) * age * p * 8;
      const py = vy - age * v.h * 0.2;
      const s = Math.round(p * (1 + age * 3));
      if (age < 0.3) {
        ctx.fillStyle = withAlpha(k % 2 ? '#fb923c' : '#fde047', (1 - age / 0.3) * 0.9);
        ctx.fillRect(Math.round(px), Math.round(py), p, p);
      }
      ctx.fillStyle = withAlpha(mixColor('#be123c', '#0f766e', age), 0.35 * (1 - age));
      ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
    }
  });
}

function drawLeviathanEyes(ctx: CanvasRenderingContext2D, v: View, anim: SceneAnim): void {
  const { w, p, t } = v;
  forTiles(v, 650, 91, 5400, 99999, 300, (start, rnd) => {
    if (rnd() > 0.8) return;
    const d = start + rnd() * 650;
    const cx = w * (0.25 + rnd() * 0.5);
    const cy = v.yAt(d);
    if (cy < -120 || cy > v.h + 120) return;
    const cycle = 5 + rnd() * 3;
    const off = rnd() * 10;
    const ph = mod(t + off, cycle);
    const blinkDur = 0.45;
    let open = 1;
    if (ph > cycle - blinkDur) open = Math.abs((ph - (cycle - blinkDur / 2)) / (blinkDur / 2));
    const spacing = Math.max(p * 26, w * 0.1);
    const rx = Math.max(p * 6, w * 0.032);
    const ry = rx * 0.6 * open;
    softGlow(ctx, cx, cy, spacing * 1.4, '#f59e0b', 0.12 * open);
    for (let e = -1; e <= 1; e += 2) {
      const ex = cx + (e * spacing) / 2;
      if (ry < p * 0.6) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(Math.round(ex - rx), Math.round(cy), Math.round(rx * 2), p);
        continue;
      }
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(ex, cy, rx + p, ry + p, 0, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(ex, cy, 0, ex, cy, rx);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.6, '#f59e0b');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Slit pupil tracking the buddy
      const look = clamp((anim.buddyX - ex) / w, -0.5, 0.5) * rx * 0.8;
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(Math.round(ex + look - p * 0.75), Math.round(cy - ry * 0.85), Math.max(p, Math.round(p * 1.5)), Math.round(ry * 1.7));
    }
  });
}

function drawMilestones(ctx: CanvasRenderingContext2D, v: View): void {
  const { w, p } = v;
  for (const m of MILESTONES) {
    const y = Math.round(v.yAt(m.depth));
    if (y < -20 || y > v.h + 20) continue;
    const major = !!m.major;
    ctx.fillStyle = major ? 'rgba(186,230,253,0.22)' : 'rgba(186,230,253,0.1)';
    ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = major ? 'rgba(224,242,254,0.85)' : 'rgba(186,230,253,0.55)';
    ctx.fillRect(Math.round(w * 0.03), y - p, Math.round(Math.max(p * 6, w * 0.04)), p * 2);
    for (let k = 1; k <= 4; k++) ctx.fillRect(Math.round(w * 0.03 + k * w * 0.012), y + p, 1, p * 2);
    const fs = major ? clamp(Math.round(p * 6), 13, 20) : clamp(Math.round(p * 4.6), 11, 15);
    const label = `-${m.depth.toLocaleString('en-US')}m  ${m.text}`;
    pixelText(ctx, label, w * 0.03, y - p * 5, fs, major ? '#e0f2fe' : 'rgba(186,230,253,0.8)', 'left', major ? 800 : 600);
  }
}

function drawThresholds(ctx: CanvasRenderingContext2D, v: View, state: SceneState, anim: SceneAnim): void {
  const { w, p, t } = v;
  const base = state.targetDepthMeters - state.roundDepthGain;
  for (const tier of THRESHOLD_TIERS) {
    const meta = TIER_META[tier];
    const y = Math.round(v.yAt(base + meta.depthMeters));
    if (y < -30 || y > v.h + 30) continue;
    const crossed = anim.thresholdsCrossed.includes(tier);
    const age = anim.crossAges?.[tier];
    const flash = crossed && age !== undefined ? Math.max(0, 1 - age / 1.2) : 0;
    const pulse = crossed ? 0.75 + 0.25 * Math.sin(t * Math.PI * 2 * 0.8) : 0.55; // 0.8 Hz breathing
    if (crossed) {
      const gh = p * (6 + flash * 10);
      const g = ctx.createLinearGradient(0, y - gh, 0, y + gh);
      g.addColorStop(0, withAlpha(meta.color, 0));
      g.addColorStop(0.5, withAlpha(meta.color, 0.18 + flash * 0.3));
      g.addColorStop(1, withAlpha(meta.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, y - gh, w, gh * 2);
    }
    ctx.fillStyle = withAlpha(meta.color, crossed ? pulse : 0.55);
    const dash = p * 4;
    const gap = p * 3;
    const scroll = Math.floor(t * 12) % (dash + gap);
    const lh = crossed ? p : Math.max(1, Math.round(p / 2));
    for (let x = -dash + scroll; x < w; x += dash + gap) ctx.fillRect(x, y, dash, lh);
    const label = `${meta.label} · ${meta.points}`;
    const fs = clamp(Math.round(p * 5), 11, 17);
    ctx.font = `800 ${fs}px ${MONO}`;
    const tw = ctx.measureText(label).width;
    const bx = w - tw - p * 10;
    ctx.fillStyle = crossed ? withAlpha(meta.color, 0.25 + flash * 0.4) : 'rgba(2,6,23,0.6)';
    ctx.fillRect(Math.round(bx - p * 2), y - Math.round(fs * 0.7) - p * 3, Math.round(tw + p * 4), Math.round(fs * 1.2));
    pixelText(ctx, label, bx, y - p * 3 - Math.round(fs * 0.1), fs, crossed ? '#ffffff' : meta.color, 'left', 800);
  }
}

function drawActiveBuddy(ctx: CanvasRenderingContext2D, v: View, state: SceneState, anim: SceneAnim, mode: Mode): void {
  const { w, h, p, t } = v;
  const size = buddyDrawSize(w, h);
  const bx = anim.buddyX;
  const by = anim.buddyY;
  const depthK = clamp(v.cam / 2500, 0, 1);
  const tier = state.activeTier;
  const tc = tierColor(tier);

  // Bioluminescent halo grows deeper underwater
  softGlow(ctx, bx, by, size * (1.1 + depthK * 1.1), '#38bdf8', 0.1 + depthK * 0.28);

  // Sinking juice: speed lines
  const speed = Math.abs(anim.buddyVy);
  if (anim.isSinking && speed > 40) {
    const n = v.low ? 6 : 16;
    const len = clamp(speed * v.ppm * 0.08, p * 4, h * 0.18);
    for (let i = 0; i < n; i++) {
      const lx = bx + (hash(i * 3.3) - 0.5) * w * 0.55;
      const ly = mod(hash(i * 9.1) * h - t * speed * v.ppm * 0.9, h + len) - len;
      const a = 0.12 + hash(i * 1.1) * 0.22;
      ctx.fillStyle = `rgba(224,242,254,${a * clamp(speed / 500, 0.3, 1)})`;
      ctx.fillRect(Math.round(lx / p) * p, Math.round(ly), Math.max(1, Math.round(p / 2)), Math.round(len));
    }
  }

  // Reveal glow by tier
  const age = anim.revealAge ?? -1;
  if (mode === 'dive' && state.phase === 'reveal' && age >= 0 && tier) {
    if (tier === 'krillion') drawSupernova(ctx, bx, by, age, w, h, t);
    else softGlow(ctx, bx, by, size * 2.4, tc, 0.32 * (0.75 + 0.25 * Math.sin(t * Math.PI)));
  }

  const tilt = anim.isSinking ? clamp(anim.buddyVy / 1800, -0.15, 0.6) : Math.sin(t * 1.4) * 0.06;
  drawBuddyWithTilt(ctx, state, anim, size, tilt);

  if (mode === 'dive' && (state.phase === 'sinking' || state.phase === 'reveal') && state.activeAnswerText) {
    drawAnswerTag(ctx, bx + size * 0.6, by - size * 0.55, state.activeAnswerText, tier ? tc : '#38bdf8', t, p, w);
  }
}
