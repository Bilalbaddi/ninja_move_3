/**
 * tea-paint.ts — the Tea Garden's scenery, painted once onto canvases, fitted
 * to the player the camera check measured.
 *
 * Why paint and not draw shapes: a tea slope is thousands of small rounded
 * bushes in combed rows, and a bush is thousands of small glossy leaves. On a
 * canvas those can be laid down like brush strokes, once, and then cost
 * nothing while the round runs. The shapes are all in screen pixels from
 * `gardenGeo`, which the moving overlay (flags, train, plucker) reads too, so
 * everything lines up.
 *
 * The layers, back to front:
 *   sky     the morning sky, the sun, soft clouds; it ends above the head
 *   peaks   Kanchenjunga, shown only after a clean level
 *   land    the far blue ranges, valley mist, two near hills combed into
 *           terraces of tea, silver oaks, the estate bungalow, the toy train's
 *           road, the prayer-flag pole. A soft "bell" round the player is
 *           wiped clear: narrow at the head, wide at the waist where the arm
 *           reaches for the leaves, so the hand is never painted over.
 *   rows    the bushes either side of the path the player stands in, their
 *           flat plucking tables at waist height, and ferns in the corners.
 *
 * Every random choice is seeded, so a layout always paints the same garden.
 */
import type { ScreenRig } from './tea-rig';

export type Pt = { x: number; y: number };

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function rand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export interface GardenGeo {
  W: number;
  H: number;
  /** Detail scale: 1 on a 400-pixel short side. */
  k: number;
  cx: number;
  headTop: number;
  shoulderY: number;
  hipY: number;
  bushTopY: number;
  ankleY: number;
  arm: number;
  tr: number;
  /** Where the far ranges stand, and their tops. */
  horizonY: number;
  farTop: number;
  /** The sky is fully painted down to here and gone by `skyEnd` (above the head). */
  skyFade: number;
  skyEnd: number;
  peak: { x: number; y: number; spread: number; baseY: number };
  /** The near hills' crests, left (nearer) and right. */
  hillL: Pt[];
  hillR: Pt[];
  oak: { x: number; top: number; crown: number };
  pole: { x: number; top: number; bottom: number };
  flagsA: Pt;
  flagsB: Pt;
  flagSag: number;
  road: { x0: number; y0: number; x1: number; y1: number };
  bungalow: Pt & { s: number };
  gompa: Pt & { s: number };
  plucker: Pt & { s: number };
  /**
   * The bell round the player where the land thins to a ghost in the mist
   * (wide at the waist, where the hand reaches out to the leaves), the core
   * round the body wiped fully clear, and how softly.
   */
  clear: Pt[];
  core: Pt[];
  feather: number;
}

/** The garden's layout for a measured player on this screen. Pure. */
export function gardenGeo(rig: ScreenRig): GardenGeo {
  const { W, H, cx, arm, tr } = rig;
  const k = Math.max(0.5, Math.min(W, H) / 400);
  const headTop = rig.noseY - tr * 0.45;
  const horizonY = clamp(headTop - H * 0.04, H * 0.09, H * 0.42);
  const farTop = horizonY - H * 0.085;
  const skyEnd = Math.max(horizonY + H * 0.01, headTop - H * 0.004);
  const skyFade = Math.min(skyEnd - H * 0.02, horizonY);
  const spread = clamp(W * 0.42, 150 * k, 420 * k);
  const peak = { x: cx - W * 0.03, y: Math.max(H * 0.05, horizonY - H * 0.19), spread, baseY: horizonY + H * 0.005 };
  // Two near hills, combed with tea: the left one nearer, falling toward the valley behind the player.
  const v = (fx: number) => cx + (fx - 0.5) * W;
  const hillR: Pt[] = [
    { x: W + 30, y: horizonY + H * 0.004 },
    { x: v(0.86), y: horizonY - H * 0.022 },
    { x: v(0.7), y: horizonY + H * 0.02 },
    { x: v(0.55), y: horizonY + H * 0.08 },
    { x: v(0.4), y: horizonY + H * 0.13 },
    { x: -30, y: horizonY + H * 0.2 },
  ];
  const hillL: Pt[] = [
    { x: -30, y: horizonY - H * 0.012 },
    { x: v(0.13), y: horizonY - H * 0.03 },
    { x: v(0.3), y: horizonY + H * 0.012 },
    { x: v(0.46), y: horizonY + H * 0.07 },
    { x: v(0.62), y: horizonY + H * 0.14 },
    { x: W + 30, y: horizonY + H * 0.22 },
  ];
  const short = Math.min(W, H);
  const oak = { x: Math.max(W * 0.05, Math.min(W * 0.09, cx - arm * 1.9)), top: horizonY - H * 0.13, crown: short * 0.11 };
  const pole = { x: W - Math.max(14 * k, W * 0.055), top: horizonY - H * 0.035, bottom: rig.bushTopY + tr * 0.1 };
  const flagsA = { x: oak.x + oak.crown * 0.5, y: horizonY - H * 0.06 };
  const flagsB = { x: pole.x, y: pole.top + H * 0.008 };
  const road = { x0: v(0.6), y0: horizonY + H * 0.05, x1: W + 30, y1: horizonY + H * 0.012 };
  const bungalow = { x: v(0.2), y: horizonY + H * 0.03, s: 0.85 * k };
  const gompa = { x: v(0.8), y: farTop + H * 0.03, s: 0.62 * k };
  const pluckerX = clamp(cx + arm * 1.0 + W * 0.07, cx + arm * 0.9, W - 18 * k);
  const plucker = { x: pluckerX, y: rig.shoulderY - tr * 0.05, s: (tr * 0.55) / 64 };
  // The bell: narrow round the head, wide at the waist where the hand reaches out, then the path to the bottom.
  const a = arm;
  const t = tr;
  const half: [number, number][] = [
    [headTop - t * 0.3, a * 0.55],
    [rig.shoulderY - t * 0.1, a * 0.8],
    [rig.shoulderY + t * 0.4, a * 1.22],
    [rig.hipY - t * 0.15, a * 1.42],
    [rig.bushTopY + t * 0.25, a * 1.45],
    [rig.bushTopY + t * 0.6, a * 1.0],
    [rig.ankleY, a * 1.0],
    [H + 20, a * 1.7],
  ];
  const ring = (hs: [number, number][]): Pt[] => [
    ...hs.map(([y, h]) => ({ x: cx + h, y })),
    ...hs.slice().reverse().map(([y, h]) => ({ x: cx - h, y })),
  ];
  const clear = ring(half);
  const core = ring([
    [headTop - t * 0.3, a * 0.5],
    [rig.shoulderY - t * 0.1, a * 0.7],
    [rig.shoulderY + t * 0.4, a * 0.82],
    [rig.hipY, a * 0.78],
    [rig.bushTopY + t * 0.25, a * 0.85],
    [rig.ankleY, a * 1.0],
    [H + 20, a * 1.7],
  ]);
  return {
    W, H, k, cx, headTop, shoulderY: rig.shoulderY, hipY: rig.hipY, bushTopY: rig.bushTopY, ankleY: rig.ankleY, arm, tr,
    horizonY, farTop, skyFade, skyEnd, peak, hillL, hillR, oak, pole, flagsA, flagsB, flagSag: H * 0.05, road, bungalow, gompa, plucker,
    clear, core, feather: Math.max(10, tr * 0.2),
  };
}

/** The crest's height at x, along a polyline. */
export function crestAt(pts: readonly Pt[], x: number): number {
  const sorted = pts[0].x <= pts[pts.length - 1].x ? pts : [...pts].reverse();
  if (x <= sorted[0].x) return sorted[0].y;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (x >= sorted[i].x && x <= sorted[i + 1].x) {
      const u = (x - sorted[i].x) / Math.max(1e-6, sorted[i + 1].x - sorted[i].x);
      const e = u * u * (3 - 2 * u);
      return sorted[i].y + (sorted[i + 1].y - sorted[i].y) * e;
    }
  }
  return sorted[sorted.length - 1].y;
}

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------

export interface Paper {
  ctx: CanvasRenderingContext2D;
  /** Device pixels per CSS pixel (shadows ignore the transform, so they need it). */
  dpr: number;
}

/** Size a canvas to the screen and give back a context drawing in CSS pixels. */
export function preparePaper(canvas: HTMLCanvasElement, W: number, H: number): Paper | null {
  const dpr = Math.max(1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
  const cw = Math.max(1, Math.round(W * dpr));
  const ch = Math.max(1, Math.round(H * dpr));
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, dpr };
}

export function smoothPoly(ctx: CanvasRenderingContext2D, pts: readonly Pt[], close: boolean, move = true): void {
  const n = pts.length;
  if (n < 2) return;
  if (move) ctx.moveTo(pts[0].x, pts[0].y);
  else ctx.lineTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n - (close ? 0 : 1); i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const q0 = !close && i === 0 ? p1 : p0;
    const q3 = !close && i + 2 >= n ? p2 : p3;
    ctx.bezierCurveTo(p1.x + (p2.x - q0.x) / 6, p1.y + (p2.y - q0.y) / 6, p2.x - (q3.x - p1.x) / 6, p2.y - (q3.y - p1.y) / 6, p2.x, p2.y);
  }
  if (close) ctx.closePath();
}

/** Wipe a soft-edged region out of the canvas (a blurred shadow: works in every browser). */
export function eraseSoft(p: Paper, pts: readonly Pt[], feather: number, strength = 1): void {
  const { ctx, dpr } = p;
  const OFF = 20000;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.shadowColor = `rgba(0, 0, 0, ${clamp(strength, 0, 1)})`;
  ctx.shadowBlur = feather * dpr;
  ctx.shadowOffsetX = OFF * dpr;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  smoothPoly(ctx, pts.map(q => ({ x: q.x - OFF, y: q.y })), true);
  ctx.fill();
  ctx.restore();
}

let noiseTile: HTMLCanvasElement | null = null;

/** A fine paper grain over the painting, so it reads as one surface. */
export function grain(p: Paper, W: number, H: number, alpha: number): void {
  try {
    if (!noiseTile) {
      noiseTile = document.createElement('canvas');
      noiseTile.width = 128;
      noiseTile.height = 128;
      const nctx = noiseTile.getContext('2d');
      if (!nctx) return;
      const img = nctx.createImageData(128, 128);
      const r = rand(4242);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(r() * 256);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      nctx.putImageData(img, 0, 0);
    }
    const pat = p.ctx.createPattern(noiseTile, 'repeat');
    if (!pat) return;
    p.ctx.save();
    // Only over what is painted: the clear bell and the path stay untouched.
    p.ctx.globalCompositeOperation = 'source-atop';
    p.ctx.globalAlpha = alpha;
    p.ctx.fillStyle = pat;
    p.ctx.fillRect(0, 0, W, H);
    p.ctx.restore();
  } catch {
    // Grain is decoration only.
  }
}

// ---------------------------------------------------------------------------
// Sprites: a tea bush seen from afar, in a few tones
// ---------------------------------------------------------------------------

interface Tone { hi: string; mid: string; lo: string; fleck: string }

const CLUMP_TONES: Tone[] = [
  { hi: '#9CCB62', mid: '#3F8A46', lo: '#1B4A30', fleck: '#C9E788' },
  { hi: '#86BC5A', mid: '#357C40', lo: '#163F2A', fleck: '#B5DC78' },
  { hi: '#77AE58', mid: '#2C6C3D', lo: '#123726', fleck: '#A4D06C' },
  { hi: '#A9C9A0', mid: '#6E9C82', lo: '#46705E', fleck: '#C9DEC0' },
];

const clumpCache = new Map<number, HTMLCanvasElement>();

/** A round-topped tea bush, 96 x 60, lit from the upper left, flecked with new leaves. */
export function clumpSprite(tone: number): HTMLCanvasElement | null {
  const hit = clumpCache.get(tone);
  if (hit) return hit;
  try {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 60;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const t = CLUMP_TONES[tone] ?? CLUMP_TONES[0];
    const g = ctx.createRadialGradient(38, 18, 4, 48, 34, 52);
    g.addColorStop(0, t.hi);
    g.addColorStop(0.45, t.mid);
    g.addColorStop(1, t.lo);
    ctx.fillStyle = g;
    ctx.beginPath();
    // A lumpy dome: several overlapping lobes.
    const lobes = [[26, 34, 22, 20], [48, 26, 26, 22], [70, 34, 22, 20], [48, 40, 40, 18]];
    for (const [x, y, rx, ry] of lobes) {
      ctx.moveTo(x + rx, y);
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    const r = rand(77 + tone * 13);
    for (let i = 0; i < 70; i++) {
      const x = 10 + r() * 76;
      const y = 10 + r() * 40;
      const dx = (x - 48) / 40;
      const dy = (y - 34) / 24;
      if (dx * dx + dy * dy > 1) continue;
      ctx.fillStyle = y < 28 && r() < 0.6 ? t.fleck : r() < 0.5 ? t.lo : t.mid;
      ctx.globalAlpha = 0.55 + r() * 0.4;
      ctx.beginPath();
      ctx.ellipse(x, y, 2.6 + r() * 2.2, 1.2 + r() * 0.8, (r() - 0.5) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    clumpCache.set(tone, c);
    return c;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The sky
// ---------------------------------------------------------------------------

export function paintSky(p: Paper, g: GardenGeo): void {
  const { ctx } = p;
  const { W, horizonY, skyFade, skyEnd, k } = g;
  const sky = ctx.createLinearGradient(0, 0, 0, skyEnd);
  sky.addColorStop(0, '#86B3D4');
  sky.addColorStop(0.45, '#C3DAE2');
  sky.addColorStop(0.82, '#F2E5C6');
  sky.addColorStop(1, '#FAF0DA');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, skyEnd);
  // The morning sun behind the right-hand ridge.
  const sx = W * 0.8;
  const sy = horizonY - (horizonY * 0.55);
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, horizonY) * 0.55);
  sun.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
  sun.addColorStop(0.12, 'rgba(255, 236, 180, 0.6)');
  sun.addColorStop(0.5, 'rgba(255, 224, 160, 0.18)');
  sun.addColorStop(1, 'rgba(255, 224, 160, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, skyEnd);
  // Soft cumulus.
  const r = rand(31);
  const n = Math.max(3, Math.round(W / (130 * k)));
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.3 + r() * 0.5) * (W / n);
    const cy = horizonY * (0.25 + r() * 0.45);
    const s = (26 + r() * 30) * k;
    for (let j = 0; j < 7; j++) {
      const x = cx + (r() - 0.5) * s * 2.4;
      const y = cy + (r() - 0.6) * s * 0.6;
      const rr = s * (0.5 + r() * 0.6);
      const cg = ctx.createRadialGradient(x, y - rr * 0.2, 0, x, y, rr);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      cg.addColorStop(0.6, 'rgba(244, 247, 250, 0.45)');
      cg.addColorStop(1, 'rgba(236, 242, 248, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The sky ends above the head: fade its foot away.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(0, skyFade, 0, skyEnd);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, skyFade, W, skyEnd - skyFade + 2);
  ctx.restore();
  grain(p, W, skyEnd, 0.035);
}

// ---------------------------------------------------------------------------
// Kanchenjunga
// ---------------------------------------------------------------------------

export function paintPeaks(p: Paper, g: GardenGeo): void {
  const { ctx } = p;
  const { peak, k } = g;
  const s = peak.spread;
  const h = Math.max(20, peak.baseY - peak.y);
  const P = (fx: number, fy: number): Pt => ({ x: peak.x + fx * s, y: peak.baseY - fy * h });
  const r = rand(808);
  // The massif's summits (fx, height): Kabru away to the left, Kanchenjunga's main summit and its shoulders.
  const tops: [number, number][] = [[-1.25, 0], [-0.92, 0.36], [-0.7, 0.44], [-0.5, 0.62], [-0.24, 0.86], [0, 1], [0.2, 0.9], [0.4, 0.72], [0.66, 0.5], [0.95, 0.3], [1.3, 0]];
  // A ragged ridge between the summits: every rock step drawn, so it never reads as a triangle.
  const ridge: Pt[] = [];
  for (let i = 0; i < tops.length - 1; i++) {
    const [ax, ay] = tops[i];
    const [bx, by] = tops[i + 1];
    const steps = 7;
    for (let j = 0; j < steps; j++) {
      const u = j / steps;
      const dip = Math.sin(u * Math.PI) * 0.16 * Math.min(ay, by) + (r() - 0.5) * 0.035;
      ridge.push(P(ax + (bx - ax) * u, Math.max(0, ay + (by - ay) * u - dip)));
    }
  }
  ridge.push(P(1.3, 0));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ridge[0].x, ridge[0].y);
  for (const q of ridge.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  const snow = ctx.createLinearGradient(0, peak.y, 0, peak.baseY);
  snow.addColorStop(0, '#FFF4EC');
  snow.addColorStop(0.55, '#F1F2F2');
  snow.addColorStop(1, '#CFDAE6');
  ctx.fillStyle = snow;
  ctx.fill();
  ctx.clip();
  // Each summit's shadowed face falls to its right in cool blue, cut by snow gullies.
  for (const [fx, fy] of tops.slice(1, -1)) {
    const top = P(fx, fy);
    const g2 = ctx.createLinearGradient(top.x, top.y, top.x + s * 0.3, top.y + h * 0.6);
    g2.addColorStop(0, 'rgba(126, 150, 186, 0.62)');
    g2.addColorStop(1, 'rgba(160, 180, 206, 0.15)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + s * (0.22 + r() * 0.1), peak.baseY);
    ctx.lineTo(top.x + s * (0.02 + r() * 0.04), peak.baseY);
    ctx.quadraticCurveTo(top.x + s * 0.05, top.y + h * fy * 0.5, top.x, top.y);
    ctx.fill();
  }
  // Snow gullies and rock bands down the faces.
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const fx = -1.1 + r() * 2.3;
    const a = P(fx, 0.05 + r() * 0.8);
    const len = h * (0.06 + r() * 0.16);
    ctx.strokeStyle = r() < 0.55 ? 'rgba(255, 255, 255, 0.75)' : 'rgba(96, 108, 128, 0.4)';
    ctx.lineWidth = Math.max(0.6, k * (0.6 + r() * 1.2));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(a.x + (r() - 0.5) * s * 0.03, a.y + len * 0.5, a.x + (r() - 0.5) * s * 0.05, a.y + len);
    ctx.stroke();
  }
  // The first light: pink and gold on the tops.
  const glow = ctx.createLinearGradient(0, peak.y, 0, peak.baseY);
  glow.addColorStop(0, 'rgba(255, 180, 140, 0.7)');
  glow.addColorStop(0.3, 'rgba(255, 212, 160, 0.38)');
  glow.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(peak.x - s * 1.4, peak.y, s * 2.8, h);
  ctx.restore();
  // A thin rim of light along the ridge.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 236, 214, 0.8)';
  ctx.lineWidth = Math.max(0.8, k * 0.9);
  ctx.beginPath();
  ctx.moveTo(ridge[0].x, ridge[0].y);
  for (const q of ridge.slice(1, -1)) ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.restore();
  // Haze at the foot.
  const foot = ctx.createLinearGradient(0, peak.baseY - h * 0.4, 0, peak.baseY);
  foot.addColorStop(0, 'rgba(236, 240, 242, 0)');
  foot.addColorStop(1, 'rgba(236, 240, 242, 0.95)');
  ctx.fillStyle = foot;
  ctx.fillRect(peak.x - s * 1.4, peak.baseY - h * 0.4, s * 2.8, h * 0.4 + 2);
}

// ---------------------------------------------------------------------------
// The land
// ---------------------------------------------------------------------------

export function farRange(ctx: CanvasRenderingContext2D, W: number, base: number, top: number, seed: number, color0: string, color1: string, k: number): void {
  const r = rand(seed);
  ctx.beginPath();
  ctx.moveTo(-20, base);
  const n = Math.max(10, Math.round(W / (14 * k)));
  let y = top + (base - top) * 0.5;
  for (let i = 0; i <= n; i++) {
    const x = -20 + ((W + 40) * i) / n;
    y = clamp(y + (r() - 0.5) * (base - top) * 0.45, top, base - (base - top) * 0.1);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, base);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, base);
  g.addColorStop(0, color0);
  g.addColorStop(1, color1);
  ctx.fillStyle = g;
  ctx.fill();
}

export function hillPath(ctx: CanvasRenderingContext2D, crest: readonly Pt[], H: number): void {
  ctx.beginPath();
  const pts = crest[0].x <= crest[crest.length - 1].x ? crest : [...crest].reverse();
  ctx.moveTo(pts[0].x, H + 40);
  // Continue the same outline along the crest (a fresh subpath here would cut a wedge out of the hill).
  smoothPoly(ctx, pts, false, false);
  ctx.lineTo(pts[pts.length - 1].x, H + 40);
  ctx.closePath();
}

/**
 * Terraces of tea combed across a hill: rows of round bushes following the
 * hill's contour, a dark gap of shade under each row, the rows closer and
 * hazier toward the crest and bigger toward the viewer.
 */
export function terraces(ctx: CanvasRenderingContext2D, g: GardenGeo, crest: readonly Pt[], seed: number, nearTone: number, farHaze: number): void {
  const r = rand(seed);
  const { W, H, k } = g;
  const xs = crest.map(p => p.x);
  const x0 = Math.min(...xs) - 20;
  const x1 = Math.max(...xs) + 20;
  const depth = H + 30 - Math.min(...crest.map(p => p.y));
  let off = 3 * k;
  let row = 0;
  while (off < depth && row < 90) {
    const u = off / depth;
    const ch = (4 + 30 * Math.pow(u, 1.15)) * k;
    const cw = ch * 1.55;
    const tone = u < 0.12 ? 3 : u < 0.4 ? (row % 2 ? 1 : 2) : nearTone;
    const sprite = clumpSprite(tone);
    const wav = r() * Math.PI * 2;
    const yAt = (x: number) => crestAt(crest, x) + off + Math.sin(x / (90 * k) + wav) * ch * 0.25;
    // The shade under the row.
    ctx.strokeStyle = u < 0.15 ? 'rgba(40, 80, 64, 0.35)' : 'rgba(8, 30, 18, 0.55)';
    ctx.lineWidth = Math.max(1, ch * 0.32);
    ctx.beginPath();
    for (let x = x0; x <= x1; x += cw * 0.8) {
      const y = yAt(x) + ch * 0.42;
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // The bushes.
    if (sprite) {
      for (let x = x0 + r() * cw * 0.5; x <= x1; x += cw * (0.78 + r() * 0.12)) {
        const w = cw * (0.9 + r() * 0.25);
        const h = ch * (0.92 + r() * 0.2);
        ctx.drawImage(sprite, x - w / 2, yAt(x) - h * 0.55, w, h);
      }
    }
    row++;
    off += ch * (0.92 + 0.08 * u);
  }
  // Haze toward the crest (distance), deepening shade toward the viewer.
  ctx.save();
  const top = Math.min(...crest.map(p => p.y));
  const hz = ctx.createLinearGradient(0, top, 0, H);
  hz.addColorStop(0, `rgba(222, 232, 228, ${farHaze})`);
  hz.addColorStop(0.18, `rgba(222, 232, 228, ${farHaze * 0.3})`);
  hz.addColorStop(0.45, 'rgba(222, 232, 228, 0)');
  hz.addColorStop(1, 'rgba(6, 24, 14, 0.35)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, top, W, H - top);
  ctx.restore();
}

/** A silver oak: a slender pale trunk and a crown of fine, feathery leaves. */
export function silverOak(ctx: CanvasRenderingContext2D, x: number, baseY: number, topY: number, crown: number, seed: number, haze: number): void {
  const r = rand(seed);
  const h = baseY - topY;
  ctx.save();
  ctx.lineCap = 'round';
  // The trunk, leaning a little, paler toward the top.
  const tg = ctx.createLinearGradient(x - crown * 0.1, 0, x + crown * 0.1, 0);
  tg.addColorStop(0, haze > 0.3 ? '#7E8A86' : '#5B4E44');
  tg.addColorStop(0.5, haze > 0.3 ? '#A0ACA6' : '#8C7E70');
  tg.addColorStop(1, haze > 0.3 ? '#6E7A76' : '#4A3E36');
  ctx.strokeStyle = tg;
  ctx.lineWidth = Math.max(1.2, crown * 0.11);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x + crown * 0.15, baseY - h * 0.4, x - crown * 0.12, baseY - h * 0.7, x + crown * 0.05, topY);
  ctx.stroke();
  // Branches.
  ctx.lineWidth = Math.max(0.8, crown * 0.04);
  for (let i = 0; i < 6; i++) {
    const y = topY + h * (0.08 + i * 0.07);
    const side = i % 2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + side * crown * 0.4, y - crown * 0.1, x + side * crown * (0.6 + r() * 0.3), y - crown * (0.2 + r() * 0.2));
    ctx.stroke();
  }
  // Feathery foliage in loose tiers.
  const cols = haze > 0.3 ? ['#9EB4A6', '#7F9C8C', '#B7C8BC'] : ['#4F7752', '#355A3C', '#7FA478', '#A7C49C'];
  // Feathery foliage in loose clusters along the upper trunk, each a spray of fine fronds.
  const clusters = Math.round(14 + crown * 0.25);
  for (let c = 0; c < clusters; c++) {
    const ty = topY + Math.pow(r(), 1.2) * h * 0.5;
    const spread = crown * (0.25 + 0.75 * (1 - (ty - topY) / (h * 0.55)) * 0.7);
    const ccx = x + (r() - 0.5) * 2 * spread;
    const ccy = ty;
    const cr = crown * (0.18 + r() * 0.16);
    const n = 26 + Math.round(r() * 20);
    for (let i = 0; i < n; i++) {
      const ang = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * cr;
      const lx = ccx + Math.cos(ang) * d * 1.4;
      const ly = ccy + Math.sin(ang) * d * 0.7;
      ctx.fillStyle = cols[Math.floor(r() * cols.length)];
      ctx.globalAlpha = 0.72 + r() * 0.28;
      ctx.beginPath();
      ctx.ellipse(lx, ly, crown * (0.06 + r() * 0.07), Math.max(0.6, crown * 0.018), ang * 0.3 + (r() - 0.5) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function bungalow(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(20, 50, 34, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 32, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const wall = ctx.createLinearGradient(-24, 0, 24, 0);
  wall.addColorStop(0, '#FBF8F0');
  wall.addColorStop(1, '#D9D1C2');
  ctx.fillStyle = wall;
  ctx.fillRect(-24, -14, 48, 15);
  // Red corrugated tin roof.
  ctx.fillStyle = '#B03A2C';
  ctx.beginPath();
  ctx.moveTo(-28, -13);
  ctx.lineTo(-18, -25);
  ctx.lineTo(18, -25);
  ctx.lineTo(28, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 20, 14, 0.45)';
  ctx.lineWidth = 0.7;
  for (let i = -26; i <= 26; i += 2.6) {
    ctx.beginPath();
    ctx.moveTo(i, -13);
    ctx.lineTo(i * 0.68, -25);
    ctx.stroke();
  }
  ctx.fillStyle = '#8C7E70';
  ctx.fillRect(10, -31, 4, 8);
  ctx.fillStyle = '#2E3B3A';
  for (const wx of [-18, -10, 4, 12]) ctx.fillRect(wx, -10, 4.6, 5.4);
  ctx.fillStyle = '#5A3B26';
  ctx.fillRect(-3, -9, 5, 10);
  // A verandah rail.
  ctx.strokeStyle = '#E8E0D0';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.lineTo(24, -4);
  ctx.stroke();
  ctx.restore();
}

export function gompa(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#ECE6DA';
  ctx.fillRect(-9, -7, 18, 7);
  ctx.fillStyle = '#9C3B2A';
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.lineTo(0, -13);
  ctx.lineTo(11, -7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D9A83A';
  ctx.fillRect(-0.5, -17, 1, 4);
  ctx.beginPath();
  ctx.arc(0, -17.6, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintLand(p: Paper, g: GardenGeo): void {
  const { ctx } = p;
  const { W, H, k, horizonY, farTop } = g;
  // The far ranges of Sikkim and Nepal, hazed blue by distance.
  farRange(ctx, W, horizonY + H * 0.02, farTop, 11, '#9DB4C4', '#C6D5DC', k);
  farRange(ctx, W, horizonY + H * 0.03, farTop + H * 0.03, 23, '#7F9DAE', '#A9BEC6', k);
  gompa(ctx, g.gompa.x, g.gompa.y, g.gompa.s);
  farRange(ctx, W, horizonY + H * 0.05, farTop + H * 0.055, 37, '#628A8C', '#8FAEA8', k);
  // Mist lying in the valley below the ranges.
  const vm = ctx.createLinearGradient(0, horizonY - H * 0.01, 0, horizonY + H * 0.05);
  vm.addColorStop(0, 'rgba(246, 248, 244, 0)');
  vm.addColorStop(0.5, 'rgba(246, 248, 244, 0.85)');
  vm.addColorStop(1, 'rgba(246, 248, 244, 0)');
  ctx.fillStyle = vm;
  ctx.fillRect(0, horizonY - H * 0.01, W, H * 0.06);

  // The right hill (farther), then the left (nearer), each combed with tea.
  for (const [crest, seed, nearTone, haze] of [[g.hillR, 51, 1, 0.55], [g.hillL, 73, 0, 0.45]] as const) {
    ctx.save();
    hillPath(ctx, crest, H);
    const base = ctx.createLinearGradient(0, Math.min(...crest.map(q => q.y)), 0, H);
    base.addColorStop(0, '#5E8E66');
    base.addColorStop(0.4, '#245A38');
    base.addColorStop(1, '#0E2E1C');
    ctx.fillStyle = base;
    ctx.fill();
    ctx.clip();
    terraces(ctx, g, crest, seed, nearTone, haze);
    ctx.restore();
    // A soft light along the crest.
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 236, 190, 0.35)';
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    const pts = crest[0].x <= crest[crest.length - 1].x ? crest : [...crest].reverse();
    smoothPoly(ctx, pts, false);
    ctx.stroke();
    ctx.restore();
    if (crest === g.hillR) {
      // Silver oaks dotted over the far hill for shade, and the toy train's road cut along it.
      const r = rand(301);
      for (let i = 0; i < Math.max(4, Math.round(W / (70 * k))); i++) {
        const x = r() * W;
        const top = crestAt(g.hillR, x);
        if (top > H * 0.95) continue;
        const y = top + (8 + r() * 50) * k;
        const hh = (18 + r() * 14) * k;
        silverOak(ctx, x, y, y - hh, hh * 0.28, 400 + i, 0.5);
      }
      ctx.save();
      ctx.strokeStyle = '#B9A27E';
      ctx.lineWidth = 2.6 * k;
      ctx.beginPath();
      ctx.moveTo(g.road.x0, g.road.y0);
      ctx.quadraticCurveTo((g.road.x0 + g.road.x1) / 2, (g.road.y0 + g.road.y1) / 2 - 6 * k, g.road.x1, g.road.y1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90, 70, 50, 0.55)';
      ctx.lineWidth = 0.8 * k;
      ctx.stroke();
      ctx.restore();
    } else {
      const r = rand(503);
      for (let i = 0; i < Math.max(3, Math.round(W / (90 * k))); i++) {
        const x = r() * W;
        const top = crestAt(g.hillL, x);
        if (top > H * 0.95) continue;
        const y = top + (14 + r() * 70) * k;
        const hh = (22 + r() * 18) * k;
        silverOak(ctx, x, y, y - hh, hh * 0.3, 600 + i, 0.2);
      }
      bungalow(ctx, g.bungalow.x, g.bungalow.y, g.bungalow.s);
    }
  }

  // The bamboo pole for the prayer flags, on the right.
  ctx.save();
  ctx.lineCap = 'round';
  const pg = ctx.createLinearGradient(g.pole.x - 3 * k, 0, g.pole.x + 3 * k, 0);
  pg.addColorStop(0, '#9C7A40');
  pg.addColorStop(0.5, '#D8B878');
  pg.addColorStop(1, '#8C6A34');
  ctx.strokeStyle = pg;
  ctx.lineWidth = 4.4 * k;
  ctx.beginPath();
  ctx.moveTo(g.pole.x, g.pole.bottom);
  ctx.lineTo(g.pole.x - 3 * k, g.pole.top);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.6)';
  ctx.lineWidth = 4.6 * k;
  ctx.setLineDash([1.2 * k, 22 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // The great silver oak on the left: its trunk from the bottom of the screen, its crown against the sky.
  silverOak(ctx, g.oak.x, H + 20, g.oak.top, g.oak.crown, 7, 0);

  grain(p, W, H, 0.045);
  // The bell round the player thins to a ghost of the slope in the mist (the reaching hand shows through
  // it), and the body itself is wiped fully clear.
  eraseSoft(p, g.clear, g.feather * 1.6, 0.7);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The near rows
// ---------------------------------------------------------------------------

export interface BushSpec {
  inner: number;
  top: number;
  foot: number;
  footInner: number;
  tone: 0 | 1 | 2;
  seed: number;
}

/** One bush on the screen's LEFT of the mid-line; `mirror` reflects it for the right. */
function bushPoints(g: GardenGeo, b: BushSpec, mirror: boolean): { pts: Pt[]; rim: Pt[] } {
  const r = rand(b.seed);
  const step = Math.max(12, g.tr * 0.22);
  const rim: Pt[] = [];
  for (let x = -40; x < b.inner - step * 0.5; x += step) rim.push({ x, y: b.top - r() * g.tr * 0.07 });
  rim.push({ x: b.inner - step * 0.3, y: b.top + g.tr * 0.012 });
  const face: Pt[] = [
    { x: b.inner, y: b.top + g.tr * 0.1 },
    { x: b.inner - (b.inner - b.footInner) * 0.3, y: b.top + (b.foot - b.top) * 0.45 },
    { x: b.footInner, y: b.foot },
  ];
  const bottom: Pt[] = [{ x: b.footInner - g.tr * 0.4, y: b.foot + g.tr * 0.08 }, { x: -40, y: b.foot + g.tr * 0.1 }];
  let pts = [...rim, ...face, ...bottom];
  let rimOut = rim;
  if (mirror) {
    const m = (p: Pt) => ({ x: 2 * g.cx - p.x, y: p.y });
    pts = pts.map(m);
    rimOut = rim.map(m);
  }
  return { pts, rim: rimOut };
}

export function insidePoly(pts: readonly Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

const BUSH_BASE: Record<0 | 1 | 2, [string, string, string]> = {
  0: ['#4A9248', '#2B6E3D', '#123A24'],
  1: ['#3A8040', '#1F5A34', '#0D2E1C'],
  2: ['#2A663A', '#154528', '#081F12'],
};

/** A bush: its body, thousands of small glossy leaves, shade, and the fresh flush on its table. */
export function paintBush(p: Paper, g: GardenGeo, b: BushSpec, mirror: boolean): void {
  const { pts, rim } = bushPoints(g, b, mirror);
  paintBushShape(p, g, pts, rim, b, mirror);
}

/**
 * A bush of any outline (`pts`, closed), its plucking table along `rim`: the
 * body, the leaves, the shade and the flush. `b` gives its tone, its seed and
 * its inner edge (the face toward the player, shaded); `mirror` says the inner
 * edge is on the right of the bush.
 */
export function paintBushShape(p: Paper, g: GardenGeo, pts: readonly Pt[], rim: readonly Pt[], b: BushSpec, mirror: boolean): void {
  const { ctx } = p;
  const r = rand(b.seed * 7 + (mirror ? 3 : 0));
  const tr = g.tr;
  const xs = pts.map(q => q.x);
  const ys = pts.map(q => q.y);
  const bx0 = Math.max(-20, Math.min(...xs));
  const bx1 = Math.min(g.W + 20, Math.max(...xs));
  const by0 = Math.min(...ys);
  const by1 = Math.min(g.H + 20, Math.max(...ys));
  const [c0, c1, c2] = BUSH_BASE[b.tone];

  ctx.save();
  // Its shadow on whatever is behind it.
  ctx.save();
  ctx.translate(0, tr * 0.06);
  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  ctx.fillStyle = 'rgba(4, 16, 8, 0.35)';
  ctx.shadowColor = 'rgba(4, 16, 8, 0.5)';
  ctx.shadowBlur = tr * 0.12 * p.dpr;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  const body = ctx.createLinearGradient(0, b.top, 0, by1);
  body.addColorStop(0, c0);
  body.addColorStop(0.3, c1);
  body.addColorStop(1, c2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();

  // Leaves: dark and shadowed deep in the bush, glossy mid-greens, fresh flush at the top.
  const leafR = Math.max(2.2, tr * 0.034);
  const area = (bx1 - bx0) * (by1 - by0);
  const want = Math.min(b.tone === 0 ? 3200 : 2400, Math.round(area / (leafR * leafR * 2.4)));
  const depthOf = (y: number) => clamp((y - b.top) / Math.max(1, (by1 - b.top) * 0.8), 0, 1);
  let made = 0;
  for (let tries = 0; made < want && tries < want * 3; tries++) {
    const x = bx0 + r() * (bx1 - bx0);
    const y = by0 + Math.pow(r(), 1.5) * (by1 - by0);
    if (!insidePoly(pts, x, y)) continue;
    made++;
    const d = depthOf(y);
    const c = r();
    let col: string;
    if (d < 0.06) col = c < 0.45 ? '#B6DD6A' : c < 0.8 ? '#8FC456' : '#D7EE96';
    else if (d < 0.25) col = c < 0.35 ? '#6FAE4E' : c < 0.75 ? '#4C9147' : '#9CCB5E';
    else if (d < 0.6) col = c < 0.5 ? '#3A7C42' : c < 0.85 ? '#2B6638' : '#5A9A4C';
    else col = c < 0.6 ? '#1E4E30' : '#123722';
    if (b.tone === 2 && d > 0.15) col = c < 0.6 ? '#1A4429' : '#0F301D';
    const rx = leafR * (0.7 + r() * 0.8) * (1 - d * 0.2);
    const ry = rx * (0.4 + r() * 0.18);
    const rot = (r() - 0.5) * 2.4;
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.85 + r() * 0.15;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    // A glint on the upper leaves: tea leaves are glossy.
    if (d < 0.35 && r() < 0.45) {
      ctx.fillStyle = 'rgba(232, 248, 200, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x - Math.cos(rot) * rx * 0.2, y - ry * 0.25, rx * 0.45, ry * 0.32, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    // A dark vein of shade under the lower leaves.
    if (d > 0.3 && r() < 0.3) {
      ctx.fillStyle = 'rgba(4, 18, 10, 0.45)';
      ctx.beginPath();
      ctx.ellipse(x + rx * 0.3, y + ry * 0.9, rx * 0.8, ry * 0.5, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Shade deepening toward the path side (the inner face) and the ground.
  const shade = ctx.createLinearGradient(0, b.top, 0, by1);
  shade.addColorStop(0, 'rgba(255, 246, 200, 0.12)');
  shade.addColorStop(0.08, 'rgba(255, 246, 200, 0)');
  shade.addColorStop(0.55, 'rgba(4, 18, 10, 0.12)');
  shade.addColorStop(1, 'rgba(4, 18, 10, 0.6)');
  ctx.fillStyle = shade;
  ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  const innerX = mirror ? 2 * g.cx - b.inner : b.inner;
  const faceShade = ctx.createLinearGradient(innerX, 0, innerX + (mirror ? 1 : -1) * g.arm * 0.5, 0);
  faceShade.addColorStop(0, 'rgba(4, 18, 10, 0.4)');
  faceShade.addColorStop(1, 'rgba(4, 18, 10, 0)');
  ctx.fillStyle = faceShade;
  ctx.fillRect(Math.min(innerX, innerX + (mirror ? 1 : -1) * g.arm * 0.5), b.top + tr * 0.1, g.arm * 0.5, by1 - b.top);
  ctx.restore();

  // The flush along the plucking table: bright new leaves and shoots standing up, catching the morning.
  ctx.save();
  for (let i = 0; i < rim.length; i++) {
    const q = rim[i];
    const n = b.tone === 0 ? 7 : 4;
    for (let j = 0; j < n; j++) {
      const x = q.x + (r() - 0.5) * g.tr * 0.24;
      const y = q.y + r() * g.tr * 0.05;
      ctx.fillStyle = r() < 0.5 ? '#C6E87A' : '#9BD05E';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(x, y, leafR * 0.9, leafR * 0.38, (r() - 0.5) * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.tone === 0 && r() < 0.55) {
      // A shoot: two little leaves on a stalk.
      const sx = q.x + (r() - 0.5) * g.tr * 0.2;
      const sy = q.y + g.tr * 0.01;
      const sh = g.tr * (0.06 + r() * 0.04);
      ctx.strokeStyle = '#5E9A3A';
      ctx.lineWidth = Math.max(0.8, g.tr * 0.01);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (r() - 0.5) * sh * 0.3, sy - sh);
      ctx.stroke();
      ctx.fillStyle = '#D9F09A';
      ctx.beginPath();
      ctx.ellipse(sx - sh * 0.25, sy - sh * 0.8, sh * 0.35, sh * 0.14, -0.7, 0, Math.PI * 2);
      ctx.ellipse(sx + sh * 0.22, sy - sh * 0.95, sh * 0.3, sh * 0.12, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A fern frond curling up from a corner. */
export function fern(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number, flip: boolean, seed: number): void {
  const r = rand(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.strokeStyle = '#24502C';
  ctx.lineWidth = Math.max(1, len * 0.012);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.22, len, -len * 0.05);
  ctx.stroke();
  const n = 16;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const px = len * u;
    const py = -len * 0.22 * Math.sin(u * Math.PI * 0.85);
    const pl = len * 0.15 * (1 - u * 0.7);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s * (0.95 - u * 0.4) + (r() - 0.5) * 0.15);
      ctx.fillStyle = u < 0.5 ? '#2A6838' : '#3F8A47';
      ctx.beginPath();
      ctx.ellipse(pl * 0.5, 0, pl * 0.55, pl * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function paintRows(p: Paper, g: GardenGeo): void {
  const { ctx } = p;
  const { cx, arm, tr, H, W } = g;
  const inner = cx - arm * 0.66;
  const feet = Math.max(g.bushTopY + tr * 0.4, g.ankleY);
  const specs: BushSpec[] = [
    // Beside the player: the table with the leaves.
    { inner, top: g.bushTopY, foot: feet + tr * 0.02, footInner: inner - arm * 0.22, tone: 0, seed: 101 },
    // Nearer the camera, a little lower.
    { inner: inner - arm * 0.36, top: g.bushTopY + tr * 0.36, foot: H + tr * 0.3, footInner: inner - arm * 0.8, tone: 1, seed: 131 },
    // The nearest, big and dark in the corner.
    { inner: inner - arm * 0.9, top: g.bushTopY + tr * 1.0, foot: H + tr * 0.6, footInner: inner - arm * 1.5, tone: 2, seed: 171 },
  ];
  for (const b of specs) {
    if (b.inner > -20) paintBush(p, g, b, false);
    if (2 * cx - b.inner < W + 20) paintBush(p, g, { ...b, seed: b.seed + 1000 }, true);
  }
  // Ferns in the bottom corners.
  const fl = Math.min(W * 0.34, tr * 1.6);
  fern(ctx, -tr * 0.1, H + tr * 0.05, fl, -0.66, false, 3);
  fern(ctx, -tr * 0.05, H + tr * 0.2, fl * 0.8, -1.08, false, 5);
  fern(ctx, W + tr * 0.1, H + tr * 0.05, fl, 0.66, true, 7);
  fern(ctx, W + tr * 0.05, H + tr * 0.2, fl * 0.8, 1.08, true, 9);
  grain(p, W, H, 0.04);
}
