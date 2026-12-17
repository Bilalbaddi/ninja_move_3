/**
 * kathak-fx.ts — the floor and the body, drawn on the canvas: the painted
 * alpana circle, the ankle bells, the body as soft light, the turn trail, the
 * hold ring, the stumble tint and the 3, 2, 1.
 *
 * Pure drawing functions. The engine decides; these only draw what they are
 * told. All sizes are shares of LL in pixels (`LLpx = LL * canvas height`), so
 * the art scales with the body. Colours are precomputed once; nothing here
 * allocates per frame. The canvas is mirrored by CSS, so text is flipped back.
 */
import { IDX, type Lm } from './kathak-geometry';
import { KATHAK, withAlpha } from './kathak-palette';

const TAU = Math.PI * 2;

const C = {
  ivory: KATHAK.ivory,
  ivorySoft: withAlpha(KATHAK.ivory, 0.5),
  ivoryGlow: withAlpha(KATHAK.ivory, 0.75),
  gold: KATHAK.lampGold,
  goldSoft: withAlpha(KATHAK.lampGold, 0.35),
  brass: KATHAK.brass,
  marigold: KATHAK.marigold,
  vermilion: KATHAK.vermilion,
  maroon: KATHAK.maroon,
  coral: KATHAK.coral,
  coralSoft: withAlpha(KATHAK.coral, 0.45),
  wash: withAlpha(KATHAK.indigo, 0.35),
  shadow: 'rgba(0, 0, 0, 0.55)',
  slit: withAlpha(KATHAK.maroon, 0.85),
  rose: KATHAK.rose,
  poolCore: withAlpha(KATHAK.lampGold, 0.16),
  poolEdge: withAlpha(KATHAK.marigold, 0.06),
  poolOut: withAlpha(KATHAK.marigold, 0),
};

/** A fixed per-index jitter in 0..1, so the painted alpana never shimmers. */
function seed(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------------------
// The floor circle (alpana)
// ---------------------------------------------------------------------------

/** The alpana is this wide and this deep, in LL (about the 1 metre circle, seen in perspective). */
export const ALPANA_W_LL = 1.2;
export const ALPANA_D_LL = 0.24;
const PETALS = 8;

export interface AlpanaState {
  /** Bitmask of smudged petals (a stumble smudges one for the rest of the level). */
  smudged: number;
  /** Sideways offset of the feet from the turn start, LL, signed in screen x (for the warning glow). */
  side: number;
}

/** Which petal sits nearest a screen side: petal 0 points to +x, counting round. */
export function petalToward(sign: number): number {
  return sign >= 0 ? 0 : PETALS / 2;
}

export function drawAlpana(ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number, st: AlpanaState): void {
  const rx = (ALPANA_W_LL / 2) * LLpx;
  const ry = (ALPANA_D_LL / 2) * LLpx;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = C.ivorySoft;
  ctx.shadowBlur = 6;

  // Outer ring of rice paste: a few soft passes at uneven opacity.
  ctx.strokeStyle = C.ivory;
  for (let k = 0; k < 3; k++) {
    ctx.globalAlpha = 0.12 + 0.08 * seed(k);
    ctx.lineWidth = Math.max(1, LLpx * (0.008 + 0.005 * k));
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * (1 - k * 0.012), ry * (1 - k * 0.012), 0, 0, TAU);
    ctx.stroke();
  }

  // The fine dotted ring between the outer ring and the petals.
  ctx.fillStyle = C.ivory;
  const dots = 36;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * TAU;
    ctx.globalAlpha = 0.35 + 0.3 * seed(i + 50);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.86, Math.max(1, LLpx * 0.007), 0, TAU);
    ctx.fill();
  }

  // Eight lotus petals, marigold edged in vermilion, pointing outward in perspective.
  const glowAmt = Math.max(0, Math.min(1, (Math.abs(st.side) - 0.25) / 0.1));
  const glowPetal = petalToward(st.side);
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const baseR = 0.34;
    const tipR = 0.8;
    const bx = cx + ca * rx * baseR;
    const by = cy + sa * ry * baseR;
    const tx = cx + ca * rx * tipR;
    const ty = cy + sa * ry * tipR;
    // Petal half-width, squashed by the perspective of the floor.
    const hw = LLpx * 0.085;
    const px = -sa * hw;
    const py = ca * hw * (ALPANA_D_LL / ALPANA_W_LL);
    const smudged = (st.smudged >> i) & 1;
    const near = i === glowPetal || i === (glowPetal + 1) % PETALS || i === (glowPetal + PETALS - 1) % PETALS;
    ctx.globalAlpha = smudged ? 0.22 : 0.62 + 0.25 * seed(i + 9);
    ctx.fillStyle = i % 2 ? C.marigold : C.vermilion;
    ctx.shadowBlur = near && glowAmt > 0 ? 6 + 14 * glowAmt : 4;
    ctx.shadowColor = near && glowAmt > 0 ? C.gold : C.ivorySoft;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + px + (tx - bx) * 0.5, by + py + (ty - by) * 0.5, tx, ty);
    ctx.quadraticCurveTo(bx - px + (tx - bx) * 0.5, by - py + (ty - by) * 0.5, bx, by);
    ctx.fill();
    if (smudged) {
      // A smudge: the paste dragged sideways.
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.ellipse((bx + tx) / 2 + hw * 0.6, (by + ty) / 2, hw * 1.4, hw * 0.35, 0, 0, TAU);
      ctx.fill();
    }
  }

  // The centre: a small ivory bindu.
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = C.ivory;
  ctx.beginPath();
  ctx.ellipse(cx, cy, LLpx * 0.03, LLpx * 0.008, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The hold ring
// ---------------------------------------------------------------------------

export type HoldRingMode = 'filling' | 'flash' | 'break';

/** A ring of soft gold rising round the alpana's edge, filling clockwise. */
export function drawHoldRing(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number,
  frac: number, mode: HoldRingMode, fade: number,
): void {
  const rx = (ALPANA_W_LL / 2) * LLpx * 1.06;
  const ry = (ALPANA_D_LL / 2) * LLpx * 1.06;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.gold;
  ctx.shadowColor = C.gold;
  if (mode === 'filling') {
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = Math.max(2, LLpx * 0.02);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.stroke();
    if (frac > 0) {
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = Math.max(2.5, LLpx * 0.028);
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, frac));
      ctx.stroke();
    }
  } else if (mode === 'flash') {
    ctx.globalAlpha = Math.max(0, 1 - fade);
    ctx.lineWidth = Math.max(3, LLpx * (0.03 + 0.03 * fade));
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * (1 + 0.1 * fade), ry * (1 + 0.1 * fade), 0, 0, TAU);
    ctx.stroke();
  } else {
    // Broken: the ring falls apart into short arcs and fades.
    ctx.globalAlpha = Math.max(0, 0.7 * (1 - fade));
    ctx.lineWidth = Math.max(2, LLpx * 0.02);
    ctx.shadowBlur = 6;
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * TAU + seed(i) * 0.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + fade * LLpx * 0.03 * seed(i + 3), rx, ry, 0, a0, a0 + 0.25);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The ankle bells
// ---------------------------------------------------------------------------

export interface BellsState {
  /** Round-clock ms of the last lift of each ankle point (index 0 for 27, 1 for 28), or -Infinity. */
  liftAt0: number;
  liftAt1: number;
  /** Round-clock ms of the last clean ring, or -Infinity. */
  cleanAt: number;
  /** Round-clock ms of the last jangle, or -Infinity. */
  jangleAt: number;
}

const BELLS = 8;

function drawBellBand(
  ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, now: number,
  liftAt: number, st: BellsState, k: number,
): void {
  const rx = LLpx * 0.07;
  const ry = LLpx * 0.022;
  const jangle = now - st.jangleAt < 400 ? 1 : 0;
  const flash = Math.max(0, 1 - (now - st.cleanAt) / 700);
  const sparkle = Math.max(0, 1 - (now - liftAt) / 300);
  const jx = jangle ? (seed(Math.floor(now / 40) + k * 13) - 0.5) * 3 : 0;
  const jy = jangle ? (seed(Math.floor(now / 40) + k * 29) - 0.5) * 3 : 0;
  const cx = x + jx;
  const cy = y - LLpx * 0.02 + jy;

  // The thin red cord.
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = C.vermilion;
  ctx.lineWidth = Math.max(1, LLpx * 0.006);
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();

  const r = Math.max(2, LLpx * 0.013);
  for (let i = 0; i < BELLS; i++) {
    const a = (i / BELLS) * TAU + 0.2;
    const bx = cx + Math.cos(a) * rx;
    const by = cy + Math.sin(a) * ry + r * 0.6;
    const back = Math.sin(a) < -0.2; // the far side of the ankle sits a little dimmer
    ctx.globalAlpha = back ? 0.55 : 1;
    ctx.fillStyle = C.gold;
    ctx.shadowColor = C.gold;
    ctx.shadowBlur = 4 + 16 * Math.max(flash, sparkle);
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.ivory;
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.arc(bx - r * 0.35, by - r * 0.35, r * 0.35, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.slit;
    ctx.lineWidth = Math.max(0.8, r * 0.25);
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.45, by + r * 0.35);
    ctx.lineTo(bx + r * 0.45, by + r * 0.35);
    ctx.stroke();
  }

  // A ring of tiny sparks on a clean ring.
  if (flash > 0) {
    ctx.fillStyle = C.gold;
    ctx.shadowColor = C.gold;
    ctx.shadowBlur = 8;
    const grow = 1 - flash;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + k;
      ctx.globalAlpha = flash;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rx * (1.2 + grow), cy + Math.sin(a) * ry * (1.4 + 3 * grow), Math.max(1, r * 0.4), 0, TAU);
      ctx.fill();
    }
  }
}

/** A band of bells at each ankle point (the labels can swap, so simply one per point). */
export function drawAnkleBells(
  ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, LLpx: number, now: number, st: BellsState,
): void {
  ctx.save();
  const a = lm[IDX.L_ANKLE];
  const b = lm[IDX.R_ANKLE];
  drawBellBand(ctx, a.x * w, a.y * h, LLpx, now, st.liftAt0, st, 0);
  drawBellBand(ctx, b.x * w, b.y * h, LLpx, now, st.liftAt1, st, 1);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Level 2: the full ghungroo (three braided rows of bells round each ankle)
// ---------------------------------------------------------------------------

const GH_ROWS = 3;
const GH_PER_ROW = 9;
/** Bells round both ankles, for the bell-by-bell appearance. */
export const GHUNGROO_BELLS = 2 * GH_ROWS * GH_PER_ROW;

function drawGhungrooBand(
  ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, now: number,
  liftAt: number, st: BellsState, k: number, shown: number,
): void {
  const rx = LLpx * 0.075;
  const ry = LLpx * 0.022;
  const rowGap = LLpx * 0.026;
  const shiver = now - st.jangleAt < 400;
  const flash = Math.max(0, 1 - (now - st.cleanAt) / 700);
  const sparkle = Math.max(0, 1 - (now - liftAt) / 300);
  // A step swings the band a little, settling back over the sparkle.
  const swing = sparkle > 0 ? sparkle * Math.sin((now - liftAt) / 35) * LLpx * 0.006 : 0; // no lift yet: liftAt is -Infinity
  const jx = shiver ? (seed(Math.floor(now / 35) + k * 13) - 0.5) * 4 : 0;
  const jy = shiver ? (seed(Math.floor(now / 35) + k * 29) - 0.5) * 3 : 0;
  const cx = x + jx + swing;
  const top = y - LLpx * 0.07 + jy; // the top row sits on the lower shin, the bottom row on the ankle bone
  const r = Math.max(1.6, LLpx * 0.0115);

  for (let row = 0; row < GH_ROWS; row++) {
    const cy = top + row * rowGap;
    const rrx = rx * (1 + row * 0.04);
    // The red cord of this row.
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = C.vermilion;
    ctx.lineWidth = Math.max(1, LLpx * 0.007);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rrx, ry, 0, 0, TAU);
    ctx.stroke();
    // Rows offset by half a bell, so the three look braided.
    const offset = (row % 2) * (Math.PI / GH_PER_ROW);
    for (let i = 0; i < GH_PER_ROW; i++) {
      const n = k * GH_ROWS * GH_PER_ROW + row * GH_PER_ROW + i;
      if (n >= shown) continue;
      const a = (i / GH_PER_ROW) * TAU + offset + 0.15;
      const bx = cx + Math.cos(a) * rrx;
      const by = cy + Math.sin(a) * ry + r * 0.7;
      const back = Math.sin(a) < -0.2;
      ctx.globalAlpha = back ? 0.5 : 1;
      ctx.fillStyle = C.gold;
      ctx.shadowColor = C.gold;
      ctx.shadowBlur = 3 + 18 * Math.max(flash, sparkle * 0.8);
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.fill();
      if (back) continue; // the far bells need no detail
      ctx.shadowBlur = 0;
      ctx.fillStyle = C.ivory;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(bx - r * 0.35, by - r * 0.35, r * 0.33, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.slit;
      ctx.lineWidth = Math.max(0.7, r * 0.25);
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.45, by + r * 0.35);
      ctx.lineTo(bx + r * 0.45, by + r * 0.35);
      ctx.stroke();
    }
  }

  // A steady finish: a ring of tiny sparks round the whole band.
  if (flash > 0) {
    ctx.fillStyle = C.gold;
    ctx.shadowColor = C.gold;
    ctx.shadowBlur = 10;
    const grow = 1 - flash;
    const cy = top + rowGap;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + k;
      ctx.globalAlpha = flash;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rx * (1.25 + grow), cy + Math.sin(a) * ry * (1.6 + 4 * grow), Math.max(1, r * 0.45), 0, TAU);
      ctx.fill();
    }
  }
}

/**
 * The full ghungroo at each ankle point. `appear` (0..1) shows the bells one
 * by one, as they are tied on in the opening beat.
 */
export function drawGhungroo(
  ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, LLpx: number, now: number,
  st: BellsState, appear = 1,
): void {
  const shownBoth = Math.round(Math.max(0, Math.min(1, appear)) * GHUNGROO_BELLS);
  if (shownBoth <= 0) return;
  ctx.save();
  const a = lm[IDX.L_ANKLE];
  const b = lm[IDX.R_ANKLE];
  // One ankle fills first, then the other: interleave so both grow together.
  const half = GHUNGROO_BELLS / 2;
  const shownA = Math.min(half, Math.ceil(shownBoth / 2));
  const shownB = Math.min(half, Math.floor(shownBoth / 2));
  drawGhungrooBand(ctx, a.x * w, a.y * h, LLpx, now, st.liftAt0, st, 0, shownA);
  drawGhungrooBand(ctx, b.x * w, b.y * h, LLpx, now, st.liftAt1, st, 1, half + shownB);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Level 2: the performance floor (the alpana with an outer ring of lamp-gold dots)
// ---------------------------------------------------------------------------

export function drawPerformanceAlpana(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number, st: AlpanaState,
): void {
  drawAlpana(ctx, cx, cy, LLpx, st);
  const rx = (ALPANA_W_LL / 2) * LLpx * 1.14;
  const ry = (ALPANA_D_LL / 2) * LLpx * 1.14;
  ctx.save();
  ctx.fillStyle = C.gold;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 5;
  const dots = 44;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * TAU;
    ctx.globalAlpha = 0.45 + 0.3 * seed(i + 80);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, Math.max(1, LLpx * (i % 2 ? 0.006 : 0.009)), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The body as light
// ---------------------------------------------------------------------------

const BONES: readonly (readonly [number, number])[] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
];
const JOINTS: readonly number[] = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export function drawBodyLight(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, LLpx: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.ivory;
  ctx.shadowColor = C.ivoryGlow;
  ctx.shadowBlur = 8;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(2, LLpx * 0.02);
  for (const [i, j] of BONES) {
    const a = lm[i];
    const b = lm[j];
    if ((a.visibility ?? 1) < 0.2 || (b.visibility ?? 1) < 0.2) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  ctx.fillStyle = C.ivory;
  ctx.globalAlpha = 0.6;
  const r = Math.max(2, LLpx * 0.016);
  for (const i of JOINTS) {
    const p = lm[i];
    if ((p.visibility ?? 1) < 0.2) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, i === IDX.NOSE ? r * 1.4 : r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The turn trail: the flare of a dancer's angarkha, following the turn's progress
// ---------------------------------------------------------------------------

export function drawTurnTrail(
  ctx: CanvasRenderingContext2D, hx: number, hy: number, LLpx: number, progress: number, dirSign: number, now: number,
  colour: string = C.gold,
): void {
  if (progress <= 0) return;
  const rx = LLpx * 0.42;
  const ry = LLpx * 0.1;
  const sweep = TAU * Math.min(1, progress);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 12;
  for (let k = 0; k < 3; k++) {
    const breathe = 0.04 * Math.sin(now / 900 + k);
    ctx.globalAlpha = 0.32 - k * 0.08;
    ctx.lineWidth = Math.max(1.5, LLpx * (0.03 - k * 0.008));
    ctx.beginPath();
    ctx.ellipse(hx, hy + LLpx * (0.05 + k * 0.05), rx * (1 + k * 0.08 + breathe), ry * (1 + k * 0.15), 0,
      Math.PI / 2, Math.PI / 2 + sweep * (dirSign >= 0 ? 1 : -1), dirSign < 0);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Level 3: the stage alpana, the two-coloured trail, the ring at the turning point
// ---------------------------------------------------------------------------

/**
 * The stage alpana: the performance floor plus a third ring of small gold
 * leaves, with a faint warm pool of spotlight under it.
 */
export function drawStageAlpana(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number, st: AlpanaState,
): void {
  const rx = (ALPANA_W_LL / 2) * LLpx;
  const ry = (ALPANA_D_LL / 2) * LLpx;
  // The spotlight's pool on the floor, drawn first so the painted circle sits on it.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.7);
  pool.addColorStop(0, C.poolCore);
  pool.addColorStop(0.6, C.poolEdge);
  pool.addColorStop(1, C.poolOut);
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();

  drawPerformanceAlpana(ctx, cx, cy, LLpx, st);

  // The third ring: small gold leaves, each leaning along the ring.
  const lx = rx * 1.3;
  const ly = ry * 1.3;
  const leaves = 30;
  const len = LLpx * 0.04;
  const wid = LLpx * 0.012;
  ctx.save();
  ctx.fillStyle = C.gold;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 6;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * TAU;
    const x = cx + Math.cos(a) * lx;
    const y = cy + Math.sin(a) * ly;
    // The tangent of the squashed ellipse, so each leaf follows the ring in perspective.
    const ang = Math.atan2(Math.cos(a) * ly, -Math.sin(a) * lx);
    ctx.globalAlpha = 0.5 + 0.3 * seed(i + 140);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(a)));
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, -wid, len / 2, 0);
    ctx.quadraticCurveTo(0, wid, -len / 2, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** The turn trail on stage: lamp gold for the first full turn, rose for the turn back. */
export function drawStageTurnTrail(
  ctx: CanvasRenderingContext2D, hx: number, hy: number, LLpx: number, progress: number, dirSign: number, now: number,
  segment: 1 | 2,
): void {
  drawTurnTrail(ctx, hx, hy, LLpx, progress, dirSign, now, segment === 2 ? C.rose : C.gold);
}

/** A single soft ring of light pulsing outwards from the feet across the alpana; `frac` 0..1. */
export function drawChangeRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number, frac: number): void {
  if (frac < 0 || frac >= 1) return;
  const ease = 1 - Math.pow(1 - frac, 2);
  const rx = (ALPANA_W_LL / 2) * LLpx * (0.2 + 1.2 * ease);
  const ry = (ALPANA_D_LL / 2) * LLpx * (0.2 + 1.2 * ease);
  ctx.save();
  ctx.globalAlpha = 0.85 * (1 - frac);
  ctx.strokeStyle = C.ivory;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 16;
  ctx.lineWidth = Math.max(2, LLpx * 0.018 * (1 - 0.5 * frac));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Stumble tint, dizzy wash
// ---------------------------------------------------------------------------

/** A short coral tint at the feet, `alpha` falling from 1 to 0 over 330 ms. */
export function drawStumbleTint(ctx: CanvasRenderingContext2D, cx: number, cy: number, LLpx: number, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = C.coralSoft;
  ctx.shadowColor = C.coral;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.ellipse(cx, cy, (ALPANA_W_LL / 2) * LLpx * 0.8, (ALPANA_D_LL / 2) * LLpx * 0.9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A dark wash over the canvas while paused for dizziness. */
export function drawDizzyWash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = C.wash;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The 3, 2, 1
// ---------------------------------------------------------------------------

/**
 * The count, large, with its line under it. The canvas is mirrored by CSS, so
 * the text is flipped back about its own point.
 */
export function drawKathakCountdown(
  ctx: CanvasRenderingContext2D, w: number, n: number, line: string, cx: number, cy: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = C.shadow;
  ctx.shadowBlur = 20;
  const big = Math.round(w * 0.22);
  ctx.font = `700 ${big}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = C.gold;
  ctx.fillText(String(n), 0, 0);
  const small = Math.round(w * 0.045);
  ctx.font = `600 ${small}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = C.ivory;
  ctx.fillText(line, 0, big * 0.75);
  ctx.restore();
}
