/**
 * hampi-field-paint.ts — the boulder field at Hampi, Level 2's world, painted
 * once onto canvases and fitted to the player the camera check measured (the
 * same method as the river bank in hampi-paint.ts, whose layout it builds
 * on, so the clear region round the body, the mask and the HUD all agree).
 *
 * The view is the classic one from Hemakuta hill, later in the morning: the
 * player stands high on the granite, on one of two great boulders with a gap
 * of air between them. Below, a bare sheet of granite runs down past small
 * stone shrines to the green valley: paddy and banana, coconut palms, the
 * Tungabhadra a silver thread beyond. The Virupaksha gopuram rises out of the
 * palms. Behind it all the boulder hills are heaped against a deep morning
 * sky with towering cloud, a pair of rocks balanced on one another on the
 * near crest with a langur sitting on top.
 *
 * Two lights, as on the river bank: the warm gold of the early morning, and
 * the clear bright light of a little later. The scene crossfades from one to
 * the other as the still landings add up, while the sun climbs.
 *
 * Every random choice is seeded, so a layout always paints the same field.
 */
import { eraseSoft, grain, rand, smoothPoly, type Paper, type Pt } from '@/lib/tea-garden/tea-paint';
import { bananas, boulderRidge, gopuram, palm, riverGeo, sunAt, type Light, type RiverGeo, type RockPlaces } from './hampi-paint';
import type { HampiScreenRig } from './hampi-rig';
import { ROCK_LOOK, ROCK_TOP } from './hampi-fx';

export type FieldTime = 'morning' | 'noon';

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export interface Shrine {
  x: number;
  baseY: number;
  h: number;
  /** +1: the porch on the right of the cell; -1 on the left. */
  porch: 1 | -1;
}

export interface FieldGeo extends RiverGeo {
  /** Where the green valley gives way to the granite slope in front, px. */
  valleyY: number;
  /** Small stone shrines on the granite (Hemakuta's), far to near. */
  shrines: Shrine[];
  /** The two rocks balanced one on the other on the near crest, beside the head: the lower rock's base and its size, px. */
  balance: { x: number; baseY: number; s: number };
  /** Kites circling high over the field: each circle's centre and radius, px, and its period, s. */
  kites: { cx: number; cy: number; r: number; dur: number; s: number }[];
  /** A flock of parakeets crossing: its height, px. */
  parakeetY: number;
  /** Half the width of a stepping boulder's crown, LL. */
  topRX: number;
}

/** The boulder field's layout for a measured player on this screen. Pure. */
export function fieldGeo(rig: HampiScreenRig, gapLL = 0.55): FieldGeo {
  const g = riverGeo(rig, gapLL);
  const { W, H, LL, cx, wide, horizonY, headTop } = g;
  const s = g.spanHalf;
  const headHalf = s + LL * 0.14;
  const coreHalfMax = s + LL * 0.42;

  // The sun: already up when the level begins (where the river bank's sunrise ended), climbing on toward the middle.
  const r = g.sun.r;
  const sun = wide
    ? { x0: g.sun.x1, y0: g.sun.y1 + LL * 0.14, x1: Math.min(cx - coreHalfMax - r * 2, g.sun.x1 + LL * 0.45), y1: Math.max(r * 1.7, g.sun.y1 - LL * 0.04), r }
    // In a narrow frame the clear sky beside the head is small (the plate sits in the top corner): the sun climbs
    // straight up it, never in behind the haze round the head.
    : {
      x0: g.sun.x1, y0: g.sun.y1 + LL * 0.16,
      x1: Math.max(r * 1.6, Math.min(cx - headHalf - r * 1.4, g.sun.x1 + LL * 0.05)),
      y1: Math.max(H * 0.125 + r, g.sun.y1 - LL * 0.04),
      r,
    };

  // The gopuram stands nearer than from the river: taller, its base down in the valley among the palms.
  const templeH = wide ? (horizonY - headTop) * 1.45 + LL * 0.2 : Math.max(LL * 0.64, horizonY - headTop + LL * 0.3);
  const templeW = templeH * 0.44;
  const templeX = wide ? cx - coreHalfMax - g.sideRoom * 0.42 : Math.min(W - templeW * 0.3, cx + headHalf + templeW * 0.6);
  const temple = { x: templeX, baseY: horizonY + LL * 0.035, h: templeH, w: templeW };

  const valleyY = horizonY + LL * (wide ? 0.11 : 0.08);

  // The balanced rocks on the near crest, beside the head on the left (on the left heap in a wide frame).
  const bs = LL * (wide ? 0.24 : 0.17);
  const balance = wide
    ? { x: cx - coreHalfMax - g.sideRoom * 0.78, baseY: valleyY + LL * 0.08, s: bs }
    : { x: Math.max(bs * 0.6, cx - headHalf - LL * 0.26), baseY: horizonY + LL * 0.05, s: bs };
  // The langur sits on top of the balanced pair (the second, in a narrow frame, by the temple's foot as on the bank).
  const topY = balanceTopY(balance);
  const langurs: RiverGeo['langurs'] = wide
    ? [
      { x: balance.x + bs * 0.05, y: topY, s: (LL * 0.28) / 60, facing: 1 },
      g.langurs[2] ?? { x: cx + coreHalfMax + g.sideRoom * 0.4, y: horizonY, s: (LL * 0.26) / 60, facing: -1 },
      g.langurs[1] ?? { x: cx - coreHalfMax - g.sideRoom * 0.2, y: horizonY, s: (LL * 0.2) / 60, facing: 1 },
    ]
    : [
      { x: balance.x + bs * 0.05, y: topY, s: (LL * 0.19) / 60, facing: 1 },
      g.langurs[1],
    ];

  const shrines: Shrine[] = wide
    ? [
      { x: cx + coreHalfMax + g.sideRoom * 0.62, baseY: valleyY + LL * 0.07, h: LL * 0.2, porch: -1 },
      { x: cx + coreHalfMax + g.sideRoom * 0.22, baseY: valleyY + LL * 0.2, h: LL * 0.28, porch: -1 },
      { x: cx - coreHalfMax - g.sideRoom * 0.3, baseY: valleyY + LL * 0.24, h: LL * 0.3, porch: 1 },
    ]
    : [
      { x: Math.max(LL * 0.06, cx - headHalf - LL * 0.62), baseY: valleyY + LL * 0.05, h: LL * 0.15, porch: 1 },
    ];

  const kites = wide
    ? [
      { cx: cx - coreHalfMax - g.sideRoom * 0.55, cy: H * 0.18, r: LL * 0.22, dur: 26, s: LL * 0.0016 },
      { cx: cx + coreHalfMax + g.sideRoom * 0.5, cy: H * 0.12, r: LL * 0.16, dur: 34, s: LL * 0.0012 },
    ]
    : [
      { cx: Math.max(LL * 0.25, cx - headHalf - LL * 0.1), cy: Math.max(H * 0.2, headTop - LL * 0.05), r: LL * 0.13, dur: 24, s: LL * 0.0013 },
    ];

  return {
    ...g,
    sun,
    temple,
    // No pillared hall by the water up here; the coracle stays on the river far below, out of sight.
    mandapa: null,
    langurs,
    valleyY,
    shrines,
    balance,
    kites,
    parakeetY: Math.max(H * 0.16, headTop - LL * 0.1),
    topRX: ROCK_LOOK.boulderfield.topRX,
  };
}

/** The top of the upper balanced rock, px (where the langur sits). */
export function balanceTopY(b: FieldGeo['balance']): number {
  const lowRy = b.s * 0.62;
  const lowCy = b.baseY - lowRy * 0.82;
  const upRy = b.s * 0.5;
  const upCy = lowCy - lowRy * 0.86 - upRy * 0.78;
  return upCy - upRy * 0.92;
}

// ---------------------------------------------------------------------------
// The two lights
// ---------------------------------------------------------------------------

interface FieldLight extends Light {
  /** Granite in the sun: lit face, mid tone, shade, deep shade (rgb hex). */
  gLit: string;
  gMid: string;
  gShade: string;
  gDeep: string;
  /** The reflected light that warms a boulder's shaded underside. */
  bounce: string;
  /** Paddy fields: bright and deep green; dry grass on the rock. */
  paddy: [string, string];
  grass: string;
  /** The air between the viewer and the far hills, as `r, g, b`. */
  air: string;
  /** The brightest light on a stepping boulder's worn crown. */
  crownHi: string;
}

const FIELD_LIGHT: Record<FieldTime, FieldLight> = {
  morning: {
    sky: [[0, '#2B5FA6'], [0.32, '#5C93CC'], [0.6, '#A9C7D9'], [0.8, '#F2D7AE'], [0.93, '#FFCB8A'], [1, '#FFC27A']],
    glow: '255, 206, 132',
    cloud: 'rgba(214, 196, 214, 0.75)',
    cloudLit: 'rgba(255, 226, 180, 0.95)',
    hillFar: '#9E8FA8',
    hillMid: '#A9786A',
    hillNear: '#7A4E42',
    rim: 'rgba(255, 208, 150, 0.95)',
    templeLit: '#F9E2BE',
    templeShade: '#A47C66',
    palm: '#2C4520',
    water: [[0, '#FFE2A6'], [0.5, '#9FC2C0'], [1, '#4D8893']],
    glitter: '255, 238, 196',
    mist: '255, 226, 196',
    gLit: '#F6C796',
    gMid: '#D39570',
    gShade: '#8F5C48',
    gDeep: '#4A2C24',
    bounce: 'rgba(255, 176, 116, 0.2)',
    paddy: ['#A6C65A', '#5F8C38'],
    grass: '#C9A45E',
    air: '255, 226, 196',
    crownHi: '#FFE3C2',
  },
  noon: {
    sky: [[0, '#2560AE'], [0.35, '#4F92D2'], [0.66, '#9DC8E6'], [0.86, '#E4E2CC'], [1, '#F4E2B8']],
    glow: '255, 244, 210',
    cloud: 'rgba(206, 214, 230, 0.75)',
    cloudLit: 'rgba(255, 252, 240, 0.97)',
    hillFar: '#A6A9BC',
    hillMid: '#B58E7A',
    hillNear: '#86604E',
    rim: 'rgba(255, 238, 205, 0.95)',
    templeLit: '#FCF2DE',
    templeShade: '#B39074',
    palm: '#2C4A1E',
    water: [[0, '#FFF0C8'], [0.5, '#A8CDD0'], [1, '#4D8893']],
    glitter: '255, 250, 226',
    mist: '246, 238, 222',
    gLit: '#F8D4AE',
    gMid: '#D9A684',
    gShade: '#9A6B55',
    gDeep: '#55372C',
    bounce: 'rgba(255, 196, 140, 0.18)',
    paddy: ['#B4D664', '#6C9E40'],
    grass: '#D6B46C',
    air: '238, 236, 228',
    crownHi: '#FFF0DA',
  },
};

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

function outline(cx: number, cy: number, rx: number, ry: number, r: () => number, wobble = 0.06, n = 18): Pt[] {
  const pts: Pt[] = [];
  const phase = r() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + phase;
    const w = 1 + (r() - 0.5) * 2 * wobble;
    // Boulders sit: flatter underneath than on top.
    const sy = Math.sin(a) > 0 ? 0.82 : 1;
    pts.push({ x: cx + Math.cos(a) * rx * w, y: cy + Math.sin(a) * ry * w * sy });
  }
  return pts;
}

interface GraniteOpts {
  /** Darken toward shade (0..1): farther rocks, or rocks in another's shadow. */
  shade?: number;
  /** A custom outline (else a rounded boulder round cx, cy). */
  pts?: Pt[];
  /** Skip the contact shadow (a rock sunk into the ground or cut by the frame). */
  noShadow?: boolean;
  /** Fewer details for far, small rocks. */
  far?: boolean;
  /** Draw the onion-skin sheets the granite weathers in (big, near rocks). */
  sheets?: boolean;
  /** The air between the viewer and a far rock, 0..1: it pales into the haze. */
  haze?: number;
}

/**
 * One granite boulder of Hampi, lit from the sun's side: a rounded body from
 * apricot on the lit flank to umber in shade, with warm light bounced up into
 * its underside; the onion-skin sheets the granite weathers in; the black
 * streaks the rains leave down its face; ochre and grey lichen; a crack; a
 * rim of sunlight; and its shadow on the rock below.
 */
function granite(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, L: FieldLight, sunLeft: boolean, k: number,
  opts: GraniteOpts = {},
): void {
  const r = rand(seed);
  const pts = opts.pts ?? outline(cx, cy, rx, ry, r);
  const lx = sunLeft ? -1 : 1;
  const shade = opts.shade ?? 0;
  if (!opts.noShadow) {
    ctx.save();
    const sg = ctx.createRadialGradient(cx - lx * rx * 0.15, cy + ry * 0.78, 0, cx - lx * rx * 0.15, cy + ry * 0.78, rx * 1.15);
    sg.addColorStop(0, 'rgba(40, 18, 12, 0.42)');
    sg.addColorStop(1, 'rgba(40, 18, 12, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(cx - lx * rx * 0.15, cy + ry * 0.78, rx * 1.15, ry * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  const g = ctx.createRadialGradient(cx + lx * rx * 0.42, cy - ry * 0.5, Math.min(rx, ry) * 0.08, cx, cy, Math.max(rx, ry) * 1.2);
  g.addColorStop(0, L.gLit);
  g.addColorStop(0.38, L.gMid);
  g.addColorStop(0.78, L.gShade);
  g.addColorStop(1, L.gDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // Warm light bounced up into the shaded underside.
  const bg = ctx.createRadialGradient(cx - lx * rx * 0.3, cy + ry * 1.05, 0, cx - lx * rx * 0.3, cy + ry * 1.05, rx * 0.9);
  bg.addColorStop(0, L.bounce);
  bg.addColorStop(1, 'rgba(255, 180, 120, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
  // Grain.
  const specks = opts.far ? 30 : Math.round((rx * ry) / (14 * k * k)) + 30;
  for (let i = 0; i < specks; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 244, 230, 0.17)' : 'rgba(36, 18, 14, 0.17)';
    ctx.fillRect(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 1.2 * k, 1.2 * k);
  }
  if (!opts.far) {
    // Onion-skin sheets: thin shells following the dome, each a lit lip with a dark seam under it.
    for (let i = 0; i < (opts.sheets ? 2 : 0); i++) {
      const f = 0.55 + i * 0.16 + r() * 0.05;
      const a0 = Math.PI * (1.08 + r() * 0.1);
      const a1 = Math.PI * (1.62 + r() * 0.2);
      ctx.lineWidth = Math.max(1, 1.4 * k);
      ctx.strokeStyle = 'rgba(52, 26, 18, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx + lx * rx * 0.05, cy + ry * (0.18 + i * 0.05), rx * f, ry * f, 0, sunLeft ? a0 : Math.PI * 3 - a1, sunLeft ? a1 : Math.PI * 3 - a0);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 210, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx + lx * rx * 0.05, cy + ry * (0.18 + i * 0.05) - 1.4 * k, rx * f, ry * f, 0, sunLeft ? a0 : Math.PI * 3 - a1, sunLeft ? a1 : Math.PI * 3 - a0);
      ctx.stroke();
    }
    // Black rain streaks running down the face from the crown.
    for (let i = 0; i < 4; i++) {
      const x = cx + (r() - 0.35 * lx) * rx * 0.9;
      const wv = (1.5 + r() * 3.5) * k;
      const sg = ctx.createLinearGradient(0, cy - ry * 0.6, 0, cy + ry);
      sg.addColorStop(0, 'rgba(30, 20, 20, 0)');
      sg.addColorStop(0.25, 'rgba(30, 20, 20, 0.22)');
      sg.addColorStop(1, 'rgba(30, 20, 20, 0.05)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = wv;
      ctx.beginPath();
      ctx.moveTo(x, cy - ry * 0.55);
      ctx.bezierCurveTo(x + rx * 0.04, cy - ry * 0.1, x - rx * 0.05, cy + ry * 0.4, x + rx * 0.02, cy + ry);
      ctx.stroke();
    }
  }
  // Lichen: ochre, grey-green, a white crust.
  for (let i = 0; i < (opts.far ? 2 : 5); i++) {
    const x = cx + (r() - 0.5) * rx * 1.4;
    const y = cy + (r() - 0.35) * ry * 1.1;
    const rr = (0.08 + r() * 0.16) * Math.min(rx, ry);
    const col = i % 3 === 0 ? 'rgba(214, 162, 60, 0.32)' : i % 3 === 1 ? 'rgba(128, 138, 104, 0.26)' : 'rgba(240, 232, 214, 0.3)';
    const lg = ctx.createRadialGradient(x, y, 0, x, y, rr);
    lg.addColorStop(0, col);
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * 1.5, rr * 0.8, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // A crack.
  if (!opts.far && r() < 0.35) {
    ctx.strokeStyle = 'rgba(34, 16, 12, 0.45)';
    ctx.lineWidth = Math.max(0.8, 1.1 * k);
    ctx.beginPath();
    let x = cx + (r() - 0.5) * rx * 0.7;
    let y = cy - ry * 0.8;
    ctx.moveTo(x, y);
    for (let i = 0; i < 5; i++) {
      x += (r() - 0.5) * rx * 0.22;
      y += ry * 0.34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // The shaded flank deepening.
  const fg = ctx.createLinearGradient(cx - lx * rx, 0, cx + lx * rx, 0);
  fg.addColorStop(0, 'rgba(26, 12, 10, 0.4)');
  fg.addColorStop(0.55, 'rgba(26, 12, 10, 0)');
  ctx.fillStyle = fg;
  ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
  if (shade > 0) {
    ctx.fillStyle = `rgba(40, 20, 24, ${0.32 * shade})`;
    ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
  }
  if (opts.haze) {
    ctx.fillStyle = `rgba(${L.air}, ${Math.min(0.8, opts.haze).toFixed(3)})`;
    ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
  }
  ctx.restore();
  // The rim of sunlight along the lit shoulder.
  ctx.save();
  ctx.beginPath();
  smoothPoly(ctx, pts, true);
  ctx.clip();
  ctx.globalAlpha = 1 - Math.min(0.8, opts.haze ?? 0);
  ctx.strokeStyle = L.rim;
  ctx.lineWidth = Math.max(1.4, Math.min(rx, ry) * 0.055);
  ctx.beginPath();
  ctx.ellipse(cx + lx * rx * 0.07, cy + ry * 0.07, rx * 0.97, ry * 0.97, 0, sunLeft ? Math.PI * 1.02 : Math.PI * 1.52, sunLeft ? Math.PI * 1.48 : Math.PI * 1.98);
  ctx.stroke();
  ctx.restore();
}

/** A thorn bush on the rock: a low mound of small dark leaves, its top lit, a shadow under it. */
function scrub(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, sunLeft: boolean, seed: number, haze: number): void {
  const r = rand(seed);
  const lx = sunLeft ? -1 : 1;
  ctx.save();
  ctx.fillStyle = 'rgba(40, 20, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x - lx * s * 0.3, y + s * 0.05, s * 1.5, s * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  // Far bushes fade into the haze over the rock behind them.
  ctx.globalAlpha = 1 - Math.min(0.7, haze);
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + r() * Math.PI;
    const d = r() * s * 0.9;
    const px = x + Math.cos(a) * d * 1.4;
    const py = y - s * 0.25 + Math.sin(a) * d * 0.7;
    const pr = s * (0.25 + r() * 0.25);
    const lit = (px - x) * lx > 0 && py < y - s * 0.3;
    ctx.fillStyle = lit ? '#7E9A3E' : r() < 0.5 ? '#3E5424' : '#4C6428';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Two rocks balanced one on the other, as Hampi's are, the upper on a point. */
function balancedPair(ctx: CanvasRenderingContext2D, b: FieldGeo['balance'], L: FieldLight, sunLeft: boolean, k: number): void {
  const lowRx = b.s * 1.05;
  const lowRy = b.s * 0.62;
  const lowCy = b.baseY - lowRy * 0.82;
  const upRx = b.s * 0.66;
  const upRy = b.s * 0.5;
  const upCy = lowCy - lowRy * 0.86 - upRy * 0.78;
  granite(ctx, b.x - b.s * 0.7, b.baseY - lowRy * 0.45, lowRx * 0.8, lowRy * 0.6, 811, L, sunLeft, k, { shade: 0.6 });
  granite(ctx, b.x, lowCy, lowRx, lowRy, 812, L, sunLeft, k, { sheets: true });
  granite(ctx, b.x + b.s * 0.08, upCy, upRx, upRy, 813, L, sunLeft, k, { sheets: true });
}

/**
 * One of Hemakuta's little stone shrines: a plinth, a square cell with a dark
 * doorway, a stepped pyramid of slabs climbing to a small finial, and a
 * pillared porch on one side.
 */
function shrine(ctx: CanvasRenderingContext2D, s: Shrine, L: FieldLight, sunLeft: boolean): void {
  const { x, baseY, h } = s;
  const lit = L.templeLit;
  const dark = L.templeShade;
  const side = (x0: number, w: number) => {
    const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(sunLeft ? 0 : 1, lit);
    gr.addColorStop(sunLeft ? 1 : 0, dark);
    return gr;
  };
  ctx.save();
  // Its shadow on the granite.
  ctx.fillStyle = 'rgba(50, 24, 18, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + (sunLeft ? 1 : -1) * h * 0.3, baseY + h * 0.02, h * 0.62, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // The plinth.
  const pw = h * 0.95;
  ctx.fillStyle = side(x - pw / 2, pw);
  ctx.fillRect(x - pw / 2, baseY - h * 0.1, pw, h * 0.1);
  ctx.fillStyle = 'rgba(60, 30, 24, 0.3)';
  ctx.fillRect(x - pw / 2, baseY - h * 0.1, pw, Math.max(1, h * 0.015));
  // The cell.
  const cw = h * 0.5;
  const cellX = x - cw / 2 - s.porch * h * 0.12;
  ctx.fillStyle = side(cellX, cw);
  ctx.fillRect(cellX, baseY - h * 0.42, cw, h * 0.32);
  ctx.fillStyle = 'rgba(30, 14, 12, 0.85)';
  ctx.fillRect(cellX + cw * 0.36, baseY - h * 0.33, cw * 0.28, h * 0.23);
  // The stepped pyramid roof.
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const tw = cw * (1.12 - i * 0.15);
    const ty = baseY - h * 0.42 - i * h * 0.075;
    ctx.fillStyle = side(cellX + cw / 2 - tw / 2, tw);
    ctx.fillRect(cellX + cw / 2 - tw / 2, ty - h * 0.06, tw, h * 0.06);
    ctx.fillStyle = 'rgba(255, 246, 230, 0.4)';
    ctx.fillRect(cellX + cw / 2 - tw / 2, ty - h * 0.06, tw, Math.max(0.8, h * 0.012));
    ctx.fillStyle = 'rgba(50, 24, 20, 0.35)';
    ctx.fillRect(cellX + cw / 2 - tw / 2, ty - h * 0.012, tw, Math.max(0.8, h * 0.012));
  }
  // The finial.
  const fx = cellX + cw / 2;
  const fy = baseY - h * 0.42 - tiers * h * 0.075;
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.ellipse(fx, fy - h * 0.035, h * 0.06, h * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(fx - h * 0.012, fy - h * 0.12, h * 0.024, h * 0.08);
  // The porch: a slab roof on two pillars.
  const px0 = s.porch > 0 ? cellX + cw : cellX - h * 0.3;
  ctx.fillStyle = dark;
  for (const f of [0.18, 0.82]) ctx.fillRect(px0 + h * 0.3 * f - h * 0.015, baseY - h * 0.33, h * 0.03, h * 0.23);
  ctx.fillStyle = side(px0, h * 0.3);
  ctx.fillRect(px0 - h * 0.02, baseY - h * 0.37, h * 0.34, h * 0.05);
  ctx.restore();
}

/** Soft cloud: a heap of puffs drawn off the canvas so only their blurred shadows land, then a lit crown. */
function cumulus(p: Paper, x: number, baseY: number, w: number, h: number, L: FieldLight, sunLeft: boolean, seed: number): void {
  const { ctx, dpr } = p;
  const r = rand(seed);
  const OFF = 20000;
  const puffs: { x: number; y: number; r: number }[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const pr = h * (0.35 + 0.65 * Math.cos(t * Math.PI) * (0.75 + r() * 0.35));
    puffs.push({ x: x + t * w, y: baseY - pr * 0.6, r: pr });
  }
  // A few puffs heaped on top.
  for (let i = 0; i < 4; i++) {
    const t = (r() - 0.5) * 0.6;
    const pr = h * (0.45 + r() * 0.3);
    puffs.push({ x: x + t * w, y: baseY - h * (0.7 + r() * 0.3), r: pr });
  }
  ctx.save();
  ctx.shadowColor = L.cloud;
  ctx.shadowBlur = h * 0.3 * dpr;
  ctx.shadowOffsetX = OFF * dpr;
  ctx.fillStyle = '#000';
  for (const q of puffs) {
    ctx.beginPath();
    ctx.arc(q.x - OFF, q.y, q.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The sunlit crowns: the same puffs, smaller, shifted toward the sun and up.
  const lx = sunLeft ? -1 : 1;
  ctx.shadowColor = L.cloudLit;
  ctx.shadowBlur = h * 0.14 * dpr;
  for (const q of puffs) {
    ctx.beginPath();
    ctx.arc(q.x - OFF + lx * q.r * 0.18, q.y - q.r * 0.22, q.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Dry grass in a crack of the rock: a few fine blades, leaning. */
function grassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, color: string, seed: number): void {
  const r = rand(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.3;
    const len = h * (0.5 + r() * 0.6);
    ctx.lineWidth = Math.max(0.7, h * 0.03);
    ctx.beginPath();
    ctx.moveTo(x + (r() - 0.5) * h * 0.2, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.4, y + Math.sin(a) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The sky
// ---------------------------------------------------------------------------

export function paintFieldSky(p: Paper, g: FieldGeo, time: FieldTime): void {
  const { ctx } = p;
  const L = FIELD_LIGHT[time];
  const { W, H, horizonY, LL } = g;
  const sunLeft = g.sun.x0 < g.cx;
  const r = rand(time === 'morning' ? 61 : 62);
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  for (const [o, c] of L.sky) sky.addColorStop(o, c);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY + 4);
  const sp = sunAt(g, time === 'morning' ? 0 : 0.9);
  const gr = Math.max(W, H) * 0.7;
  const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, gr);
  glow.addColorStop(0, `rgba(${L.glow}, 0.75)`);
  glow.addColorStop(0.18, `rgba(${L.glow}, 0.3)`);
  glow.addColorStop(1, `rgba(${L.glow}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, horizonY + 4);
  // High, thin cirrus drawn out along the wind.
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const y = horizonY * (0.08 + r() * 0.4);
    const x = r() * W;
    const w = W * (0.3 + r() * 0.4);
    const sg = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sg.addColorStop(0.5, `rgba(255, 250, 240, ${0.22 + r() * 0.12})`);
    sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, Math.max(2, LL * 0.012), (r() - 0.5) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Towering cumulus over the far hills, and smaller ones drifting higher.
  const big = [
    { x: g.wide ? g.cx - g.spanHalf - g.sideRoom * 0.95 : W * 0.06, w: LL * (g.wide ? 1.3 : 0.75), h: LL * (g.wide ? 0.34 : 0.22) },
    { x: g.wide ? g.cx + g.spanHalf + g.sideRoom * 0.75 : W * 0.95, w: LL * (g.wide ? 1.5 : 0.8), h: LL * (g.wide ? 0.4 : 0.26) },
    { x: g.cx + (r() - 0.5) * W * 0.3, w: LL * 1.1, h: LL * 0.2 },
  ];
  big.forEach((c, i) => cumulus(p, c.x, horizonY - LL * (0.42 + i * 0.05), c.w, c.h, L, sunLeft, 70 + i));
  for (let i = 0; i < 3; i++) cumulus(p, r() * W, horizonY * (0.2 + r() * 0.35), LL * (0.35 + r() * 0.3), LL * (0.06 + r() * 0.04), L, sunLeft, 80 + i);
  grain(p, W, H, 0.035);
  eraseSoft(p, g.halo, g.feather * 3, 0.32);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The far hills, the valley, the temple and the granite slope
// ---------------------------------------------------------------------------

export function paintFieldBackdrop(p: Paper, g: FieldGeo, time: FieldTime): void {
  const { ctx } = p;
  const L = FIELD_LIGHT[time];
  const { W, H, k, horizonY, LL, valleyY } = g;
  const sunLeft = g.sun.x0 < g.cx;
  const r = rand(time === 'morning' ? 63 : 64);

  const hillHeight = (amp: number, seed: number) => {
    const rr = rand(seed);
    const a1 = rr() * 6;
    const a2 = rr() * 6;
    return (x: number) => {
      const u = x / W;
      const edge = 0.5 + 0.5 * Math.abs(u - 0.5) * 2;
      return amp * edge * (0.62 + 0.24 * Math.sin(u * 4.6 + a1) + 0.14 * Math.sin(u * 12 + a2));
    };
  };
  // The farthest ranges, blue with distance; Matanga hill's shrine on its crest.
  boulderRidge(ctx, g, horizonY + 2, hillHeight(LL * 0.7, 91), LL * 0.05, LL * 0.11, L.hillFar, L.rim.replace(/[\d.]+\)$/, '0.3)'), 101, sunLeft);
  const mx = sunLeft ? W * 0.84 : W * 0.16;
  const my = horizonY + 2 - hillHeight(LL * 0.7, 91)(mx) - LL * 0.02;
  ctx.fillStyle = L.hillFar;
  ctx.fillRect(mx - LL * 0.05, my - LL * 0.06, LL * 0.1, LL * 0.06);
  ctx.beginPath();
  ctx.moveTo(mx - LL * 0.065, my - LL * 0.06);
  ctx.lineTo(mx, my - LL * 0.12);
  ctx.lineTo(mx + LL * 0.065, my - LL * 0.06);
  ctx.fill();
  const haze = ctx.createLinearGradient(0, horizonY - LL * 0.6, 0, horizonY);
  haze.addColorStop(0, `rgba(${L.air}, 0)`);
  haze.addColorStop(1, `rgba(${L.air}, 0.5)`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - LL * 0.6, W, LL * 0.6 + 2);
  // The nearer boulder hills, heaped and rim-lit.
  boulderRidge(ctx, g, horizonY + 2, hillHeight(LL * 0.4, 92), LL * 0.07, LL * 0.15, L.hillMid, L.rim.replace(/[\d.]+\)$/, '0.6)'), 102, sunLeft);

  // The valley: the river a silver thread at the hills' foot, then paddy and banana, palms standing out of it.
  const vTop = horizonY;
  const vg = ctx.createLinearGradient(0, vTop, 0, valleyY + LL * 0.05);
  vg.addColorStop(0, L.paddy[1]);
  vg.addColorStop(1, L.paddy[0]);
  ctx.fillStyle = vg;
  ctx.fillRect(0, vTop, W, valleyY - vTop + LL * 0.06);
  ctx.save();
  ctx.strokeStyle = `rgba(${L.glitter}, 0.85)`;
  ctx.lineWidth = Math.max(1, LL * 0.008);
  ctx.beginPath();
  ctx.moveTo(-10, vTop + LL * 0.012);
  for (let x = -10; x <= W + 10; x += 12 * k) ctx.lineTo(x, vTop + LL * 0.012 + Math.sin(x * 0.02) * LL * 0.003);
  ctx.stroke();
  ctx.restore();
  // The paddy: strips of green, each bund catching the light.
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const y = vTop + LL * 0.02 + (valleyY - vTop) * t * t;
    ctx.fillStyle = i % 2 ? 'rgba(255, 255, 200, 0.12)' : 'rgba(30, 60, 20, 0.1)';
    ctx.fillRect(0, y, W, Math.max(1, (valleyY - vTop) * 0.12 * (0.4 + t)));
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.18)';
    ctx.lineWidth = Math.max(0.6, k * 0.6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + (r() - 0.5) * LL * 0.01);
    ctx.stroke();
  }
  bananas(ctx, -20, W + 20, vTop + LL * 0.035, LL * 0.07, L.palm, 151);

  // The temple stands among the palms, its compound wall running away from it.
  const t = g.temple;
  ctx.fillStyle = L.templeShade;
  ctx.fillRect(t.x - t.w * 2.2, t.baseY - LL * 0.03, t.w * 4.4, LL * 0.03);
  ctx.fillStyle = 'rgba(255, 240, 220, 0.35)';
  ctx.fillRect(t.x - t.w * 2.2, t.baseY - LL * 0.03, t.w * 4.4, Math.max(1, k));
  gopuram(ctx, t, L, sunLeft, k);
  const palmXs = g.wide
    ? [t.x - t.w * 1.1, t.x + t.w * 0.95, t.x + t.w * 1.6, g.cx + g.spanHalf + g.sideRoom * 0.9, g.cx + g.spanHalf + g.sideRoom * 1.3]
    : [t.x - t.w * 0.85, t.x + t.w * 0.7, -LL * 0.02, W + LL * 0.04];
  palmXs.forEach((x, i) => palm(ctx, x, vTop + LL * (0.03 + (i % 2) * 0.01), LL * (g.wide ? 0.34 + r() * 0.16 : 0.26 + r() * 0.1), (r() - 0.5) * 0.5, L.palm, 160 + i));

  // The ground of the boulder field, from the valley's edge down past the player's feet: weathered sheet rock and
  // red earth between the boulders, sunlit and hazy far off, warmer and darker near.
  ctx.save();
  const ground = ctx.createLinearGradient(0, valleyY - LL * 0.04, 0, H);
  ground.addColorStop(0, L.gLit);
  ground.addColorStop(0.35, L.gMid);
  ground.addColorStop(1, L.gShade);
  ctx.fillStyle = ground;
  ctx.fillRect(0, valleyY - LL * 0.04, W, H - valleyY + LL * 0.04);
  // Low swells of sheet rock catching the light, patches of red earth, dry grass.
  for (let i = 0; i < 46; i++) {
    const t = r();
    const y = valleyY + (H - valleyY) * t;
    const x = r() * W;
    const s = LL * (0.04 + 0.22 * t) * (0.6 + r() * 0.8);
    const kind = r();
    const col = kind < 0.45 ? 'rgba(255, 234, 204, 0.2)' : kind < 0.75 ? 'rgba(150, 74, 44, 0.18)' : 'rgba(206, 172, 96, 0.2)';
    const bg = ctx.createRadialGradient(x, y, 0, x, y, s);
    bg.addColorStop(0, col);
    bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.8, s * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 240, 220, 0.12)' : 'rgba(40, 20, 16, 0.12)';
    ctx.fillRect(r() * W, valleyY + r() * (H - valleyY), 1.3 * k, 1.3 * k);
  }
  ctx.restore();

  // The field itself: heaps of rounded boulders piled two and three high, as Hampi's are, with open sheet rock and
  // green thorn scrub between them; small and hazy toward the valley, great and warm near the player. The shrines
  // and the balanced pair take their places among the heaps by depth.
  const rr = rand(171);
  const nearY = g.floorY + LL * 0.2;
  type Item = { y: number; draw: () => void };
  const items: Item[] = [
    ...g.shrines.map(s => ({ y: s.baseY, draw: () => shrine(ctx, s, L, sunLeft) })),
    { y: g.balance.baseY, draw: () => balancedPair(ctx, g.balance, L, sunLeft, k) },
  ];
  let seed = 200;
  const inMiddle = (x: number, y: number, half: number) => Math.abs(x - g.cx) < g.spanHalf + LL * 0.14 + half && y > g.hipY - LL * 0.1;
  const heaps = g.wide ? 24 : 11;
  for (let i = 0; i < heaps; i++) {
    const t = Math.pow((i + rr() * 0.8) / heaps, 0.9);
    const y = valleyY + LL * 0.02 + (nearY - valleyY) * Math.pow(t, 1.35);
    const s = LL * (0.045 + 0.26 * Math.pow(t, 1.6)) * (0.7 + rr() * 0.6);
    const x = rr() * W;
    const tiers = s > LL * 0.08 ? 2 + (rr() < 0.45 ? 1 : 0) : 1 + (rr() < 0.5 ? 1 : 0);
    if (inMiddle(x, y, s * 1.6)) continue;
    const haze = (1 - t) * 0.42;
    const far = s < LL * 0.07;
    const hs = seed;
    seed += 12;
    items.push({
      y,
      draw: () => {
        const r2 = rand(hs);
        // The bottom tier: two or three boulders shouldered together; then smaller ones balanced on them.
        let base = y;
        let width = s * (1.6 + r2() * 0.8);
        for (let tier = 0; tier < tiers; tier++) {
          const n = tier === 0 ? 2 + (r2() < 0.5 ? 1 : 0) : tier === 1 ? 1 + (r2() < 0.4 ? 1 : 0) : 1;
          const bs = s * (1 - tier * 0.28) * (0.85 + r2() * 0.3);
          for (let j = 0; j < n; j++) {
            const bx = x + (n === 1 ? (r2() - 0.5) * bs * 0.5 : (j / (n - 1) - 0.5) * width);
            const by = base - bs * (0.35 + r2() * 0.1);
            granite(ctx, bx, by, bs * (1.05 + r2() * 0.35), bs * (0.72 + r2() * 0.18), hs + tier * 4 + j, L, sunLeft, k, {
              far, shade: tier === 0 ? 0.25 : 0, haze, noShadow: tier > 0,
            });
          }
          base -= bs * 0.95;
          width *= 0.5;
        }
      },
    });
  }
  // Thorn scrub between the heaps: dark olive mounds with sunlit tops.
  const bushes = g.wide ? 30 : 12;
  for (let i = 0; i < bushes; i++) {
    const t = rr();
    const y = valleyY + LL * 0.03 + (nearY - valleyY) * Math.pow(t, 1.3);
    const s = LL * (0.02 + 0.08 * t) * (0.7 + rr() * 0.6);
    const x = rr() * W;
    if (inMiddle(x, y, s)) continue;
    const bsd = seed++;
    const haze = (1 - t) * 0.42;
    items.push({ y: y + 0.001, draw: () => scrub(ctx, x, y, s, sunLeft, bsd, haze) });
  }
  items.sort((a, b) => a.y - b.y).forEach(it => it.draw());

  grain(p, W, H, 0.045);
  eraseSoft(p, g.halo, g.feather * 3, 0.32);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The near rocks: the two great boulders the player leaps between
// ---------------------------------------------------------------------------

/**
 * One of the two stepping boulders: a great rounded dome of granite whose
 * crown, worn almost flat by the centuries, sits at the floor line under the
 * player's feet. Its shoulders round over and swell out, and its flanks run
 * down out of the picture. It is lit from the sun's side: apricot on the
 * shoulder, umber below, the flank facing the gap deep in shadow, black rain
 * streaks down its face and a rim of sunlight along the lit shoulder.
 * `maxHalf` keeps its widest point clear of its neighbour, so there is
 * always air between the two.
 */
function steppingBoulder(
  ctx: CanvasRenderingContext2D, g: FieldGeo, x: number, gapSide: 1 | -1, maxHalf: number, L: FieldLight, sunLeft: boolean, seed: number,
): void {
  const { H, LL, k } = g;
  const rx = g.topRX * LL;
  const ry = ROCK_TOP.RY * LL;
  const cy = g.floorY + ROCK_TOP.DROP * ry;
  const r = rand(seed);
  // No two boulders alike: each shoulder a little wider or narrower, a little higher or lower.
  const wL = Math.max(rx * 1.1, Math.min(rx * (1.62 + r() * 0.16), maxHalf));
  const wR = Math.max(rx * 1.1, Math.min(rx * (1.62 + r() * 0.16), maxHalf));
  const w = Math.max(wL, wR);
  const hL = LL * (0.17 + r() * 0.05);
  const hR = LL * (0.17 + r() * 0.05);
  const bottom = Math.max(H + 20, cy + LL * 0.85);
  const lx = sunLeft ? -1 : 1;

  const outline = () => {
    ctx.beginPath();
    // From the crown's edge the shoulder rounds over and out to the widest point, then the belly curves back in.
    ctx.moveTo(x - rx, cy);
    ctx.bezierCurveTo(x - rx - (wL - rx) * 0.62, cy + ry * 0.25, x - wL, cy + hL * 0.28, x - wL, hL + cy);
    ctx.bezierCurveTo(x - wL, cy + LL * 0.42, x - wL * 0.86, cy + LL * 0.64, x - wL * 0.7, bottom);
    ctx.lineTo(x + wR * 0.7, bottom);
    ctx.bezierCurveTo(x + wR * 0.86, cy + LL * 0.64, x + wR, cy + LL * 0.42, x + wR, cy + hR);
    ctx.bezierCurveTo(x + wR, cy + hR * 0.28, x + rx + (wR - rx) * 0.62, cy + ry * 0.25, x + rx, cy);
    // Over the back of the crown.
    ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI, true);
    ctx.closePath();
  };

  ctx.save();
  outline();
  // Lit like a sphere: brightest high on the sun's side, falling away into shade all round.
  const body = ctx.createRadialGradient(x + lx * w * 0.38, cy + LL * 0.05, rx * 0.06, x + lx * w * 0.12, cy + LL * 0.14, w * 1.35);
  body.addColorStop(0, L.gLit);
  body.addColorStop(0.34, L.gMid);
  body.addColorStop(0.72, L.gShade);
  body.addColorStop(1, L.gDeep);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();
  // Darkening down the flanks, away from the light.
  const down = ctx.createLinearGradient(0, cy + LL * 0.2, 0, cy + LL * 0.8);
  down.addColorStop(0, 'rgba(30, 14, 10, 0)');
  down.addColorStop(1, 'rgba(30, 14, 10, 0.4)');
  ctx.fillStyle = down;
  ctx.fillRect(x - w * 1.1, cy, w * 2.2, bottom - cy);
  // The shaded side, and the flank facing the gap deepest of all.
  const side = ctx.createLinearGradient(x + lx * w, 0, x - lx * w, 0);
  side.addColorStop(0.55, 'rgba(26, 12, 10, 0)');
  side.addColorStop(1, 'rgba(26, 12, 10, 0.3)');
  ctx.fillStyle = side;
  ctx.fillRect(x - w * 1.1, cy - ry, w * 2.2, bottom - cy + ry);
  const inner = ctx.createLinearGradient(x + gapSide * w, 0, x + gapSide * w * 0.35, 0);
  inner.addColorStop(0, 'rgba(18, 8, 6, 0.6)');
  inner.addColorStop(1, 'rgba(18, 8, 6, 0)');
  ctx.fillStyle = inner;
  ctx.fillRect(x - w * 1.1, cy, w * 2.2, bottom - cy);
  // Warm light bounced up from the rock below into the lower sun-side flank.
  const bounce = ctx.createRadialGradient(x + lx * w * 0.6, cy + LL * 0.75, 0, x + lx * w * 0.6, cy + LL * 0.75, w * 0.9);
  bounce.addColorStop(0, L.bounce);
  bounce.addColorStop(1, 'rgba(255, 180, 120, 0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(x - w * 1.1, cy, w * 2.2, bottom - cy);
  // Grain.
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 244, 228, 0.16)' : 'rgba(36, 16, 12, 0.18)';
    ctx.fillRect(x + (r() - 0.5) * w * 2, cy + r() * (bottom - cy), 1.3 * k, 1.3 * k);
  }
  // Mottling: the granite's pale and dark grains gathered in soft patches across the dome.
  for (let i = 0; i < 9; i++) {
    const mx = x + (r() - 0.5) * w * 1.6;
    const my = cy + LL * (0.04 + r() * 0.5);
    const mr = LL * (0.03 + r() * 0.06);
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
    mg.addColorStop(0, r() < 0.5 ? 'rgba(255, 236, 214, 0.14)' : 'rgba(70, 36, 26, 0.14)');
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, mr * 1.4, mr, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lichen: ochre and pale crusts on the shoulder.
  for (let i = 0; i < 4; i++) {
    const lxp = x + (r() - 0.5) * w * 1.4;
    const lyp = cy + LL * (0.05 + r() * 0.3);
    const rr = LL * (0.02 + r() * 0.035);
    const lg = ctx.createRadialGradient(lxp, lyp, 0, lxp, lyp, rr);
    lg.addColorStop(0, i % 2 ? 'rgba(214, 162, 60, 0.34)' : 'rgba(236, 228, 210, 0.3)');
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(lxp, lyp, rr * 1.5, rr * 0.8, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // A long crack running down from the shoulder.
  ctx.strokeStyle = 'rgba(30, 14, 10, 0.5)';
  ctx.lineWidth = Math.max(0.9, 1.2 * k);
  ctx.beginPath();
  let cxp = x - lx * w * (0.2 + r() * 0.3);
  let cyp = cy + LL * 0.06;
  ctx.moveTo(cxp, cyp);
  for (let i = 0; i < 6; i++) {
    cxp += (r() - 0.5) * w * 0.15;
    cyp += LL * 0.08;
    ctx.lineTo(cxp, cyp);
  }
  ctx.stroke();
  ctx.restore();

  // The rim of sunlight along the lit shoulder.
  ctx.save();
  ctx.strokeStyle = L.rim;
  ctx.lineWidth = Math.max(1.5, LL * 0.009);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const wl = lx < 0 ? wL : wR;
  const hl = lx < 0 ? hL : hR;
  ctx.moveTo(x + lx * rx, cy);
  ctx.bezierCurveTo(x + lx * (rx + (wl - rx) * 0.62), cy + ry * 0.25, x + lx * wl, cy + hl * 0.28, x + lx * wl, cy + hl * 1.05);
  ctx.stroke();
  ctx.restore();

  // The crown: worn smooth, the brightest rock in the picture, fading out into the shoulders (no rim: the dome
  // simply rolls away from under the feet).
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const tg = ctx.createRadialGradient(x + lx * rx * 0.3, cy - ry * 0.3, 0, x, cy, rx * 1.02);
  tg.addColorStop(0, L.crownHi);
  tg.addColorStop(0.55, L.gLit);
  tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = tg;
  ctx.fillRect(x - rx, cy - ry, rx * 2, ry * 2);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255, 250, 240, 0.2)' : 'rgba(90, 50, 40, 0.1)';
    ctx.fillRect(x + (r() - 0.5) * rx * 1.8, cy + (r() - 0.5) * ry * 1.8, 1.2 * k, 1.2 * k);
  }
  ctx.restore();
  // Dry grass in a crack on the boulder's outer shoulder.
  grassTuft(ctx, x - gapSide * w * 0.92, cy + LL * 0.2, LL * 0.07, L.grass, seed + 5);
}

export function paintFieldNear(p: Paper, g: FieldGeo, rocks: RockPlaces | null, time: FieldTime): void {
  const { ctx } = p;
  const L = FIELD_LIGHT[time];
  const { W, H, k, LL } = g;
  const sunLeft = g.sun.x0 < g.cx;

  // In a wide frame, boulder heaps rise at either side up the slope.
  if (g.wide) {
    g.piles.forEach((pile, pi) => pile.forEach((b, j) => {
      if (b.y - b.ry > H) return;
      granite(ctx, b.x, b.y, b.rx, b.ry, (pi ? 59 : 57) * 10 + j, L, sunLeft, k, { shade: j < 2 ? 0.5 : 0 });
    }));
  }

  if (rocks) {
    const left = Math.min(rocks.a, rocks.b);
    const right = Math.max(rocks.a, rocks.b);
    const rx = g.topRX * LL;
    const top = g.floorY;
    // The gap between the two boulders: air, falling away into shadow, a glimpse of the rock far below.
    const gx0 = left + rx;
    const gx1 = right - rx;
    const cg = ctx.createLinearGradient(0, top, 0, H);
    cg.addColorStop(0, 'rgba(60, 30, 26, 0.95)');
    cg.addColorStop(0.35, 'rgba(26, 12, 12, 1)');
    cg.addColorStop(1, 'rgba(12, 6, 8, 1)');
    ctx.fillStyle = cg;
    ctx.fillRect(gx0, top - LL * 0.01, gx1 - gx0, H - top + 20);
    const lg = ctx.createRadialGradient((left + right) / 2, top + LL * 0.55, 0, (left + right) / 2, top + LL * 0.55, LL * 0.2);
    lg.addColorStop(0, 'rgba(255, 190, 130, 0.22)');
    lg.addColorStop(1, 'rgba(255, 190, 130, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(gx0, top, gx1 - gx0, H - top);
    // The two boulders, the one farther from the middle first.
    const order = [rocks.a, rocks.b].sort((x, y) => Math.abs(y - g.cx) - Math.abs(x - g.cx));
    const maxHalf = (right - left) / 2 - LL * 0.018;
    order.forEach((x, i) => steppingBoulder(ctx, g, x, x === left ? 1 : -1, maxHalf, L, sunLeft, 731 + i * 7));
  }
  // Great boulders in the bottom corners, close to the camera, in front of the stepping boulders' outer flanks.
  const fgY = g.floorY + LL * 0.55;
  if (fgY - LL * 0.35 < H) {
    granite(ctx, -LL * 0.12, fgY + LL * 0.14, LL * 0.58, LL * 0.4, 701, L, sunLeft, k, { shade: 0.55, noShadow: true, sheets: true });
    granite(ctx, W + LL * 0.16, fgY + LL * 0.2, LL * 0.66, LL * 0.42, 702, L, sunLeft, k, { shade: 0.55, noShadow: true, sheets: true });
  }

  grain(p, W, H, 0.04);
  // Clear round the player above the crowns.
  eraseSoft(p, g.halo.filter(q => q.y < g.floorY - LL * 0.05), g.feather * 2, 0.3);
  eraseSoft(p, g.core.filter(q => q.y < g.floorY - LL * 0.06), g.feather * 0.8, 1);
}

