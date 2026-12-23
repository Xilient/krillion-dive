// ============================================================================
// Procedural pixel-art sprite library (Worker 2 / sale)
// Every sprite is generated from code into a tiny pixel grid, baked once onto
// an offscreen canvas (with a dark 1px outline) and cached. Drawing is always
// done with imageSmoothingEnabled = false so pixels stay razor crisp.
// ============================================================================

import type { BuddyId, BuddyInfo, RarityTier } from '../types/game';

// -------------------- Buddy catalogue --------------------

export const BUDDY_LIST: BuddyInfo[] = [
  {
    id: 'krill',
    name: 'The Krill',
    milestoneLabel: 'Default buddy',
    requiredStreak: 0,
    primaryColor: '#ff4d6d',
    accentColor: '#38bdf8',
    flavor: 'Tiny, brave and glowing. Every legend starts as plankton food.',
  },
  {
    id: 'schooler',
    name: 'Schooler',
    milestoneLabel: '5-day streak',
    requiredStreak: 5,
    primaryColor: '#38bdf8',
    accentColor: '#bae6fd',
    flavor: 'Never dives alone. Five days in a row earns you a friend.',
  },
  {
    id: 'squid',
    name: 'Rare Squid',
    milestoneLabel: '14-day streak',
    requiredStreak: 14,
    primaryColor: '#ff6b6b',
    accentColor: '#fde047',
    flavor: 'Eight arms, two tentacles, zero chill. Inks under pressure.',
  },
  {
    id: 'angler',
    name: 'Deep Cut Angler',
    milestoneLabel: '30-day streak',
    requiredStreak: 30,
    primaryColor: '#6366f1',
    accentColor: '#c084fc',
    flavor: 'Brings its own light to the midnight zone.',
  },
  {
    id: 'evil_krill',
    name: 'Evil Krill',
    milestoneLabel: '45-day streak',
    requiredStreak: 45,
    primaryColor: '#991b1b',
    accentColor: '#ef4444',
    flavor: 'Same krill, worse attitude. Glowing crimson eyes included.',
  },
  {
    id: 'hackmanite',
    name: 'Hackmanite',
    milestoneLabel: '60-day streak',
    requiredStreak: 60,
    primaryColor: '#a78bfa',
    accentColor: '#f0abfc',
    flavor: 'A krill grown from UV-reactive crystal. Shimmers in the dark.',
  },
  {
    id: 'fossil',
    name: 'Fossil Krill',
    milestoneLabel: '75-day streak',
    requiredStreak: 75,
    primaryColor: '#d6d3d1',
    accentColor: '#78716c',
    flavor: 'Was diving before the dinosaurs. Amber-eyed and unbothered.',
  },
  {
    id: 'mantis',
    name: 'Mantis Shrimp',
    milestoneLabel: '100-day streak',
    requiredStreak: 100,
    primaryColor: '#10b981',
    accentColor: '#f43f5e',
    flavor: 'Sees sixteen colors you cannot. Punches like a bullet.',
  },
  {
    id: 'leviathan',
    name: 'Leviathan',
    milestoneLabel: '150-day streak',
    requiredStreak: 150,
    primaryColor: '#fbbf24',
    accentColor: '#38bdf8',
    flavor: 'The ancient golden sea dragon of the trench. You earned this.',
  },
];

const BUDDY_MAP = new Map<BuddyId, BuddyInfo>(BUDDY_LIST.map((b) => [b.id, b]));

export function getBuddyInfo(id: BuddyId): BuddyInfo {
  return BUDDY_MAP.get(id) ?? BUDDY_LIST[0];
}

// -------------------- Color helpers --------------------

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Linear blend between two hex colors. */
export function mixColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return toHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

/** Lighten (amt > 0) or darken (amt < 0) a hex color. */
export function shade(hex: string, amt: number): string {
  return amt >= 0 ? mixColor(hex, '#ffffff', amt) : mixColor(hex, '#000000', -amt);
}

/** Hex color to rgba() string with alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

// -------------------- Pixel grid --------------------

type Px = string | null;

class Grid {
  readonly w: number;
  readonly h: number;
  readonly px: Px[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Array<Px>(w * h).fill(null);
  }

  set(x: number, y: number, c: Px): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.px[iy * this.w + ix] = c;
  }

  get(x: number, y: number): Px {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  /** Paint only over already-filled pixels. */
  over(x: number, y: number, c: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (this.get(ix, iy)) this.set(ix, iy, c);
  }

  rect(x: number, y: number, w: number, h: number, c: Px): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: Px): void {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
  }

  ring(cx: number, cy: number, r: number, thickness: number, c: Px, skip?: (angle: number) => boolean): void {
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= r && d > r - thickness) {
          if (skip && skip(Math.atan2(dy, dx))) continue;
          this.set(x, y, c);
        }
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: Px): void {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c);
    }
  }

  poly(points: Array<[number, number]>, c: Px): void {
    for (let i = 0; i < points.length - 1; i++) {
      this.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], c);
    }
  }

  /** Stamp an ASCII pattern using a palette. '.' and ' ' are transparent. */
  pattern(rows: string[], palette: Record<string, string>, ox = 0, oy = 0): void {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) this.set(ox + x, oy + y, col);
      }
    });
  }

  /** Recolor filled pixels whose topmost-in-column position matches. */
  highlightTop(color: string, x0: number, x1: number, skip: Set<string> = new Set()): void {
    for (let x = x0; x <= x1; x++) {
      for (let y = 0; y < this.h; y++) {
        const p = this.get(x, y);
        if (p) {
          if (!skip.has(p)) this.set(x, y, color);
          break;
        }
      }
    }
  }
}

// -------------------- Baking & cache --------------------

const OUTLINE = '#070b1a';
const spriteCache = new Map<string, HTMLCanvasElement>();
const hasDOM = typeof document !== 'undefined';

function bake(grid: Grid, outline: string | null): HTMLCanvasElement | null {
  if (!hasDOM) return null;
  const pad = outline ? 1 : 0;
  const cv = document.createElement('canvas');
  cv.width = grid.w + pad * 2;
  cv.height = grid.h + pad * 2;
  const c = cv.getContext('2d');
  if (!c) return null;
  c.imageSmoothingEnabled = false;
  if (outline) {
    c.fillStyle = outline;
    for (let y = -1; y <= grid.h; y++) {
      for (let x = -1; x <= grid.w; x++) {
        if (grid.get(x, y)) continue;
        if (grid.get(x - 1, y) || grid.get(x + 1, y) || grid.get(x, y - 1) || grid.get(x, y + 1)) {
          c.fillRect(x + pad, y + pad, 1, 1);
        }
      }
    }
  }
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const p = grid.px[y * grid.w + x];
      if (!p) continue;
      c.fillStyle = p;
      c.fillRect(x + pad, y + pad, 1, 1);
    }
  }
  return cv;
}

function cached(key: string, build: () => Grid, outline: string | null = OUTLINE): HTMLCanvasElement | null {
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const cv = bake(build(), outline);
  if (cv) {
    // Keep cache bounded (puffer/fish colors can vary).
    if (spriteCache.size > 900) {
      const first = spriteCache.keys().next().value;
      if (first !== undefined) spriteCache.delete(first);
    }
    spriteCache.set(key, cv);
  }
  return cv;
}

/** Draw a baked canvas centred at (x, y) so its longest side equals `size`. */
function blitSize(
  ctx: CanvasRenderingContext2D,
  cv: HTMLCanvasElement | null,
  x: number,
  y: number,
  size: number,
  flipX = false,
  rotation = 0,
): void {
  if (!cv || size <= 0) return;
  const scale = size / Math.max(cv.width, cv.height);
  blitScale(ctx, cv, x, y, scale, flipX, rotation);
}

/** Draw a baked canvas centred at (x, y) at `scale` screen px per sprite px. */
function blitScale(
  ctx: CanvasRenderingContext2D,
  cv: HTMLCanvasElement | null,
  x: number,
  y: number,
  scale: number,
  flipX = false,
  rotation = 0,
): void {
  if (!cv || scale <= 0) return;
  const dw = cv.width * scale;
  const dh = cv.height * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (rotation) ctx.rotate(rotation);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(cv, Math.round(-dw / 2), Math.round(-dh / 2), Math.round(dw), Math.round(dh));
  ctx.restore();
}

const f4 = (frame: number) => ((Math.floor(frame) % 4) + 4) % 4;
const f2 = (frame: number) => ((Math.floor(frame) % 2) + 2) % 2;

// -------------------- Buddy sprites --------------------

interface KrillStyle {
  body: string;
  belly: string;
  highlight: string;
  segLine: string;
  tail: string;
  legs: string;
  eye: string;
  glint: string;
  photo: string;
  photoDim: string;
  blush: string | null;
  antenna: string;
  spikedAntennae?: boolean;
  angryBrow?: boolean;
  bigEye?: boolean;
}

function buildKrill(f: number, s: KrillStyle): Grid {
  const g = new Grid(24, 24);
  const flick = [0, -1, 0, 1][f];

  // Tail fan (flicks up/down)
  for (let x = 1; x <= 5; x++) {
    const t = (5 - x) / 4;
    const cy = 12.5 + flick * t;
    const hh = 0.6 + t * 2.6;
    for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh - 1); y++) g.set(x, y, s.tail);
  }
  g.set(1, Math.round(12 + flick) - 3, null);
  g.set(1, Math.round(12 + flick) + 3, null);

  // Segmented arched abdomen
  for (let i = 0; i < 6; i++) {
    const cx = 6.6 + i * 2.1;
    const cy = 12.6 - Math.sin((i / 5) * Math.PI) * 1.2;
    const r = 1.9 + i * 0.28;
    g.ellipse(cx, cy, r + 0.4, r, s.body);
  }
  // Head / carapace
  g.ellipse(18.2, 11.6, 3.9, 3.3, s.body);
  g.set(22, 10, s.body);
  g.set(23, 10, s.segLine);

  // Belly shading
  for (let y = 13; y < 24; y++) for (let x = 4; x < 24; x++) if (g.get(x, y) === s.body && y >= 14) g.set(x, y, s.belly);
  // Top highlight
  g.highlightTop(s.highlight, 6, 21, new Set([s.tail]));
  // Segment seams
  for (let i = 0; i < 5; i++) {
    const sx = Math.round(7.7 + i * 2.1);
    for (let y = 9; y <= 12; y++) if (g.get(sx, y) === s.body) g.set(sx, y, s.segLine);
  }

  // Swimmerets (alternating paddles)
  [8, 10, 12, 14, 16].forEach((lx, i) => {
    const kick = (i + f) % 2 === 0 ? 1 : -1;
    g.line(lx, 15, lx + kick, 17, s.legs);
  });

  // Eye
  if (s.bigEye) {
    g.rect(19, 9, 3, 3, s.eye);
    g.set(19, 9, s.glint);
    g.set(20, 10, s.glint);
  } else {
    g.rect(19, 9, 2, 2, s.eye);
    g.set(19, 9, s.glint);
  }
  if (s.angryBrow) g.line(18, 7, 21, 8, s.segLine);
  if (s.blush) g.set(21, 13, s.blush);

  // Antennae
  const w = [0, 1, 0, -1][f];
  if (s.spikedAntennae) {
    g.poly([[21, 8], [22, 7], [21, 6], [22, 5], [21, 4], [22, 3], [23 + Math.min(0, w), 1]], s.antenna);
    g.poly([[19, 8], [18, 7], [19, 6], [18, 5], [19, 4], [17 + w, 2]], s.antenna);
    g.set(23, 5, s.antenna);
    g.set(16, 5, s.antenna);
  } else {
    g.poly([[21, 8], [22, 6], [22, 4], [23, 2 + Math.max(0, w)]], s.antenna);
    g.poly([[20, 8], [20, 5], [19, 3], [18 + w, 1]], s.antenna);
  }

  // Bioluminescent photophores blinking along the belly
  [8, 11, 14, 17].forEach((px, i) => {
    g.set(px, 14, (i + f) % 2 === 0 ? s.photo : s.photoDim);
  });
  return g;
}

function buildBuddy(id: BuddyId, f: number): Grid {
  switch (id) {
    case 'krill':
      return buildKrill(f, {
        body: '#ff4d6d',
        belly: '#ffb3c1',
        highlight: '#ff8fa3',
        segLine: '#c9184a',
        tail: '#e63956',
        legs: '#ff8fa3',
        eye: '#0b1020',
        glint: '#ffffff',
        photo: '#38bdf8',
        photoDim: '#0e7490',
        blush: '#ff8fa3',
        antenna: '#ff8fa3',
      });
    case 'evil_krill': {
      const g = buildKrill(f, {
        body: '#991b1b',
        belly: '#7f1d1d',
        highlight: '#ef4444',
        segLine: '#450a0a',
        tail: '#7f1d1d',
        legs: '#b91c1c',
        eye: '#ef4444',
        glint: '#fff1a8',
        photo: '#ef4444',
        photoDim: '#7f1d1d',
        blush: null,
        antenna: '#ef4444',
        spikedAntennae: true,
        angryBrow: true,
        bigEye: true,
      });
      // Dorsal spikes
      [8, 11, 14].forEach((x) => {
        g.set(x, 9, '#450a0a');
        g.set(x, 8, '#ef4444');
      });
      // Fangs
      g.set(21, 14, '#ffffff');
      g.set(19, 14, '#ffffff');
      return g;
    }
    case 'hackmanite': {
      const g = buildKrill(f, {
        body: '#a78bfa',
        belly: '#ddd6fe',
        highlight: '#f0abfc',
        segLine: '#7c3aed',
        tail: '#8b5cf6',
        legs: '#c4b5fd',
        eye: '#2e1065',
        glint: '#ffffff',
        photo: '#f0abfc',
        photoDim: '#a21caf',
        blush: '#f0abfc',
        antenna: '#e9d5ff',
      });
      // Crystal shards along the back
      const shards: Array<[number, number, number]> = [
        [8, 9, 2],
        [11, 8, 3],
        [14, 8, 2],
        [17, 7, 2],
      ];
      shards.forEach(([x, y, hgt], i) => {
        for (let k = 0; k < hgt; k++) g.set(x, y - k, k === hgt - 1 ? '#ffffff' : i % 2 ? '#f0abfc' : '#c4b5fd');
        g.set(x + 1, y, '#7c3aed');
      });
      // Sparkle cycling between shards
      const [sx, sy, sh] = shards[f];
      g.set(sx, sy - sh, '#ffffff');
      g.set(sx - 1, sy - sh, '#fdf4ff');
      g.set(sx + 1, sy - sh, '#fdf4ff');
      g.set(sx, sy - sh - 1, '#fdf4ff');
      return g;
    }
    case 'fossil': {
      const g = buildKrill(f, {
        body: '#d6d3d1',
        belly: '#a8a29e',
        highlight: '#f5f5f4',
        segLine: '#78716c',
        tail: '#a8a29e',
        legs: '#a8a29e',
        eye: '#f59e0b',
        glint: '#fef3c7',
        photo: '#f59e0b',
        photoDim: '#b45309',
        blush: null,
        antenna: '#a8a29e',
      });
      // Cracks & ammonite whorl
      g.over(10, 12, '#78716c');
      g.over(11, 13, '#78716c');
      g.over(16, 10, '#57534e');
      g.over(17, 11, '#57534e');
      g.over(13, 11, '#f59e0b');
      g.over(13, 12, '#fbbf24');
      return g;
    }
    case 'mantis': {
      const g = buildKrill(f, {
        body: '#10b981',
        belly: '#047857',
        highlight: '#6ee7b7',
        segLine: '#065f46',
        tail: '#f43f5e',
        legs: '#f43f5e',
        eye: '#0b1020',
        glint: '#ffffff',
        photo: '#fde047',
        photoDim: '#a16207',
        blush: null,
        antenna: '#fde047',
      });
      // Rainbow segment flash (shifts with frame)
      const rainbow = ['#f43f5e', '#f97316', '#fde047', '#22c55e', '#38bdf8', '#a855f7'];
      for (let i = 0; i < 6; i++) {
        const cx = Math.round(6.6 + i * 2.1);
        const col = rainbow[(i + f) % rainbow.length];
        for (let y = 9; y <= 12; y++) {
          if (g.get(cx, y) && g.get(cx, y) !== '#065f46') g.set(cx, y, col);
        }
      }
      // Stalk eyes
      g.set(19, 9, '#10b981');
      g.set(19, 10, '#10b981');
      g.line(19, 8, 20, 6, '#047857');
      g.line(21, 8, 22, 6, '#047857');
      g.ellipse(20.5, 5.5, 1.3, 1.3, '#f43f5e');
      g.ellipse(22.5, 5.5, 1.3, 1.3, '#f43f5e');
      g.set(20, 5, '#ffffff');
      g.set(22, 5, '#ffffff');
      // Raptorial clubs: folded or punching
      if (f === 2) {
        g.line(19, 14, 23, 14, '#f43f5e');
        g.set(23, 13, '#fde047');
        g.set(23, 15, '#fde047');
        g.set(22, 12, '#fff7ae');
      } else {
        g.line(19, 14, 21, 15, '#f43f5e');
        g.set(21, 16, '#f43f5e');
        g.set(20, 16, '#fb7185');
      }
      return g;
    }
    case 'schooler':
      return buildSchooler(f);
    case 'squid':
      return buildSquid(f);
    case 'angler':
      return buildAngler(f);
    case 'leviathan':
      return buildLeviathan(f);
    default:
      return buildBuddy('krill', f);
  }
}

function buildSchooler(f: number): Grid {
  const g = new Grid(24, 24);
  const body = '#38bdf8';
  const belly = '#bae6fd';
  const dark = '#0369a1';
  const flick = [0, -1, 0, 1][f];
  // Tail
  for (let x = 1; x <= 5; x++) {
    const t = (5 - x) / 4;
    const cy = 12 + flick * t * 1.5;
    const hh = 0.5 + t * 3;
    for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh - 1); y++) g.set(x, y, dark);
  }
  // Body
  g.ellipse(13, 12, 8, 5.4, body);
  for (let y = 13; y < 18; y++) for (let x = 5; x < 22; x++) if (g.get(x, y) === body) g.set(x, y, belly);
  g.highlightTop('#7dd3fc', 7, 19);
  // Stripes
  [10, 13].forEach((sx) => {
    for (let y = 8; y <= 12; y++) g.over(sx, y, dark);
  });
  // Dorsal fin
  g.poly([[9, 7], [11, 4], [14, 5], [15, 7]], dark);
  g.line(11, 5, 13, 6, '#0ea5e9');
  g.set(12, 6, dark);
  // Pectoral fin wave
  const pf = f % 2 === 0 ? 1 : 0;
  g.line(13, 14, 11, 15 + pf, '#0ea5e9');
  g.set(12, 15, '#0ea5e9');
  // Eye
  g.rect(16, 9, 3, 3, '#ffffff');
  g.rect(17, 10, 2, 2, '#0b1020');
  g.set(16, 9, '#ffffff');
  // Mouth & blush
  g.set(21, 13, dark);
  g.set(20, 13, '#0b1020');
  g.set(18, 14, '#f9a8d4');
  // Bubble
  if (f === 1 || f === 2) g.set(23, 9 - f, '#e0f2fe');
  return g;
}

function buildSquid(f: number): Grid {
  const g = new Grid(24, 24);
  const body = '#ff6b6b';
  const dark = '#c0392b';
  const spot = '#fde047';
  const bob = f === 1 || f === 2 ? 1 : 0;
  // Fins
  g.poly([[7, 3 + bob], [11, 1 + bob]], dark);
  g.poly([[16, 3 + bob], [12, 1 + bob]], dark);
  g.rect(7, 2 + bob, 2, 3, dark);
  g.rect(15, 2 + bob, 2, 3, dark);
  // Mantle
  g.ellipse(12, 8 + bob, 4.6, 7, body);
  g.highlightTop('#ff9b9b', 8, 15);
  for (let y = 3; y < 14; y++) g.over(9, y + bob, '#ff8a8a');
  // Spots
  [[11, 4], [13, 7], [10, 9], [14, 11]].forEach(([x, y]) => g.over(x, y + bob, spot));
  // Head
  g.ellipse(12, 14.5 + bob, 4, 2.6, body);
  // Big eyes
  g.rect(9, 13 + bob, 2, 2, '#0b1020');
  g.rect(14, 13 + bob, 2, 2, '#0b1020');
  g.set(9, 13 + bob, '#ffffff');
  g.set(14, 13 + bob, '#ffffff');
  g.set(12, 15 + bob, dark);
  // Tentacles
  const xs = [8, 10, 12, 14, 16];
  xs.forEach((x, i) => {
    let px = x;
    for (let y = 17 + bob; y < 23; y++) {
      const off = Math.round(Math.sin((y - 17) * 0.9 + f * (Math.PI / 2) + i) * 0.8);
      px = x + off;
      g.set(px, y, (y + i) % 3 === 0 ? spot : body);
    }
  });
  // Long feeding tentacles
  g.poly([[9, 17 + bob], [7, 20], [6, 23 - (f % 2)]], dark);
  g.poly([[15, 17 + bob], [17, 20], [18, 23 - ((f + 1) % 2)]], dark);
  return g;
}

function buildAngler(f: number): Grid {
  const g = new Grid(24, 24);
  const body = '#6366f1';
  const dark = '#3730a3';
  const belly = '#818cf8';
  // Tail fin
  const flick = f % 2;
  g.poly([[4, 14], [1, 10 + flick], [1, 18 - flick], [4, 14]], dark);
  g.rect(2, 12, 2, 4, dark);
  // Body
  g.ellipse(12, 15, 8, 7, body);
  for (let y = 16; y < 23; y++) for (let x = 4; x < 21; x++) if (g.get(x, y) === body) g.set(x, y, belly);
  g.highlightTop('#a5b4fc', 6, 17);
  // Dorsal spines
  g.set(8, 7, dark);
  g.set(10, 7, dark);
  // Gaping mouth with teeth
  g.rect(15, 15, 6, 3, '#1e1b4b');
  g.line(14, 18, 20, 18, dark);
  [15, 17, 19].forEach((x) => g.set(x, 15, '#ffffff'));
  [16, 18, 20].forEach((x) => g.set(x, 17, '#ffffff'));
  // Eye
  g.rect(14, 11, 2, 2, '#fef9c3');
  g.set(15, 12, '#0b1020');
  // Lure stalk
  const sway = [0, 1, 0, -1][f];
  g.poly([[12, 8], [13, 5], [16, 3], [18 + sway, 3]], '#4338ca');
  // Pulsing lure bulb
  const lure = f === 0 || f === 2 ? '#f5d0fe' : '#c084fc';
  g.ellipse(19.5 + sway, 3, 1.6, 1.6, lure);
  g.set(19 + sway, 2, '#ffffff');
  // Fin wave
  g.line(9, 18, 7, 20 + (f % 2), dark);
  return g;
}

function buildLeviathan(f: number): Grid {
  const g = new Grid(24, 24);
  const gold = '#fbbf24';
  const dark = '#b45309';
  const cyan = '#38bdf8';
  const phase = f * (Math.PI / 2);
  // Serpentine body
  for (let x = 1; x <= 17; x++) {
    const cy = 14 + Math.sin(x * 0.55 - phase) * 2.6;
    const th = 1.2 + (x / 17) * 1.6;
    for (let y = Math.floor(cy - th); y <= Math.ceil(cy + th); y++) {
      g.set(x, y, y > cy + th * 0.3 ? dark : gold);
    }
    // Cyan dorsal fins on alternating columns
    if (x % 3 === 0) {
      g.set(x, Math.floor(cy - th) - 1, cyan);
      if (x % 6 === 0) g.set(x, Math.floor(cy - th) - 2, '#bae6fd');
    }
    // Scales glint
    if ((x + f) % 4 === 0) g.set(x, Math.round(cy - th * 0.3), '#fde68a');
  }
  // Tail fin
  const ty = 14 + Math.sin(1 * 0.55 - phase) * 2.6;
  g.line(0, ty - 2, 0, ty + 2, cyan);
  // Head
  g.ellipse(19.5, 11.5, 3.6, 3, gold);
  g.rect(21, 12, 3, 2, gold);
  g.highlightTop('#fde68a', 17, 23);
  g.line(19, 14, 23, 14, dark);
  // Horns
  g.poly([[18, 9], [17, 6], [16, 5]], cyan);
  g.poly([[20, 9], [20, 6], [21, 5]], '#7dd3fc');
  // Eye (fiery)
  g.rect(20, 10, 2, 2, '#dc2626');
  g.set(20, 10, '#fff7ae');
  // Teeth
  g.set(22, 14, '#ffffff');
  // Waving whiskers
  const w = [0, 1, 2, 1][f];
  g.poly([[23, 13], [23, 15 + w], [22, 17 + w], [23, 19 + w]], '#fde68a');
  g.poly([[22, 11], [23, 9 - (w > 1 ? 1 : 0)], [23, 7]], '#fde68a');
  return g;
}

export function drawBuddySprite(
  ctx: CanvasRenderingContext2D,
  id: BuddyId,
  x: number,
  y: number,
  size: number,
  frame: number,
  flipX = false,
): void {
  const f = f4(frame);
  // Glow accents painted beneath the sprite
  if (id === 'angler' || id === 'evil_krill' || id === 'leviathan' || id === 'hackmanite') {
    const pulse = 0.55 + 0.25 * Math.sin((frame / 4) * Math.PI);
    const scale = size / 26;
    let gx = x;
    let gy = y;
    let col = '#c084fc';
    let r = size * 0.22;
    if (id === 'angler') {
      gx = x + (flipX ? -1 : 1) * (19.5 - 12) * scale;
      gy = y + (3 - 12) * scale;
    } else if (id === 'evil_krill') {
      gx = x + (flipX ? -1 : 1) * (20 - 12) * scale;
      gy = y + (10 - 12) * scale;
      col = '#ef4444';
      r = size * 0.16;
    } else if (id === 'leviathan') {
      col = '#fbbf24';
      r = size * 0.55;
    } else {
      col = '#f0abfc';
      r = size * 0.5;
    }
    ctx.save();
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    grad.addColorStop(0, withAlpha(col, 0.55 * pulse));
    grad.addColorStop(1, withAlpha(col, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    ctx.restore();
  }
  const cv = cached(`buddy:${id}:${f}`, () => buildBuddy(id, f));
  blitSize(ctx, cv, x, y, size, flipX);
}

// -------------------- Tier icons --------------------

function buildTier(tier: RarityTier, f: number): Grid {
  const g = new Grid(16, 16);
  switch (tier) {
    case 'miss': {
      const gapCenter = (f * Math.PI) / 2;
      g.ring(8, 8, 6.5, 1, '#94a3b8', (a) => {
        let d = Math.abs(a - gapCenter + Math.PI);
        d = Math.abs(((d + Math.PI) % (Math.PI * 2)) - Math.PI);
        return d < 0.5 || Math.round((a + Math.PI) * 4) % 3 === 0;
      });
      g.ring(8, 8, 3.5, 1, '#64748b', (a) => Math.round((a + Math.PI) * 3) % 2 === 0);
      g.set(8, 8, f % 2 ? '#cbd5e1' : '#64748b');
      // Crack
      g.poly([[11, 3], [10, 5], [12, 6]], '#cbd5e1');
      return g;
    }
    case 'plankton': {
      const bob = f === 1 || f === 2 ? 1 : 0;
      g.ellipse(8, 6 + bob, 5, 4, '#e2e8f0');
      for (let y = 6 + bob; y < 11 + bob; y++) for (let x = 0; x < 16; x++) if (g.get(x, y) === '#e2e8f0') g.set(x, y, '#cbd5e1');
      g.highlightTop('#f8fafc', 4, 11);
      g.set(6, 5 + bob, '#94a3b8');
      g.set(10, 5 + bob, '#94a3b8');
      g.set(7, 6 + bob, '#f9a8d4');
      [5, 8, 11].forEach((tx, i) => {
        for (let y = 10 + bob; y < 15; y++) {
          const off = Math.round(Math.sin(y * 0.9 + f * 1.5 + i) * 0.7);
          g.set(tx + off, y, y % 2 ? '#cbd5e1' : '#94a3b8');
        }
      });
      return g;
    }
    case 'too_clever': {
      g.ellipse(8, 8, 6.5, 6.5, '#60a5fa');
      g.ellipse(8, 8, 5.2, 5.2, '#93c5fd');
      g.set(5, 4, '#ffffff');
      g.set(4, 5, '#ffffff');
      // Left eye (winks)
      if (f === 2) g.line(4, 8, 6, 8, '#1e3a8a');
      else g.rect(5, 7, 2, 2, '#1e3a8a');
      // Monocle eye
      g.ring(10.5, 7.5, 2.4, 1, '#fbbf24');
      g.set(10, 7, '#1e3a8a');
      g.line(12, 9, 13, 12, '#fbbf24');
      // Smirk
      g.poly([[6, 11], [8, 12], [10, 11]], '#1e3a8a');
      // Spark
      const sp: Array<[number, number]> = [[14, 2], [1, 13], [14, 14], [1, 2]];
      const [sx, sy] = sp[f];
      g.set(sx, sy, '#fde047');
      g.set(sx - 1, sy, '#fef9c3');
      g.set(sx + 1, sy, '#fef9c3');
      g.set(sx, sy - 1, '#fef9c3');
      g.set(sx, sy + 1, '#fef9c3');
      return g;
    }
    case 'schooler': {
      const flick = [0, -1, 0, 1][f];
      g.poly([[3, 8], [0, 5 + flick], [0, 11 + flick], [3, 8]], '#0284c7');
      g.rect(1, 6 + flick, 1, 5, '#0284c7');
      g.ellipse(9, 8, 6, 4, '#38bdf8');
      for (let y = 9; y < 13; y++) for (let x = 3; x < 16; x++) if (g.get(x, y) === '#38bdf8') g.set(x, y, '#bae6fd');
      g.highlightTop('#7dd3fc', 5, 13);
      g.over(7, 6, '#0369a1');
      g.over(7, 7, '#0369a1');
      g.rect(11, 6, 2, 2, '#0b1020');
      g.set(11, 6, '#ffffff');
      g.set(14, 9, '#0369a1');
      g.poly([[7, 4], [9, 2], [11, 4]], '#0284c7');
      return g;
    }
    case 'rare': {
      const open = f % 2;
      const red = '#ff4d6d';
      const dark = '#c9184a';
      g.ellipse(8, 10, 3, 4.5, red);
      g.highlightTop('#ff8fa3', 6, 10);
      [9, 11, 13].forEach((y) => g.over(8, y, dark));
      // Tail fan
      g.line(6, 15, 10, 15, dark);
      g.set(8, 14, dark);
      // Claws
      g.line(5, 8, 3, 5, red);
      g.line(11, 8, 13, 5, red);
      g.ellipse(3, 3.5, 1.6, 1.8, red);
      g.ellipse(13, 3.5, 1.6, 1.8, red);
      if (open) {
        g.set(3, 2, null);
        g.set(13, 2, null);
      }
      // Eyes & antennae
      g.set(7, 7, '#0b1020');
      g.set(9, 7, '#0b1020');
      g.line(7, 6, 6, 1, '#ff8fa3');
      g.line(9, 6, 10, 1, '#ff8fa3');
      // Glow specks
      if (f === 1 || f === 3) {
        g.set(1, 10, '#fecdd3');
        g.set(15, 12, '#fecdd3');
      }
      return g;
    }
    case 'deep_cut': {
      const bob = [0, -1, 0, 1][f];
      g.ellipse(8, 10, 6, 5, '#7e22ce');
      g.highlightTop('#a855f7', 3, 12);
      g.rect(9, 10, 5, 2, '#2e1065');
      [10, 12].forEach((x) => g.set(x, 10, '#ffffff'));
      g.set(11, 11, '#ffffff');
      g.set(8, 8, '#fde047');
      g.poly([[2, 10], [0, 8], [0, 12], [2, 10]], '#581c87');
      g.poly([[7, 5], [8, 2], [11, 1 + bob]], '#9333ea');
      const lure = f % 2 ? '#f5d0fe' : '#e879f9';
      g.ellipse(12.5, 1.5 + bob, 1.3, 1.3, lure);
      return g;
    }
    case 'krillion': {
      // Star aura (rotating twinkle)
      const aura: Array<[number, number]> = [[1, 8], [3, 2], [8, 0], [13, 2], [15, 8], [13, 14], [8, 15], [3, 14]];
      aura.forEach(([x, y], i) => {
        if ((i + f) % 2 === 0) {
          g.set(x, y, '#fde68a');
        } else if ((i + f) % 4 === 1) g.set(x, y, '#f472b6');
      });
      // Krill body
      g.ellipse(8, 10, 5, 3, '#fbbf24');
      g.ellipse(12, 9.5, 2.5, 2.4, '#fbbf24');
      g.highlightTop('#fef3c7', 4, 13);
      for (let x = 4; x < 14; x++) if (g.get(x, 12) === '#fbbf24') g.set(x, 12, '#f472b6');
      g.poly([[3, 10], [1, 8], [1, 12], [3, 10]], '#ec4899');
      g.set(12, 9, '#0b1020');
      g.set(13, 10, '#fda4af');
      // Crown
      g.pattern(['Y.Y.Y', 'YYYYY', 'YRYPY'], { Y: '#fde047', R: '#ef4444', P: '#f472b6' }, 9, 3);
      return g;
    }
    default:
      return g;
  }
}

export function drawTierIcon(
  ctx: CanvasRenderingContext2D,
  tier: RarityTier,
  x: number,
  y: number,
  size: number,
  frame: number,
): void {
  const f = f4(frame);
  if (tier === 'krillion' || tier === 'deep_cut') {
    const col = tier === 'krillion' ? '#fbbf24' : '#a855f7';
    const pulse = 0.4 + 0.2 * Math.sin((frame / 4) * Math.PI);
    ctx.save();
    const r = size * 0.62;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, withAlpha(col, pulse));
    grad.addColorStop(1, withAlpha(col, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  blitSize(ctx, cached(`tier:${tier}:${f}`, () => buildTier(tier, f)), x, y, size);
}

// -------------------- Pufferfish --------------------

function buildPuffer(level: number, f: number): Grid {
  const g = new Grid(30, 30);
  const u = level / 4;
  const c = 15;
  const r = 6.2 + level * 1.0;
  const body = mixColor('#fbbf24', '#dc2626', u);
  const belly = mixColor('#fef3c7', '#fca5a5', u);
  const spike = mixColor('#b45309', '#7f1d1d', u);
  const wob = f % 2 ? 0.3 : 0;

  // Spikes
  const n = 14;
  const len = 1.5 + level * 0.7 + (f % 2) * 0.5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (f % 2 ? 0.1 : 0);
    const x0 = c + Math.cos(a) * (r - 0.5);
    const y0 = c + Math.sin(a) * (r - 0.5);
    g.line(x0, y0, c + Math.cos(a) * (r + len), c + Math.sin(a) * (r + len), spike);
  }
  // Fins
  const flap = f % 2 ? 1 : -1;
  g.poly([[c - r + 1, c + 1], [c - r - 2, c - 1 + flap], [c - r - 2, c + 3 + flap]], spike);
  g.poly([[c + 2, c + r - 1], [c + 4, c + r + 1 + flap]], spike);
  // Body
  g.ellipse(c, c, r + wob, r - wob * 0.5, body);
  for (let y = Math.round(c + r * 0.25); y < 30; y++) for (let x = 0; x < 30; x++) if (g.get(x, y) === body) g.set(x, y, belly);
  g.highlightTop(shade(body, 0.35), Math.round(c - r + 2), Math.round(c + r - 2));
  g.set(c - 3, c - Math.round(r * 0.6), '#ffffff');
  // Speckles
  [[-3, -2], [2, -4], [4, 0], [-1, 1]].forEach(([dx, dy]) => g.over(c + dx, c + dy, shade(body, -0.2)));

  // Eyes widen with urgency
  const eyeR = 1.3 + u * 1.4;
  const ey = c - 2;
  [c - 3, c + 3].forEach((ex, i) => {
    g.ellipse(ex + 0.5, ey + 0.5, eyeR, eyeR, '#ffffff');
    const look = level >= 3 ? (f % 2 ? 1 : -1) : 0;
    g.set(ex + look * (i ? 1 : 0), ey, '#0b1020');
    if (level < 3) g.set(ex + 1, ey, '#0b1020');
  });
  // Mouth
  if (level <= 1) {
    g.ellipse(c + 0.5, c + 3.5, 1.2, 1.2, '#7f1d1d');
  } else if (level <= 3) {
    g.line(c - 2, c + 3, c + 2, c + 3, '#7f1d1d');
    g.set(c - 1, c + 4, '#7f1d1d');
    g.set(c + 1, c + 4, '#7f1d1d');
  } else {
    for (let x = -3; x <= 3; x++) g.set(c + x, c + 4 + ((x + f) % 2 === 0 ? 0 : 1), '#450a0a');
  }
  // Cheek blush & sweat
  g.over(c - 5, c + 1, '#fb7185');
  g.over(c + 5, c + 1, '#fb7185');
  if (level >= 2) {
    g.set(c + r + 1, c - r + 1 + (f % 2), '#bae6fd');
    g.set(c + r + 1, c - r + 2 + (f % 2), '#7dd3fc');
  }
  return g;
}

function drawExplosion(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, frame: number): void {
  const k = (((Math.floor(frame) % 10) + 10) % 10) / 9; // 0..1 loop
  const p = Math.max(2, Math.round(size / 30));
  const snap = (v: number) => Math.round(v / p) * p;
  ctx.save();
  // Comic starburst
  const spikes = 12;
  const outer = size * (0.38 + 0.12 * k);
  const inner = outer * 0.6;
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + k * 0.2;
    const rr = i % 2 === 0 ? outer : inner;
    const px = snap(x + Math.cos(a) * rr);
    const py = snap(y + Math.sin(a) * rr);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.lineWidth = p;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();
  // Inner hot core
  ctx.fillStyle = '#fff7ed';
  const core = snap(outer * 0.35);
  ctx.fillRect(snap(x - core), snap(y - core), core * 2, core * 2);
  // Flying bubbles & spike shards
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const d = size * (0.3 + 0.35 * k);
    const bx = snap(x + Math.cos(a) * d);
    const by = snap(y + Math.sin(a) * d);
    const br = Math.max(p, snap(size * (0.05 - 0.02 * k)));
    ctx.fillStyle = i % 3 === 0 ? '#f97316' : i % 3 === 1 ? '#e0f2fe' : '#bae6fd';
    ctx.fillRect(bx - br / 2, by - br / 2, br, br);
  }
  // POP!
  ctx.font = `900 ${Math.round(size * 0.2)}px "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * 0.03);
  ctx.strokeStyle = '#7f1d1d';
  ctx.strokeText('POP!', x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('POP!', x, y);
  ctx.restore();
}

export function drawPufferSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  frame: number,
  urgency: number,
  exploding: boolean,
): void {
  if (exploding) {
    drawExplosion(ctx, x, y, size, frame);
    return;
  }
  const u = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0));
  const level = Math.round(u * 4);
  const f = f4(frame);
  // Trembling at high urgency (tiny, never a flash)
  const tremble = level >= 3 ? (f % 2 ? 1 : -1) * Math.max(1, size * 0.015) * (level - 2) : 0;
  blitSize(ctx, cached(`puffer:${level}:${f}`, () => buildPuffer(level, f)), x + tremble, y, size);
}

// -------------------- Scene props --------------------

/** Fishing trawler. (x, y) = hull centre at the waterline, `scale` = px per sprite pixel. */
export function drawBoatSprite(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, frame: number): void {
  const f = f4(frame);
  const cv = cached(`boat:${f}`, () => {
    const g = new Grid(44, 26);
    const hull = '#7f1d1d';
    // Hull
    for (let row = 0; row < 6; row++) {
      const inset = Math.floor(row * 0.8);
      g.rect(3 + inset, 18 + row, 38 - inset - Math.floor(row * 0.4), 1, row === 1 ? '#f8fafc' : row > 3 ? '#450a0a' : hull);
    }
    g.rect(38, 15, 5, 3, hull);
    g.rect(1, 16, 3, 2, hull);
    // Deck rail
    for (let x = 6; x < 37; x += 3) g.set(x, 17, '#cbd5e1');
    g.line(5, 16, 37, 16, '#94a3b8');
    // Cabin
    g.rect(24, 9, 11, 8, '#e2e8f0');
    g.rect(24, 9, 11, 1, '#f8fafc');
    g.rect(23, 8, 13, 1, '#334155');
    [26, 29, 32].forEach((wx) => g.rect(wx, 11, 2, 2, '#38bdf8'));
    g.set(26, 11, '#e0f2fe');
    // Stack
    g.rect(29, 3, 3, 5, '#1f2937');
    g.rect(29, 4, 3, 1, '#ff4d6d');
    // Mast & rigging
    g.line(12, 1, 12, 16, '#334155');
    g.line(12, 3, 3, 15, '#64748b');
    g.line(12, 3, 23, 9, '#64748b');
    g.line(8, 9, 16, 9, '#334155');
    // Net drum & buoy
    g.rect(15, 13, 5, 3, '#a16207');
    g.set(6, 15, '#f97316');
    // Waving pink flag
    const wave = [
      ['PPPP', 'PPPPP', 'PPPP'],
      ['PPPP.', 'PPPPP', '.PPPP'],
      ['PPPP', 'PPPPP', 'PPPP'],
      ['.PPPP', 'PPPPP', 'PPPP.'],
    ][f];
    g.pattern(wave, { P: '#ff4d6d' }, 13, 1);
    g.set(14, 2, '#ffb3c1');
    return g;
  });
  if (!cv) return;
  blitScale(ctx, cv, x, y - (cv.height / 2 - 4) * scale, scale);
}

const CLOUD_SHAPES: Array<Array<[number, number, number, number]>> = [
  [[8, 8, 7, 4], [16, 6, 7, 5], [24, 8, 7, 4], [14, 9, 11, 3]],
  [[7, 7, 6, 3.5], [14, 5, 6, 4.5], [21, 7, 5, 3.5]],
  [[10, 7, 9, 4], [22, 6, 8, 5], [32, 8, 6, 3]],
];

/** Fluffy pixel cloud centred at (x, y). */
export function drawCloudSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  variant = 0,
  tint = '#f8fafc',
): void {
  const v = ((variant % CLOUD_SHAPES.length) + CLOUD_SHAPES.length) % CLOUD_SHAPES.length;
  const cv = cached(
    `cloud:${v}:${tint}`,
    () => {
      const shape = CLOUD_SHAPES[v];
      const g = new Grid(40, 14);
      shape.forEach(([cx, cy, rx, ry]) => g.ellipse(cx, cy, rx, ry, tint));
      for (let y = 9; y < 14; y++) for (let xx = 0; xx < 40; xx++) if (g.get(xx, y) === tint) g.set(xx, y, shade(tint, -0.18));
      g.highlightTop('#ffffff', 0, 39);
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale);
}

/** Flapping seagull. */
export function drawSeagullSprite(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, frame: number, flipX = false): void {
  const f = ((Math.floor(frame) % 3) + 3) % 3;
  const cv = cached(
    `gull:${f}`,
    () => {
      const g = new Grid(13, 7);
      const pal = { W: '#f8fafc', G: '#94a3b8', B: '#0f172a', O: '#f59e0b' };
      const frames = [
        ['G...........G', '.W.........W.', '..W.......W..', '...WWBWWW....', '.....WWO.....', '.............'],
        ['.............', 'GW.........WG', '..WW.....WW..', '....WBWWW....', '.....WWO.....', '.............'],
        ['.............', '.............', '...WWBWWW....', '.WW..WWO.WW..', 'G.........G..', '.............'],
      ];
      g.pattern(frames[f], pal);
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale, flipX);
}

/** Small fish silhouette (single color) with tail flick. */
export function drawFishSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  color = '#7dd3fc',
  flipX = false,
): void {
  const f = f2(frame);
  const cv = cached(
    `fish:${f}:${color}`,
    () => {
      const g = new Grid(12, 7);
      g.ellipse(7, 3.5, 4.5, 2.6, color);
      g.poly([[3, 3], [0, f ? 0 : 1], [0, f ? 5 : 6]], color);
      g.line(1, 2, 1, 5, color);
      g.set(9, 2, shade(color, -0.6));
      g.highlightTop(shade(color, 0.35), 4, 10);
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale, flipX);
}

/** Pulsing jellyfish with trailing tentacles. */
export function drawJellyfishSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  color = '#f0abfc',
): void {
  const f = f4(frame);
  const cv = cached(
    `jelly:${f}:${color}`,
    () => {
      const g = new Grid(16, 22);
      const squeeze = [0, 0.7, 1.2, 0.5][f];
      g.ellipse(8, 5, 6.5 - squeeze, 4.5 + squeeze * 0.5, withAlpha(color, 0.75));
      for (let xx = 0; xx < 16; xx++) for (let yy = 6; yy < 11; yy++) if (g.get(xx, yy)) g.set(xx, yy, withAlpha(color, 0.55));
      g.highlightTop(shade(color, 0.5), 3, 12);
      g.ellipse(8, 5, 2.2, 1.6, shade(color, 0.6));
      [4, 6, 8, 10, 12].forEach((tx, i) => {
        for (let yy = 9; yy < 22 - (i % 2) * 3; yy++) {
          const off = Math.round(Math.sin(yy * 0.6 + f * 1.4 + i * 1.3) * 1);
          g.set(tx + off, yy, withAlpha(color, yy % 3 === 0 ? 0.85 : 0.5));
        }
      });
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale);
}

/** Dark anglerfish silhouette with a glowing lure. */
export function drawAnglerSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  lureColor = '#67e8f9',
  flipX = false,
): void {
  const f = f4(frame);
  const cv = cached(
    `anglerSil:${f}:${lureColor}`,
    () => {
      const g = new Grid(22, 18);
      const body = '#0b1220';
      g.ellipse(11, 11, 7, 6, body);
      g.poly([[4, 11], [0, 7], [0, 15], [4, 11]], body);
      g.rect(1, 9, 2, 5, body);
      g.rect(13, 12, 6, 2, '#020617');
      [14, 16, 18].forEach((tx) => g.set(tx, 12, '#94a3b8'));
      g.set(14, 8, '#e2e8f0');
      const bob = [0, -1, 0, 1][f];
      g.poly([[11, 5], [13, 2], [17, 1], [19, 2 + bob]], '#1e293b');
      g.ellipse(19.5, 3 + bob, 1.4, 1.4, lureColor);
      g.set(19, 2 + bob, '#ffffff');
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale, flipX);
}

/** Bouncing pink convertible. Buddy seat is at roughly (x - 2*scale, y - 9*scale). */
export function drawConvertibleSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  color = '#ff4d6d',
): void {
  const f = f4(frame);
  const cv = cached(`car:${f}:${color}`, () => {
    const g = new Grid(44, 18);
    const dark = shade(color, -0.35);
    const lite = shade(color, 0.35);
    // Body
    g.rect(2, 7, 40, 5, color);
    g.rect(6, 5, 12, 2, color);
    g.rect(28, 5, 12, 2, color);
    g.rect(1, 9, 1, 3, dark);
    g.rect(2, 7, 40, 1, lite);
    g.rect(2, 11, 40, 1, dark);
    // Chrome trim & bumpers
    g.rect(0, 11, 4, 2, '#e2e8f0');
    g.rect(40, 11, 4, 2, '#e2e8f0');
    g.line(6, 9, 38, 9, '#fecdd3');
    // Windshield
    g.line(26, 1, 24, 5, '#bae6fd');
    g.line(27, 1, 25, 5, '#7dd3fc');
    // Seat
    g.rect(14, 3, 3, 4, '#7f1d1d');
    // Headlight & tail light
    g.rect(41, 8, 2, 2, '#fef08a');
    g.rect(1, 8, 2, 1, '#ef4444');
    // Wheels with spinning spokes
    [10, 34].forEach((wx) => {
      g.ellipse(wx, 13, 3.6, 3.6, '#0f172a');
      g.ellipse(wx, 13, 1.9, 1.9, '#cbd5e1');
      const a = (f * Math.PI) / 4;
      g.set(wx - 0.5 + Math.cos(a) * 1.4, 12.5 + Math.sin(a) * 1.4, '#475569');
      g.set(wx - 0.5 - Math.cos(a) * 1.4, 12.5 - Math.sin(a) * 1.4, '#475569');
      g.set(wx - 0.5, 12.5, '#f8fafc');
    });
    return g;
  });
  blitScale(ctx, cv, x, y, scale);
}

/** Striped hot-air balloon. (x, y) is envelope centre. Basket top is at y + 15*scale. */
export function drawBalloonSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  colorA = '#ff4d6d',
  colorB = '#fbbf24',
): void {
  const f = f4(frame);
  const cv = cached(`balloon:${f}:${colorA}:${colorB}`, () => {
    const g = new Grid(26, 40);
    // Envelope
    for (let y = 0; y < 24; y++) {
      const t = y / 23;
      const half = y < 14 ? Math.sqrt(1 - Math.pow((y - 12) / 12.5, 2)) * 12 : 12 * (1 - (t - 0.58) * 1.6);
      for (let xx = Math.round(13 - half); xx < Math.round(13 + half); xx++) {
        const band = Math.floor(((xx - 13) / Math.max(1, half)) * 3 + 3);
        let col = band % 2 === 0 ? colorA : colorB;
        if (xx < 13 - half * 0.6) col = shade(col, -0.2);
        if (xx > 13 + half * 0.55) col = shade(col, -0.3);
        g.set(xx, y, col);
      }
    }
    g.highlightTop('#ffffff', 8, 13);
    g.set(9, 4, '#ffffff');
    g.set(8, 5, '#ffffff');
    // Skirt
    g.rect(10, 24, 6, 2, shade(colorA, -0.3));
    // Ropes
    g.line(10, 26, 9, 32, '#78350f');
    g.line(15, 26, 16, 32, '#78350f');
    // Burner flame
    const flame = f === 1 || f === 3;
    g.set(12, 27, flame ? '#fde047' : '#f97316');
    g.set(13, 27, flame ? '#f97316' : '#fde047');
    if (flame) g.set(12, 26, '#fef9c3');
    // Basket
    g.rect(8, 32, 10, 6, '#a16207');
    g.rect(8, 32, 10, 1, '#ca8a04');
    for (let xx = 9; xx < 18; xx += 2) g.line(xx, 33, xx, 37, '#854d0e');
    g.line(8, 35, 17, 35, '#854d0e');
    return g;
  });
  blitScale(ctx, cv, x, y + 8 * scale, scale);
}

/** Brass compass rose; `angle` rotates the rose in radians. */
export function drawCompassSprite(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number): void {
  const r = size / 2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // Outer brass ring
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  // Ticks
  ctx.rotate(angle);
  for (let i = 0; i < 32; i++) {
    ctx.save();
    ctx.rotate((i / 32) * Math.PI * 2);
    ctx.fillStyle = i % 8 === 0 ? '#fde68a' : '#a16207';
    const len = i % 8 === 0 ? r * 0.14 : r * 0.07;
    ctx.fillRect(-1, -r * 0.78, 2, len);
    ctx.restore();
  }
  // Rose star
  const star = (len: number, wid: number, colA: string, colB: string, rot: number) => {
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate(rot + (k * Math.PI) / 2);
      ctx.fillStyle = colA;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(wid, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colB;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(-wid, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };
  star(r * 0.48, r * 0.1, '#92400e', '#b45309', Math.PI / 4);
  star(r * 0.7, r * 0.14, '#fbbf24', '#f59e0b', 0);
  // N marker
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.7);
  ctx.lineTo(r * 0.08, -r * 0.5);
  ctx.lineTo(-r * 0.08, -r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(-angle);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

/** Broken ocean-liner wreck silhouette (two halves). (x, y) = centre. */
export function drawTitanicSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color = '#0c1526',
): void {
  const cv = cached(
    `titanic:${color}`,
    () => {
      const g = new Grid(96, 26);
      const hi = shade(color, 0.25);
      // Bow section (tilted, resting)
      for (let xx = 2; xx < 50; xx++) {
        const top = 12 + Math.round((50 - xx) * 0.04);
        const bottom = 22 - (xx < 8 ? Math.round((8 - xx) * 0.8) : 0);
        for (let yy = top; yy <= bottom; yy++) g.set(xx, yy, color);
        if (xx % 3 === 0 && xx > 6) g.set(xx, top + 3, hi);
      }
      g.rect(14, 9, 28, 3, color);
      // Funnels (some collapsed)
      [[18, 3], [27, 4]].forEach(([fx, fh]) => g.rect(fx, 9 - fh - 1, 4, fh + 1, color));
      g.line(4, 12, 1, 8, color);
      // Debris gap
      [52, 55, 58].forEach((dx, i) => g.rect(dx, 19 + (i % 2) * 2, 2, 2, color));
      // Stern section (collapsed)
      for (let xx = 62; xx < 94; xx++) {
        const top = 14 + Math.round(Math.abs(xx - 76) * 0.15);
        for (let yy = top; yy <= 23; yy++) g.set(xx, yy, color);
      }
      g.rect(70, 10, 4, 5, color);
      g.line(66, 14, 72, 6, color);
      g.rect(88, 11, 3, 4, color);
      // Portholes glints
      for (let xx = 10; xx < 46; xx += 4) g.set(xx, 17, hi);
      for (let xx = 66; xx < 92; xx += 4) g.set(xx, 19, hi);
      return g;
    },
    null,
  );
  blitScale(ctx, cv, x, y, scale);
}
