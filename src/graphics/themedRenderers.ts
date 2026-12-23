// ============================================================================
// Themed pack scene renderers (Worker 2 / sale)
// movies · words · sports · geography — each a bespoke animated pixel scene.
// "Progress" is anim.cameraDepth (same meter units as the ocean: 100 pts =
// 1000 units). Each scene maps progress to its own axis (road, pages, yards,
// altitude) so the shared SceneCanvas physics drive every pack identically.
// ============================================================================

import type { PackId, RarityTier, SceneState } from '../types/game';
import { TIER_META } from '../types/game';
import {
  drawBalloonSprite,
  drawBuddySprite,
  drawCloudSprite,
  drawCompassSprite,
  drawConvertibleSprite,
  mixColor,
  shade,
  withAlpha,
} from './sprites';
import {
  THRESHOLD_TIERS,
  buddyDrawSize,
  clamp,
  drawAmbientMotes,
  drawAnswerTag,
  drawParticles,
  drawShockwaves,
  drawSupernova,
  drawVignette,
  hash,
  makeRng,
  mod,
  oceanAnchorY,
  oceanPixelsPerMeter,
  pixelCircle,
  pixelText,
  pixelUnit,
  smoothstep,
  softGlow,
  tierColor,
} from './oceanRenderer';
import type { SceneAnim } from './oceanRenderer';

type Mode = 'landing' | 'dive' | 'ambient';

function sceneMode(state: SceneState): Mode {
  if (state.view === 'playing') return state.phase === 'summary' ? 'ambient' : 'dive';
  if (state.view === 'party') return 'ambient';
  return 'landing';
}

/** Horizontal px per progress-meter for the road/field scenes. */
function hScale(w: number): number {
  return Math.max(0.25, w / 1100);
}

/** Vertical px per progress-meter for the altitude scene. */
function vScale(h: number): number {
  return oceanPixelsPerMeter(h);
}

/** Where the Dive Buddy sits on screen for each pack (CSS px). */
export function sceneBuddyAnchor(pack: PackId, w: number, h: number): { x: number; y: number } {
  switch (pack) {
    case 'movies':
      return { x: Math.round(w * 0.32), y: Math.round(h * 0.86 - Math.max(2, pixelUnit(w, h) * 1.4) * 9) };
    case 'sports':
      return { x: Math.round(w * 0.33), y: Math.round(h * 0.79) };
    case 'words':
      return { x: Math.round(w * 0.38), y: Math.round(h * 0.62) };
    case 'geography':
      return { x: Math.round(w * 0.5), y: Math.round(h * 0.5) };
    case 'ocean':
    default:
      return { x: Math.round(w * 0.5), y: oceanAnchorY(h) };
  }
}

/** Screen-space displacement per progress-meter (used to keep world particles anchored). */
export function sceneProgressShift(pack: PackId, w: number, h: number): { dx: number; dy: number } {
  switch (pack) {
    case 'movies':
    case 'sports':
      return { dx: -hScale(w), dy: 0 };
    case 'geography':
      return { dx: 0, dy: vScale(h) };
    case 'words':
      return { dx: 0, dy: 0 };
    case 'ocean':
    default:
      return { dx: 0, dy: -oceanPixelsPerMeter(h) };
  }
}

function thresholdLabel(pack: PackId, tier: RarityTier): string {
  const d = TIER_META[tier].depthMeters;
  const n = d / 100;
  const nStr = Number.isInteger(n) ? `${n}` : n.toFixed(1);
  switch (pack) {
    case 'movies':
      return `BLOCK +${nStr}`;
    case 'sports':
      return `+${d / 10} YD`;
    case 'geography':
      return `+${nStr} KM`;
    case 'words':
      return `PAGE +${nStr}`;
    default:
      return TIER_META[tier].label;
  }
}

interface Ctx2 {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  p: number;
  t: number;
  state: SceneState;
  anim: SceneAnim;
  mode: Mode;
  base: number; // progress where this round started
  low: boolean;
}

function stars(c: Ctx2, count: number, maxY: number, tint = '#ffffff', strength = 1): void {
  const { ctx, w, p, t } = c;
  for (let i = 0; i < count; i++) {
    const x = hash(i * 1.37) * w;
    const y = hash(i * 7.11) * maxY;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash(i) * 1.2) + i));
    ctx.fillStyle = withAlpha(tint, tw * strength);
    const s = hash(i * 3.3) > 0.9 ? p : Math.max(1, Math.round(p / 2));
    ctx.fillRect(Math.round(x), Math.round(y), s, s);
    if (s === p && tw > 0.85) {
      ctx.fillStyle = withAlpha(tint, 0.35 * strength);
      ctx.fillRect(Math.round(x - p), Math.round(y), p * 3, Math.max(1, p / 2));
    }
  }
}

function bands(c: Ctx2, y0: number, y1: number, stops: Array<[number, string]>): void {
  const { ctx, w, p } = c;
  const band = Math.max(p * 2, Math.round(c.h / 70));
  for (let y = Math.floor(y0); y < y1; y += band) {
    const tt = clamp((y - y0) / Math.max(1, y1 - y0), 0, 1);
    let col = stops[stops.length - 1][1];
    for (let i = 1; i < stops.length; i++) {
      if (tt <= stops[i][0]) {
        col = mixColor(stops[i - 1][1], stops[i][1], (tt - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
        break;
      }
    }
    ctx.fillStyle = col;
    ctx.fillRect(0, y, w, Math.min(band, y1 - y) + 1);
  }
}

function finish(c: Ctx2, buddyDrawn: boolean): void {
  const { ctx, w, h, p, anim, state, mode, t } = c;
  drawShockwaves(ctx, anim.shockwaves, p);
  drawParticles(ctx, anim.particles, p);
  if (buddyDrawn && mode === 'dive' && (state.phase === 'sinking' || state.phase === 'reveal') && state.activeAnswerText) {
    const size = buddyDrawSize(w, h);
    drawAnswerTag(ctx, anim.buddyX + size * 0.6, anim.buddyY - size * 0.75, state.activeAnswerText, tierColor(state.activeTier), t, p, w);
  }
}

function revealGlow(c: Ctx2, x: number, y: number): void {
  const { ctx, state, anim, mode, w, h, t } = c;
  const age = anim.revealAge ?? -1;
  if (mode !== 'dive' || state.phase !== 'reveal' || age < 0 || !state.activeTier) return;
  if (state.activeTier === 'krillion') drawSupernova(ctx, x, y, age, w, h, t);
  else softGlow(ctx, x, y, buddyDrawSize(w, h) * 2.2, tierColor(state.activeTier), 0.3 * (0.75 + 0.25 * Math.sin(t * Math.PI)));
}

function crossInfo(c: Ctx2, tier: RarityTier): { crossed: boolean; flash: number; pulse: number } {
  const crossed = c.anim.thresholdsCrossed.includes(tier);
  const age = c.anim.crossAges?.[tier];
  const flash = crossed && age !== undefined ? Math.max(0, 1 - age / 1.2) : 0;
  const pulse = crossed ? 0.75 + 0.25 * Math.sin(c.t * Math.PI * 1.6) : 0.55;
  return { crossed, flash, pulse };
}

function showThresholds(c: Ctx2): boolean {
  return c.mode === 'dive' && (c.state.phase === 'sinking' || c.state.phase === 'reveal');
}

function postOverlay(c: Ctx2): void {
  const { ctx, w, h, p, t, mode, state, low } = c;
  drawVignette(ctx, w, h, 0.32);
  if (mode === 'ambient') {
    ctx.fillStyle = 'rgba(2,6,23,0.4)';
    ctx.fillRect(0, 0, w, h);
    drawAmbientMotes(ctx, w, h, t, p, ['#fbbf24', '#f472b6', '#a78bfa', '#67e8f9'], low ? 16 : 40);
  } else if (mode === 'landing' && state.view !== 'landing') {
    ctx.fillStyle = 'rgba(2,6,23,0.32)';
    ctx.fillRect(0, 0, w, h);
  }
}

// ============================================================================
// Entry
// ============================================================================

export function renderThemedScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: SceneState,
  anim: SceneAnim,
): void {
  if (width <= 0 || height <= 0) return;
  const c: Ctx2 = {
    ctx,
    w: width,
    h: height,
    p: pixelUnit(width, height),
    t: anim.time,
    state,
    anim,
    mode: sceneMode(state),
    base: state.targetDepthMeters - state.roundDepthGain,
    low: anim.lowPower,
  };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(anim.shakeX), Math.round(anim.shakeY));
  switch (state.pack) {
    case 'movies':
      renderMovies(c);
      break;
    case 'words':
      renderWords(c);
      break;
    case 'sports':
      renderSports(c);
      break;
    case 'geography':
      renderGeography(c);
      break;
    default:
      renderMovies(c);
      break;
  }
  ctx.restore();
  postOverlay(c);
}

// ============================================================================
// AT THE MOVIES — Hollywood Blvd night drive
// ============================================================================

const NEON_WORDS = ['CINEMA', 'DINER', 'PALACE', 'REX', 'ODEON', 'STARLITE', 'BIJOU'];

function renderMovies(c: Ctx2): void {
  const { ctx, w, h, p, t, anim, mode, low } = c;
  const k = hScale(w);
  const cruise = mode === 'dive' ? 0 : t * 55;
  const scroll = anim.cameraDepth * k + cruise;
  const horizon = h * 0.6;

  bands(c, 0, horizon, [
    [0, '#0f0a2e'],
    [0.45, '#2e1065'],
    [0.8, '#6b21a8'],
    [1, '#be185d'],
  ]);
  stars(c, low ? 40 : 90, horizon * 0.7);

  // Moon
  const mx = w * 0.84;
  const my = h * 0.13;
  const mr = Math.max(p * 7, Math.min(w, h) * 0.045);
  softGlow(ctx, mx, my, mr * 4, '#fef9c3', 0.25);
  pixelCircle(ctx, mx, my, mr, p, '#fef9c3');
  pixelCircle(ctx, mx + mr * 0.3, my - mr * 0.25, mr * 0.22, p, '#e7e5a8');
  pixelCircle(ctx, mx - mr * 0.35, my + mr * 0.3, mr * 0.16, p, '#e7e5a8');

  // Sweeping searchlights
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  [0.22, 0.72].forEach((bx, i) => {
    const ang = -Math.PI / 2 + Math.sin(t * 0.45 + i * 2.1) * 0.55;
    const len = h * 0.95;
    const spread = 0.07;
    const ox = w * bx;
    const oy = horizon * 0.98;
    const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
    g.addColorStop(0, 'rgba(254,243,199,0.22)');
    g.addColorStop(1, 'rgba(254,243,199,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox - p, oy);
    ctx.lineTo(ox + Math.cos(ang - spread) * len, oy + Math.sin(ang - spread) * len);
    ctx.lineTo(ox + Math.cos(ang + spread) * len, oy + Math.sin(ang + spread) * len);
    ctx.lineTo(ox + p, oy);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();

  // Hills with the famous sign (slow parallax)
  const hillScroll = scroll * 0.05;
  ctx.fillStyle = '#3b0764';
  for (let x = 0; x < w; x += p * 2) {
    const wx = x + hillScroll;
    const hh = (Math.sin(wx * 0.004) * 0.5 + 0.5) * h * 0.08 + Math.sin(wx * 0.013) * h * 0.015 + h * 0.05;
    ctx.fillRect(x, Math.round(horizon - hh), p * 2, Math.round(hh) + 2);
  }
  const signX = mod(w * 0.62 - hillScroll, w * 2.2) - w * 0.3;
  pixelText(ctx, 'HOLLYWOOD', signX, horizon - h * 0.105, clamp(p * 6, 12, 26), 'rgba(248,250,252,0.85)', 'center', 900, '');

  // Far skyline (parallax 0.2)
  const farScroll = scroll * 0.2;
  const tileW = 70;
  for (let i = Math.floor(farScroll / tileW) - 1; i < Math.floor((farScroll + w) / tileW) + 2; i++) {
    const bw = 40 + hash(i * 1.7) * 30;
    const bh = h * (0.06 + hash(i * 2.9) * 0.12);
    const x = Math.round(i * tileW - farScroll);
    const y = Math.round(horizon - bh);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(x, y, Math.round(bw), Math.round(bh) + 2);
    for (let wy = y + p * 3; wy < horizon - p * 2; wy += p * 4) {
      for (let wx = x + p * 2; wx < x + bw - p * 2; wx += p * 4) {
        const on = hash(wx * 0.37 + wy * 1.3 + i) > 0.7 && hash(Math.floor(t * 0.2) + wx + wy) > 0.1;
        if (on) {
          ctx.fillStyle = 'rgba(253,224,71,0.6)';
          ctx.fillRect(wx, wy, p, p);
        }
      }
    }
  }

  // Theaters (parallax 0.6)
  const thScroll = scroll * 0.6;
  const thW = Math.max(220, w * 0.3);
  const streetY = h * 0.74;
  for (let i = Math.floor(thScroll / thW) - 1; i < Math.floor((thScroll + w) / thW) + 2; i++) {
    drawTheater(c, Math.round(i * thW - thScroll), streetY, thW, i);
  }

  // Palm trees (parallax 0.8)
  const palmScroll = scroll * 0.8;
  const palmW = Math.max(180, w * 0.22);
  for (let i = Math.floor(palmScroll / palmW) - 1; i < Math.floor((palmScroll + w) / palmW) + 2; i++) {
    const x = Math.round(i * palmW - palmScroll + hash(i * 4.1) * palmW * 0.3);
    drawPalm(c, x, streetY, h * (0.22 + hash(i * 5.3) * 0.08), i);
  }

  // Sidewalk with Walk of Fame stars
  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(0, Math.round(streetY), w, Math.round(h * 0.06));
  ctx.fillStyle = '#52525b';
  ctx.fillRect(0, Math.round(streetY), w, p);
  const starSpace = Math.max(70, w * 0.09);
  for (let i = Math.floor(scroll / starSpace) - 1; i < Math.floor((scroll + w) / starSpace) + 2; i++) {
    const sx = Math.round(i * starSpace - scroll);
    const sy = Math.round(streetY + h * 0.03);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(sx - p * 4, sy - p * 2, p * 8, p * 4);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(sx - p, sy - p * 2, p * 2, p * 4);
    ctx.fillRect(sx - p * 3, sy - p, p * 6, p);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx - p / 2, sy - p / 2, p, p);
  }

  // Road
  const roadY = Math.round(streetY + h * 0.06);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, roadY, w, h - roadY);
  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, roadY, w, p);
  const dashY = Math.round(roadY + (h - roadY) * 0.62);
  const dash = Math.max(p * 10, w * 0.05);
  for (let x = -mod(scroll, dash * 2); x < w; x += dash * 2) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(Math.round(x), dashY, Math.round(dash), p);
  }
  // Neon reflections on asphalt
  ctx.fillStyle = 'rgba(244,114,182,0.06)';
  ctx.fillRect(0, roadY + p, w, p * 3);

  // Threshold street markers (vertical)
  if (showThresholds(c)) {
    for (const tier of THRESHOLD_TIERS) {
      const meta = TIER_META[tier];
      const x = Math.round(anim.buddyX + (c.base + meta.depthMeters - anim.cameraDepth) * k);
      if (x < -60 || x > w + 60) continue;
      const { crossed, flash, pulse } = crossInfo(c, tier);
      if (crossed) {
        const g = ctx.createLinearGradient(x - p * 10, 0, x + p * 10, 0);
        g.addColorStop(0, withAlpha(meta.color, 0));
        g.addColorStop(0.5, withAlpha(meta.color, 0.2 + flash * 0.3));
        g.addColorStop(1, withAlpha(meta.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x - p * 10, h * 0.5, p * 20, h * 0.5);
      }
      ctx.fillStyle = withAlpha(meta.color, crossed ? pulse : 0.6);
      for (let y = Math.round(h * 0.52); y < h; y += p * 6) ctx.fillRect(x, y, crossed ? p : Math.max(1, p / 2), p * 4);
      const label = `${thresholdLabel('movies', tier)} · ${meta.points}`;
      pixelText(ctx, label, x + p * 2, h * 0.5, clamp(p * 4.5, 11, 16), crossed ? '#ffffff' : meta.color, 'left', 800);
    }
  }

  // Convertible + buddy
  const carScale = Math.max(2, Math.round(p * 1.4));
  const driving = anim.isSinking;
  const bounce = driving ? Math.round(Math.abs(Math.sin(t * 18)) * p) : Math.round(Math.abs(Math.sin(t * 6)) * p * 0.5);
  const carX = anim.buddyX + 7 * carScale;
  const carY = anim.buddyY + 9 * carScale - bounce;

  // Headlight cone
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hx = carX + 19 * carScale;
  const hy = carY - carScale;
  const hg = ctx.createLinearGradient(hx, hy, hx + w * 0.3, hy);
  hg.addColorStop(0, 'rgba(254,240,138,0.32)');
  hg.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(hx, hy - p);
  ctx.lineTo(hx + w * 0.3, hy - p * 10);
  ctx.lineTo(hx + w * 0.3, hy + p * 14);
  ctx.lineTo(hx, hy + p);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Exhaust puffs
  const puffs = low ? 3 : 6;
  for (let i = 0; i < puffs; i++) {
    const age = mod(t * (driving ? 2.2 : 0.9) + i / puffs, 1);
    const ex = carX - 22 * carScale - age * p * (driving ? 40 : 14);
    const ey = carY + 2 * carScale - age * p * 6;
    const s = Math.round(p * (1.5 + age * 3));
    ctx.fillStyle = `rgba(203,213,225,${0.45 * (1 - age)})`;
    ctx.fillRect(Math.round(ex - s / 2), Math.round(ey - s / 2), s, s);
  }

  // Turbo speed streaks
  if (driving) {
    const n = low ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const ly = h * 0.55 + hash(i * 2.7) * h * 0.42;
      const len = w * (0.06 + hash(i * 5.1) * 0.12);
      const lx = mod(hash(i * 9.3) * w * 1.5 - t * w * 1.6, w * 1.5) - len;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(244,114,182,0.4)' : 'rgba(248,250,252,0.28)';
      ctx.fillRect(Math.round(lx), Math.round(ly), Math.round(len), Math.max(1, Math.round(p / 2)));
    }
  }

  revealGlow(c, anim.buddyX, anim.buddyY);
  const size = Math.round(buddyDrawSize(w, h) * 0.8);
  if (mode !== 'ambient') drawBuddySprite(ctx, c.state.buddyId, anim.buddyX, anim.buddyY - bounce + size * 0.12, size, anim.frame);
  drawConvertibleSprite(ctx, carX, carY, carScale, driving ? Math.floor(t * 16) : Math.floor(t * 4), '#ff4d6d');

  finish(c, mode !== 'ambient');
}

function drawTheater(c: Ctx2, x: number, streetY: number, tileW: number, i: number): void {
  const { ctx, h, p, t } = c;
  const bw = Math.round(tileW * (0.78 + hash(i * 3.1) * 0.18));
  const bh = Math.round(h * (0.2 + hash(i * 1.9) * 0.12));
  const y = Math.round(streetY - bh);
  const hues = ['#4c1d95', '#831843', '#1e3a8a', '#134e4a', '#7c2d12'];
  const col = hues[Math.floor(hash(i * 6.7) * hues.length)];
  // Facade with art-deco stepped top
  ctx.fillStyle = shade(col, -0.35);
  ctx.fillRect(x, y, bw, bh);
  ctx.fillRect(x + Math.round(bw * 0.2), y - p * 4, Math.round(bw * 0.6), p * 4);
  ctx.fillRect(x + Math.round(bw * 0.35), y - p * 8, Math.round(bw * 0.3), p * 4);
  ctx.fillStyle = shade(col, -0.15);
  for (let k = 1; k < 5; k++) ctx.fillRect(x + Math.round((bw * k) / 5), y + p * 2, p, bh - p * 2);
  // Vertical blade sign
  const word = NEON_WORDS[Math.floor(hash(i * 8.8) * NEON_WORDS.length)];
  const bladeX = x + Math.round(bw * 0.5) - p * 3;
  const flicker = hash(Math.floor(t * 7) + i * 13.1) > 0.96 ? 0.35 : 1;
  const neon = ['#f472b6', '#22d3ee', '#a3e635', '#fbbf24'][Math.floor(hash(i * 2.2) * 4)];
  ctx.fillStyle = '#0f0a1e';
  ctx.fillRect(bladeX, y - p * 6, p * 6, Math.round(bh * 0.55));
  softGlow(ctx, bladeX + p * 3, y + bh * 0.15, bh * 0.35, neon, 0.22 * flicker);
  const fs = clamp(p * 4, 9, 14);
  word
    .slice(0, 5)
    .split('')
    .forEach((ch, k) => pixelText(ctx, ch, bladeX + p * 3, y - p * 2 + k * fs * 1.05, fs, withAlpha(neon, flicker), 'center', 900, ''));
  // Marquee
  const my = Math.round(streetY - bh * 0.42);
  const mw = Math.round(bw * 0.9);
  const mx = x + Math.round(bw * 0.05);
  const mh = Math.max(p * 8, Math.round(bh * 0.18));
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(mx + p * 2, my + p * 2, mw - p * 4, mh - p * 4);
  pixelText(ctx, hash(i * 4.4) > 0.5 ? 'NOW SHOWING' : 'TONIGHT', mx + mw / 2, my + mh / 2, clamp(mh * 0.4, 8, 14), '#fde68a', 'center', 800, '');
  // Chasing marquee bulbs
  const chase = Math.floor(t * 4);
  let b = 0;
  for (let bx = mx; bx < mx + mw; bx += p * 3) {
    const on = (b + chase) % 3 !== 0;
    ctx.fillStyle = on ? '#fde047' : '#78350f';
    ctx.fillRect(bx, my - p, p, p);
    ctx.fillRect(bx, my + mh, p, p);
    b++;
  }
  // Doors glow
  ctx.fillStyle = 'rgba(251,191,36,0.35)';
  ctx.fillRect(x + Math.round(bw * 0.3), Math.round(streetY - bh * 0.2), Math.round(bw * 0.4), Math.round(bh * 0.2));
}

function drawPalm(c: Ctx2, x: number, groundY: number, height: number, i: number): void {
  const { ctx, p, t } = c;
  const sway = Math.sin(t * 0.8 + i) * p * 3;
  const segs = Math.round(height / (p * 3));
  let tx = x;
  let ty = groundY;
  for (let s = 0; s < segs; s++) {
    const u = s / segs;
    tx = x + Math.sin(u * 1.4) * p * 6 + sway * u * u;
    ty = groundY - s * p * 3;
    ctx.fillStyle = s % 2 ? '#3f2a1d' : '#2b1d14';
    ctx.fillRect(Math.round(tx), Math.round(ty), Math.max(p * 2, Math.round(p * 2.5)), p * 3);
  }
  // Fronds
  ctx.fillStyle = '#14532d';
  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2 + Math.sin(t * 1.1 + i + f) * 0.12;
    for (let k = 1; k < 9; k++) {
      const fx = tx + Math.cos(a) * k * p * 2;
      const fy = ty + Math.sin(a) * k * p * 1.1 + (k * k * p) / 10;
      ctx.fillRect(Math.round(fx), Math.round(fy), p * 2, p);
    }
  }
}

// ============================================================================
// WORDS & LANGUAGE — candlelit scholar's desk
// ============================================================================

const GLYPHS = 'AÆBCDÐEFGHIJKLMNOPQRSTUVWXYZΣΩΨλßøþ&?';

function renderWords(c: Ctx2): void {
  const { ctx, w, h, p, t, anim, mode, low } = c;
  // Wall
  bands(c, 0, h * 0.62, [
    [0, '#120a05'],
    [0.6, '#24150b'],
    [1, '#341f10'],
  ]);
  // Bookshelves
  const shelfYs = [h * 0.14, h * 0.34];
  shelfYs.forEach((sy, row) => {
    let x = -mod(row * 37, 40);
    let n = row * 100;
    while (x < w) {
      const bw = Math.round(p * (3 + hash(n) * 4));
      const bh = Math.round(h * (0.1 + hash(n * 1.7) * 0.06));
      const cols = ['#5b1d1d', '#1e3a3a', '#3b2a12', '#2a2350', '#4a3315', '#5c3b1e'];
      ctx.fillStyle = cols[Math.floor(hash(n * 2.3) * cols.length)];
      ctx.fillRect(Math.round(x), Math.round(sy - bh), bw, bh);
      ctx.fillStyle = 'rgba(251,191,36,0.25)';
      ctx.fillRect(Math.round(x), Math.round(sy - bh + p * 2), bw, p);
      x += bw + (hash(n * 4.1) > 0.85 ? p * 3 : 1);
      n++;
    }
    ctx.fillStyle = '#2b1a0c';
    ctx.fillRect(0, Math.round(sy), w, p * 3);
  });

  // Candle light breathing
  const cx = w * 0.17;
  const deskY = h * 0.62;
  const flick = 1 + 0.05 * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 7.3);
  softGlow(ctx, cx, deskY - h * 0.12, Math.max(w, h) * 0.55 * flick, '#f59e0b', 0.32);

  // Desk
  for (let y = Math.round(deskY); y < h; y += p * 6) {
    ctx.fillStyle = (Math.floor((y - deskY) / (p * 6)) % 2) ? '#4a2c14' : '#56331a';
    ctx.fillRect(0, y, w, p * 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y, w, 1);
    for (let gx = hash(y) * 80; gx < w; gx += 60 + hash(gx + y) * 120) {
      ctx.fillStyle = 'rgba(30,15,5,0.35)';
      ctx.fillRect(Math.round(gx), y + p * 2, Math.round(20 + hash(gx) * 40), Math.max(1, p / 2));
    }
  }
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(0, Math.round(deskY), w, p);

  // Notebook geometry
  const nbW = Math.round(Math.min(w * 0.6, 680));
  const nbH = Math.round(Math.min(h * 0.3, nbW * 0.42));
  const nbX = Math.round(w / 2 - nbW / 2);
  const nbY = Math.round(deskY + h * 0.05);
  const gutter = nbX + nbW / 2;
  const pageW = nbW / 2 - p * 3;
  // Cover
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(nbX - p * 2, nbY - p * 2, nbW + p * 4, nbH + p * 5);
  ctx.fillStyle = '#9a3412';
  ctx.fillRect(nbX - p * 2, nbY - p * 2, nbW + p * 4, p);
  // Pages
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(nbX + p, nbY, Math.round(pageW), nbH);
  ctx.fillRect(Math.round(gutter + p * 2), nbY, Math.round(pageW), nbH);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(Math.round(gutter - p * 2), nbY, p * 4, nbH);
  ctx.fillStyle = 'rgba(120,53,15,0.35)';
  ctx.fillRect(Math.round(gutter - p / 2), nbY, p, nbH);
  // Ruled lines
  const lines = 7;
  const lineGap = (nbH - p * 8) / lines;
  for (let l = 0; l < lines; l++) {
    const ly = Math.round(nbY + p * 6 + l * lineGap);
    ctx.fillStyle = 'rgba(56,189,248,0.25)';
    ctx.fillRect(nbX + p * 4, ly, Math.round(pageW - p * 6), 1);
    ctx.fillRect(Math.round(gutter + p * 4), ly, Math.round(pageW - p * 6), 1);
  }
  // Left page: illustrated krill doodle + scribbles
  ctx.save();
  ctx.globalAlpha = 0.7;
  drawBuddySprite(ctx, 'krill', nbX + pageW * 0.3, nbY + nbH * 0.45, Math.min(nbH * 0.45, 80), 0);
  ctx.restore();
  for (let l = 0; l < lines; l++) {
    const ly = Math.round(nbY + p * 6 + l * lineGap - p * 1.5);
    const len = pageW * (0.25 + hash(l * 3.3) * 0.3);
    ctx.fillStyle = 'rgba(30,27,75,0.55)';
    for (let sx = 0; sx < len; sx += p * 2) if (hash(sx + l * 9) > 0.25) ctx.fillRect(Math.round(nbX + pageW * 0.58 + sx * 0.7), ly, p, p);
  }

  // Right page: ink written up to the quill (progress inside the current page)
  const pageProg = anim.cameraDepth / 100;
  const writeFrac = mode === 'dive' ? mod(pageProg, 1) : 0.35 + 0.1 * Math.sin(t * 0.2);
  const totalChars = lines * 24;
  const written = Math.floor(writeFrac * totalChars);
  for (let ch = 0; ch < written; ch++) {
    const l = Math.floor(ch / 24);
    const col = ch % 24;
    if (hash(ch * 1.3 + Math.floor(pageProg) * 77) < 0.18) continue;
    const lx = gutter + p * 5 + (col / 24) * (pageW - p * 8);
    const ly = nbY + p * 6 + l * lineGap - p * 1.5;
    ctx.fillStyle = 'rgba(30,27,75,0.75)';
    ctx.fillRect(Math.round(lx), Math.round(ly - (hash(ch) > 0.6 ? p : 0)), p, hash(ch * 2.1) > 0.5 ? p * 2 : p);
  }
  const tipL = Math.min(lines - 1, Math.floor(written / 24));
  const tipX = gutter + p * 5 + ((written % 24) / 24) * (pageW - p * 8);
  const tipY = nbY + p * 6 + tipL * lineGap - p;

  // Page-turn: each 100 progress units flips a page
  if (mode === 'dive' && anim.isSinking) {
    const turnPhase = mod(pageProg, 1);
    if (turnPhase > 0.82) {
      const u = (turnPhase - 0.82) / 0.18;
      const ex = gutter + pageW * Math.cos(u * Math.PI);
      const lift = Math.sin(u * Math.PI) * p * 8;
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.moveTo(gutter, nbY);
      ctx.lineTo(ex, nbY - lift);
      ctx.lineTo(ex, nbY + nbH - lift);
      ctx.lineTo(gutter, nbY + nbH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(120,53,15,0.25)';
      ctx.fillRect(Math.round(Math.min(ex, gutter)), nbY + nbH - p, Math.round(Math.abs(ex - gutter)), p);
    }
  } else {
    // Gentle idle flutter of a loose page corner
    const fl = (0.5 + 0.5 * Math.sin(t * 1.3)) * p * 4;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(gutter + pageW + p * 2, nbY + nbH);
    ctx.lineTo(gutter + pageW + p * 2 - p * 8 - fl, nbY + nbH);
    ctx.lineTo(gutter + pageW + p * 2, nbY + nbH - p * 6 - fl);
    ctx.closePath();
    ctx.fill();
  }
  // Ribbon bookmark
  ctx.fillStyle = '#be123c';
  ctx.fillRect(Math.round(gutter + pageW * 0.7), nbY + nbH, p * 3, p * 10 + Math.round(Math.sin(t * 1.5) * p));

  // Candle
  const candleH = h * 0.14;
  const candleW = Math.max(p * 6, w * 0.022);
  const cyTop = deskY + h * 0.06 - candleH;
  ctx.fillStyle = '#b45309';
  ctx.fillRect(Math.round(cx - candleW), Math.round(deskY + h * 0.05), Math.round(candleW * 2), p * 3);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(Math.round(cx - candleW * 1.3), Math.round(deskY + h * 0.05 + p * 3), Math.round(candleW * 2.6), p * 2);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(Math.round(cx - candleW / 2), Math.round(cyTop), Math.round(candleW), Math.round(candleH));
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(Math.round(cx + candleW / 2 - p * 2), Math.round(cyTop), p * 2, Math.round(candleH));
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(Math.round(cx - candleW / 2), Math.round(cyTop + p * 2), p, Math.round(candleH * 0.3));
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(Math.round(cx - p / 2), Math.round(cyTop - p * 2), p, p * 2);
  const fH = p * (5 + Math.round(Math.sin(t * 9) + Math.sin(t * 13.7)));
  const fx = Math.round(cx + Math.sin(t * 5) * p * 0.6);
  softGlow(ctx, fx, cyTop - fH, p * 14, '#fbbf24', 0.55);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(fx - p, Math.round(cyTop - fH - p), p * 3, fH);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(fx, Math.round(cyTop - fH), p, fH - p);
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(fx, Math.round(cyTop - p * 3), p, p * 2);

  // Inkwell
  const ix = w * 0.83;
  const iy = deskY + h * 0.1;
  const iw = Math.max(p * 12, w * 0.045);
  ctx.fillStyle = '#0c0a09';
  ctx.fillRect(Math.round(ix - iw / 2), Math.round(iy - iw * 0.7), Math.round(iw), Math.round(iw * 0.8));
  ctx.fillStyle = '#b45309';
  ctx.fillRect(Math.round(ix - iw / 2 - p), Math.round(iy - iw * 0.7 - p * 2), Math.round(iw + p * 2), p * 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(Math.round(ix - iw / 2 - p), Math.round(iy - iw * 0.7 - p * 2), Math.round(iw + p * 2), p);
  ctx.fillRect(Math.round(ix - iw / 4), Math.round(iy - iw * 0.7 - p * 5), Math.round(iw / 2), p * 3);
  const sh = mod(t * 0.5, 1);
  ctx.fillStyle = 'rgba(147,197,253,0.6)';
  ctx.fillRect(Math.round(ix - iw / 2 + p + sh * (iw - p * 3)), Math.round(iy - iw * 0.5), p, Math.round(iw * 0.4));
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(Math.round(ix - iw / 4), Math.round(iy - iw * 0.7 - p * 5), Math.round(iw / 2), p);

  // Rising glyphs
  const gcount = low ? 8 : 20;
  const speedMul = anim.isSinking ? 3 : 1;
  for (let i = 0; i < gcount; i++) {
    const life = mod(t * 0.12 * speedMul + hash(i * 3.7), 1);
    const gx = nbX + hash(i * 5.9) * nbW + Math.sin(t * 0.8 + i) * p * 4;
    const gy = nbY - life * h * 0.5;
    const a = Math.sin(life * Math.PI) * 0.8;
    const ch = GLYPHS[Math.floor(hash(i * 2.2 + Math.floor(t * 0.12 * speedMul + hash(i * 3.7))) * GLYPHS.length)];
    softGlow(ctx, gx, gy, p * 6, '#fbbf24', a * 0.25);
    pixelText(ctx, ch, gx, gy, clamp(p * 5, 12, 20), withAlpha('#fde68a', a), 'center', 700, '');
  }

  // Golden quill: writing (dive) or resting in the inkwell
  if (mode === 'dive' && (anim.isSinking || c.state.phase === 'reveal')) {
    const wob = anim.isSinking ? Math.sin(t * 22) * p : 0;
    drawQuill(ctx, tipX, tipY + wob, p, -0.75 + Math.sin(t * 6) * 0.05);
  } else {
    drawQuill(ctx, ix, iy - iw * 0.75, p, -0.35 + Math.sin(t * 0.8) * 0.06);
  }

  // Page progress ruler (threshold markers)
  if (showThresholds(c)) {
    const rx = Math.round(w - Math.max(p * 30, w * 0.08));
    const ry0 = Math.round(h * 0.1);
    const ry1 = Math.round(h * 0.56);
    ctx.fillStyle = 'rgba(28,25,23,0.7)';
    ctx.fillRect(rx - p, ry0 - p * 2, p * 4, ry1 - ry0 + p * 4);
    const prog = clamp((anim.cameraDepth - c.base) / 1000, 0, 1.05);
    const fillH = Math.round((ry1 - ry0) * clamp(prog, 0, 1));
    ctx.fillStyle = tierColor(c.state.activeTier);
    ctx.fillRect(rx, ry1 - fillH, p * 2, fillH);
    for (const tier of THRESHOLD_TIERS) {
      const meta = TIER_META[tier];
      const y = Math.round(ry1 - ((ry1 - ry0) * meta.depthMeters) / 1000);
      const { crossed, flash, pulse } = crossInfo(c, tier);
      if (crossed) softGlow(ctx, rx + p, y, p * (8 + flash * 10), meta.color, 0.4 * pulse);
      ctx.fillStyle = withAlpha(meta.color, crossed ? 1 : 0.6);
      ctx.fillRect(rx - p * 4, y, p * 9, p);
      pixelText(ctx, `${thresholdLabel('words', tier)} · ${meta.points}`, rx - p * 6, y, clamp(p * 4.2, 10, 15), crossed ? '#ffffff' : meta.color, 'right', 800);
    }
  }

  // Buddy perched on the notebook
  const size = Math.round(buddyDrawSize(w, h) * 0.85);
  const hop = anim.isSinking ? Math.abs(Math.sin(t * 9)) * p * 4 : Math.abs(Math.sin(t * 1.6)) * p * 1.5;
  revealGlow(c, anim.buddyX, anim.buddyY);
  if (mode !== 'ambient') {
    softGlow(ctx, anim.buddyX, anim.buddyY, size, '#fbbf24', 0.15);
    drawBuddySprite(ctx, c.state.buddyId, anim.buddyX, anim.buddyY - hop, size, anim.frame);
  }
  finish(c, mode !== 'ambient');
}

function drawQuill(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, angle: number): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  // Nib at origin, feather extending along -x... rotate so it points up-right
  const len = p * 34;
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, -p / 2, p * 3, p);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(p * 3, -p / 2, len * 0.4, p);
  for (let k = 0; k < 14; k++) {
    const u = k / 14;
    const half = Math.sin(u * Math.PI) * p * 4 + p;
    const fx = p * 6 + u * len;
    ctx.fillStyle = k % 2 ? '#fbbf24' : '#fde68a';
    ctx.fillRect(Math.round(fx), Math.round(-half), Math.round(len / 14) + 1, Math.round(half));
    ctx.fillStyle = k % 2 ? '#f59e0b' : '#fcd34d';
    ctx.fillRect(Math.round(fx), 0, Math.round(len / 14) + 1, Math.round(half * 0.8));
  }
  ctx.fillStyle = '#fff7ed';
  ctx.fillRect(p * 6, -Math.max(1, p / 2), len, Math.max(1, p / 2));
  ctx.restore();
}

// ============================================================================
// SPORTS — electric night stadium
// ============================================================================

function renderSports(c: Ctx2): void {
  const { ctx, w, h, p, t, anim, mode, low } = c;
  const k = hScale(w);
  const cruise = mode === 'dive' ? 0 : t * 45;
  const scroll = anim.cameraDepth * k + cruise;
  const fieldTop = Math.round(h * 0.55);

  bands(c, 0, fieldTop, [
    [0, '#011712'],
    [0.5, '#022c22'],
    [1, '#065f46'],
  ]);
  stars(c, low ? 30 : 70, h * 0.25, '#d1fae5');

  // Stadium bowl silhouette
  const bowlTop = (x: number) => h * 0.2 + Math.pow((x - w / 2) / (w / 2), 2) * -h * 0.06 + h * 0.03;
  ctx.fillStyle = '#04140f';
  for (let x = 0; x < w; x += p * 2) {
    const y = Math.round(bowlTop(x));
    ctx.fillRect(x, y, p * 2, fieldTop - y);
  }
  ctx.fillStyle = '#0f3d2e';
  for (let x = 0; x < w; x += p * 2) ctx.fillRect(x, Math.round(bowlTop(x)), p * 2, p);

  // Crowd with rippling wave
  const crowdTop = h * 0.29;
  const crowdBot = fieldTop - p * 3;
  const colors = ['#f43f5e', '#fbbf24', '#38bdf8', '#e2e8f0', '#a3e635', '#f472b6', '#1e293b'];
  const stepX = p * 3;
  const stepY = p * 3;
  for (let y = crowdTop; y < crowdBot; y += stepY) {
    const row = Math.round((y - crowdTop) / stepY);
    for (let x = (row % 2) * (stepX / 2); x < w; x += stepX) {
      if (y < bowlTop(x) + p * 3) continue;
      const wave = Math.pow(Math.max(0, Math.sin(x * 0.012 - t * 2.4)), 6);
      const lift = Math.round(wave * p * 2);
      const ci = Math.floor(hash(x * 0.71 + row * 13.3) * colors.length);
      ctx.fillStyle = shade(colors[ci], -0.35 - (1 - (y - crowdTop) / (crowdBot - crowdTop)) * 0.25);
      ctx.fillRect(Math.round(x), Math.round(y - lift), p * 2, p * 2);
      if (wave > 0.5) {
        ctx.fillStyle = 'rgba(254,243,199,0.7)';
        ctx.fillRect(Math.round(x), Math.round(y - lift - p * 2), p, p);
      }
      // Camera sparkles (tiny, sparse)
      if (!low && hash(x * 3.1 + row * 7.7 + Math.floor(t * 3)) > 0.997) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x), Math.round(y - lift - p), p, p);
      }
    }
  }

  // Scoreboard
  const sbW = Math.round(Math.min(w * 0.34, 380));
  const sbH = Math.round(h * 0.1);
  const sbX = Math.round(w / 2 - sbW / 2);
  const sbY = Math.round(h * 0.06);
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(sbX - p * 2, sbY - p * 2, sbW + p * 4, sbH + p * 4);
  ctx.fillStyle = '#020617';
  ctx.fillRect(sbX, sbY, sbW, sbH);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(Math.round(w / 2 - p), sbY + sbH + p * 2, p * 2, Math.round(h * 0.05));
  const score = Math.round(anim.cameraDepth / 10);
  pixelText(ctx, 'HOME', sbX + sbW * 0.22, sbY + sbH * 0.3, clamp(sbH * 0.22, 9, 16), '#fbbf24', 'center', 800, '');
  pixelText(ctx, 'DIVE', sbX + sbW * 0.78, sbY + sbH * 0.3, clamp(sbH * 0.22, 9, 16), '#fbbf24', 'center', 800, '');
  pixelText(ctx, String(score).padStart(3, '0'), sbX + sbW * 0.22, sbY + sbH * 0.68, clamp(sbH * 0.38, 12, 30), '#f87171', 'center', 900, '');
  pixelText(ctx, `${Math.min(c.state.roundIndex + 1, c.state.totalRounds || 7)}/${c.state.totalRounds || 7}`, sbX + sbW * 0.78, sbY + sbH * 0.68, clamp(sbH * 0.38, 12, 30), '#4ade80', 'center', 900, '');
  let bi = 0;
  for (let x = sbX - p * 2; x < sbX + sbW + p * 2; x += p * 3) {
    ctx.fillStyle = (bi + Math.floor(t * 3)) % 4 === 0 ? '#fde047' : '#713f12';
    ctx.fillRect(x, sbY - p * 2, p, p);
    ctx.fillRect(x, sbY + sbH + p, p, p);
    bi++;
  }

  // Light towers & sweeping floodlight beams
  [0.06, 0.94].forEach((tx, i) => {
    const x = Math.round(w * tx);
    const top = Math.round(h * 0.04);
    ctx.fillStyle = '#0b1f1a';
    ctx.fillRect(x - p, top, p * 2, fieldTop - top);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x - p * 6, top - p * 4, p * 12, p * 6);
    for (let lx = -5; lx < 6; lx += 2)
      for (let ly = 0; ly < 2; ly++) {
        ctx.fillStyle = '#fefce8';
        ctx.fillRect(x + lx * p, top - p * 3 + ly * p * 2, p, p);
      }
    softGlow(ctx, x, top - p, p * 26, '#fefce8', 0.35);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sweep = Math.sin(t * 0.5 + i * Math.PI) * 0.25;
    const target = (i === 0 ? 0.65 : 0.35) + sweep;
    const tgx = w * target;
    const g = ctx.createLinearGradient(x, top, tgx, h);
    g.addColorStop(0, 'rgba(254,252,232,0.2)');
    g.addColorStop(1, 'rgba(254,252,232,0.02)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - p * 4, top);
    ctx.lineTo(tgx - w * 0.14, h);
    ctx.lineTo(tgx + w * 0.14, h);
    ctx.lineTo(x + p * 4, top);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Turf with perspective stripes
  const vpx = w / 2;
  const vpy = fieldTop - h * 0.9;
  const rows = 12;
  for (let r = 0; r < rows; r++) {
    const y0 = fieldTop + (h - fieldTop) * Math.pow(r / rows, 1.4);
    const y1 = fieldTop + (h - fieldTop) * Math.pow((r + 1) / rows, 1.4);
    ctx.fillStyle = r % 2 ? '#15803d' : '#166534';
    ctx.fillRect(0, Math.round(y0), w, Math.ceil(y1 - y0) + 1);
  }
  // Yard lines scrolling
  const yard = 100 * k; // 10 yards
  const ratioTop = (fieldTop - vpy) / (h - vpy);
  const projX = (xb: number) => vpx + (xb - vpx) * ratioTop;
  const first = Math.floor((scroll - w) / yard) - 1;
  const last = Math.floor((scroll + w * 2) / yard) + 1;
  for (let i = first; i <= last; i++) {
    const xb = i * yard - scroll + w * 0.1;
    if (xb < -w || xb > w * 2) continue;
    const xt = projX(xb);
    ctx.strokeStyle = 'rgba(240,253,244,0.55)';
    ctx.lineWidth = Math.max(1, p * 0.75);
    ctx.beginPath();
    ctx.moveTo(xt, fieldTop);
    ctx.lineTo(xb, h);
    ctx.stroke();
    const yd = mod(i, 10) * 10;
    const num = yd <= 50 ? yd : 100 - yd;
    if (num > 0) pixelText(ctx, String(num), xb + (xt - xb) * 0.2, h - (h - fieldTop) * 0.2, clamp(p * 6, 12, 22), 'rgba(240,253,244,0.6)', 'center', 900, '');
  }
  ctx.fillStyle = 'rgba(240,253,244,0.6)';
  ctx.fillRect(0, fieldTop, w, p);

  // Threshold yard markers
  if (showThresholds(c)) {
    for (const tier of THRESHOLD_TIERS) {
      const meta = TIER_META[tier];
      const xb = anim.buddyX + (c.base + meta.depthMeters - anim.cameraDepth) * k;
      if (xb < -w * 0.5 || xb > w * 1.5) continue;
      const xt = projX(xb);
      const { crossed, flash, pulse } = crossInfo(c, tier);
      ctx.strokeStyle = withAlpha(meta.color, crossed ? pulse : 0.7);
      ctx.lineWidth = crossed ? p * (1.5 + flash * 2) : p;
      ctx.setLineDash([p * 4, p * 3]);
      ctx.beginPath();
      ctx.moveTo(xt, fieldTop);
      ctx.lineTo(xb, h);
      ctx.stroke();
      ctx.setLineDash([]);
      if (crossed) softGlow(ctx, xt, fieldTop, p * (10 + flash * 12), meta.color, 0.5 * pulse);
      // Pylon flag
      ctx.fillStyle = meta.color;
      ctx.fillRect(Math.round(xt), Math.round(fieldTop - p * 10), p, p * 10);
      ctx.fillRect(Math.round(xt + p), Math.round(fieldTop - p * 10), p * 4, p * 3);
      pixelText(ctx, `${thresholdLabel('sports', tier)} · ${meta.points}`, xt + p * 6, fieldTop - p * 8, clamp(p * 4.2, 10, 15), crossed ? '#ffffff' : meta.color, 'left', 800);
    }
  }

  // Runner + sprint trail
  const size = Math.round(buddyDrawSize(w, h) * 0.85);
  const running = anim.isSinking;
  const bob = running ? Math.abs(Math.sin(t * 16)) * p * 3 : Math.abs(Math.sin(t * 4)) * p;
  if (mode !== 'ambient') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(Math.round(anim.buddyX - size * 0.35), Math.round(anim.buddyY + size * 0.42), Math.round(size * 0.7), p * 2);
    if (running) {
      for (let g = 3; g >= 1; g--) {
        ctx.globalAlpha = 0.12 * (4 - g);
        drawBuddySprite(ctx, c.state.buddyId, anim.buddyX - g * size * 0.32, anim.buddyY - bob, size, anim.frame - g);
      }
      ctx.globalAlpha = 1;
      const n = low ? 5 : 12;
      for (let i = 0; i < n; i++) {
        const ly = anim.buddyY - size * 0.4 + hash(i * 1.9) * size * 0.8;
        const len = size * (0.6 + hash(i * 4.4) * 1.4);
        const lx = anim.buddyX - size * 0.5 - len - mod(t * 900 + hash(i) * 300, 300);
        ctx.fillStyle = 'rgba(236,253,245,0.35)';
        ctx.fillRect(Math.round(lx), Math.round(ly), Math.round(len), Math.max(1, Math.round(p / 2)));
      }
    }
    revealGlow(c, anim.buddyX, anim.buddyY);
    drawBuddySprite(ctx, c.state.buddyId, anim.buddyX, anim.buddyY - bob, size, running ? anim.frame * 2 : anim.frame);
  }
  finish(c, mode !== 'ambient');
}

// ============================================================================
// GEOGRAPHY — high-altitude balloon expedition
// ============================================================================

function renderGeography(c: Ctx2): void {
  const { ctx, w, h, p, t, anim, mode, low } = c;
  const k = vScale(h);
  const alt = anim.cameraDepth;
  const hi = smoothstep(0, 6000, alt);

  bands(c, 0, h, [
    [0, mixColor('#0b1026', '#020412', hi)],
    [0.35, mixColor('#1e1b4b', '#0b1026', hi)],
    [0.62, mixColor('#5b21b6', '#1e1b4b', hi)],
    [0.8, mixColor('#f472b6', '#5b21b6', hi)],
    [1, mixColor('#fdba74', '#7c3aed', hi)],
  ]);
  stars(c, low ? 40 : 100, h * 0.7, '#e0e7ff', 0.5 + hi * 0.5);

  // Aurora borealis ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ribbons: Array<[string, number]> = [
    ['#34d399', 0],
    ['#2dd4bf', 1.7],
    ['#e879f9', 3.1],
  ];
  const strength = 0.6 + hi * 0.4;
  ribbons.forEach(([col, ph], r) => {
    if (low && r === 2) return;
    for (let x = 0; x < w; x += p * 2) {
      const yc = h * (0.16 + r * 0.06) + Math.sin(x * 0.005 + t * 0.25 + ph) * h * 0.05 + Math.sin(x * 0.016 - t * 0.45 + ph) * h * 0.02;
      const curtain = h * (0.08 + 0.05 * Math.sin(x * 0.01 + t * 0.6 + ph));
      const a = (0.06 + 0.06 * Math.sin(x * 0.02 + t * 1.1 + ph)) * strength;
      ctx.fillStyle = withAlpha(col, a * 0.5);
      ctx.fillRect(x, Math.round(yc), p * 2, Math.round(curtain));
      ctx.fillStyle = withAlpha(col, a);
      ctx.fillRect(x, Math.round(yc), p * 2, Math.round(curtain * 0.35));
      ctx.fillStyle = withAlpha('#ecfeff', a * 0.8);
      ctx.fillRect(x, Math.round(yc), p * 2, p);
    }
  });
  ctx.restore();

  // Lat/long grid arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(224,231,255,0.07)';
  ctx.lineWidth = 1;
  const gcx = w / 2;
  const gcy = h * 1.45 + alt * k * 0.05;
  const R = Math.max(w, h) * 1.05;
  for (let m = 0; m < 9; m++) {
    const ph = mod(m / 9 + t * 0.01, 1);
    const rx = Math.abs(Math.cos(ph * Math.PI)) * R;
    ctx.beginPath();
    ctx.ellipse(gcx, gcy, Math.max(1, rx), R, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  for (let l = 1; l < 6; l++) {
    const yy = gcy - (R * l) / 6;
    const rr = Math.sqrt(Math.max(0, R * R - (gcy - yy) * (gcy - yy)));
    ctx.beginPath();
    ctx.moveTo(gcx - rr, yy);
    ctx.lineTo(gcx + rr, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Glowing ocean horizon
  const horizonY = Math.round(h * 0.66 + alt * k * 0.1);
  if (horizonY < h + 20) {
    softGlow(ctx, w * 0.5, horizonY, w * 0.6, '#fb923c', 0.25 * (1 - hi));
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, horizonY, w, h - horizonY + 2);
    ctx.fillStyle = 'rgba(253,186,116,0.7)';
    ctx.fillRect(0, horizonY, w, p);
    for (let x = 0; x < w; x += p * 4) {
      if (hash(x * 0.3 + Math.floor(t * 2)) > 0.8) {
        ctx.fillStyle = 'rgba(253,186,116,0.35)';
        ctx.fillRect(x, horizonY + p * 2 + Math.round(hash(x) * 6) * p, p * 3, p);
      }
    }
  }

  // Parallax snow-capped mountains
  const layers: Array<{ base: number; par: number; col: string; amp: number; seed: number; drift: number }> = [
    { base: 0.64, par: 0.18, col: '#3b2f6b', amp: 0.2, seed: 3, drift: 2 },
    { base: 0.74, par: 0.35, col: '#2a2154', amp: 0.18, seed: 7, drift: 5 },
    { base: 0.86, par: 0.6, col: '#1a1438', amp: 0.16, seed: 11, drift: 9 },
  ];
  layers.forEach((L) => {
    const baseY = h * L.base + alt * k * L.par;
    if (baseY - h * L.amp > h) return;
    for (let x = 0; x < w; x += p * 2) {
      const wx = (x + t * L.drift) / w;
      const n = Math.abs(Math.sin(wx * 4.2 + L.seed)) * 0.55 + Math.abs(Math.sin(wx * 9.7 + L.seed * 2)) * 0.3 + hash(Math.floor(wx * 40) + L.seed) * 0.08;
      const peak = baseY - n * h * L.amp;
      const py = Math.round(peak / p) * p;
      ctx.fillStyle = L.col;
      ctx.fillRect(x, py, p * 2, Math.max(0, Math.round(h - py)) + 2);
      const snowLine = baseY - h * L.amp * 0.55;
      if (py < snowLine) {
        ctx.fillStyle = '#e0e7ff';
        ctx.fillRect(x, py, p * 2, Math.round(Math.min(snowLine - py, p * 4 + (snowLine - py) * 0.4)));
      }
    }
  });

  // Clouds anchored at altitude bands
  const span = w + 300;
  const dMin = alt - (h - anim.buddyY) / k - 200;
  const dMax = alt + anim.buddyY / k + 200;
  for (let i = Math.floor(dMin / 260); i <= Math.floor(dMax / 260); i++) {
    if (i < 0) continue;
    const rnd = makeRng(i * 17 + 5);
    const n = low ? 1 : 2;
    for (let j = 0; j < n; j++) {
      const ca = i * 260 + rnd() * 260;
      const y = anim.buddyY - (ca - alt) * k;
      const x = mod(rnd() * span + t * (6 + rnd() * 10), span) - 150;
      ctx.globalAlpha = 0.55 + rnd() * 0.3;
      drawCloudSprite(ctx, x, y, p * (1 + rnd()), Math.floor(rnd() * 3), mixColor('#fbcfe8', '#e0e7ff', hi));
    }
  }
  ctx.globalAlpha = 1;

  // Altitude threshold lines
  if (showThresholds(c)) {
    for (const tier of THRESHOLD_TIERS) {
      const meta = TIER_META[tier];
      const y = Math.round(anim.buddyY - (c.base + meta.depthMeters - alt) * k);
      if (y < -30 || y > h + 30) continue;
      const { crossed, flash, pulse } = crossInfo(c, tier);
      if (crossed) {
        const gh = p * (6 + flash * 10);
        const g = ctx.createLinearGradient(0, y - gh, 0, y + gh);
        g.addColorStop(0, withAlpha(meta.color, 0));
        g.addColorStop(0.5, withAlpha(meta.color, 0.2 + flash * 0.3));
        g.addColorStop(1, withAlpha(meta.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, y - gh, w, gh * 2);
      }
      ctx.fillStyle = withAlpha(meta.color, crossed ? pulse : 0.6);
      for (let x = 0; x < w; x += p * 7) ctx.fillRect(x, y, p * 4, crossed ? p : Math.max(1, Math.round(p / 2)));
      pixelText(ctx, `${thresholdLabel('geography', tier)} · ${meta.points}`, w - p * 6, y - p * 4, clamp(p * 4.5, 11, 16), crossed ? '#ffffff' : meta.color, 'right', 800);
    }
  }

  // Compass rose (bottom-left)
  const cs = Math.max(p * 22, Math.min(w, h) * 0.14);
  const compassAngle = anim.isSinking ? t * 2.2 : Math.sin(t * 0.6) * 0.4 + t * 0.05;
  ctx.globalAlpha = 0.9;
  drawCompassSprite(ctx, p * 6 + cs / 2, h - p * 6 - cs / 2, cs, compassAngle);
  ctx.globalAlpha = 1;

  // Hot-air balloon carrying the buddy
  if (mode !== 'ambient') {
    const scale = Math.max(2, Math.round(p * 2.2));
    const bob = Math.sin(t * 1.2) * p * 2;
    const bx = anim.buddyX + Math.sin(t * 0.4) * p * 3;
    const envelopeY = anim.buddyY - 18.5 * scale + bob;
    softGlow(ctx, bx, envelopeY, scale * 22, '#fb7185', 0.12);
    revealGlow(c, bx, anim.buddyY);
    const size = Math.round(scale * 11);
    drawBuddySprite(ctx, c.state.buddyId, bx, anim.buddyY + bob, size, anim.frame);
    drawBalloonSprite(ctx, bx, envelopeY, scale, Math.floor(t * 6), '#ff4d6d', '#fbbf24');
    if (anim.isSinking) {
      const n = low ? 4 : 10;
      for (let i = 0; i < n; i++) {
        const lx = bx + (hash(i * 2.2) - 0.5) * w * 0.4;
        const len = h * (0.05 + hash(i * 3.3) * 0.1);
        const ly = mod(hash(i * 7.7) * h + t * h * 1.2, h + len) - len;
        ctx.fillStyle = 'rgba(224,231,255,0.25)';
        ctx.fillRect(Math.round(lx), Math.round(ly), Math.max(1, Math.round(p / 2)), Math.round(len));
      }
    }
  }
  finish(c, mode !== 'ambient');
}
