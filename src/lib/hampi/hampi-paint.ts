/**
 * hampi-paint.ts — the river bank at Hampi, painted once onto canvases,
 * fitted to the player the camera check measured.
 *
 * Why paint and not draw shapes: Hampi is a landscape of granite, tens of
 * thousands of rounded boulders heaped into hills, and a boulder is grain,
 * cracks, lichen and the rose light of sunrise on one flank. On a canvas
 * those can be laid down like brush strokes, once, and then cost nothing
 * while the round runs. Every shape is in screen pixels from `riverGeo`,
 * which the moving overlay (sun, langurs, coracle, birds) reads too, so
 * everything lines up.
 *
 * The layers, back to front:
 *   backdrop  the sky (at dawn, and again in the morning light: the scene
 *             crossfades between them as the sun rises), the boulder hills
 *             across the river, the Virupaksha gopuram, the pillared
 *             mandapa, palms and banana groves on the far bank, and the
 *             Tungabhadra down to the bottom of the screen.
 *   near      the granite stacks framing the screen, and the two flat rocks
 *             at the water's edge, under the player's feet.
 *
 * A soft region round the player is wiped out of both: clear round the
 * body (from above the head to the rocks' tops, wide enough for both rocks
 * and the elbows of hands on hips), and thinning to a ghost beyond, so the
 * person is never painted over and the room behind melts into the haze.
 *
 * Every random choice is seeded, so a layout always paints the same bank.
 */
import { clamp, eraseSoft, grain, rand, smoothPoly, type Paper, type Pt } from '@/lib/tea-garden/tea-paint';
import type { HampiScreenRig } from './hampi-rig';
import { ROCK_TOP } from './hampi-fx';

export type { Paper, Pt };
export { preparePaper } from '@/lib/tea-garden/tea-paint';

export type SkyTime = 'dawn' | 'day';

/**
 * The two stepping rocks' height from the flat top down into the water, LL,
 * and the share of it above the waterline. Low and flat ("flat rocks at the
 * water's edge"), so the whole dome and its waterline show in the narrow band
 * of the picture below the player's feet.
 */
export const ROCK_BODY_LL = 0.3;
export const ROCK_WATER = 0.62;

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export interface Boulder { x: number; y: number; rx: number; ry: number }
export type Pile = Boulder[];

/** A heap built from the water up, each boulder resting on the one below it, as Hampi's are balanced. */
function buildPile(side: -1 | 1, inner: number, top: number, W: number, waterY: number, L: number, seed: number): Pile {
  const rr = rand(seed);
  const edge = side < 0 ? 0 : W;
  const span = Math.abs(inner - edge);
  const at = (f: number) => edge - side * span * f;
  const pile: Pile = [
    { x: at(0.2), y: waterY - L * 0.4 * 0.45, rx: L * 0.62, ry: L * 0.4 },
    { x: at(0.7), y: waterY - L * 0.32 * 0.45, rx: L * 0.46, ry: L * 0.32 },
  ];
  let below = pile[0];
  for (let i = 0; i < 3; i++) {
    const rx = below.rx * (0.72 + rr() * 0.14);
    const ry = rx * (0.7 + rr() * 0.12);
    const y = below.y - below.ry * 0.8 - ry * 0.6;
    if (y - ry < top) break;
    const x = below.x - side * (rr() - 0.2) * below.rx * 0.7;
    const b = { x, y, rx, ry };
    pile.push(b);
    below = b;
  }
  return pile;
}

export interface RiverGeo {
  W: number;
  H: number;
  /** Detail scale: 1 on a 400-pixel short side. */
  k: number;
  cx: number;
  LL: number;
  headTop: number;
  shoulderY: number;
  hipY: number;
  floorY: number;
  /** The far bank's waterline. */
  horizonY: number;
  /** Half the player's sideways span (both rocks and a little), px. */
  spanHalf: number;
  /** Room either side of the player's clear region, px (small in a portrait frame). */
  sideRoom: number;
  wide: boolean;
  /** The sun's path: from low (no still landing yet) to high (all ten). */
  sun: { x0: number; y0: number; x1: number; y1: number; r: number };
  /** The Virupaksha gopuram: centre x, base, height, base width. */
  temple: { x: number; baseY: number; h: number; w: number };
  /** The pillared mandapa ruin on the far bank, or null where there is no room. */
  mandapa: { x: number; baseY: number; w: number; h: number } | null;
  palms: { x: number; baseY: number; h: number; lean: number }[];
  /** The granite stacks framing the screen: their inner edge and their top. */
  stackL: { inner: number; top: number };
  stackR: { inner: number; top: number };
  /** The granite heaps at either side in a wide frame (empty in a narrow one), each from the water up. */
  piles: Pile[];
  /** Where the langurs sit (on the heaps), and the coracle's line across the river. */
  langurs: { x: number; y: number; s: number; facing: 1 | -1 }[];
  coracle: { y: number; x0: number; x1: number; s: number };
  /** The clear region round the body, the ghost round that, and how softly. */
  core: Pt[];
  halo: Pt[];
  feather: number;
}

/** The river bank's layout for a measured player on this screen. Pure. */
export function riverGeo(rig: HampiScreenRig, gapLL = 0.55): RiverGeo {
  const { W, H, cx, LL } = rig;
  const k = Math.max(0.5, Math.min(W, H) / 400);
  const headTop = rig.noseY - LL * 0.2;
  // The far bank at the top of the chest: the hills, the temple and the sun rise beside and above the head, where
  // the player never is, and the river runs behind the body down to the rocks at the feet.
  const horizonY = clamp(rig.shoulderY + LL * 0.08, H * 0.16, H * 0.6);
  const spanHalf = (gapLL / 2) * LL + LL * 0.04;
  const s = spanHalf;
  const L = LL;
  const coreHalfMax = s + L * 0.42;
  const sideRoom = Math.max(0, Math.min(cx, W - cx) - coreHalfMax);
  const wide = sideRoom >= LL * 0.85;
  // Beside the head, the clear region is narrow: that is where the sun, the temple and the langurs' lookout go.
  const headHalf = s + L * 0.14;

  // The sun comes up on the screen's left (the east, across the river), over the far hills.
  const sunR = clamp(LL * 0.12, 13 * k, 40 * k);
  const sunX = wide ? cx - coreHalfMax - sideRoom * 0.78 : Math.max(sunR * 1.6, cx - headHalf - sunR * 1.6);
  const sun = {
    x0: sunX, y0: horizonY - LL * 0.04,
    // In a narrow frame the plate sits in the top corner: the sun stops just under it.
    x1: wide ? sunX + LL * 0.2 : sunX + LL * 0.06, y1: wide ? Math.max(sunR * 1.8, Math.min(headTop - LL * 0.05, H * 0.1)) : Math.max(H * 0.15 + sunR, headTop - LL * 0.3),
    r: sunR,
  };

  // The gopuram: across the river to the right, in the open; in a narrow frame, beside the head.
  const templeH = wide ? (horizonY - headTop) * 1.3 + LL * 0.15 : Math.max(LL * 0.55, (horizonY - headTop) + LL * 0.18);
  const templeW = templeH * 0.44;
  // In a wide frame it stands on the left, beside the rising sun (the HUD's column is on the right).
  const templeX = wide
    ? cx - coreHalfMax - sideRoom * 0.38
    : Math.min(W - templeW * 0.32, cx + headHalf + templeW * 0.62);
  const temple = { x: templeX, baseY: horizonY + LL * 0.012, h: templeH, w: templeW };
  const mandapa = wide
    ? { x: cx + coreHalfMax + sideRoom * 0.42, baseY: horizonY + LL * 0.01, w: Math.min(sideRoom * 0.5, LL * 0.9), h: LL * 0.16 }
    : null;

  const r = rand(77);
  const palms: RiverGeo['palms'] = [];
  const palmXs = wide
    ? [cx - coreHalfMax - sideRoom * 0.05, temple.x - temple.w * 1.0, temple.x + temple.w * 0.95, cx + coreHalfMax + sideRoom * 0.1, cx + coreHalfMax + sideRoom * 0.8]
    : [cx - headHalf - LL * 0.12, temple.x + temple.w * 0.75, cx - headHalf - LL * 0.55, W + LL * 0.05];
  for (const x of palmXs) palms.push({ x, baseY: horizonY + LL * 0.015, h: LL * (wide ? 0.42 + r() * 0.22 : 0.3 + r() * 0.14), lean: (r() - 0.5) * 0.5 });

  const stackL = { inner: clamp(cx - coreHalfMax - LL * 0.05, LL * 0.1, cx - spanHalf), top: rig.noseY - LL * 0.05 };
  const stackR = { inner: clamp(cx + coreHalfMax + LL * 0.05, cx + spanHalf, W - LL * 0.1), top: rig.noseY + LL * 0.1 };
  const ls = (LL * (wide ? 0.3 : 0.2)) / 60;
  const waterNear = rig.floorY + LL * 0.3;
  const piles: Pile[] = wide
    ? [buildPile(-1, stackL.inner, stackL.top, W, waterNear, LL, 7), buildPile(1, stackR.inner, stackR.top, W, waterNear, LL, 9)]
    : [];
  const crest = (b: Boulder) => ({ x: b.x, y: b.y - b.ry * 0.86 });
  const langurs: RiverGeo['langurs'] = wide
    ? [
      { ...crest(piles[0][piles[0].length - 1]), s: ls, facing: 1 },
      { ...crest(piles[0][1]), s: ls * 0.72, facing: 1 },
      { ...crest(piles[1][piles[1].length - 1]), s: ls * 0.92, facing: -1 },
    ]
    : [
      { x: Math.max(LL * 0.08, cx - headHalf - LL * 0.24), y: horizonY - LL * 0.17, s: ls, facing: 1 },
      { x: Math.min(W - LL * 0.06, cx + headHalf + LL * 0.08), y: horizonY - LL * 0.06, s: ls * 0.8, facing: -1 },
    ];
  const coracle = { y: horizonY + LL * 0.06, x0: -LL * 0.4, x1: W + LL * 0.4, s: (LL * (wide ? 0.22 : 0.15)) / 40 };

  // The clear region: from above the head to the rocks' tops, wide enough for both rocks and the elbows of hands on hips.
  const half: [number, number][] = [
    [headTop - L * 0.12, s + L * 0.06],
    [rig.noseY, s + L * 0.13],
    [rig.shoulderY - L * 0.08, s + L * 0.2],
    [rig.shoulderY + L * 0.08, s + L * 0.32],
    [rig.shoulderY + L * 0.26, s + L * 0.42],
    [rig.hipY + L * 0.05, s + L * 0.36],
    [rig.kneeY, s + L * 0.3],
    [rig.floorY - L * 0.08, s + L * 0.32],
    [rig.floorY + L * 0.01, s + L * 0.28],
  ];
  const ring = (hs: [number, number][]): Pt[] => [
    ...hs.map(([y, h]) => ({ x: cx + h, y })),
    ...hs.slice().reverse().map(([y, h]) => ({ x: cx - h, y })),
  ];
  const core = ring(half);
  const halo = ring([
    [headTop - L * 0.3, s + L * 0.2],
    [rig.shoulderY - L * 0.05, s + L * 0.42],
    [rig.hipY, s + L * 0.6],
    [rig.floorY - L * 0.1, s + L * 0.5],
    [rig.floorY + L * 0.02, s + L * 0.4],
  ]);
  return {
    W, H, k, cx, LL, headTop, shoulderY: rig.shoulderY, hipY: rig.hipY, floorY: rig.floorY, horizonY, spanHalf, sideRoom, wide,
    sun, temple, mandapa, palms, stackL, stackR, piles, langurs, coracle, core, halo, feather: Math.max(10, LL * 0.1),
  };
}

/** The sun's place for a share of the climb (0 no still landing, 1 all of them). */
export function sunAt(g: RiverGeo, p: number): { x: number; y: number } {
  const e = clamp(p, 0, 1);
  const u = 1 - (1 - e) * (1 - e);
  return { x: g.sun.x0 + (g.sun.x1 - g.sun.x0) * e, y: g.sun.y0 + (g.sun.y1 - g.sun.y0) * u };
}

// ---------------------------------------------------------------------------
// Palettes for the two lights
// ---------------------------------------------------------------------------

export interface Light {
  sky: [number, string][];
  glow: string;
  cloud: string;
  cloudLit: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  rim: string;
  templeLit: string;
  templeShade: string;
  palm: string;
  water: [number, string][];
  glitter: string;
  mist: string;
}

const LIGHT: Record<SkyTime, Light> = {
  dawn: {
    sky: [[0, '#1E2257'], [0.3, '#47397A'], [0.56, '#B0548A'], [0.78, '#EE7A5C'], [0.92, '#FFB060'], [1, '#FFD98E']],
    glow: '255, 170, 100',
    cloud: 'rgba(110, 70, 120, 0.55)',
    cloudLit: 'rgba(255, 140, 110, 0.85)',
    hillFar: '#8A5683',
    hillMid: '#5E3462',
    hillNear: '#3C2142',
    rim: 'rgba(255, 150, 105, 0.9)',
    templeLit: '#F4B49A',
    templeShade: '#7A4E6E',
    palm: '#2A1730',
    water: [[0, '#FFB878'], [0.16, '#E2807A'], [0.5, '#7A4C7E'], [1, '#261F4C']],
    glitter: '255, 214, 160',
    mist: '255, 190, 170',
  },
  day: {
    sky: [[0, '#3C7BC0'], [0.34, '#7FB2DE'], [0.64, '#F2D2A2'], [0.86, '#FFC67A'], [1, '#FFE2A2']],
    glow: '255, 224, 150',
    cloud: 'rgba(255, 246, 232, 0.6)',
    cloudLit: 'rgba(255, 210, 140, 0.85)',
    hillFar: '#B38D85',
    hillMid: '#996958',
    hillNear: '#6C4434',
    rim: 'rgba(255, 214, 155, 0.95)',
    templeLit: '#F8E5C8',
    templeShade: '#AE8566',
    palm: '#253318',
    water: [[0, '#FFE0A6'], [0.16, '#A2C4BD'], [0.55, '#4D8893'], [1, '#1F444D']],
    glitter: '255, 240, 196',
    mist: '255, 238, 214',
  },
};

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** An irregular rounded outline round (cx, cy): a boulder's silhouette. */
export function blobPts(cx: number, cy: number, rx: number, ry: number, r: () => number, wobble = 0.08, n = 14, flatBottom = false): Pt[] {
  const pts: Pt[] = [];
  const phase = r() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + phase;
    const w = 1 + (r() - 0.5) * 2 * wobble;
    let y = cy + Math.sin(a) * ry * w;
    if (flatBottom && Math.sin(a) > 0.55) y = cy + ry * (0.55 + (Math.sin(a) - 0.55) * 0.35);
    pts.push({ x: cx + Math.cos(a) * rx * w, y });
  }
  return pts;
}

/**
 * One granite boulder, lit from the sun's side: the body in a rounded
 * gradient from rose-apricot on the lit flank to deep shade, a rim of light,
 * grain, a crack or two, and lichen.
 */
export function boulder(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, time: SkyTime, sunLeft: boolean, k: number,
  opts: { shade?: number; flatBottom?: boolean } = {},
): void {
  const r = rand(seed);
  const pts = blobPts(cx, cy, rx, ry, r, 0.07, 16, opts.flatBottom);
  const lx = sunLeft ? -1 : 1;
  const dawn = time === 'dawn';
  const shade = opts.shade ?? 0;
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  const g = ctx.createRadialGradient(cx + lx * rx * 0.45, cy - ry * 0.5, Math.min(rx, ry) * 0.1, cx, cy, Math.max(rx, ry) * 1.25);
  if (dawn) {
    g.addColorStop(0, shade ? '#B98682' : '#F2B39A');
    g.addColorStop(0.35, shade ? '#8E6271' : '#C98479');
    g.addColorStop(0.75, '#6E4A5C');
    g.addColorStop(1, '#3E2A3A');
  } else {
    g.addColorStop(0, shade ? '#D6A07E' : '#F6C79E');
    g.addColorStop(0.35, shade ? '#B07A60' : '#D1946E');
    g.addColorStop(0.75, '#8C5A47');
    g.addColorStop(1, '#4E3026');
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // Grain: fine light and dark specks.
  const specks = Math.round((rx * ry) / (18 * k * k)) + 20;
  for (let i = 0; i < specks; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d;
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 240, 225, 0.16)' : 'rgba(40, 20, 20, 0.16)';
    ctx.fillRect(x, y, 1.2 * k, 1.2 * k);
  }
  // Lichen and weathering stains: soft patches of ochre, grey-green and black down the shaded side.
  for (let i = 0; i < 4; i++) {
    const x = cx + (r() - 0.5) * rx * 1.4;
    const y = cy + (r() - 0.2) * ry * 1.0;
    const rr = (0.12 + r() * 0.2) * Math.min(rx, ry);
    const lg = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const col = i === 0 ? 'rgba(198, 168, 86, 0.28)' : i === 1 ? 'rgba(120, 132, 100, 0.22)' : 'rgba(30, 18, 22, 0.22)';
    lg.addColorStop(0, col);
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * 1.4, rr * 0.8, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // A rain streak or two down the face.
  ctx.strokeStyle = 'rgba(40, 22, 26, 0.18)';
  ctx.lineWidth = 2.2 * k;
  for (let i = 0; i < 2; i++) {
    const x = cx + (r() - 0.5) * rx;
    ctx.beginPath();
    ctx.moveTo(x, cy - ry * 0.3);
    ctx.bezierCurveTo(x + rx * 0.05, cy, x - rx * 0.04, cy + ry * 0.4, x + rx * 0.02, cy + ry * 0.95);
    ctx.stroke();
  }
  // A crack.
  if (r() < 0.75) {
    ctx.strokeStyle = 'rgba(36, 18, 20, 0.5)';
    ctx.lineWidth = 1.1 * k;
    ctx.beginPath();
    let x = cx + (r() - 0.5) * rx * 0.8;
    let y = cy - ry * 0.85;
    ctx.moveTo(x, y);
    for (let i = 0; i < 5; i++) {
      x += (r() - 0.5) * rx * 0.25;
      y += ry * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // The shaded flank deepening, and a rim of sunlight on the lit edge.
  const sg = ctx.createLinearGradient(cx - lx * rx, 0, cx + lx * rx, 0);
  sg.addColorStop(0, 'rgba(20, 10, 20, 0.35)');
  sg.addColorStop(0.5, 'rgba(20, 10, 20, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(cx - rx * 1.2, cy - ry * 1.2, rx * 2.4, ry * 2.4);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  ctx.clip();
  ctx.strokeStyle = dawn ? 'rgba(255, 186, 150, 0.85)' : 'rgba(255, 224, 170, 0.9)';
  ctx.lineWidth = Math.max(1.5, Math.min(rx, ry) * 0.06);
  ctx.beginPath();
  ctx.ellipse(cx + lx * rx * 0.08, cy + ry * 0.06, rx * 0.98, ry * 0.98, 0, sunLeft ? Math.PI * 1.02 : Math.PI * 1.55, sunLeft ? Math.PI * 1.5 : Math.PI * 1.98);
  ctx.stroke();
  ctx.restore();
}

/** A heap of boulders: the far hills of Hampi, a lumpy silhouette with a sunlit rim on the bumps. */
export function boulderRidge(
  ctx: CanvasRenderingContext2D, g: RiverGeo, baseY: number, height: (x: number) => number, rMin: number, rMax: number,
  fill: string, rim: string, seed: number, sunLeft: boolean,
): void {
  const r = rand(seed);
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-40, baseY + 4);
  // The silhouette: boulder after boulder along the crest.
  const tops: { x: number; y: number; rr: number }[] = [];
  let x = -40;
  while (x < g.W + 40) {
    const rr = rMin + r() * (rMax - rMin);
    const top = baseY - height(x);
    tops.push({ x: x + rr, y: top + rr * (0.6 + r() * 0.5), rr });
    x += rr * (1.1 + r() * 0.7);
  }
  ctx.lineTo(-40, baseY);
  ctx.closePath();
  ctx.fill();
  for (const b of tops) {
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rr, b.rr * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(b.x - b.rr, b.y, b.rr * 2, Math.max(0, baseY - b.y) + 4);
  }
  // Light on the sun side of each heaped boulder.
  ctx.strokeStyle = rim;
  for (const b of tops) {
    ctx.lineWidth = Math.max(1, b.rr * 0.09);
    ctx.beginPath();
    const a0 = sunLeft ? Math.PI * 1.05 : Math.PI * 1.55;
    ctx.ellipse(b.x, b.y, b.rr * 0.96, b.rr * 0.82, 0, a0, a0 + Math.PI * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

/** A coconut palm: a curved trunk and a crown of drooping fronds. */
export function palm(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, lean: number, color: string, seed: number): void {
  const r = rand(seed);
  const tx = x + lean * h * 0.6;
  const ty = baseY - h;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * h * 0.1, baseY - h * 0.55, tx, ty);
  ctx.stroke();
  // Fronds.
  ctx.fillStyle = color;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * Math.PI * 1.55 + (r() - 0.5) * 0.15;
    const len = h * (0.36 + r() * 0.12);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.55 + len * 0.32;
    const mx = tx + Math.cos(a) * len * 0.5;
    const my = ty + Math.sin(a) * len * 0.55 - len * 0.05;
    ctx.lineWidth = Math.max(1, h * 0.02);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    // Leaflets hanging off each frond.
    ctx.lineWidth = Math.max(0.6, h * 0.008);
    for (let j = 1; j < 9; j++) {
      const t = j / 9;
      const px = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * mx + t * t * ex;
      const py = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * my + t * t * ey;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 1.3) * len * 0.12, py + len * 0.14);
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a - 1.3) * len * 0.12, py + len * 0.12);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(tx, ty + h * 0.02, h * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A low banana grove along the bank: broad leaves, torn by the wind. */
export function bananas(ctx: CanvasRenderingContext2D, x0: number, x1: number, baseY: number, h: number, color: string, seed: number): void {
  const r = rand(seed);
  ctx.save();
  ctx.fillStyle = color;
  for (let x = x0; x < x1; x += h * (0.45 + r() * 0.3)) {
    const hh = h * (0.7 + r() * 0.5);
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.55 + (r() - 0.5) * 0.2;
      const len = hh * (0.6 + r() * 0.3);
      ctx.beginPath();
      ctx.moveTo(x, baseY - hh * 0.35);
      ctx.quadraticCurveTo(x + Math.cos(a - 0.3) * len, baseY - hh * 0.35 + Math.sin(a - 0.3) * len, x + Math.cos(a) * len, baseY - hh * 0.35 + Math.sin(a) * len * 0.9);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * len * 0.6, baseY - hh * 0.35 + Math.sin(a + 0.3) * len * 0.6, x, baseY - hh * 0.35);
      ctx.fill();
    }
    ctx.fillRect(x - hh * 0.03, baseY - hh * 0.4, hh * 0.06, hh * 0.4);
  }
  ctx.restore();
}

/**
 * The Virupaksha gopuram: a tall pyramidal gateway tower on a granite base,
 * nine tiers each with its cornice and niches, under a barrel-vaulted crown
 * with horned ends and a row of golden kalashas. Lit on the sun's side.
 */
export function gopuram(ctx: CanvasRenderingContext2D, t: RiverGeo['temple'], light: Light, sunLeft: boolean, k: number): void {
  const { x, baseY, h, w } = t;
  const baseH = h * 0.2;
  const towerH = h * 0.66;
  const crownH = h * 0.14;
  const topW = w * 0.46;
  ctx.save();
  // The granite base storey, with its doorway.
  const bw = w * 1.06;
  const bg = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
  bg.addColorStop(sunLeft ? 0 : 1, light.templeLit);
  bg.addColorStop(sunLeft ? 1 : 0, light.templeShade);
  ctx.fillStyle = bg;
  ctx.fillRect(x - bw / 2, baseY - baseH, bw, baseH);
  ctx.fillStyle = 'rgba(40, 20, 24, 0.85)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.11, baseY);
  ctx.lineTo(x - w * 0.11, baseY - baseH * 0.62);
  ctx.quadraticCurveTo(x, baseY - baseH * 0.85, x + w * 0.11, baseY - baseH * 0.62);
  ctx.lineTo(x + w * 0.11, baseY);
  ctx.closePath();
  ctx.fill();
  // Pilasters on the base.
  ctx.fillStyle = 'rgba(60, 30, 36, 0.25)';
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 1) continue;
    ctx.fillRect(x + i * bw * 0.13 - k, baseY - baseH * 0.92, 2 * k, baseH * 0.86);
  }
  // The tower: nine tiers, each a little narrower.
  const tiers = 9;
  const tierH = towerH / tiers;
  for (let i = 0; i < tiers; i++) {
    const y0 = baseY - baseH - i * tierH;
    const w0 = w + (topW - w) * (i / tiers);
    const w1 = w + (topW - w) * ((i + 1) / tiers);
    const tg = ctx.createLinearGradient(x - w0 / 2, 0, x + w0 / 2, 0);
    tg.addColorStop(sunLeft ? 0 : 1, light.templeLit);
    tg.addColorStop(0.55, light.templeLit);
    tg.addColorStop(sunLeft ? 1 : 0, light.templeShade);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x - w0 / 2, y0);
    ctx.lineTo(x - w1 / 2, y0 - tierH);
    ctx.lineTo(x + w1 / 2, y0 - tierH);
    ctx.lineTo(x + w0 / 2, y0);
    ctx.closePath();
    ctx.fill();
    // The cornice: a jutting band with its shadow below.
    ctx.fillStyle = 'rgba(60, 30, 40, 0.32)';
    ctx.fillRect(x - w0 / 2, y0 - tierH * 0.22, w0, tierH * 0.18);
    ctx.fillStyle = 'rgba(255, 245, 230, 0.35)';
    ctx.fillRect(x - w0 / 2 - k, y0 - tierH * 0.3, w0 + 2 * k, Math.max(1, tierH * 0.08));
    // Little shrine-roofs along the cornice, and niches between them.
    const n = Math.max(3, Math.round(5 - i * 0.3));
    for (let j = 0; j < n; j++) {
      const sx = x - w1 / 2 + (w1 * (j + 0.5)) / n;
      ctx.fillStyle = 'rgba(70, 36, 46, 0.4)';
      ctx.fillRect(sx - tierH * 0.12, y0 - tierH * 0.78, tierH * 0.24, tierH * 0.42);
      ctx.fillStyle = 'rgba(255, 240, 225, 0.3)';
      ctx.beginPath();
      ctx.arc(sx, y0 - tierH * 0.86, tierH * 0.12, Math.PI, 0);
      ctx.fill();
    }
  }
  // The crown: a barrel vault with horned ends and kalashas.
  const cy = baseY - baseH - towerH;
  const cw = topW * 1.1;
  const cg = ctx.createLinearGradient(0, cy - crownH, 0, cy);
  cg.addColorStop(0, light.templeLit);
  cg.addColorStop(1, light.templeShade);
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(x - cw / 2, cy);
  ctx.lineTo(x - cw / 2, cy - crownH * 0.45);
  ctx.quadraticCurveTo(x - cw / 2, cy - crownH * 0.95, x, cy - crownH * 0.95);
  ctx.quadraticCurveTo(x + cw / 2, cy - crownH * 0.95, x + cw / 2, cy - crownH * 0.45);
  ctx.lineTo(x + cw / 2, cy);
  ctx.closePath();
  ctx.fill();
  // The horns at each end.
  ctx.fillStyle = light.templeLit;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + sgn * cw * 0.45, cy - crownH * 0.4);
    ctx.quadraticCurveTo(x + sgn * cw * 0.66, cy - crownH * 0.75, x + sgn * cw * 0.6, cy - crownH * 1.15);
    ctx.quadraticCurveTo(x + sgn * cw * 0.55, cy - crownH * 0.7, x + sgn * cw * 0.4, cy - crownH * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  // Kalashas: golden finials along the ridge.
  for (let j = 0; j < 5; j++) {
    const kx = x - cw * 0.32 + (cw * 0.64 * j) / 4;
    const ky = cy - crownH * 0.95;
    const kh = crownH * 0.5;
    const kg = ctx.createLinearGradient(kx - kh * 0.2, 0, kx + kh * 0.2, 0);
    kg.addColorStop(0, '#FFE7A0');
    kg.addColorStop(1, '#B9812B');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.ellipse(kx, ky - kh * 0.35, kh * 0.2, kh * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(kx - kh * 0.06, ky - kh * 0.95, kh * 0.12, kh * 0.6);
    ctx.beginPath();
    ctx.arc(kx, ky - kh * 1.0, kh * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A pillared mandapa, half ruined, on the far bank: a stone roof slab on a row of square pillars. */
export function mandapaRuin(ctx: CanvasRenderingContext2D, m: NonNullable<RiverGeo['mandapa']>, light: Light, k: number): void {
  const { x, baseY, w, h } = m;
  ctx.save();
  ctx.fillStyle = light.templeShade;
  ctx.fillRect(x - w / 2, baseY - h * 0.15, w, h * 0.15);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (w * (i + 0.5)) / n;
    ctx.fillStyle = i % 2 ? light.templeShade : light.templeLit;
    ctx.fillRect(px - w * 0.022, baseY - h * 0.95, w * 0.044, h * 0.8);
  }
  ctx.fillStyle = light.templeLit;
  ctx.fillRect(x - w * 0.54, baseY - h * 1.08, w * 0.82, h * 0.14);
  ctx.fillStyle = 'rgba(60, 30, 40, 0.3)';
  ctx.fillRect(x - w * 0.54, baseY - h * 0.95, w * 0.82, Math.max(1, k));
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The backdrop
// ---------------------------------------------------------------------------

/** The sky alone, down to the far bank: the dawn (or morning) colours, the sun's glow, and clouds lit from below. */
export function paintSky(p: Paper, g: RiverGeo, time: SkyTime): void {
  const { ctx } = p;
  const L = LIGHT[time];
  const { W, H, horizonY } = g;
  const sunLeft = g.sun.x0 < g.cx;
  const r = rand(time === 'dawn' ? 11 : 12);
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  for (const [o, c] of L.sky) sky.addColorStop(o, c);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY + 4);
  const sp = sunAt(g, time === 'dawn' ? 0 : 0.85);
  const gr = Math.max(W, H) * (time === 'dawn' ? 0.6 : 0.75);
  const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, gr);
  glow.addColorStop(0, `rgba(${L.glow}, 0.8)`);
  glow.addColorStop(0.22, `rgba(${L.glow}, 0.34)`);
  glow.addColorStop(1, `rgba(${L.glow}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, horizonY + 4);
  // Clouds: soft heaps of puffs drawn out along the wind, their undersides lit by the sun.
  for (let i = 0; i < 6; i++) {
    const cy = horizonY * (0.1 + r() * 0.62);
    const cx = r() * W;
    const cw = W * (0.22 + r() * 0.34);
    const ch = Math.max(5, H * (0.008 + r() * 0.01));
    ctx.save();
    // Drawn far off the canvas so only the soft shadow lands: a cloud with no hard edge anywhere.
    const OFF = 20000;
    ctx.shadowColor = L.cloud;
    ctx.shadowBlur = ch * 3.2 * p.dpr;
    ctx.shadowOffsetX = OFF * p.dpr;
    ctx.fillStyle = '#000';
    const puffs = 7;
    for (let j = 0; j < puffs; j++) {
      const t = j / (puffs - 1) - 0.5;
      const px = cx + t * cw;
      const pr = ch * (1.1 + 0.9 * Math.cos(t * Math.PI) + r() * 0.4);
      ctx.beginPath();
      ctx.ellipse(px - OFF, cy - pr * 0.3, pr * 2.2, pr * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowOffsetX = 0;
    ctx.shadowBlur = ch * 0.8 * p.dpr;
    ctx.shadowColor = L.cloudLit;
    ctx.fillStyle = L.cloudLit;
    ctx.beginPath();
    ctx.ellipse(cx + (sunLeft ? -1 : 1) * cw * 0.1, cy + ch * 0.35, cw * 0.4, ch * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  grain(p, W, H, 0.04);
  eraseSoft(p, g.halo, g.feather * 3, 0.32);
  eraseSoft(p, g.core, g.feather, 1);
}

/** Everything below the sky: the far bank's hills, temple and palms, and the river. The sky is left clear. */
export function paintBackdrop(p: Paper, g: RiverGeo, time: SkyTime): void {
  const { ctx } = p;
  const L = LIGHT[time];
  const { W, H, k, horizonY } = g;
  const sunLeft = g.sun.x0 < g.cx;
  const r = rand(time === 'dawn' ? 13 : 14);
  const sp = sunAt(g, time === 'dawn' ? 0 : 0.85);

  // The boulder hills across the river, far to near.
  const L1 = g.LL;
  const hillHeight = (amp: number, seed: number) => {
    const rr = rand(seed);
    const a1 = rr() * 6;
    const a2 = rr() * 6;
    return (x: number) => {
      const u = x / W;
      const edge = 0.55 + 0.45 * Math.abs(u - 0.5) * 2;
      return amp * edge * (0.6 + 0.25 * Math.sin(u * 5.2 + a1) + 0.15 * Math.sin(u * 13 + a2));
    };
  };
  boulderRidge(ctx, g, horizonY + 2, hillHeight(L1 * 0.62, 31), L1 * 0.05, L1 * 0.11, L.hillFar, L.rim.replace(/[\d.]+\)$/, '0.35)'), 41, sunLeft);
  // Matanga hill's little shrine, on the far crest.
  const mx = sunLeft ? W * 0.82 : W * 0.18;
  const my = horizonY + 2 - hillHeight(L1 * 0.62, 31)(mx) - L1 * 0.02;
  ctx.fillStyle = L.hillFar;
  ctx.fillRect(mx - L1 * 0.05, my - L1 * 0.05, L1 * 0.1, L1 * 0.05);
  ctx.beginPath();
  ctx.moveTo(mx - L1 * 0.06, my - L1 * 0.05);
  ctx.lineTo(mx, my - L1 * 0.1);
  ctx.lineTo(mx + L1 * 0.06, my - L1 * 0.05);
  ctx.fill();
  // Haze between the ranges.
  const haze = ctx.createLinearGradient(0, horizonY - L1 * 0.5, 0, horizonY);
  haze.addColorStop(0, `rgba(${L.mist}, 0)`);
  haze.addColorStop(1, `rgba(${L.mist}, 0.45)`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - L1 * 0.5, W, L1 * 0.5 + 2);
  boulderRidge(ctx, g, horizonY + 2, hillHeight(L1 * 0.36, 32), L1 * 0.07, L1 * 0.15, L.hillMid, L.rim.replace(/[\d.]+\)$/, '0.55)'), 42, sunLeft);

  // The temple and the mandapa stand on the far bank.
  gopuram(ctx, g.temple, L, sunLeft, k);
  if (g.mandapa) mandapaRuin(ctx, g.mandapa, L, k);
  // The near ridge of the far bank: low heaped boulders, palms and banana groves.
  boulderRidge(ctx, g, horizonY + 2, hillHeight(L1 * 0.14, 33), L1 * 0.05, L1 * 0.1, L.hillNear, L.rim, 43, sunLeft);
  bananas(ctx, -20, W + 20, horizonY + 2, L1 * 0.12, L.palm, 51);
  g.palms.forEach((pl, i) => palm(ctx, pl.x, pl.baseY, pl.h, pl.lean, L.palm, 60 + i));
  // In a narrow frame the langurs keep watch from boulder heaps on the far bank, beside the head.
  if (!g.wide) {
    g.langurs.forEach((lg, i) => {
      const top = lg.y + L1 * 0.02;
      const hgt = Math.max(L1 * 0.12, horizonY - top);
      const rx = L1 * 0.17;
      boulder(ctx, lg.x - rx * 0.55, horizonY - hgt * 0.32, rx * 1.05, hgt * 0.42, 401 + i * 3, time, sunLeft, k, { shade: 1 });
      boulder(ctx, lg.x + rx * 0.7, horizonY - hgt * 0.22, rx * 0.85, hgt * 0.34, 402 + i * 3, time, sunLeft, k, { shade: 1 });
      boulder(ctx, lg.x, top + hgt * 0.32, rx * 0.8, hgt * 0.34, 403 + i * 3, time, sunLeft, k);
    });
  }

  // The river, from the far bank to the bottom of the screen.
  const water = ctx.createLinearGradient(0, horizonY, 0, H);
  for (const [o, c] of L.water) water.addColorStop(o, c);
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, W, H - horizonY);
  // The far bank's reflection, dark and broken.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = L.hillNear;
  for (let y = horizonY; y < horizonY + L1 * 0.12; y += 2 * k) {
    const off = Math.sin(y * 0.7) * 3 * k;
    ctx.fillRect(off, y, W, 1.2 * k);
  }
  ctx.restore();
  // Ripples: short bright strokes, sparse and long near, dense and short far.
  ctx.save();
  for (let i = 0; i < 520; i++) {
    const v = r();
    const y = horizonY + (H - horizonY) * v * v;
    const len = (6 + 40 * v) * k * (0.5 + r());
    const x = r() * W;
    ctx.strokeStyle = r() < 0.6 ? `rgba(${L.glitter}, ${0.12 + 0.2 * (1 - v)})` : 'rgba(20, 30, 50, 0.12)';
    ctx.lineWidth = Math.max(0.8, (0.6 + 1.6 * v) * k);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  // The sun's road of glitter across the water.
  const gx = sp.x;
  for (let i = 0; i < 260; i++) {
    const v = r();
    const y = horizonY + (H - horizonY) * Math.pow(v, 1.4);
    const spread = (12 + 120 * v) * k;
    const x = gx + (r() + r() - 1) * spread;
    const len = (3 + 18 * v) * k;
    ctx.strokeStyle = `rgba(${L.glitter}, ${0.35 + 0.45 * (1 - v)})`;
    ctx.lineWidth = Math.max(0.8, (0.8 + 1.4 * v) * k);
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
  }
  ctx.restore();
  // Mist lying on the water under the far bank.
  const mist = ctx.createLinearGradient(0, horizonY - L1 * 0.05, 0, horizonY + L1 * 0.35);
  mist.addColorStop(0, `rgba(${L.mist}, 0.0)`);
  mist.addColorStop(0.3, `rgba(${L.mist}, 0.5)`);
  mist.addColorStop(1, `rgba(${L.mist}, 0)`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - L1 * 0.05, W, L1 * 0.4);

  grain(p, W, H, 0.05);
  // Clear round the player.
  eraseSoft(p, g.halo, g.feather * 3, 0.32);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The near bank: the framing stacks and the two rocks at the feet
// ---------------------------------------------------------------------------

/**
 * One of the two flat rocks at the water's edge: a big rounded granite
 * boulder sunk in the river, its top worn flat and sunlit at the floor line,
 * its flanks bulging and curving away into the water.
 */
function flatRock(ctx: CanvasRenderingContext2D, cx: number, floorY: number, L: number, seed: number, time: SkyTime, sunLeft: boolean, k: number): void {
  const r = rand(seed);
  const rx = ROCK_TOP.RX * L;
  const ry = ROCK_TOP.RY * L;
  const cy = floorY + ROCK_TOP.DROP * ry;
  const bodyH = L * ROCK_BODY_LL;
  const waterY = cy + bodyH * ROCK_WATER;
  const dawn = time === 'dawn';
  const lx = sunLeft ? -1 : 1;

  // Its reflection, broken by the ripples.
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = dawn ? '#4A2A48' : '#5E3C30';
  for (let y = waterY; y < waterY + bodyH * 0.9; y += 2.4 * k) {
    const f = (y - waterY) / (bodyH * 0.9);
    const off = Math.sin(y * 0.5 + seed) * 4 * k * (0.3 + f);
    const wv = rx * 1.05 * (1 - f * 0.85);
    ctx.fillRect(cx - wv + off, y, wv * 2, 1.4 * k);
  }
  ctx.restore();

  // The body: an irregular rounded boulder, its top cut flat at the floor line, bulging out and round into the water.
  // Widest just under the flat top and tapering into the water, so it reads as a dome of granite, never a drum.
  const size = 0.94 + r() * 0.14;
  const blob = blobPts(cx + (r() - 0.5) * rx * 0.1, cy + bodyH * 0.02, rx * 1.16 * size, bodyH * 0.8, r, 0.06, 20);
  const body: Pt[] = blob.map(q => ({ x: q.x, y: Math.max(q.y, cy - ry * 0.2) }));
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, body, true);
  const fg = ctx.createRadialGradient(cx + lx * rx * 0.55, cy + bodyH * 0.02, rx * 0.1, cx, cy + bodyH * 0.35, rx * 1.5);
  if (dawn) {
    fg.addColorStop(0, '#E9958A');
    fg.addColorStop(0.42, '#A9637A');
    fg.addColorStop(0.82, '#5A3252');
    fg.addColorStop(1, '#3A2040');
  } else {
    fg.addColorStop(0, '#F2B98C');
    fg.addColorStop(0.42, '#C08463');
    fg.addColorStop(0.82, '#74483A');
    fg.addColorStop(1, '#4A2C24');
  }
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.clip();
  // Grain, weathering streaks, a crack.
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 236, 220, 0.15)' : 'rgba(30, 14, 18, 0.18)';
    ctx.fillRect(cx + (r() - 0.5) * rx * 2.3, cy + r() * bodyH, 1.3 * k, 1.3 * k);
  }
  ctx.strokeStyle = 'rgba(36, 16, 26, 0.22)';
  ctx.lineWidth = 2.4 * k;
  for (let i = 0; i < 3; i++) {
    const x = cx + (r() - 0.5) * rx * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, cy + ry * 0.5);
    ctx.bezierCurveTo(x + rx * 0.04, cy + bodyH * 0.3, x - rx * 0.05, cy + bodyH * 0.5, x + rx * 0.02, waterY);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30, 12, 20, 0.5)';
  ctx.lineWidth = 1.1 * k;
  ctx.beginPath();
  let x = cx + (r() - 0.5) * rx * 0.6;
  let y = cy + ry * 0.6;
  ctx.moveTo(x, y);
  for (let i = 0; i < 4; i++) {
    x += (r() - 0.5) * rx * 0.22;
    y += bodyH * 0.16;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  // The shaded flank, and the dark wet band at the waterline.
  const sg = ctx.createLinearGradient(cx - lx * rx * 1.2, 0, cx + lx * rx * 1.2, 0);
  sg.addColorStop(0, 'rgba(20, 8, 24, 0.42)');
  sg.addColorStop(0.55, 'rgba(20, 8, 24, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(cx - rx * 1.3, cy, rx * 2.6, bodyH);
  const wg = ctx.createLinearGradient(0, waterY - bodyH * 0.22, 0, waterY);
  wg.addColorStop(0, 'rgba(14, 8, 20, 0)');
  wg.addColorStop(1, 'rgba(14, 8, 20, 0.5)');
  ctx.fillStyle = wg;
  ctx.fillRect(cx - rx * 1.3, waterY - bodyH * 0.22, rx * 2.6, bodyH * 0.4);
  ctx.restore();

  // The rounded shoulder where the top turns down into the flanks: a band of light under the lip.
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, body, true);
  ctx.clip();
  const shoulder = ctx.createRadialGradient(cx + lx * rx * 0.3, cy + ry * 0.4, rx * 0.2, cx, cy + ry * 0.4, rx * 1.25);
  shoulder.addColorStop(0, dawn ? 'rgba(255, 196, 170, 0.5)' : 'rgba(255, 222, 180, 0.55)');
  shoulder.addColorStop(1, 'rgba(255, 200, 170, 0)');
  ctx.fillStyle = shoulder;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.9, rx * 1.3, ry * 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The flat top, sunlit, worn smooth by centuries of feet.
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, blobPts(cx, cy, rx * 0.99, ry, r, 0.035, 16), true);
  const tg = ctx.createRadialGradient(cx + lx * rx * 0.35, cy - ry * 0.4, 0, cx, cy, rx * 1.05);
  if (dawn) {
    tg.addColorStop(0, '#FFD6B8');
    tg.addColorStop(0.55, '#EDA28C');
    tg.addColorStop(1, '#B46E7C');
  } else {
    tg.addColorStop(0, '#FFE9C8');
    tg.addColorStop(0.55, '#F0BC92');
    tg.addColorStop(1, '#C48A68');
  }
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 250, 240, 0.22)' : 'rgba(90, 50, 50, 0.14)';
    ctx.fillRect(cx + (r() - 0.5) * rx * 2, cy + (r() - 0.5) * ry * 2, 1.2 * k, 1.2 * k);
  }
  ctx.restore();
  // The top's front lip catching the light.
  ctx.strokeStyle = dawn ? 'rgba(255, 220, 196, 0.9)' : 'rgba(255, 240, 210, 0.95)';
  ctx.lineWidth = Math.max(1.5, 2 * k);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.985, ry, 0, Math.PI * 0.06, Math.PI * 0.94);
  ctx.stroke();
}

/** The river lapping at a rock: foam at the waterline and rings spreading out from it. */
function rockFoam(ctx: CanvasRenderingContext2D, cx: number, floorY: number, L: number, k: number, seed: number, time: SkyTime, sunLeft: boolean): void {
  const rx = ROCK_TOP.RX * L;
  const ry = ROCK_TOP.RY * L;
  const waterY = floorY + ROCK_TOP.DROP * ry + L * ROCK_BODY_LL * ROCK_WATER;
  // A few smaller stones at its foot, half out of the water.
  const r = rand(seed);
  for (let i = 0; i < 3; i++) {
    const side = i % 2 ? 1 : -1;
    const sx = cx + side * rx * (0.75 + r() * 0.5);
    const sr = L * (0.05 + r() * 0.05);
    boulder(ctx, sx, waterY + sr * 0.15, sr * 1.3, sr * 0.75, seed * 7 + i, time, sunLeft, k, { shade: 1, flatBottom: true });
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(240, 248, 250, ${0.75 - i * 0.2})`;
    ctx.lineWidth = (1.8 - i * 0.4) * k;
    ctx.beginPath();
    ctx.ellipse(cx, waterY + L * 0.012 * i, rx * (1.22 + i * 0.16), ry * (0.55 + i * 0.35), 0, Math.PI * 0.04, Math.PI * 0.96);
    ctx.stroke();
  }
  ctx.restore();
}

/** The water in front of the rocks, laid over their feet so they stand in the river. */
function frontWater(ctx: CanvasRenderingContext2D, g: RiverGeo, time: SkyTime): void {
  const { W, H, LL: L, k } = g;
  const top = g.floorY + ROCK_TOP.DROP * ROCK_TOP.RY * L + L * ROCK_BODY_LL * (ROCK_WATER - 0.03);
  if (top >= H) return;
  const L2 = LIGHT[time];
  const grad = ctx.createLinearGradient(0, top, 0, H);
  grad.addColorStop(0, L2.water[1][1]);
  grad.addColorStop(0.35, L2.water[2][1]);
  grad.addColorStop(1, L2.water[3][1]);
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, W, H - top);
  ctx.restore();
  const r = rand(time === 'dawn' ? 21 : 22);
  ctx.save();
  for (let i = 0; i < 140; i++) {
    const v = r();
    const y = top + (H - top) * v;
    const len = (14 + 50 * v) * k * (0.5 + r());
    const x = r() * W;
    ctx.strokeStyle = r() < 0.65 ? `rgba(${L2.glitter}, ${0.2 + 0.2 * (1 - v)})` : 'rgba(10, 16, 30, 0.2)';
    ctx.lineWidth = Math.max(1, (1 + 1.6 * v) * k);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}

export interface RockPlaces {
  /** The two rocks' centres on the screen, px. */
  a: number;
  b: number;
}

export function paintNear(p: Paper, g: RiverGeo, rocks: RockPlaces | null, time: SkyTime): void {
  const { ctx } = p;
  const { W, H, k, LL: L } = g;
  const sunLeft = g.sun.x0 < g.cx;
  const r = rand(5);

  // In a wide frame, granite heaps rise at either side, in the river, up to the langurs' lookout.
  if (g.wide) {
    g.piles.forEach((pile, pi) => pile.forEach((b, j) => {
      if (b.y - b.ry > H) return;
      boulder(ctx, b.x, b.y, b.rx, b.ry, (pi ? 9 : 7) * 10 + j, time, sunLeft, k, { shade: j < 2 ? 1 : 0 });
    }));
  }

  // Foreground boulders in the water at the bottom corners, close to the camera.
  const fgY = g.floorY + L * 0.62;
  if (fgY - L * 0.3 < H) {
    boulder(ctx, -L * 0.1, fgY + L * 0.12, L * 0.62, L * 0.4, 301, time, sunLeft, k, { shade: 1 });
    boulder(ctx, W + L * 0.14, fgY + L * 0.2, L * 0.7, L * 0.42, 302, time, sunLeft, k, { shade: 1 });
  }

  // The two rocks under the player's feet, the farther from the middle first.
  if (rocks) {
    const order = [rocks.a, rocks.b].sort((x, y) => Math.abs(y - g.cx) - Math.abs(x - g.cx));
    order.forEach((x, i) => flatRock(ctx, x, g.floorY, L, 101 + i, time, sunLeft, k));
  }
  frontWater(ctx, g, time);
  if (rocks) [rocks.a, rocks.b].forEach((x, i) => rockFoam(ctx, x, g.floorY, L, k, 120 + i, time, sunLeft));

  // Offerings carried down from the temple ghat: marigolds and leaves afloat in the near water.
  for (let i = 0; i < 12; i++) {
    const x = r() * W;
    const y = g.floorY + L * (0.5 + r() * 0.55);
    if (y > H + 10) continue;
    if (rocks && Math.min(Math.abs(x - rocks.a), Math.abs(x - rocks.b)) < L * 0.36 && y < g.floorY + L * 0.5) continue;
    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(70, 120, 60, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x, y, L * 0.05, L * 0.016, (r() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const fr = L * (0.018 + r() * 0.01);
      const fgr = ctx.createRadialGradient(x, y, 0, x, y, fr);
      fgr.addColorStop(0, '#FFC23A');
      fgr.addColorStop(0.7, '#F28C1C');
      fgr.addColorStop(1, 'rgba(200, 90, 20, 0.6)');
      ctx.fillStyle = fgr;
      ctx.beginPath();
      ctx.ellipse(x, y, fr * 1.2, fr * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  grain(p, W, H, 0.045);
  // Clear round the player above the rocks' tops.
  eraseSoft(p, g.halo.filter(q => q.y < g.floorY - L * 0.05), g.feather * 2, 0.3);
  eraseSoft(p, g.core.filter(q => q.y < g.floorY - L * 0.06), g.feather * 0.8, 1);
}

/**
 * The mask for the moving layer (sun, birds, coracle, langurs): opaque
 * everywhere except round the player, so anything that moves fades out
 * behind them and never crosses their body. Painted at a quarter size.
 */
export function paintMask(canvas: HTMLCanvasElement, g: RiverGeo): string | null {
  try {
    const s = 0.25;
    canvas.width = Math.max(1, Math.round(g.W * s));
    canvas.height = Math.max(1, Math.round(g.H * s));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, g.W, g.H);
    const paper: Paper = { ctx, dpr: s };
    eraseSoft(paper, g.halo, g.feather * 3, 0.45);
    eraseSoft(paper, g.core, g.feather, 1);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
