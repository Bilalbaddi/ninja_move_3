/**
 * tea-ridge-paint.ts — the Ridge (Tea Garden Level 3), painted once onto
 * canvases, fitted to the player the camera check measured.
 *
 * The story: "A ledge wide enough for one foot." The player stands on the
 * very top of the garden, a narrow ridge running from side to side, the
 * finest bushes growing along it. The ground falls away on both sides of
 * the ridge: behind the player into a valley filled with a sea of cloud, and
 * in front of the ledge straight down to the rows far below. Above the cloud
 * the snows of Kanchenjunga stand close, hidden until a clean level.
 *
 *   sky     high and deep blue, going gold toward the cloud; the sun low over
 *           the knoll, high streaks of cirrus, cloud towers building on both
 *           sides (the mist is rolling in); it ends above the head
 *   peaks   Kanchenjunga, bigger and nearer than from the lower slopes, shown
 *           only after a clean level (the shared art, a larger layout)
 *   land    the far ranges sinking into a sea of cloud that fills the whole
 *           valley behind the player, its billows lit gold on top and blue in
 *           their folds; a far spur with a monastery standing out of it; on
 *           the left the knoll the ridge climbs to, combed with tea, Japanese
 *           cedars (dhupi) standing along its top, a whitewashed chorten among
 *           them; on the right the ridge running off low into the cloud. The
 *           same soft "bell" round the player as the other levels is wiped
 *           clear, so the head and the reaching hand are never painted over.
 *   rows    the narrow ledge under the feet: a strip of trodden earth and a
 *           face of dry stone, and below it nothing, the slope dropping away
 *           to tea terraces far below in the mist; along the ledge on each
 *           side a free-standing bush with its plucking table at the hip,
 *           another beyond it; a rhododendron in flower leaning in from the
 *           corner. The earth round the feet is left clear (the floor shows
 *           through, tinted), so the feet are never covered.
 *
 * Every random choice is seeded, so a layout always paints the same ridge.
 * Shapes are in screen pixels from `ridgeGeo`, which the moving overlay
 * (drifting cloud, the griffon, the flags, the plucker) reads too.
 */
import {
  clamp, clumpSprite, crestAt, eraseSoft, farRange, fern, gardenGeo, gompa, grain, hillPath, paintBushShape, paintPeaks, rand, smoothPoly, terraces,
  type BushSpec, type GardenGeo, type Paper, type Pt,
} from './tea-paint';
import { stoneBand } from './tea-terrace-paint';
import type { ScreenRig } from './tea-rig';

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export interface RidgeGeo extends GardenGeo {
  /** The top of the sea of cloud filling the valley behind the player. */
  cloudTop: number;
  /**
   * Where the near bank of cloud tops out: below it the knoll and the spur
   * sink into the cloud, so only their tops stand out of it, and the whole
   * band behind the bushes is cloud.
   */
  mistLine: number;
  /** Cedars on the spur, at the right edge. */
  spurTrees: { x: number; y: number; h: number }[];
  /** The knoll the ridge climbs to on the left (its crest, left to right), and the ridge running off low on the right. */
  knoll: Pt[];
  spur: Pt[];
  /** A far spur standing out of the cloud, with its monastery. */
  farSpur: Pt[];
  /** The ledge under the feet: its trodden top, where its stone face starts, and where the face ends and the drop begins. */
  ledgeTop: number;
  faceTop: number;
  faceBottom: number;
  /** The chorten on the knoll (its foot, and its height). */
  chorten: Pt & { h: number };
  /** Japanese cedars (dhupi) along the knoll: foot, height. */
  dhupi: { x: number; y: number; h: number }[];
  /** Tall poles of white prayer flags (darchor) by the chorten: foot, top. */
  darchor: { x: number; base: number; top: number }[];
  /** The sun, low over the knoll. */
  sun: Pt;
  /** The griffon's circling centre over the cloud, and its radius. */
  griffon: { x: number; y: number; r: number };
  /** Cloud banks drifting slowly over the sea of cloud, clear of the player (centre, half width, half height). */
  drifts: { x: number; y: number; rx: number; ry: number }[];
  /** The rhododendron leaning in from the bottom corner (root, reach, which corner). */
  rhodo: { x: number; y: number; len: number; flip: boolean } | null;
}

/** The ridge's layout for a measured player on this screen. Pure. */
export function ridgeGeo(rig: ScreenRig): RidgeGeo {
  const base = gardenGeo(rig);
  const { W, H, k, cx, horizonY, tr } = base;
  const v = (fx: number) => cx + (fx - 0.5) * W;
  const short = Math.min(W, H);
  const cloudTop = horizonY + H * 0.035;
  // Kanchenjunga, nearer and bigger than from the lower slopes; its foot in the cloud, kept above the head.
  const spread = clamp(W * 0.5, 160 * k, 560 * k);
  const peak = { x: cx + W * 0.04, y: Math.max(H * 0.02, horizonY - H * 0.27), spread, baseY: horizonY + H * 0.012 };
  // The knoll on the left: high at the edge, its right flank plunging into the cloud behind the shoulder.
  const knoll = monotone([
    { x: -30, y: horizonY - H * 0.06 },
    { x: v(0.1), y: horizonY - H * 0.078 },
    { x: v(0.2), y: horizonY - H * 0.05 },
    { x: v(0.29), y: horizonY + H * 0.02 },
    { x: v(0.36), y: cloudTop + H * 0.09 },
    { x: v(0.42), y: H + 40 },
  ]);
  const mistLine = Math.min(cloudTop + H * 0.06, rig.bushTopY - tr * 0.9);
  // The ridge running off on the right, a rounded top standing out of the cloud.
  const spur = monotone([
    { x: v(0.6), y: H + 40 },
    { x: v(0.67), y: mistLine + H * 0.03 },
    { x: v(0.77), y: horizonY + H * 0.012 },
    { x: v(0.88), y: horizonY - H * 0.006 },
    { x: W + 30, y: horizonY + H * 0.018 },
  ]);
  const farSpur = monotone([
    { x: v(0.6), y: cloudTop + H * 0.02 },
    { x: v(0.68), y: horizonY + H * 0.004 },
    { x: v(0.74), y: horizonY - H * 0.004 },
    { x: v(0.82), y: cloudTop + H * 0.012 },
  ]);
  const feetY = Math.max(base.bushTopY + tr * 0.4, base.ankleY);
  const ledgeTop = feetY - tr * 0.06;
  const faceTop = feetY + tr * 0.22;
  const faceBottom = faceTop + tr * 0.34;
  const chortenX = v(0.13);
  const chorten = { x: chortenX, y: crestAt(knoll, chortenX) + 2 * k, h: tr * 0.62 };
  const dhupi = [
    { f: 0.02, h: 1.7 }, { f: 0.065, h: 1.35 }, { f: 0.2, h: 1.5 }, { f: 0.245, h: 1.15 },
  ].map(d => ({ x: v(d.f), y: crestAt(knoll, v(d.f)) + 3 * k, h: tr * d.h }))
    .filter(d => d.x > -tr && d.x < cx - rig.arm * 0.7);
  const darchor = [0.165, 0.185].map((f, i) => {
    const x = v(f);
    const b = crestAt(knoll, x);
    return { x, base: b, top: b - tr * (1.25 - i * 0.18) };
  }).filter(d => d.x < cx - rig.arm * 0.6);
  // The flags run from the chorten across the sky to a bamboo pole on the spur, above the head.
  const poleX = clamp(v(0.88), cx + rig.arm * 0.9, W - Math.max(14 * k, W * 0.05));
  const pole = { x: poleX, top: horizonY - H * 0.05, bottom: crestAt(spur, poleX) + 2 * k };
  const flagsA = { x: chortenX + tr * 0.05, y: chorten.y - chorten.h * 1.1 };
  const flagsB = { x: pole.x, y: pole.top + H * 0.006 };
  const sun = { x: v(0.04), y: Math.max(H * 0.04, horizonY * 0.4) };
  const griffon = { x: v(0.8), y: cloudTop + H * 0.05, r: short * 0.085 };
  const drifts = [
    { x: v(0.12), y: cloudTop + H * 0.03, rx: W * 0.26, ry: H * 0.028 },
    { x: v(0.9), y: cloudTop + H * 0.065, rx: W * 0.24, ry: H * 0.03 },
    { x: v(0.82), y: horizonY - H * 0.005, rx: W * 0.2, ry: H * 0.018 },
  ];
  const spurTrees = [{ f: 0.95, h: 1.0 }, { f: 1.0, h: 1.3 }]
    .map(d => ({ x: v(d.f), y: crestAt(spur, v(d.f)) + 3 * k, h: tr * d.h }))
    .filter(d => d.x > cx + rig.arm * 0.8 && d.x < W + tr);
  // The plucker on the knoll's top, among the cedars, facing the middle.
  const pluckerX = clamp(v(0.27), 18 * k, cx - rig.arm * 0.95);
  const plucker = { x: pluckerX, y: crestAt(knoll, pluckerX) + tr * 0.06, s: (tr * 0.34) / 64 };
  const room = H - faceBottom;
  const rhodo = room > tr * 0.5 ? { x: -tr * 0.05, y: H + tr * 0.02, len: Math.min(W * 0.42, tr * 1.7, room * 1.6), flip: false } : null;
  return {
    ...base,
    peak,
    hillL: knoll,
    hillR: spur,
    cloudTop,
    mistLine,
    spurTrees,
    knoll,
    spur,
    farSpur,
    ledgeTop,
    faceTop,
    faceBottom,
    chorten,
    dhupi,
    darchor,
    sun,
    griffon,
    drifts,
    rhodo,
    oak: { x: chortenX, top: chorten.y - chorten.h, crown: tr * 0.3 },
    pole,
    flagsA,
    flagsB,
    flagSag: H * 0.05,
    // No road on the ridge: the toy train is far below, out of sight.
    road: { x0: W + 60, y0: cloudTop, x1: W + 80, y1: cloudTop },
    bungalow: { x: v(0.72), y: horizonY, s: 0.7 * k },
    gompa: { x: v(0.72), y: crestAt(farSpur, v(0.72)) + 1 * k, s: 1.05 * k },
    plucker,
  };
}

/** A crest's points in left-to-right order with no two at the same x. */
function monotone(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of [...pts].sort((a, b) => a.x - b.x)) {
    if (out.length && p.x - out[out.length - 1].x < 1) continue;
    out.push(p);
  }
  return out.length >= 2 ? out : [{ x: -30, y: pts[0]?.y ?? 0 }, { x: 30, y: pts[0]?.y ?? 0 }];
}

// ---------------------------------------------------------------------------
// The sky
// ---------------------------------------------------------------------------

/** A towering cloud: billows heaped up, lit gold on the sun's side, blue in their folds. */
function cloudTower(ctx: CanvasRenderingContext2D, x: number, baseY: number, w: number, h: number, seed: number, sunLeft: boolean): void {
  const r = rand(seed);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const y = baseY - h * Math.pow(u, 0.9) * (0.85 + r() * 0.15);
    const spread = w * (0.5 - u * 0.32);
    const px = x + (r() - 0.5) * spread * 1.6;
    const rr = w * (0.2 - u * 0.08) * (0.8 + r() * 0.4);
    // The shadowed underside.
    const sg = ctx.createRadialGradient(px, y + rr * 0.3, 0, px, y + rr * 0.3, rr * 1.2);
    sg.addColorStop(0, 'rgba(150, 168, 192, 0.55)');
    sg.addColorStop(1, 'rgba(150, 168, 192, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(px, y + rr * 0.3, rr * 1.2, 0, Math.PI * 2);
    ctx.fill();
    // The lit top.
    const lx = px + (sunLeft ? -1 : 1) * rr * 0.3;
    const lg = ctx.createRadialGradient(lx, y - rr * 0.35, 0, px, y, rr);
    lg.addColorStop(0, 'rgba(255, 252, 244, 0.98)');
    lg.addColorStop(0.55, 'rgba(250, 244, 232, 0.7)');
    lg.addColorStop(1, 'rgba(238, 236, 236, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(px, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function paintRidgeSky(p: Paper, g: RidgeGeo): void {
  const { ctx } = p;
  const { W, horizonY, skyFade, skyEnd, k, sun } = g;
  const sky = ctx.createLinearGradient(0, 0, 0, skyEnd);
  sky.addColorStop(0, '#255F9E');
  sky.addColorStop(0.45, '#5C97CC');
  sky.addColorStop(0.82, '#A9C7DE');
  sky.addColorStop(1, '#EDE6D4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, skyEnd);
  // The sun low over the knoll, and its warm bloom spreading over the cloud.
  const bloom = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(W * 0.6, horizonY) * 0.75);
  bloom.addColorStop(0, 'rgba(255, 253, 240, 1)');
  bloom.addColorStop(0.05, 'rgba(255, 246, 214, 0.9)');
  bloom.addColorStop(0.2, 'rgba(255, 228, 176, 0.4)');
  bloom.addColorStop(0.55, 'rgba(255, 214, 160, 0.1)');
  bloom.addColorStop(1, 'rgba(255, 214, 160, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, skyEnd);
  // High streaks of cirrus, combed by the wind over the ridge.
  const r = rand(5150);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < Math.max(5, Math.round(W / (80 * k))); i++) {
    const x0 = r() * W - 40 * k;
    const y0 = horizonY * (0.08 + r() * 0.34);
    const len = (90 + r() * 160) * k;
    for (let j = 0; j < 6; j++) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.12 + r() * 0.2})`;
      ctx.lineWidth = (1 + r() * 2.2) * k;
      ctx.beginPath();
      const yy = y0 + j * 2.6 * k + (r() - 0.5) * 3 * k;
      ctx.moveTo(x0 + j * 7 * k, yy);
      ctx.bezierCurveTo(x0 + len * 0.3, yy - 5 * k, x0 + len * 0.6, yy + 3 * k, x0 + len, yy - r() * 9 * k);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Cloud towers building on either side, the mist that will roll in.
  const towerH = Math.max(40 * k, horizonY * 0.55);
  cloudTower(ctx, W * 0.06, horizonY + 4 * k, Math.min(W * 0.34, 170 * k), towerH, 61, true);
  cloudTower(ctx, W * 0.97, horizonY + 6 * k, Math.min(W * 0.3, 150 * k), towerH * 0.8, 67, true);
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

/**
 * Kanchenjunga from the ridge: the shared snows, then modelled for the nearer
 * view: the faces turned from the low sun falling into cool blue shadow, the
 * tops caught by the alpenglow, a darker rock band along the ridge line, so
 * the massif stands out solid against the sky rather than as a pale shape.
 */
export function paintRidgePeaks(p: Paper, g: RidgeGeo): void {
  paintPeaks(p, g);
  const { ctx } = p;
  const { peak } = g;
  const s = peak.spread;
  const h = Math.max(20, peak.baseY - peak.y);
  ctx.save();
  // Only over the snow already painted.
  ctx.globalCompositeOperation = 'source-atop';
  const side = ctx.createLinearGradient(peak.x - s * 1.3, 0, peak.x + s * 1.3, 0);
  side.addColorStop(0, 'rgba(255, 214, 180, 0.18)');
  side.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  side.addColorStop(0.6, 'rgba(88, 112, 152, 0.16)');
  side.addColorStop(1, 'rgba(70, 92, 134, 0.42)');
  ctx.fillStyle = side;
  ctx.fillRect(peak.x - s * 1.4, peak.y - 4, s * 2.8, h + 8);
  const glow = ctx.createLinearGradient(0, peak.y, 0, peak.y + h * 0.45);
  glow.addColorStop(0, 'rgba(255, 170, 140, 0.55)');
  glow.addColorStop(1, 'rgba(255, 190, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(peak.x - s * 1.4, peak.y - 4, s * 2.8, h * 0.45 + 4);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The land
// ---------------------------------------------------------------------------

/** The sea of cloud filling the valley: billow on billow, lit gold on top, blue-grey in the folds, deeper and denser toward the viewer. */
function cloudSea(ctx: CanvasRenderingContext2D, g: RidgeGeo): void {
  const { W, H, k, cloudTop, sun } = g;
  const body = ctx.createLinearGradient(0, cloudTop - H * 0.01, 0, H);
  body.addColorStop(0, 'rgba(250, 246, 236, 0.0)');
  body.addColorStop(0.03, 'rgba(250, 246, 236, 0.96)');
  body.addColorStop(0.3, 'rgba(226, 232, 238, 1)');
  body.addColorStop(0.7, 'rgba(184, 198, 212, 1)');
  body.addColorStop(1, 'rgba(150, 168, 186, 1)');
  ctx.fillStyle = body;
  ctx.fillRect(0, cloudTop - H * 0.01, W, H - cloudTop + H * 0.01);
  const r = rand(9090);
  let y = cloudTop;
  let row = 0;
  while (y < H + 20 && row < 40) {
    const u = (y - cloudTop) / Math.max(1, H - cloudTop);
    const s = (7 + 46 * Math.pow(u, 1.1)) * k;
    for (let x = -s + r() * s; x < W + s; x += s * (1.1 + r() * 0.5)) {
      const rr = s * (0.7 + r() * 0.5);
      const px = x;
      const py = y + (r() - 0.5) * s * 0.3;
      // The fold of shadow under each billow.
      const sg = ctx.createRadialGradient(px, py + rr * 0.45, 0, px, py + rr * 0.45, rr * 1.15);
      sg.addColorStop(0, `rgba(${Math.round(128 - u * 20)}, ${Math.round(146 - u * 20)}, ${Math.round(172 - u * 18)}, ${0.34 + u * 0.12})`);
      sg.addColorStop(1, 'rgba(140, 158, 182, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(px, py + rr * 0.45, rr * 1.4, rr * 1.0, 0, 0, Math.PI * 2);
      ctx.fill();
      // Its lit top, warmer toward the sun.
      const warm = clamp(1 - Math.abs(px - sun.x) / (W * 0.9), 0, 1);
      const lg = ctx.createRadialGradient(px - rr * 0.2, py - rr * 0.35, 0, px, py, rr * 1.1);
      lg.addColorStop(0, `rgba(255, ${Math.round(250 - warm * 8)}, ${Math.round(242 - warm * 26)}, ${0.95 - u * 0.25})`);
      lg.addColorStop(0.6, `rgba(244, 244, 242, ${0.55 - u * 0.2})`);
      lg.addColorStop(1, 'rgba(236, 238, 242, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(px, py, rr * 1.35, rr * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    row++;
    y += s * (0.55 + u * 0.25);
  }
  // A warm sheen over the cloud's surface from the low sun.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sheen = ctx.createRadialGradient(sun.x, cloudTop, 0, sun.x, cloudTop, W * 0.7);
  sheen.addColorStop(0, 'rgba(255, 226, 170, 0.45)');
  sheen.addColorStop(0.5, 'rgba(255, 220, 170, 0.12)');
  sheen.addColorStop(1, 'rgba(255, 220, 170, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, cloudTop - H * 0.02, W, H * 0.25);
  ctx.restore();
}

/**
 * The near bank of cloud, closer than the cloud sea: big billows topping out
 * along `mistLine`, lit gold on top by the low sun and blue-grey in their
 * folds, thickening below until nothing of the hills shows.
 */
function cloudFront(ctx: CanvasRenderingContext2D, g: RidgeGeo): void {
  const { W, H, k, mistLine, sun } = g;
  const r = rand(7171);
  // The body: thin at the top line, solid a little way below it.
  const body = ctx.createLinearGradient(0, mistLine, 0, mistLine + H * 0.2);
  body.addColorStop(0, 'rgba(236, 240, 244, 0)');
  body.addColorStop(0.3, 'rgba(226, 232, 240, 0.6)');
  body.addColorStop(1, 'rgba(204, 214, 228, 1)');
  ctx.fillStyle = body;
  ctx.fillRect(0, mistLine, W, H - mistLine);
  let y = mistLine;
  for (let row = 0; row < 10 && y < H + 20; row++) {
    const s = (26 + row * 10) * k;
    for (let x = -s * 0.5 + r() * s * 0.5; x < W + s; x += s * (0.95 + r() * 0.55)) {
      const rr = s * (0.75 + r() * 0.45);
      // The first row heaps up above the line, so its tops stand against the knoll and the spur.
      const py = y + (r() - 0.5) * s * 0.3 - (row === 0 ? (0.15 + r() * 0.45) * s : 0);
      const fold = ctx.createRadialGradient(x + rr * 0.15, py + rr * 0.55, 0, x + rr * 0.15, py + rr * 0.55, rr * 1.25);
      fold.addColorStop(0, 'rgba(104, 124, 156, 0.5)');
      fold.addColorStop(0.6, 'rgba(120, 140, 170, 0.2)');
      fold.addColorStop(1, 'rgba(120, 140, 170, 0)');
      ctx.fillStyle = fold;
      ctx.beginPath();
      ctx.ellipse(x + rr * 0.15, py + rr * 0.55, rr * 1.35, rr, 0, 0, Math.PI * 2);
      ctx.fill();
      const warm = clamp(1 - Math.abs(x - sun.x) / (W * 0.8), 0, 1);
      const top = ctx.createRadialGradient(x - rr * 0.3, py - rr * 0.45, 0, x, py, rr * 1.05);
      top.addColorStop(0, `rgba(255, ${Math.round(252 - warm * 12)}, ${Math.round(246 - warm * 40)}, 1)`);
      top.addColorStop(0.45, `rgba(250, ${Math.round(248 - warm * 6)}, ${Math.round(244 - warm * 18)}, 0.85)`);
      top.addColorStop(1, 'rgba(236, 240, 246, 0)');
      ctx.fillStyle = top;
      ctx.beginPath();
      ctx.ellipse(x, py, rr * 1.3, rr * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      if (row < 2) {
        // A rim of low sunlight along the billow's crown.
        ctx.strokeStyle = `rgba(255, ${Math.round(226 + warm * 10)}, ${Math.round(170 + warm * 20)}, ${0.35 + warm * 0.35})`;
        ctx.lineWidth = Math.max(1, 1.4 * k);
        ctx.beginPath();
        ctx.ellipse(x, py + rr * 0.05, rr * 1.1, rr * 0.62, 0, Math.PI * 1.08, Math.PI * 1.72);
        ctx.stroke();
      }
    }
    y += s * 0.7;
  }
}

/**
 * A Japanese cedar (dhupi), the tree of the Darjeeling ridges: a straight
 * trunk and a tall, narrow spire of drooping sprays, each spray a fall of
 * needle-tufts, dark in the shade and lit on the sun's side (the left).
 */
export function dhupi(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, seed: number, haze = 0): void {
  const r = rand(seed);
  const top = baseY - h;
  ctx.save();
  ctx.lineCap = 'round';
  // The trunk, reddish-brown, showing low down beneath the sprays.
  const tg = ctx.createLinearGradient(x - h * 0.02, 0, x + h * 0.02, 0);
  tg.addColorStop(0, haze > 0.3 ? '#7E8A86' : '#7A4E36');
  tg.addColorStop(1, haze > 0.3 ? '#5E6A66' : '#3E2618');
  ctx.strokeStyle = tg;
  ctx.lineWidth = Math.max(1.2, h * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + h * 0.008, top + h * 0.04);
  ctx.stroke();
  const shade = haze > 0.3 ? ['#5E726C', '#6C827A', '#8AA096'] : ['#122C22', '#1C3D2E', '#2A5440'];
  const lit = haze > 0.3 ? ['#A2B6AA', '#BCCCC0'] : ['#4E7E56', '#7FA670', '#A8C48A'];
  const tiers = Math.max(9, Math.round(h / 7));
  const tuft = Math.max(1.2, h * 0.022);
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const y = top + h * (0.03 + u * 0.8);
    // The spire: narrow at the top, widest two-thirds down, a little ragged.
    const halfW = h * (0.025 + 0.15 * Math.pow(u, 0.8)) * (0.8 + r() * 0.35);
    for (const side of [-1, 1]) {
      const sprays = 1 + Math.round(u * 2);
      for (let s2 = 0; s2 < sprays; s2++) {
        const reach = halfW * (0.6 + r() * 0.45);
        const droop = h * (0.03 + u * 0.06) * (0.7 + r() * 0.6);
        const y0 = y + (r() - 0.5) * h * 0.02;
        const tufts = 5 + Math.round(reach / tuft);
        for (let j = 0; j <= tufts; j++) {
          const t = j / tufts;
          // Along the spray: out from the trunk, sagging, the tip falling.
          const px = x + side * reach * t;
          const py = y0 + droop * t * t + (r() - 0.5) * tuft * 0.6;
          const sunSide = side < 0;
          const edge = t > 0.55 && (sunSide || r() < 0.25);
          const col = edge ? lit[Math.floor(r() * lit.length)] : shade[Math.floor(r() * shade.length)];
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.85 + r() * 0.15;
          ctx.beginPath();
          ctx.ellipse(px, py + tuft * 0.4, tuft * (1.1 + r() * 0.6), tuft * (0.55 + r() * 0.3), side * (0.5 + t * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
  // The leader at the very top.
  ctx.strokeStyle = shade[2];
  ctx.lineWidth = Math.max(0.8, h * 0.012);
  ctx.beginPath();
  ctx.moveTo(x + h * 0.008, top + h * 0.06);
  ctx.lineTo(x + h * 0.01, top - h * 0.025);
  ctx.stroke();
  ctx.restore();
}

/** A whitewashed chorten: a stepped base, the dome, the square harmika, the gold spire of rings, the sun and moon on top. */
export function chorten(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const u = h / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  // Its shadow on the knoll.
  ctx.fillStyle = 'rgba(10, 30, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(6, 1, 34, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const white = (x0: number, w: number): CanvasGradient => {
    const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, '#FFFDF6');
    gr.addColorStop(0.55, '#ECE6DA');
    gr.addColorStop(1, '#B9B4AC');
    return gr;
  };
  // Three stepped plinths.
  [[-27, -10, 54, 10], [-22, -18, 44, 8], [-17, -25, 34, 7]].forEach(([bx, by, bw, bh]) => {
    ctx.fillStyle = white(bx, bw);
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(60, 50, 40, 0.25)';
    ctx.fillRect(bx, by + bh - 1.2, bw, 1.2);
  });
  // The maroon band and its gold rule.
  ctx.fillStyle = '#8E2F28';
  ctx.fillRect(-15, -29, 30, 4);
  ctx.fillStyle = '#D9A83A';
  ctx.fillRect(-15, -29.6, 30, 0.9);
  // The dome.
  ctx.fillStyle = white(-15, 30);
  ctx.beginPath();
  ctx.moveTo(-15, -29);
  ctx.bezierCurveTo(-16, -44, -9, -52, 0, -52);
  ctx.bezierCurveTo(9, -52, 16, -44, 15, -29);
  ctx.closePath();
  ctx.fill();
  // The harmika, with its painted eyes.
  ctx.fillStyle = white(-6, 12);
  ctx.fillRect(-6, -60, 12, 8);
  ctx.fillStyle = '#2B3E6A';
  ctx.beginPath();
  ctx.ellipse(-2.6, -56, 1.6, 0.8, 0, 0, Math.PI * 2);
  ctx.ellipse(2.6, -56, 1.6, 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // The spire of thirteen gold rings.
  for (let i = 0; i < 13; i++) {
    const w = 6.4 - i * 0.36;
    const yy = -61 - i * 2.2;
    const gr = ctx.createLinearGradient(-w, 0, w, 0);
    gr.addColorStop(0, '#F6D67A');
    gr.addColorStop(0.5, '#D9A83A');
    gr.addColorStop(1, '#9C7424');
    ctx.fillStyle = gr;
    ctx.fillRect(-w, yy - 1.8, w * 2, 1.8);
  }
  // The parasol, the moon and the sun.
  ctx.fillStyle = '#D9A83A';
  ctx.beginPath();
  ctx.moveTo(-5, -89);
  ctx.quadraticCurveTo(0, -94, 5, -89);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -97, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#E8BE52';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -99.5, 1.7, 0, Math.PI * 2);
  ctx.fillStyle = '#F6D67A';
  ctx.fill();
  ctx.restore();
}

export function paintRidgeLand(p: Paper, g: RidgeGeo): void {
  const { ctx } = p;
  const { W, H, k, horizonY, farTop, cloudTop, knoll, spur, sun } = g;
  // The far ranges of Sikkim, sinking into the cloud.
  farRange(ctx, W, cloudTop + H * 0.01, farTop + H * 0.02, 17, '#9DB3C6', '#CAD7E0', k);
  farRange(ctx, W, cloudTop + H * 0.012, farTop + H * 0.05, 43, '#7F9BB0', '#B4C5D0', k);
  // The sea of cloud filling the valley behind the player.
  cloudSea(ctx, g);
  // A far spur standing out of the cloud, its monastery catching the sun.
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, g.farSpur, false);
  ctx.lineTo(g.farSpur[g.farSpur.length - 1].x, cloudTop + H * 0.03);
  ctx.lineTo(g.farSpur[0].x, cloudTop + H * 0.03);
  ctx.closePath();
  const fs = ctx.createLinearGradient(0, horizonY - H * 0.01, 0, cloudTop + H * 0.03);
  fs.addColorStop(0, '#5E7E7A');
  fs.addColorStop(1, 'rgba(160, 180, 190, 0.2)');
  ctx.fillStyle = fs;
  ctx.fill();
  ctx.restore();
  gompa(ctx, g.gompa.x, g.gompa.y, g.gompa.s);
  // Cloud lapping round the far spur's foot.
  for (let i = 0; i < 6; i++) {
    const x = g.farSpur[0].x + ((g.farSpur[g.farSpur.length - 1].x - g.farSpur[0].x) * i) / 5;
    const cg = ctx.createRadialGradient(x, cloudTop + H * 0.012, 0, x, cloudTop + H * 0.012, 18 * k);
    cg.addColorStop(0, 'rgba(255, 252, 244, 0.95)');
    cg.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, cloudTop + H * 0.012, 26 * k, 10 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The ridge running off low on the right, into the cloud.
  ctx.save();
  hillPath(ctx, spur, H);
  const sb = ctx.createLinearGradient(0, Math.min(...spur.map(q => q.y)), 0, H);
  sb.addColorStop(0, '#5E8E62');
  sb.addColorStop(0.3, '#2E6040');
  sb.addColorStop(1, '#0E2C1C');
  ctx.fillStyle = sb;
  ctx.fill();
  ctx.clip();
  terraces(ctx, g, spur, 233, 1, 0.18);
  ctx.restore();
  // Cloud spilling over the spur's far end.
  const spill = ctx.createRadialGradient(W, cloudTop + H * 0.05, 0, W, cloudTop + H * 0.05, W * 0.25);
  spill.addColorStop(0, 'rgba(250, 250, 248, 0.85)');
  spill.addColorStop(1, 'rgba(250, 250, 248, 0)');
  ctx.fillStyle = spill;
  ctx.fillRect(W * 0.6, cloudTop - H * 0.05, W * 0.45, H * 0.2);

  // The knoll the ridge climbs to, combed with tea.
  ctx.save();
  hillPath(ctx, knoll, H);
  const kb = ctx.createLinearGradient(0, Math.min(...knoll.map(q => q.y)), 0, H);
  kb.addColorStop(0, '#5F9462');
  kb.addColorStop(0.28, '#2D6242');
  kb.addColorStop(1, '#0B2818');
  ctx.fillStyle = kb;
  ctx.fill();
  ctx.clip();
  terraces(ctx, g, knoll, 177, 0, 0.16);
  ctx.restore();
  // The knoll's crest backlit by the low sun: a rim of gold.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 226, 150, 0.75)';
  ctx.lineWidth = 2 * k;
  ctx.shadowColor = 'rgba(255, 220, 140, 0.8)';
  ctx.shadowBlur = 6 * k * p.dpr;
  ctx.beginPath();
  smoothPoly(ctx, knoll.filter(q => q.y < H), false);
  ctx.stroke();
  ctx.restore();

  // The cedars along the knoll, the chorten among them.
  g.dhupi.forEach((d, i) => {
    if (i < 2) dhupi(ctx, d.x, d.y, d.h, 300 + i);
  });
  chorten(ctx, g.chorten.x, g.chorten.y, g.chorten.h);
  g.dhupi.forEach((d, i) => {
    if (i >= 2) dhupi(ctx, d.x, d.y, d.h, 300 + i);
  });
  g.spurTrees.forEach((d, i) => dhupi(ctx, d.x, d.y, d.h, 340 + i));
  // Bamboo pole on the spur for the flags.
  ctx.save();
  ctx.lineCap = 'round';
  const pg = ctx.createLinearGradient(g.pole.x - 3 * k, 0, g.pole.x + 3 * k, 0);
  pg.addColorStop(0, '#9C7A40');
  pg.addColorStop(0.5, '#D8B878');
  pg.addColorStop(1, '#8C6A34');
  ctx.strokeStyle = pg;
  ctx.lineWidth = 4 * k;
  ctx.beginPath();
  ctx.moveTo(g.pole.x, g.pole.bottom);
  ctx.lineTo(g.pole.x - 3 * k, g.pole.top);
  ctx.stroke();
  ctx.restore();
  // Far hilltops standing out of the cloud like islands, hazy blue-green, before the near bank.
  for (const [fx, wf, seed] of [[0.3, 0.16, 5], [0.73, 0.2, 9], [0.94, 0.12, 13]] as const) {
    const ix = g.cx + (fx - 0.5) * W;
    const iw = W * wf;
    const it = g.mistLine - H * (0.035 + (seed % 3) * 0.008);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix - iw, g.mistLine + H * 0.05);
    ctx.bezierCurveTo(ix - iw * 0.5, it + H * 0.012, ix - iw * 0.2, it, ix + iw * 0.05, it + H * 0.004);
    ctx.bezierCurveTo(ix + iw * 0.4, it + H * 0.01, ix + iw * 0.7, it + H * 0.03, ix + iw, g.mistLine + H * 0.05);
    ctx.closePath();
    const ig = ctx.createLinearGradient(0, it, 0, g.mistLine + H * 0.05);
    ig.addColorStop(0, 'rgba(92, 128, 112, 0.9)');
    ig.addColorStop(1, 'rgba(160, 184, 186, 0.4)');
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.clip();
    // Its own rows of tea, combed faint across it.
    ctx.strokeStyle = 'rgba(200, 222, 196, 0.28)';
    ctx.lineWidth = Math.max(0.8, 1.1 * k);
    for (let j = 1; j < 7; j++) {
      ctx.beginPath();
      ctx.moveTo(ix - iw, it + j * 3.4 * k);
      ctx.quadraticCurveTo(ix, it + j * 3.4 * k - 4 * k, ix + iw, it + j * 3.4 * k + 2 * k);
      ctx.stroke();
    }
    ctx.restore();
  }
  // The near bank of cloud: the knoll and the spur sink into it, and the whole band behind the bushes is cloud.
  cloudFront(ctx, g);
  // A warm sun-haze over the land only (source-atop: never over the transparent sky, where it would veil the snows).
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const haze = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(W, H) * 0.45);
  haze.addColorStop(0, 'rgba(255, 236, 196, 0.16)');
  haze.addColorStop(1, 'rgba(255, 236, 196, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  grain(p, W, H, 0.045);
  eraseSoft(p, g.clear, g.feather * 1.6, 0.7);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The ledge, the drop and the near bushes
// ---------------------------------------------------------------------------

/** Below the ledge: nothing but the slope falling away to the terraces far below in the mist. */
function paintFrontDrop(p: Paper, g: RidgeGeo): void {
  const { ctx } = p;
  const { W, H, k, faceBottom } = g;
  if (faceBottom >= H) return;
  const top = faceBottom - 2;
  const air = ctx.createLinearGradient(0, top, 0, H);
  air.addColorStop(0, 'rgba(214, 226, 230, 0.97)');
  air.addColorStop(0.45, 'rgba(160, 188, 186, 0.97)');
  air.addColorStop(1, 'rgba(84, 120, 110, 0.98)');
  ctx.fillStyle = air;
  ctx.fillRect(0, top, W, H - top + 2);
  // The terraces far below, curving round the hill, small and hazy.
  const r = rand(6060);
  const sprite = clumpSprite(3);
  const deep = H - top;
  for (let i = 0; i < 10; i++) {
    const u = (i + 0.6) / 10;
    const y0 = top + deep * u;
    const ch = (2.4 + u * 5) * k;
    const cw = ch * 1.5;
    const wav = r() * 6;
    ctx.globalAlpha = 0.35 + u * 0.4;
    if (sprite) {
      for (let x = -10 + r() * cw; x <= W + 10; x += cw * 0.82) {
        const y = y0 + Math.sin(x / (60 * k) + wav) * deep * 0.05;
        ctx.drawImage(sprite, x - cw / 2, y - ch * 0.6, cw, ch);
      }
    }
  }
  ctx.globalAlpha = 1;
  // A stream glinting at the bottom of the fall.
  ctx.save();
  ctx.strokeStyle = 'rgba(228, 240, 240, 0.7)';
  ctx.lineWidth = 1.4 * k;
  ctx.setLineDash([4 * k, 6 * k]);
  ctx.beginPath();
  ctx.moveTo(W * 0.62, H);
  ctx.quadraticCurveTo(W * 0.7, top + deep * 0.6, W * 0.92, top + deep * 0.45);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Mist rising out of the fall.
  for (let i = 0; i < 5; i++) {
    const x = W * (0.1 + i * 0.22) + (r() - 0.5) * 30 * k;
    const y = top + deep * (0.3 + r() * 0.4);
    const rr = Math.max(30 * k, W * 0.2);
    const mg = ctx.createRadialGradient(x, y, 0, x, y, rr);
    mg.addColorStop(0, 'rgba(246, 249, 248, 0.75)');
    mg.addColorStop(1, 'rgba(246, 249, 248, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * 1.4, rr * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The shadow under the ledge's lip.
  const sh = ctx.createLinearGradient(0, top, 0, top + deep * 0.25);
  sh.addColorStop(0, 'rgba(18, 30, 26, 0.55)');
  sh.addColorStop(1, 'rgba(18, 30, 26, 0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, top, W, deep * 0.25 + 2);
}

/** The ledge: a strip of trodden earth along the ridge, and its face of dry stone dropping to the fall. */
function paintLedge(p: Paper, g: RidgeGeo): void {
  const { ctx } = p;
  const { W, k, tr, ledgeTop, faceTop, faceBottom, cx, arm } = g;
  const wave = (x: number) => Math.sin(x / (90 * k)) * tr * 0.025;
  // The face: courses of flat grey stone, moss in the joints.
  stoneBand(ctx, -20, W + 20, x => faceTop + wave(x), faceBottom - faceTop, 515, 0, tr * 0.1);
  // The trodden top, warm earth with a lit edge where it meets the face.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, ledgeTop + wave(-20));
  for (let x = -20; x <= W + 20; x += 10) ctx.lineTo(x, ledgeTop + wave(x));
  for (let x = W + 20; x >= -20; x -= 10) ctx.lineTo(x, faceTop + wave(x) + 1);
  ctx.closePath();
  const eg = ctx.createLinearGradient(0, ledgeTop, 0, faceTop);
  eg.addColorStop(0, '#6E5238');
  eg.addColorStop(0.7, '#8A6A48');
  eg.addColorStop(1, '#B49470');
  ctx.fillStyle = eg;
  ctx.fill();
  ctx.clip();
  // Grit and small stones in the earth.
  const r = rand(4141);
  for (let i = 0; i < Math.round(W / (5 * k)); i++) {
    const x = r() * W;
    const y = ledgeTop + r() * (faceTop - ledgeTop);
    ctx.fillStyle = r() < 0.5 ? 'rgba(60, 44, 30, 0.5)' : 'rgba(200, 184, 156, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, (0.8 + r() * 1.6) * k, (0.5 + r() * 0.8) * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Grass tufts along the lip, away from the feet.
  ctx.save();
  ctx.lineCap = 'round';
  const rg = rand(717);
  for (let x = -10; x < W + 10; x += (9 + rg() * 14) * k) {
    if (Math.abs(x - cx) < arm * 0.7) continue;
    const y = faceTop + wave(x);
    const n = 3 + Math.floor(rg() * 4);
    for (let j = 0; j < n; j++) {
      ctx.strokeStyle = rg() < 0.5 ? '#7FA24E' : '#A4BE62';
      ctx.lineWidth = Math.max(0.8, 1.1 * k);
      ctx.beginPath();
      ctx.moveTo(x + (rg() - 0.5) * 4 * k, y + 2 * k);
      ctx.quadraticCurveTo(x + (rg() - 0.5) * 6 * k, y - 5 * k, x + (rg() - 0.3) * 9 * k, y - (6 + rg() * 8) * k);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Round the feet the earth is left clear (the floor shows through, tinted), so the feet are never covered.
  const fx = arm * 0.5;
  const top = ledgeTop - tr * 0.5;
  const bottom = faceTop + tr * 0.06;
  eraseSoft(p, [
    { x: cx - fx, y: top }, { x: cx + fx, y: top },
    { x: cx + fx * 1.1, y: bottom }, { x: cx - fx * 1.1, y: bottom },
  ], Math.max(8, tr * 0.12), 1);
}

/**
 * A free-standing tea bush on the ledge, on the screen's left of the mid-line
 * (mirrored for the right): a rounded dome, its flat plucking table on top,
 * the outer side bellying out and tucking in again toward the stems; the
 * inner face, toward the player, falls straight, clear of the hand.
 */
function ridgeBush(g: RidgeGeo, inner: number, outer: number, top: number, foot: number, seed: number): { pts: Pt[]; rim: Pt[] } {
  const r = rand(seed);
  const tr = g.tr;
  const w = Math.max(1, inner - outer);
  const step = Math.max(12, tr * 0.22);
  const rim: Pt[] = [];
  for (let x = outer + w * 0.2; x < inner - step * 0.5; x += step) rim.push({ x, y: top - r() * tr * 0.06 });
  rim.push({ x: inner - step * 0.3, y: top + tr * 0.012 });
  const footInner = inner - w * 0.12;
  const pts: Pt[] = [
    { x: outer + w * 0.16, y: foot },
    { x: outer + w * 0.02, y: top + (foot - top) * 0.62 },
    { x: outer - w * 0.02, y: top + (foot - top) * 0.32 },
    { x: outer + w * 0.07, y: top + tr * 0.1 },
    ...rim,
    { x: inner, y: top + tr * 0.1 },
    { x: inner - (inner - footInner) * 0.3, y: top + (foot - top) * 0.45 },
    { x: footInner, y: foot },
    { x: (footInner + outer + w * 0.16) / 2, y: foot + tr * 0.04 },
  ];
  return { pts, rim };
}

/** A rhododendron leaning in from the corner, in flower: leathery leaves in whorls, trusses of crimson bells. */
function rhododendron(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, flip: boolean, seed: number): void {
  const r = rand(seed);
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(-0.55);
  ctx.lineCap = 'round';
  // The crooked branch and two side shoots.
  const branch = (x0: number, y0: number, l: number, a: number, w: number): Pt => {
    ctx.strokeStyle = '#4A3428';
    ctx.lineWidth = w;
    const ex = x0 + Math.cos(a) * l;
    const ey = y0 + Math.sin(a) * l;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + Math.cos(a + 0.3) * l * 0.5, y0 + Math.sin(a + 0.3) * l * 0.5, ex, ey);
    ctx.stroke();
    return { x: ex, y: ey };
  };
  const tips: Pt[] = [];
  const main = branch(0, 0, len, 0, Math.max(2, len * 0.04));
  tips.push(main);
  tips.push(branch(len * 0.45, -len * 0.02, len * 0.42, -0.6, Math.max(1.4, len * 0.025)));
  tips.push(branch(len * 0.7, 0, len * 0.3, 0.5, Math.max(1.2, len * 0.02)));
  const leafL = len * 0.13;
  for (const tip of tips) {
    // A whorl of long leathery leaves.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.3;
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(a);
      const lg = ctx.createLinearGradient(0, 0, leafL, 0);
      lg.addColorStop(0, '#1E4A2E');
      lg.addColorStop(1, '#3E7448');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(leafL * 0.55, 0, leafL * 0.55, leafL * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 230, 180, 0.35)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(leafL, 0);
      ctx.stroke();
      ctx.restore();
    }
    // The truss: a dome of crimson bells.
    const tr = leafL * 0.62;
    for (let i = 0; i < 11; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * tr * 0.7;
      const bx = tip.x + Math.cos(a) * d;
      const by = tip.y + Math.sin(a) * d * 0.8 - tr * 0.25;
      const bg = ctx.createRadialGradient(bx - tr * 0.08, by - tr * 0.1, 0, bx, by, tr * 0.34);
      bg.addColorStop(0, '#F46A72');
      bg.addColorStop(0.6, '#C8243A');
      bg.addColorStop(1, '#8C1428');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(bx, by, tr * 0.3, tr * 0.26, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function paintRidgeRows(p: Paper, g: RidgeGeo): void {
  const { ctx } = p;
  const { cx, arm, tr, W, H } = g;
  paintFrontDrop(p, g);
  paintLedge(p, g);
  // Along the ledge on each side: the bush beside the player (its table at the hip, the leaves on it), and more beyond.
  const inner = cx - arm * 0.66;
  const foot = g.faceTop + tr * 0.02;
  const bushes: { inner: number; outer: number; top: number; tone: 0 | 1 | 2; seed: number }[] = [];
  let x = inner;
  let top = g.bushTopY;
  let tone: 0 | 1 | 2 = 0;
  let width = arm * 1.0;
  for (let i = 0; i < 7 && x > -40 && top < foot - tr * 0.3; i++) {
    bushes.push({ inner: x, outer: x - width, top, tone, seed: 2101 + i * 37 });
    // Beyond the bush beside the player: wide, low domes, close together, stepping down as the ridge falls away.
    x -= width + arm * (i === 0 ? 0.2 : 0.1);
    top += tr * (i === 0 ? 0.3 : 0.36);
    width = arm * (i === 0 ? 1.5 : width / arm * 0.92);
    tone = tone === 0 ? 1 : 2;
  }
  for (const b of bushes) {
    for (const mirror of [false, true]) {
      if (!mirror && b.inner < -20) continue;
      if (mirror && 2 * cx - b.inner > W + 20) continue;
      const shape = ridgeBush(g, b.inner, b.outer, b.top, foot, b.seed + (mirror ? 500 : 0));
      const m = (q: Pt) => ({ x: 2 * cx - q.x, y: q.y });
      const pts = mirror ? shape.pts.map(m) : shape.pts;
      const rim = mirror ? shape.rim.map(m) : shape.rim;
      const spec: BushSpec = { inner: b.inner, top: b.top, foot, footInner: b.inner - arm * 0.12, tone: b.tone, seed: b.seed + (mirror ? 500 : 0) };
      paintBushShape(p, g, pts, rim, spec, mirror);
    }
  }
  // A rhododendron in flower leaning in from the corner, over the fall.
  if (g.rhodo) rhododendron(ctx, g.rhodo.x, g.rhodo.y, g.rhodo.len, g.rhodo.flip, 31);
  // Ferns tucked under the ledge's face on the other side.
  if (g.faceBottom < H) fern(ctx, W + tr * 0.1, Math.min(H + tr * 0.05, g.faceBottom + tr * 0.6), Math.min(W * 0.3, tr * 1.3), 0.7, true, 7);
  grain(p, W, H, 0.04);
}
