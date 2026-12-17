/**
 * stapu-fx.ts — the floor art of the Stapu lane, drawn on the canvas.
 *
 * The engine decides; these functions only draw what they are told. The canvas
 * is flipped by CSS (scaleX(-1)), so everything is drawn in raw landmark space
 * and only text is counter-mirrored. Sizes are shares of LL in pixels so the
 * art scales with the body. No per-frame allocation beyond canvas gradients;
 * particles come from one fixed pool.
 *
 * The player's real body is the hero: in play only the two feet are marked
 * (the tapping foot in marigold, the planted foot in chalk). The full pose
 * skeleton is a development aid, drawn only when asked for.
 */
import type { LegSide, Lm } from './stapu-geometry';
import type { BoxId } from './stapu-taps';
import { HOP_ZONE_HALF_LL, type HopBox } from './stapu-hops';
import {
  STAPU_CHALK, STAPU_CORAL, STAPU_DUSK_INDIGO, STAPU_MARIGOLD, STAPU_STONE_DARK, STAPU_STONE_LIGHT, STAPU_TERRACOTTA, stapuRgba,
} from './stapu-palette';

const FONT = '"Space Grotesk", sans-serif';
/** The chalk hand for numerals and the countdown; the HUD's font module sets it. */
let chalkFont = FONT;

/** Write the court's numerals and the countdown in this font family. */
export function setStapuChalkFont(family: string): void {
  chalkFont = family || FONT;
}
const CHALK_A = stapuRgba(STAPU_CHALK, 0.88);
const CHALK_SOFT = stapuRgba(STAPU_CHALK, 0.5);
const CHALK_DUST = stapuRgba(STAPU_CHALK, 0.22);
const CHALK_GLOW = stapuRgba(STAPU_CHALK, 0.55);
const CHALK_WASH = stapuRgba(STAPU_CHALK, 0.07);

const MAX_PARTICLES = 60;
const PUFF_COUNT = 14;
const PUFF_MS = 450;
const STONE_SLIDE_MS = 260;
const SKID_FADE_MS = 1200;
const CORAL_MS = 330;
const FLASH_MS = 450;
const TRAIL_LEN = 6;

/** Box shape, LL: the tested width, the drawn depth, and the near-edge flare. */
export const BOX_W_LL = 0.2;
export const BOX_DEPTH_LL = 0.16;
const BOX_NEAR_FLARE = 1.12;
/** The cross box sits this much lower on screen, so it reads as in front. */
export const CROSS_DROP_LL = 0.04;
const HOME_W_LL = 0.22;
const HOME_DEPTH_LL = 0.14;
/** The court sits a touch below the ankle line, where the toes land. */
const COURT_DROP_LL = 0.03;
/** The faint lane strip that ties the three cells into one court. */
const STRIP_PAD_LL = 0.05;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

interface Particle { active: boolean; x: number; y: number; vx: number; vy: number; r: number; born: number }

export interface StapuFx {
  particles: Particle[];
  trailX: Float64Array;
  trailY: Float64Array;
  trailN: number;
  trailHead: number;
  /** Stone slide, in LL along the court: from, to, start time. */
  stoneFrom: number;
  stoneTo: number;
  stoneT0: number;
  stoneBox: BoxId | null;
  skidFrom: number;
  skidT0: number;
  smudged: boolean;
  slipAt: number;
  flashBox: BoxId | null;
  flashAt: number;
}

export function createStapuFx(): StapuFx {
  return {
    particles: Array.from({ length: MAX_PARTICLES }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, born: 0 })),
    trailX: new Float64Array(TRAIL_LEN),
    trailY: new Float64Array(TRAIL_LEN),
    trailN: 0,
    trailHead: 0,
    stoneFrom: 0,
    stoneTo: 0,
    stoneT0: -1e9,
    stoneBox: null,
    skidFrom: 0,
    skidT0: -1e9,
    smudged: false,
    slipAt: -1e9,
    flashBox: null,
    flashAt: -1e9,
  };
}

/** A fresh leg: clean chalk, stone at home. */
export function fxResetLeg(fx: StapuFx): void {
  fx.smudged = false;
  fx.slipAt = -1e9;
  fx.stoneFrom = fx.stoneTo = 0;
  fx.stoneT0 = -1e9;
  fx.stoneBox = null;
  fx.skidT0 = -1e9;
  fx.flashBox = null;
  fx.flashAt = -1e9;
  fx.trailN = 0;
  for (const p of fx.particles) p.active = false;
}

/** Signed court position (LL) of a box centre. */
function boxG(box: BoxId, distance: number): number {
  return box === 'side' ? distance : -distance;
}

/** Touch: the stone slides into the box. */
export function fxStoneToBox(fx: StapuFx, box: BoxId, distance: number, now: number): void {
  fx.skidFrom = fx.stoneTo;
  fx.skidT0 = now;
  fx.stoneFrom = fx.stoneTo;
  fx.stoneTo = boxG(box, distance);
  fx.stoneBox = box;
  fx.stoneT0 = now;
}

/** Slip or miss: the stone slides back home. */
export function fxStoneHome(fx: StapuFx, now: number): void {
  if (fx.stoneTo === 0) return;
  fx.stoneFrom = fx.stoneTo;
  fx.stoneTo = 0;
  fx.stoneBox = null;
  fx.stoneT0 = now;
}

/** A fresh stone at home for the next box (after a clean tap). */
export function fxStoneReset(fx: StapuFx): void {
  fx.stoneFrom = fx.stoneTo = 0;
  fx.stoneT0 = -1e9;
  fx.stoneBox = null;
}

/** A clean tap: the box lights up briefly. */
export function fxFlashBox(fx: StapuFx, box: BoxId, now: number): void {
  fx.flashBox = box;
  fx.flashAt = now;
}

/** A clean tap: a chalk puff at a canvas point. */
export function fxPuff(fx: StapuFx, x: number, y: number, LLpx: number, now: number): void {
  let made = 0;
  for (const p of fx.particles) {
    if (made >= PUFF_COUNT) break;
    if (p.active && now - p.born < PUFF_MS) continue;
    const a = (made / PUFF_COUNT) * Math.PI * 2 + Math.random() * 0.5;
    const sp = (0.25 + Math.random() * 0.35) * LLpx; // px per second
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(a) * sp;
    p.vy = -Math.abs(Math.sin(a)) * sp * 0.8;
    p.r = 2 + Math.random() * 5;
    p.born = now;
    made++;
  }
}

/** A slip: the chalk smudges for the rest of the leg, and a soft warm flash. */
export function fxSlip(fx: StapuFx, now: number): void {
  fx.smudged = true;
  fx.slipAt = now;
}

/** Push the moving foot's position onto its short trail. */
export function fxTrailPush(fx: StapuFx, x: number, y: number): void {
  fx.trailX[fx.trailHead] = x;
  fx.trailY[fx.trailHead] = y;
  fx.trailHead = (fx.trailHead + 1) % TRAIL_LEN;
  if (fx.trailN < TRAIL_LEN) fx.trailN++;
}

export function fxTrailClear(fx: StapuFx): void {
  fx.trailN = 0;
}

// ---------------------------------------------------------------------------
// Court view
// ---------------------------------------------------------------------------

export interface CourtView {
  /** Planted standing ankle, canvas px. */
  anchorX: number;
  /** Ankle floor line, canvas px. */
  floorY: number;
  /** Leg length, canvas px. */
  LLpx: number;
  /** Canvas-x direction of the free foot's own side. */
  dir: 1 | -1;
  /** Box centre distances, LL. */
  sideDist: number;
  crossDist: number;
  /** The lit box, or null. */
  lit: BoxId | null;
  /** Box width and depth, LL (default BOX_W_LL x BOX_DEPTH_LL). Must match the tested box. */
  boxW?: number;
  boxDepth?: number;
  /** Chalk line weight multiplier, for a court read from across a room (default 1). */
  bold?: number;
}

function boxWOf(v: CourtView): number { return v.boxW ?? BOX_W_LL; }
function boxDOf(v: CourtView): number { return v.boxDepth ?? BOX_DEPTH_LL; }
function lwOf(v: CourtView): number { return lineWidthFor(v.LLpx) * (v.bold ?? 1); }

/** Canvas x of a court position g (LL). */
export function courtX(v: CourtView, g: number): number {
  return v.anchorX + g * v.LLpx * v.dir;
}

/** Canvas centre y of a box. */
export function boxCenterY(v: CourtView, box: BoxId): number {
  return v.floorY + (COURT_DROP_LL + (box === 'cross' ? CROSS_DROP_LL : 0)) * v.LLpx;
}

// ---------------------------------------------------------------------------
// Chalk primitives
// ---------------------------------------------------------------------------

/** Deterministic jitter in [-1, 1], so the chalk never shimmers. */
function jit(seed: number, k: number): number {
  const s = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

const quad = new Float64Array(8);

/** Fill `quad` with a floor trapezoid: centre x, centre y, width, depth. */
function setTrapezoid(cx: number, cy: number, w: number, d: number): void {
  const near = (w * Math.sqrt(BOX_NEAR_FLARE)) / 2;
  const far = w / Math.sqrt(BOX_NEAR_FLARE) / 2;
  quad[0] = cx - far; quad[1] = cy - d / 2;
  quad[2] = cx + far; quad[3] = cy - d / 2;
  quad[4] = cx + near; quad[5] = cy + d / 2;
  quad[6] = cx - near; quad[7] = cy + d / 2;
}

/** Fill `quad` with a floor strip between two x positions. */
function setStrip(x0: number, x1: number, top: number, bottom: number): void {
  const flare = (bottom - top) * 0.12;
  const l = Math.min(x0, x1);
  const r = Math.max(x0, x1);
  quad[0] = l + flare; quad[1] = top;
  quad[2] = r - flare; quad[3] = top;
  quad[4] = r + flare; quad[5] = bottom;
  quad[6] = l - flare; quad[7] = bottom;
}

function tracePoly(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  ctx.beginPath();
  ctx.moveTo(quad[0] + ox, quad[1] + oy);
  ctx.lineTo(quad[2] + ox, quad[3] + oy);
  ctx.lineTo(quad[4] + ox, quad[5] + oy);
  ctx.lineTo(quad[6] + ox, quad[7] + oy);
  ctx.closePath();
}

/** Hand-drawn chalk outline of `quad`: two offset strokes, a dust pass, a glow. */
function chalkQuad(ctx: CanvasRenderingContext2D, seed: number, lw: number, dashed: boolean, color = CHALK_A): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = CHALK_GLOW;
  ctx.shadowBlur = 5;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.setLineDash(dashed ? [lw * 3, lw * 2.5] : []);
  for (let pass = 0; pass < 2; pass++) {
    tracePoly(ctx, jit(seed, pass * 2) * 1.5, jit(seed, pass * 2 + 1) * 1.5);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.setLineDash([1, 6]);
  ctx.lineWidth = lw * 2.2;
  ctx.strokeStyle = CHALK_DUST;
  tracePoly(ctx, 0, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Draw text the right way round on the CSS-flipped canvas. */
function mirroredText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, sizePx: number, color: string, weight = 700): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-1, 1);
  ctx.font = `${weight} ${Math.round(sizePx)}px ${chalkFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function lineWidthFor(LLpx: number): number {
  return Math.max(2, 0.012 * LLpx);
}

// ---------------------------------------------------------------------------
// The court
// ---------------------------------------------------------------------------

/** The faint lane strip: one chalk court holding home and both boxes. */
function drawStrip(ctx: CanvasRenderingContext2D, v: CourtView): void {
  const L = v.LLpx;
  const reach = Math.max(v.sideDist, v.crossDist) + boxWOf(v) / 2 + STRIP_PAD_LL;
  const top = v.floorY + (COURT_DROP_LL - boxDOf(v) / 2 - STRIP_PAD_LL * 0.6) * L;
  const bottom = v.floorY + (COURT_DROP_LL + CROSS_DROP_LL + boxDOf(v) / 2 + STRIP_PAD_LL * 0.6) * L;
  setStrip(courtX(v, -reach), courtX(v, reach), top, bottom);
  ctx.save();
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.035);
  tracePoly(ctx, 0, 0);
  ctx.fill();
  ctx.restore();
  chalkQuad(ctx, 9, lwOf(v) * 0.7, false, stapuRgba(STAPU_CHALK, 0.32));
}

function drawHome(ctx: CanvasRenderingContext2D, v: CourtView, now: number, fx: StapuFx): void {
  const L = v.LLpx;
  const cx = v.anchorX;
  const cy = v.floorY + COURT_DROP_LL * L;
  // The slow breathing ring under the planted foot.
  const breathe = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * 0.25);
  const rr = HOME_W_LL * L * (0.55 + 0.05 * breathe);
  ctx.save();
  const ring = ctx.createRadialGradient(cx, cy, rr * 0.6, cx, cy, rr);
  ring.addColorStop(0, stapuRgba(STAPU_CHALK, 0));
  ring.addColorStop(0.8, stapuRgba(STAPU_CHALK, 0.06 + 0.06 * breathe));
  ring.addColorStop(1, stapuRgba(STAPU_CHALK, 0));
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  setTrapezoid(cx, cy, HOME_W_LL * L, HOME_DEPTH_LL * L);
  chalkQuad(ctx, 3, lwOf(v) * 0.85, true, CHALK_SOFT);

  if (fx.smudged) {
    // A wiped, blurred stroke across the free-foot edge of the home square.
    const ex = cx + (HOME_W_LL / 2) * L * v.dir;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = stapuRgba(STAPU_CHALK, 0.45);
    ctx.shadowBlur = 10;
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.24);
    ctx.lineWidth = lineWidthFor(L) * 4;
    ctx.beginPath();
    ctx.moveTo(ex - 0.05 * L * v.dir, cy - 0.09 * L);
    ctx.lineTo(ex + 0.07 * L * v.dir, cy + 0.07 * L);
    ctx.stroke();
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.12);
    ctx.lineWidth = lineWidthFor(L) * 7;
    ctx.beginPath();
    ctx.moveTo(ex - 0.02 * L * v.dir, cy - 0.06 * L);
    ctx.lineTo(ex + 0.1 * L * v.dir, cy + 0.04 * L);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBox(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, now: number, fx: StapuFx): void {
  const L = v.LLpx;
  const dist = box === 'side' ? v.sideDist : v.crossDist;
  const cx = courtX(v, boxG(box, dist));
  const cy = boxCenterY(v, box);
  const w = boxWOf(v) * L;
  const d = boxDOf(v) * L;
  const lw = lwOf(v);
  const bold = v.bold ?? 1;
  const lit = v.lit === box;
  const flashAge = fx.flashBox === box ? now - fx.flashAt : FLASH_MS;
  const flash = flashAge >= 0 && flashAge < FLASH_MS ? 1 - flashAge / FLASH_MS : 0;

  // A faint chalk wash, so the box reads as drawn on the floor.
  setTrapezoid(cx, cy, w, d);
  ctx.save();
  ctx.fillStyle = CHALK_WASH;
  tracePoly(ctx, 0, 0);
  ctx.fill();
  ctx.restore();

  if (lit) {
    // A gentle golden pulse at 0.8 Hz: obvious from three metres, never loud.
    const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * 0.8);
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.95);
    glow.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.2 + 0.1 * pulse));
    glow.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.95, d * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stapuRgba(STAPU_MARIGOLD, 0.24 + 0.12 * pulse);
    tracePoly(ctx, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  if (flash > 0) {
    ctx.save();
    ctx.shadowColor = stapuRgba(STAPU_CHALK, 0.9);
    ctx.shadowBlur = 24 * flash;
    ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.45 * flash);
    tracePoly(ctx, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  if (lit) {
    ctx.save();
    ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.85);
    ctx.shadowBlur = 14 * bold;
    ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.95);
    ctx.lineWidth = lw * 1.3;
    ctx.lineJoin = 'round';
    tracePoly(ctx, 0, 0);
    ctx.stroke();
    ctx.restore();
  }
  chalkQuad(ctx, box === 'side' ? 1 : 2, lw, false, lit ? CHALK_A : stapuRgba(STAPU_CHALK, 0.62));
  mirroredText(
    ctx, box === 'side' ? '1' : '2', cx, cy, d * (bold > 1 ? 0.62 : 0.55),
    lit ? stapuRgba(STAPU_CHALK, 0.95) : stapuRgba(STAPU_CHALK, 0.42), 700,
  );
}

function easeOut(u: number): number {
  const k = u <= 0 ? 0 : u >= 1 ? 1 : u;
  return 1 - (1 - k) * (1 - k) * (1 - k);
}

function drawStone(ctx: CanvasRenderingContext2D, v: CourtView, fx: StapuFx, now: number): void {
  const L = v.LLpx;
  const u = easeOut((now - fx.stoneT0) / STONE_SLIDE_MS);
  const g = fx.stoneFrom + (fx.stoneTo - fx.stoneFrom) * u;
  const homeY = v.floorY + (COURT_DROP_LL + HOME_DEPTH_LL * 0.3) * L;
  const targetY = fx.stoneBox ? boxCenterY(v, fx.stoneBox) : homeY;
  const fromY = fx.stoneFrom === 0 ? homeY : boxCenterY(v, fx.stoneFrom > 0 ? 'side' : 'cross');
  const y = fromY + (targetY - fromY) * u;
  const x = courtX(v, g);

  // The skid it leaves on the floor.
  const skidAge = now - fx.skidT0;
  if (skidAge < SKID_FADE_MS) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.2 * (1 - skidAge / SKID_FADE_MS));
    ctx.lineWidth = 0.014 * L;
    ctx.beginPath();
    ctx.moveTo(courtX(v, fx.skidFrom), fromY);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  const rx = 0.048 * L;
  const ry = 0.027 * L;
  ctx.save();
  // Soft contact shadow.
  const sh = ctx.createRadialGradient(x, y + ry * 0.5, 0, x, y + ry * 0.5, rx * 1.3);
  sh.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.5, rx * 1.3, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a flat river stone.
  const grad = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.4, y + ry);
  grad.addColorStop(0, STAPU_STONE_LIGHT);
  grad.addColorStop(1, STAPU_STONE_DARK);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Painted stripe.
  ctx.strokeStyle = STAPU_TERRACOTTA;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, ry * 0.32);
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.5, y + ry * 0.22);
  ctx.lineTo(x + rx * 0.5, y - ry * 0.22);
  ctx.stroke();
  // Highlight.
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.45);
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.35, y - ry * 0.42, rx * 0.24, ry * 0.18, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, fx: StapuFx, now: number, LLpx: number): void {
  ctx.save();
  for (const p of fx.particles) {
    if (!p.active) continue;
    const age = now - p.born;
    if (age >= PUFF_MS || age < 0) { p.active = false; continue; }
    const s = age / 1000;
    const x = p.x + p.vx * s;
    const y = p.y + p.vy * s + 0.9 * LLpx * s * s; // falls as it spreads
    ctx.globalAlpha = 0.65 * (1 - age / PUFF_MS);
    ctx.fillStyle = p.r < 3.2 ? STAPU_MARIGOLD : STAPU_CHALK;
    ctx.beginPath();
    ctx.arc(x, y, p.r * (1 + age / PUFF_MS), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCoral(ctx: CanvasRenderingContext2D, v: CourtView, fx: StapuFx, now: number): void {
  const age = now - fx.slipAt;
  if (age < 0 || age >= CORAL_MS) return;
  const a = 0.28 * (1 - age / CORAL_MS);
  const r = 0.5 * v.LLpx;
  ctx.save();
  const grad = ctx.createRadialGradient(v.anchorX, v.floorY, 0, v.anchorX, v.floorY, r);
  grad.addColorStop(0, stapuRgba(STAPU_CORAL, a));
  grad.addColorStop(1, stapuRgba(STAPU_CORAL, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(v.anchorX, v.floorY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The body
// ---------------------------------------------------------------------------

const BONES: readonly (readonly [number, number])[] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [27, 31], [24, 26], [26, 28], [28, 32],
];
const JOINTS: readonly number[] = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];

/**
 * A thin, quiet skeleton: used while calibrating (so the player can see they
 * are found) and, with `debugPose`, during play.
 */
export function drawBodyGlow(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, LLpx: number | null): void {
  const L = LLpx ?? h * 0.25;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.4);
  ctx.lineWidth = Math.max(1.5, 0.008 * L);
  for (const [i, j] of BONES) {
    const a = lm[i];
    const b = lm[j];
    if (!a || !b || (a.visibility ?? 1) < 0.3 || (b.visibility ?? 1) < 0.3) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.7);
  const r = Math.max(2, 0.009 * L);
  for (const i of JOINTS) {
    const p = lm[i];
    if (!p || (p.visibility ?? 1) < 0.3) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Small rings at the two feet: the tapping foot in marigold, the planted foot in chalk. */
function drawFootMarkers(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, L: number, freeFoot: LegSide): void {
  const free = freeFoot === 'left' ? [27, 31] : [28, 32];
  const stand = freeFoot === 'left' ? [28, 32] : [27, 31];
  const at = (pair: number[]) => {
    const a = lm[pair[0]];
    const t = lm[pair[1]];
    const tv = t && (t.visibility ?? 1) >= 0.4;
    return { x: (tv ? (a.x + t.x) / 2 : a.x) * w, y: (tv ? (a.y + t.y) / 2 : a.y) * h };
  };
  const f = at(free);
  const s = at(stand);
  ctx.save();
  // Planted foot: a quiet chalk ring.
  ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.55);
  ctx.lineWidth = Math.max(1.5, 0.007 * L);
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 0.045 * L, 0.022 * L, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Tapping foot: a warm marigold ring with a soft core.
  const core = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 0.055 * L);
  core.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.35));
  core.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(f.x, f.y, 0.06 * L, 0.03 * L, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.9);
  ctx.lineWidth = Math.max(2, 0.009 * L);
  ctx.beginPath();
  ctx.ellipse(f.x, f.y, 0.05 * L, 0.025 * L, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx: CanvasRenderingContext2D, fx: StapuFx, LLpx: number): void {
  if (fx.trailN < 2) return;
  ctx.save();
  ctx.fillStyle = STAPU_MARIGOLD;
  for (let k = 0; k < fx.trailN; k++) {
    const idx = (fx.trailHead - fx.trailN + k + TRAIL_LEN) % TRAIL_LEN;
    const age = fx.trailN - k; // 1 = newest
    ctx.globalAlpha = 0.22 * (1 - age / (TRAIL_LEN + 1));
    ctx.beginPath();
    ctx.arc(fx.trailX[idx], fx.trailY[idx], Math.max(2, 0.02 * LLpx) * (1 - age / (TRAIL_LEN + 2)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------

export interface FloorFrame {
  court: CourtView | null;
  body: readonly Lm[] | null;
  /** The tapping foot, for the foot markers. */
  freeFoot?: LegSide;
  /** Draw the full skeleton instead of the foot markers (development only). */
  debugPose?: boolean;
  held: boolean;
}

/** Draw one frame of the floor. Clears the canvas first. */
export function drawStapuFloor(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, fx: StapuFx, f: FloorFrame): void {
  ctx.clearRect(0, 0, w, h);
  const v = f.court;
  if (v) {
    drawSunPatch(ctx, v);
    drawCoral(ctx, v, fx, now);
    drawStrip(ctx, v);
    drawDoodles(ctx, v);
    drawHome(ctx, v, now, fx);
    drawBox(ctx, v, 'side', now, fx);
    drawBox(ctx, v, 'cross', now, fx);
    drawHopArrow(ctx, v, now);
    drawSparkles(ctx, v, now);
    drawStone(ctx, v, fx, now);
  }
  if (f.body) {
    const L = v ? v.LLpx : h * 0.25;
    if (f.debugPose) drawBodyGlow(ctx, f.body, w, h, L);
    if (v) drawTrail(ctx, fx, L);
    if (f.freeFoot) drawFootMarkers(ctx, f.body, w, h, L, f.freeFoot);
  }
  drawParticles(ctx, fx, now, v ? v.LLpx : h * 0.25);
  if (f.held) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, w, h);
  }
}

// ---------------------------------------------------------------------------
// Lane decor (Level 1): the afternoon floor around the small court
// ---------------------------------------------------------------------------

/** A soft patch of afternoon sun on the floor, so the court sits in light. */
function drawSunPatch(ctx: CanvasRenderingContext2D, v: CourtView): void {
  const L = v.LLpx;
  const cx = v.anchorX;
  const cy = v.floorY + (COURT_DROP_LL + 0.02) * L;
  const rx = 1.0 * L;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.24);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.16));
  g.addColorStop(0.6, stapuRgba(STAPU_MARIGOLD, 0.07));
  g.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Two little chalk doodles the lane kids drew beside the court: a sun and a star. */
function drawDoodles(ctx: CanvasRenderingContext2D, v: CourtView): void {
  const L = v.LLpx;
  const y = v.floorY + (COURT_DROP_LL + 0.02) * L;
  const reach = Math.max(v.sideDist, v.crossDist) + boxWOf(v) / 2 + STRIP_PAD_LL + 0.09;
  const lw = Math.max(1.5, 0.008 * L);
  ctx.save();
  ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.42);
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  // The sun, beside the side box.
  const sx = courtX(v, reach);
  const r = 0.03 * L;
  ctx.beginPath();
  ctx.ellipse(sx, y, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(sx + Math.cos(a) * r * 2.1, y + Math.sin(a) * r * 1.15);
    ctx.stroke();
  }
  // The star, beside the cross box.
  const tx = courtX(v, -reach);
  const s = 0.045 * L;
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    const px = tx + Math.cos(a) * s;
    const py = y + Math.sin(a) * s * 0.55;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** A dashed chalk hop-arc from the resting foot to the glowing box, marching gently. */
function drawHopArrow(ctx: CanvasRenderingContext2D, v: CourtView, now: number): void {
  if (!v.lit) return;
  const L = v.LLpx;
  const side = v.lit === 'side';
  const dist = side ? v.sideDist : v.crossDist;
  const g0 = 0.24;
  const g1 = side ? dist - boxWOf(v) / 2 - 0.02 : -(dist - boxWOf(v) / 2 - 0.02);
  const y0 = v.floorY + COURT_DROP_LL * L;
  const y1 = boxCenterY(v, v.lit);
  const x0 = courtX(v, g0);
  const x1 = courtX(v, g1);
  const lift = (side ? 0.09 : 0.2) * L;
  const cx = (x0 + x1) / 2;
  const cy = Math.min(y0, y1) - lift;
  const lw = Math.max(2, 0.011 * L) * (v.bold ?? 1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.8);
  ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.6);
  ctx.shadowBlur = 6;
  ctx.lineWidth = lw;
  ctx.setLineDash([lw * 1.4, lw * 2.6]);
  ctx.lineDashOffset = -(now / 28);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  // The arrowhead, along the curve's end tangent.
  const ang = Math.atan2(y1 - cy, x1 - cx);
  const hs = 0.035 * L;
  ctx.beginPath();
  ctx.moveTo(x1 - Math.cos(ang - 0.5) * hs, y1 - Math.sin(ang - 0.5) * hs);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(ang + 0.5) * hs, y1 - Math.sin(ang + 0.5) * hs);
  ctx.stroke();
  ctx.restore();
}

/** Three small gold sparkles twinkling in the glowing box. */
function drawSparkles(ctx: CanvasRenderingContext2D, v: CourtView, now: number): void {
  if (!v.lit) return;
  const L = v.LLpx;
  const dist = v.lit === 'side' ? v.sideDist : v.crossDist;
  const cx = courtX(v, v.lit === 'side' ? dist : -dist);
  const cy = boxCenterY(v, v.lit);
  const spots = [[-0.06, -0.045, 0], [0.065, -0.02, 1.9], [0.02, 0.05, 3.7]];
  ctx.save();
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.95);
  ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.95);
  ctx.shadowBlur = 8;
  for (const [dx, dy, phase] of spots) {
    const k = 0.5 + 0.5 * Math.sin(now / 260 + phase);
    const s = (0.008 + 0.014 * k) * L;
    const x = cx + dx * L;
    const y = cy + dy * L;
    ctx.globalAlpha = 0.35 + 0.65 * k;
    ctx.beginPath();
    ctx.moveTo(x, y - s * 1.6);
    ctx.quadraticCurveTo(x, y, x + s * 1.6, y);
    ctx.quadraticCurveTo(x, y, x, y + s * 1.6);
    ctx.quadraticCurveTo(x, y, x - s * 1.6, y);
    ctx.quadraticCurveTo(x, y, x, y - s * 1.6);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The 3, 2, 1 — large, counter-mirrored, with one line under it. */
export function drawStapuCountdown(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, centerX = w / 2, centerY = h / 2): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 24;
  const size = Math.round(Math.min(w, h) * 0.26);
  mirroredText(ctx, n > 0 ? String(n) : '', centerX, centerY, size, STAPU_CHALK, 700);
  mirroredText(ctx, line.toUpperCase(), centerX, centerY + size * 0.72, Math.max(16, Math.round(Math.min(w, h) * 0.034)), STAPU_MARIGOLD, 600);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Level 2: the growing court ("the champion draws a bigger court")
// ---------------------------------------------------------------------------
//
// The whole big court is chalked out at the start of each leg, as far as the
// camera can show it: a long lane with a faint guide rung at every distance the
// box can move to, and the champion's double line and crown at the far end.
// The rungs are drawn in one after another, outward from the foot, as if the
// champion were chalking them there and then.
//
// As the player clears distances the lane fills in behind the box like a
// ladder: a solid rung and a chalk numeral for every step, over a warm wash of
// "ground won". The open box glows, with chalk chevrons beyond it pointing
// further out. A new box is chalked in stroke by stroke with a chalk stick at
// the tip. A closed box dims to a dashed outline (no red, no sound), and a
// marigold star marks the farthest step. A stored best stands as a small
// pennant with the word "best".

/** A new box is chalked in, stroke by stroke, over this long. */
const CHALK_IN_MS = 360;
/** A closed box dims over this long. */
const CLOSE_DIM_MS = 450;
/** The court is drawn out over this long at the start of a leg. */
const COURT_DRAW_MS = 1500;
/** The step between distances, LL. */
const GROW_STEP_LL = 0.1;
const GROW_PAD_LL = 0.06;

export interface GrowTrailBox {
  /** Distance, LL. */
  d: number;
  /** When it was cleared (play clock). */
  at: number;
}

export interface GrowBox {
  /** Cleared distances this leg, nearest first; numeral = index + 1. */
  trail: GrowTrailBox[];
  /** The open (or last offered) box distance, LL. */
  current: number;
  /** When the current box started being chalked. */
  chalkT0: number;
  closed: boolean;
  closedAt: number;
  /** The player's stored best for this box and standing leg, LL; null when none. */
  best: number | null;
  /** The farthest distance this box can be offered this leg, LL. */
  top: number;
}

export interface StapuGrowCourt {
  side: GrowBox;
  cross: GrowBox;
  /** When this leg's court was drawn out. */
  drawnAt: number;
}

function freshGrowBox(d: number, now: number, best: number | null, top: number): GrowBox {
  return { trail: [], current: d, chalkT0: now, closed: false, closedAt: -1e9, best, top: Math.max(d, top) };
}

export function createGrowCourt(): StapuGrowCourt {
  return { side: freshGrowBox(0.5, -1e9, null, 0.5), cross: freshGrowBox(0.5, -1e9, null, 0.5), drawnAt: -1e9 };
}

/** A fresh leg: the whole court is drawn out to `tops`, both boxes at their start distance. */
export function growCourtReset(
  gc: StapuGrowCourt, now: number, start: number, best: { side: number | null; cross: number | null },
  tops: { side: number; cross: number } = { side: start, cross: start },
): void {
  gc.drawnAt = now;
  // The first boxes are chalked in once the court's rungs reach them.
  const firstBoxAt = now + COURT_DRAW_MS * 0.25;
  gc.side = freshGrowBox(start, firstBoxAt, best.side, tops.side);
  gc.cross = freshGrowBox(start, firstBoxAt, best.cross, tops.cross);
}

/** A clean tap below the top: the box moves out, the cleared step stays behind as a rung. */
export function growCourtAdvance(gc: StapuGrowCourt, box: BoxId, next: number, now: number): void {
  const b = gc[box];
  b.trail.push({ d: b.current, at: now });
  b.current = next;
  b.chalkT0 = now;
}

/** A box closes: quiet and kind, the box just dims. A clean tap at the top counts as cleared. */
export function growCourtClose(gc: StapuGrowCourt, box: BoxId, now: number, cleared = false): void {
  const b = gc[box];
  if (cleared && !b.trail.some(t => Math.abs(t.d - b.current) < 1e-6)) b.trail.push({ d: b.current, at: now });
  b.closed = true;
  b.closedAt = now;
}

/** Stroke the first `u` (0..1) of `quad`'s outline; returns the tip of the stroke. */
function chalkQuadPartial(ctx: CanvasRenderingContext2D, u: number, lw: number, color: string): { x: number; y: number } {
  const len = (i: number) => {
    const j = (i + 1) % 4;
    return Math.hypot(quad[j * 2] - quad[i * 2], quad[j * 2 + 1] - quad[i * 2 + 1]);
  };
  const total = len(0) + len(1) + len(2) + len(3);
  let left = total * Math.max(0, Math.min(1, u));
  let tx = quad[0];
  let ty = quad[1];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = CHALK_GLOW;
  ctx.shadowBlur = 6;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  for (let i = 0; i < 4 && left > 0; i++) {
    const j = (i + 1) % 4;
    const l = len(i);
    const k = Math.min(1, left / l);
    tx = quad[i * 2] + (quad[j * 2] - quad[i * 2]) * k;
    ty = quad[i * 2 + 1] + (quad[j * 2 + 1] - quad[i * 2 + 1]) * k;
    ctx.lineTo(tx, ty);
    left -= l;
  }
  ctx.stroke();
  ctx.restore();
  return { x: tx, y: ty };
}

/** A stick of chalk, writing at (x, y), with a little puff of dust. */
function drawChalkStick(ctx: CanvasRenderingContext2D, x: number, y: number, L: number, now: number): void {
  const len = 0.07 * L;
  const wid = Math.max(3, 0.018 * L);
  ctx.save();
  ctx.lineCap = 'round';
  // Dust where it touches.
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.55);
  for (let i = 0; i < 4; i++) {
    const a = now / 90 + i * 1.7;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 0.018 * L, y + Math.sin(a) * 0.01 * L, Math.max(1.2, 0.006 * L), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = STAPU_CHALK;
  ctx.lineWidth = wid;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - len * 0.45, y - len * 0.9);
  ctx.stroke();
  ctx.restore();
}

/** Lane geometry: the top and bottom of the whole big court, px. */
function laneTopBottom(v: CourtView): { top: number; bottom: number } {
  const L = v.LLpx;
  return {
    top: v.floorY + (COURT_DROP_LL - boxDOf(v) / 2 - GROW_PAD_LL * 0.7) * L,
    bottom: v.floorY + (COURT_DROP_LL + CROSS_DROP_LL + boxDOf(v) / 2 + GROW_PAD_LL * 0.7) * L,
  };
}

/** The court's x at a signed distance, clipped to the court's drawn-out extent so far. */
function drawnOut(gc: StapuGrowCourt, now: number): number {
  const u = (now - gc.drawnAt) / COURT_DRAW_MS;
  return u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * (1 - u);
}

/** The long golden light of the low sun, laid across the floor under the court. */
function drawGoldenBeam(ctx: CanvasRenderingContext2D, v: CourtView, gc: StapuGrowCourt): void {
  const L = v.LLpx;
  const x0 = courtX(v, -(gc.cross.top + 0.4));
  const x1 = courtX(v, gc.side.top + 0.4);
  const cy = v.floorY + (COURT_DROP_LL + 0.03) * L;
  const cx = (x0 + x1) / 2;
  const rx = Math.abs(x1 - x0) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.16);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.2));
  g.addColorStop(0.55, stapuRgba(STAPU_MARIGOLD, 0.1));
  g.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The long lane of the big court, drawn out from the foot to both far ends. */
function drawBigLane(ctx: CanvasRenderingContext2D, v: CourtView, gc: StapuGrowCourt, now: number): void {
  const L = v.LLpx;
  const k = drawnOut(gc, now);
  const sideEnd = (gc.side.top + boxWOf(v) / 2 + GROW_PAD_LL) * k;
  const crossEnd = (gc.cross.top + boxWOf(v) / 2 + GROW_PAD_LL) * k;
  const { top, bottom } = laneTopBottom(v);
  setStrip(courtX(v, -crossEnd), courtX(v, sideEnd), top, bottom);
  ctx.save();
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.04);
  tracePoly(ctx, 0, 0);
  ctx.fill();
  ctx.restore();
  chalkQuad(ctx, 21, lwOf(v) * 0.75, false, stapuRgba(STAPU_CHALK, 0.4));

  // The champion's end lines: a double rule and a little chalk crown.
  if (k >= 1) {
    for (const box of ['side', 'cross'] as const) {
      const end = gc[box].top + boxWOf(v) / 2 + GROW_PAD_LL * 0.45;
      const x = courtX(v, boxG(box, end));
      const xo = x + (box === 'side' ? 1 : -1) * v.dir * 0.022 * L;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.55);
      ctx.lineWidth = lwOf(v) * 0.8;
      for (const xx of [x, xo]) {
        ctx.beginPath();
        ctx.moveTo(xx, top + 0.015 * L);
        ctx.lineTo(xx, bottom - 0.015 * L);
        ctx.stroke();
      }
      ctx.restore();
      drawChalkCrown(ctx, (x + xo) / 2, top - 0.045 * L, 0.05 * L, stapuRgba(STAPU_MARIGOLD, 0.85));
    }
  }
}

/** A small chalk crown, the champion's mark at the end of the court. */
function drawChalkCrown(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y + s * 0.3);
  ctx.lineTo(x - s * 0.55, y - s * 0.25);
  ctx.lineTo(x - s * 0.25, y + s * 0.02);
  ctx.lineTo(x, y - s * 0.38);
  ctx.lineTo(x + s * 0.25, y + s * 0.02);
  ctx.lineTo(x + s * 0.55, y - s * 0.25);
  ctx.lineTo(x + s * 0.5, y + s * 0.3);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/** A rung across the lane at distance d of a box: solid (cleared) or a faint dotted guide. */
function drawRung(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, d: number, solid: boolean, alpha: number): void {
  const L = v.LLpx;
  const x = courtX(v, boxG(box, d));
  const cy = boxCenterY(v, box);
  const half = boxDOf(v) * L * 0.5;
  const lw = lwOf(v);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = stapuRgba(STAPU_CHALK, alpha);
  if (solid) {
    ctx.shadowColor = CHALK_GLOW;
    ctx.shadowBlur = 4;
    ctx.lineWidth = lw * 0.9;
  } else {
    ctx.lineWidth = lw * 0.7;
    ctx.setLineDash([lw * 0.6, lw * 2.2]);
  }
  ctx.beginPath();
  ctx.moveTo(x + jit(d * 31, 1) * 1.2, cy - half);
  ctx.lineTo(x + jit(d * 31, 2) * 1.2, cy + half);
  ctx.stroke();
  ctx.restore();
}

/** The ground won: a warm wash and solid rungs, with a chalk numeral under each cleared step. */
function drawGroundWon(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, b: GrowBox, now: number): void {
  if (b.trail.length === 0) return;
  const L = v.LLpx;
  const cy = boxCenterY(v, box);
  const half = boxDOf(v) * L * 0.5;
  const nearG = b.trail[0].d - boxWOf(v) / 2;
  const farG = b.closed ? b.trail[b.trail.length - 1].d + GROW_STEP_LL / 2 : b.current - boxWOf(v) / 2;
  const xa = courtX(v, boxG(box, nearG));
  const xb = courtX(v, boxG(box, farG));
  ctx.save();
  const g = ctx.createLinearGradient(xa, 0, xb, 0);
  g.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.05));
  g.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0.2));
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(xa, xb), cy - half, Math.abs(xb - xa), half * 2);
  ctx.restore();
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const age = now - t.at;
    const fresh = age >= 0 && age < 500 ? 1 - age / 500 : 0;
    drawRung(ctx, v, box, t.d, true, 0.7 + 0.3 * fresh);
    // The numeral sits below the lane for the cross box, above it for the side box.
    const x = courtX(v, boxG(box, t.d));
    const ny = box === 'cross' ? cy + half + 0.05 * L : cy - half - 0.05 * L;
    mirroredText(ctx, String(i + 1), x, ny, Math.max(13, 0.085 * L), stapuRgba(STAPU_CHALK, 0.8 + 0.2 * fresh), 700);
  }
}

/** Faint guide rungs at every distance still ahead, appearing one by one as the court is drawn. */
function drawGuides(ctx: CanvasRenderingContext2D, v: CourtView, gc: StapuGrowCourt, box: BoxId, now: number): void {
  const b = gc[box];
  const steps = Math.round((b.top - 0.5) / GROW_STEP_LL);
  const k = drawnOut(gc, now);
  for (let s = 0; s <= steps; s++) {
    const d = Math.round((0.5 + s * GROW_STEP_LL) * 100) / 100;
    if (d <= b.current + 1e-6 && !(b.closed && d > b.current - 1e-6)) continue;
    if ((d + boxWOf(v) / 2) / (b.top + boxWOf(v) / 2 + GROW_PAD_LL) > k) continue;
    drawRung(ctx, v, box, d, false, 0.32);
  }
}

/** Chalk chevrons beyond the glowing box, marching outward: further out. */
function drawChevrons(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, b: GrowBox, now: number): void {
  if (b.closed || b.current >= b.top - 1e-6) return;
  const L = v.LLpx;
  const cy = boxCenterY(v, box);
  const s = 0.03 * L;
  const outward = (box === 'side' ? 1 : -1) * v.dir;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, 0.01 * L);
  for (let i = 0; i < 3; i++) {
    const phase = ((now / 900 + i / 3) % 1);
    const g = b.current + boxWOf(v) / 2 + 0.04 + phase * 0.14;
    if (g > b.top + boxWOf(v) / 2) continue;
    const x = courtX(v, boxG(box, g));
    ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.75 * Math.sin(Math.PI * phase));
    ctx.beginPath();
    ctx.moveTo(x - outward * s * 0.5, cy - s);
    ctx.lineTo(x + outward * s * 0.5, cy);
    ctx.lineTo(x - outward * s * 0.5, cy + s);
    ctx.stroke();
  }
  ctx.restore();
}

/** A five-pointed chalk star. */
function drawChalkStar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, fill: string): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? s : s * 0.45;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.14);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawGrowBox(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, b: GrowBox, now: number, fx: StapuFx): void {
  const L = v.LLpx;
  const lw = lwOf(v);
  const cx = courtX(v, boxG(box, b.current));
  const cy = boxCenterY(v, box);
  const w = boxWOf(v) * L;
  const d = boxDOf(v) * L;
  setTrapezoid(cx, cy, w, d);

  if (b.closed) {
    // Quiet and kind: the box that could not be reached dims to a dashed outline.
    const k = Math.max(0, Math.min(1, (now - b.closedAt) / CLOSE_DIM_MS));
    const reachedTop = b.trail.length > 0 && Math.abs(b.trail[b.trail.length - 1].d - b.current) < 1e-6;
    if (!reachedTop) chalkQuad(ctx, 5, lw * 0.8, true, stapuRgba(STAPU_CHALK, 0.6 - 0.35 * k));
    // A marigold star on the farthest step.
    if (b.trail.length > 0) {
      const far = b.trail[b.trail.length - 1].d;
      const sx = courtX(v, boxG(box, far));
      // On the lane edge, on the same side as the numerals.
      const sy = box === 'cross' ? cy + d / 2 + 0.03 * L : cy - d / 2 - 0.03 * L;
      const pop = 1 + 0.35 * Math.max(0, 1 - (now - b.closedAt) / 400);
      drawChalkStar(ctx, sx, sy, 0.045 * L * pop, stapuRgba(STAPU_MARIGOLD, 0.95), stapuRgba(STAPU_MARIGOLD, 0.35));
    }
    return;
  }

  const numeral = b.trail.length + 1;
  const chalkU = (now - b.chalkT0) / CHALK_IN_MS;
  if (chalkU < 1) {
    // Chalked in, stroke by stroke, with the stick at the tip.
    if (chalkU <= 0) return;
    const tip = chalkQuadPartial(ctx, chalkU, lw, CHALK_A);
    drawChalkStick(ctx, tip.x, tip.y, L, now);
    return;
  }

  const lit = v.lit === box;
  const flashAge = fx.flashBox === box ? now - fx.flashAt : FLASH_MS;
  const flash = flashAge >= 0 && flashAge < FLASH_MS ? 1 - flashAge / FLASH_MS : 0;
  ctx.save();
  ctx.fillStyle = CHALK_WASH;
  tracePoly(ctx, 0, 0);
  ctx.fill();
  ctx.restore();
  if (lit) {
    const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * 0.8);
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 1.1);
    glow.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.28 + 0.12 * pulse));
    glow.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 1.1, d * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stapuRgba(STAPU_MARIGOLD, 0.26 + 0.12 * pulse);
    tracePoly(ctx, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  if (flash > 0) {
    ctx.save();
    ctx.shadowColor = stapuRgba(STAPU_CHALK, 0.9);
    ctx.shadowBlur = 24 * flash;
    ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.45 * flash);
    tracePoly(ctx, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  if (lit) {
    ctx.save();
    ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.85);
    ctx.shadowBlur = 14 * (v.bold ?? 1);
    ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.95);
    ctx.lineWidth = lw * 1.3;
    ctx.lineJoin = 'round';
    tracePoly(ctx, 0, 0);
    ctx.stroke();
    ctx.restore();
  }
  chalkQuad(ctx, box === 'side' ? 1 : 2, lw, false, lit ? CHALK_A : stapuRgba(STAPU_CHALK, 0.62));
  mirroredText(ctx, String(numeral), cx, cy, d * 0.66, lit ? stapuRgba(STAPU_CHALK, 0.97) : stapuRgba(STAPU_CHALK, 0.45), 700);
}

/** "Your best mark": a little chalk pennant at the stored best, with the word `best`. */
function drawBestPennant(ctx: CanvasRenderingContext2D, v: CourtView, box: BoxId, best: number, now: number): void {
  const L = v.LLpx;
  const x = courtX(v, boxG(box, best));
  const cy = boxCenterY(v, box);
  const half = boxDOf(v) * L * 0.5;
  const lw = lwOf(v);
  const up = box === 'side';
  // The pole stands on the lane edge, away from the other box's numerals.
  const baseY = up ? cy - half : cy + half;
  const poleH = 0.17 * L;
  const topY = up ? baseY - poleH : baseY + poleH * 0.25;
  ctx.save();
  ctx.lineCap = 'round';
  // The mark across the lane.
  ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.85);
  ctx.lineWidth = lw * 0.85;
  ctx.setLineDash([lw * 2.2, lw * 1.5]);
  ctx.beginPath();
  ctx.moveTo(x, cy - half);
  ctx.lineTo(x, cy + half);
  ctx.stroke();
  ctx.setLineDash([]);
  if (up) {
    // A pole and a fluttering flag above the lane.
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.85);
    ctx.lineWidth = Math.max(1.5, lw * 0.6);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, topY);
    ctx.stroke();
    const flagW = 0.13 * L;
    const flagH = 0.075 * L;
    const wave = Math.sin(now / 260) * 0.012 * L;
    const fdir = v.dir * (box === 'side' ? -1 : 1);
    ctx.fillStyle = stapuRgba(STAPU_MARIGOLD, 0.92);
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.quadraticCurveTo(x + fdir * flagW * 0.5, topY - wave, x + fdir * flagW, topY + flagH * 0.5 + wave);
    ctx.lineTo(x, topY + flagH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    mirroredText(ctx, 'best', x + fdir * flagW * 0.38, topY + flagH * 0.48, Math.max(10, 0.045 * L), stapuRgba(STAPU_DUSK_INDIGO, 0.95), 700);
    return;
  }
  ctx.restore();
  mirroredText(ctx, 'best', x, topY + 0.03 * L, Math.max(11, 0.055 * L), stapuRgba(STAPU_MARIGOLD, 0.95), 700);
}

export interface GrowFloorFrame extends FloorFrame {
  grow: StapuGrowCourt;
}

/** Draw one frame of Level 2's floor: the big court, the ground won, the open box and the best marks. Clears the canvas first. */
export function drawStapuGrowingFloor(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, fx: StapuFx, f: GrowFloorFrame): void {
  ctx.clearRect(0, 0, w, h);
  const v = f.court;
  if (v) {
    const gc = f.grow;
    v.sideDist = gc.side.current;
    v.crossDist = gc.cross.current;
    drawGoldenBeam(ctx, v, gc);
    drawCoral(ctx, v, fx, now);
    drawBigLane(ctx, v, gc, now);
    for (const box of ['side', 'cross'] as const) {
      drawGuides(ctx, v, gc, box, now);
      drawGroundWon(ctx, v, box, gc[box], now);
    }
    drawHome(ctx, v, now, fx);
    drawGrowBox(ctx, v, 'side', gc.side, now, fx);
    drawGrowBox(ctx, v, 'cross', gc.cross, now, fx);
    if (v.lit) drawChevrons(ctx, v, v.lit, gc[v.lit], now);
    if (gc.side.best !== null) drawBestPennant(ctx, v, 'side', gc.side.best, now);
    if (gc.cross.best !== null) drawBestPennant(ctx, v, 'cross', gc.cross.best, now);
    drawStone(ctx, v, fx, now);
  }
  if (f.body) {
    const L = v ? v.LLpx : h * 0.25;
    if (f.debugPose) drawBodyGlow(ctx, f.body, w, h, L);
    if (v) drawTrail(ctx, fx, L);
    if (f.freeFoot) drawFootMarkers(ctx, f.body, w, h, L, f.freeFoot);
  }
  drawParticles(ctx, fx, now, v ? v.LLpx : h * 0.25);
  if (f.held) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, w, h);
  }
}

// ---------------------------------------------------------------------------
// Level 3: the hop court ("the real stapu, with the whole lane watching")
// ---------------------------------------------------------------------------
//
// The final is played at night under the lane's street lamp, so the court sits
// in a warm pool of lamp light. A dotted hop-arc, with a spark running along
// it, shows the hop from the centre mark into the glowing box. On landing, a
// dial of twenty chalk ticks fills round the box over the two-second hold and
// turns marigold the instant the body is steady. A clean landing bursts: chalk
// rays and marigold petals fly out of the box, and a chalk star is added under
// it. "Not steady in time" fades grey with a wobble line; a slip smudges the
// centre mark and tints the feet coral. Three looks, never confused.

/** A hop box is as wide as its landing zone, LL. */
export const HOP_BOX_W_LL = 2 * HOP_ZONE_HALF_LL;
/** Drawn depth only (the landing rule is sideways and at floor level): deep enough to read from 3 m. */
const HOP_BOX_DEPTH_LL = 0.3;

/** Level 3's chalk is drawn heavier than the other levels', so it reads from three metres. */
function hopLw(L: number): number {
  return Math.max(3, 0.02 * L);
}
/** The stone's arc into the box, and its roll home. */
const HOP_STONE_ARC_MS = 350;
const HOP_STONE_ROLL_MS = 450;
/** The ring's afterglow, the burst and the wobble once the hold ends. */
const HOP_RING_FADE_MS = 900;
const HOP_SLIDE_EASE_MS = 300;
/** Ticks round the hold dial. */
const HOP_TICKS = 20;
/** Marigold petals in a clean landing's burst. */
const HOP_PETALS = 14;
/** The most stars drawn under one box (five rounds). */
const HOP_MAX_STARS = 5;
/** The spark's run along the hop-arc, ms. */
const HOP_SPARK_MS = 1100;

export interface StapuHopFx {
  /** Stone, court position in LL (0 = the centre mark). */
  stoneFrom: number;
  stoneTo: number;
  stoneT0: number;
  /** True while it is hopping (an arc); false when it rolls home. */
  stoneArc: boolean;
  /** The last hold's ring, as it fades (and bursts, when clean). */
  ringP: number;
  ringAt: number;
  ringKind: 'clean' | 'unsettled';
}

export function createHopFx(): StapuHopFx {
  return { stoneFrom: 0, stoneTo: 0, stoneT0: -1e9, stoneArc: false, ringP: 0, ringAt: -1e9, ringKind: 'clean' };
}

/** A fresh leg: the stone on the centre mark, no ring. */
export function hopFxResetLeg(hf: StapuHopFx): void {
  hf.stoneFrom = hf.stoneTo = 0;
  hf.stoneT0 = -1e9;
  hf.stoneArc = false;
  hf.ringAt = -1e9;
}

/** Take-off: the stone hops with the player into the box at `p` (LL). */
export function hopFxStoneHop(hf: StapuHopFx, p: number, now: number): void {
  hf.stoneFrom = hf.stoneTo;
  hf.stoneTo = p;
  hf.stoneT0 = now;
  hf.stoneArc = true;
}

/** A slip, a miss or a landing not steady in time: the stone rolls back to the centre. */
export function hopFxStoneHome(hf: StapuHopFx, now: number): void {
  if (hf.stoneTo === 0) return;
  hf.stoneFrom = hf.stoneTo;
  hf.stoneTo = 0;
  hf.stoneT0 = now;
  hf.stoneArc = false;
}

/** The next attempt: a fresh stone on the centre mark. */
export function hopFxStoneReset(hf: StapuHopFx): void {
  hf.stoneFrom = hf.stoneTo = 0;
  hf.stoneT0 = -1e9;
  hf.stoneArc = false;
}

/** The hold ended: a clean landing bursts in marigold; one not steady in time fades grey. */
export function hopFxRingEnd(hf: StapuHopFx, p: number, kind: 'clean' | 'unsettled', now: number): void {
  hf.ringP = p;
  hf.ringAt = now;
  hf.ringKind = kind;
}

export interface HopCourtView {
  /** The centre mark, canvas px. */
  anchorX: number;
  /** Ankle floor line, canvas px. */
  floorY: number;
  /** Leg length, canvas px. */
  LLpx: number;
  /** Canvas-x direction of the free leg's own side. */
  dir: 1 | -1;
  /** Box centre distance, LL. */
  boxDist: number;
  /** The lit box, or null. */
  lit: HopBox | null;
  /** The box being held, and how much of the hold has passed (0..1); null outside a hold. */
  holdBox: HopBox | null;
  hold: number | null;
  /** The body became steady during this hold. */
  steady: boolean;
  /** The box being hopped to right now, or null. */
  flight: HopBox | null;
  /** Clean landings in each box this leg: a chalk star for each. */
  stars: Readonly<Record<HopBox, number>>;
}

/** Ease the centre mark when the court slides under the player. */
export function hopSlideX(fromPx: number, toPx: number, t0: number, now: number): number {
  const u = (now - t0) / HOP_SLIDE_EASE_MS;
  const k = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  return fromPx + (toPx - fromPx) * k;
}

function hopBoxCourtP(box: HopBox, dist: number): number {
  return box === 'free' ? dist : -dist;
}

function hopX(v: HopCourtView, p: number): number {
  return v.anchorX + p * v.LLpx * v.dir;
}

function hopY(v: HopCourtView): number {
  return v.floorY + COURT_DROP_LL * v.LLpx;
}

/** The street lamp's warm pool on the floor, with a slow flicker. */
function drawLampPool(ctx: CanvasRenderingContext2D, v: HopCourtView, now: number): void {
  const L = v.LLpx;
  const flick = 1 + 0.04 * Math.sin(now / 170) * Math.sin(now / 410);
  ctx.save();
  ctx.translate(v.anchorX, hopY(v) + 0.02 * L);
  ctx.scale(1, 0.26);
  const rx = 1.35 * L;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(255, 214, 140, ${(0.26 * flick).toFixed(3)})`);
  g.addColorStop(0.45, `rgba(245, 185, 58, ${(0.13 * flick).toFixed(3)})`);
  g.addColorStop(0.8, 'rgba(245, 185, 58, 0.04)');
  g.addColorStop(1, 'rgba(245, 185, 58, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The faint chalk lane that ties the centre mark and both boxes into one court. */
function drawHopLane(ctx: CanvasRenderingContext2D, v: HopCourtView): void {
  const L = v.LLpx;
  const reach = v.boxDist + HOP_BOX_W_LL / 2 + 0.06;
  const cy = hopY(v);
  setStrip(hopX(v, -reach), hopX(v, reach), cy - (HOP_BOX_DEPTH_LL / 2 + 0.035) * L, cy + (HOP_BOX_DEPTH_LL / 2 + 0.035) * L);
  ctx.save();
  ctx.fillStyle = stapuRgba(STAPU_CHALK, 0.04);
  tracePoly(ctx, 0, 0);
  ctx.fill();
  ctx.restore();
  chalkQuad(ctx, 29, hopLw(L) * 0.7, true, stapuRgba(STAPU_CHALK, 0.3));
}

/** The chalk centre mark: a cross inside a dashed ring, smudged after a slip. */
function drawHopCentre(ctx: CanvasRenderingContext2D, v: HopCourtView, now: number, fx: StapuFx): void {
  const L = v.LLpx;
  const cx = v.anchorX;
  const cy = hopY(v);
  const lw = hopLw(L);
  const rx = 0.18 * L;
  const ry = 0.095 * L;
  const breathe = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * 0.25);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = CHALK_GLOW;
  ctx.shadowBlur = 6;
  ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.6 + 0.2 * breathe);
  ctx.lineWidth = lw;
  ctx.setLineDash([lw * 2.6, lw * 2.2]);
  ctx.lineDashOffset = -now / 90;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = CHALK_A;
  ctx.lineWidth = lw * 1.15;
  const c = 0.065 * L;
  ctx.beginPath();
  ctx.moveTo(cx - c, cy - c * 0.5);
  ctx.lineTo(cx + c, cy + c * 0.5);
  ctx.moveTo(cx + c, cy - c * 0.5);
  ctx.lineTo(cx - c, cy + c * 0.5);
  ctx.stroke();
  ctx.restore();

  if (fx.smudged) {
    // A wiped stroke across the ring's free-side edge.
    const ex = cx + rx * 0.8 * v.dir;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = stapuRgba(STAPU_CHALK, 0.45);
    ctx.shadowBlur = 10;
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.24);
    ctx.lineWidth = lw * 4;
    ctx.beginPath();
    ctx.moveTo(ex - 0.06 * L * v.dir, cy - 0.08 * L);
    ctx.lineTo(ex + 0.06 * L * v.dir, cy + 0.06 * L);
    ctx.stroke();
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.12);
    ctx.lineWidth = lw * 7;
    ctx.beginPath();
    ctx.moveTo(ex - 0.03 * L * v.dir, cy - 0.05 * L);
    ctx.lineTo(ex + 0.09 * L * v.dir, cy + 0.04 * L);
    ctx.stroke();
    ctx.restore();
  }
}

/** A five-pointed chalk star, flattened onto the floor. */
function floorStar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? s : s * 0.45;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHopBox(ctx: CanvasRenderingContext2D, v: HopCourtView, box: HopBox, now: number): void {
  const L = v.LLpx;
  const cx = hopX(v, hopBoxCourtP(box, v.boxDist));
  const cy = hopY(v);
  const w = HOP_BOX_W_LL * L;
  const d = HOP_BOX_DEPTH_LL * L;
  const lw = hopLw(L);
  const lit = v.lit === box;
  setTrapezoid(cx, cy, w, d);
  ctx.save();
  ctx.fillStyle = CHALK_WASH;
  tracePoly(ctx, 0, 0);
  ctx.fill();
  if (lit) {
    // Breathing marigold with a wide halo: obvious from three metres.
    const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * 0.8);
    // A soft beacon of light rising out of the box, so the target shows even when the floor is small on screen.
    const beamH = 0.95 * L;
    const beam = ctx.createLinearGradient(0, cy, 0, cy - beamH);
    beam.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.3 + 0.1 * pulse));
    beam.addColorStop(0.5, stapuRgba(STAPU_MARIGOLD, 0.1));
    beam.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy);
    ctx.lineTo(cx - w * 0.36, cy - beamH);
    ctx.lineTo(cx + w * 0.36, cy - beamH);
    ctx.lineTo(cx + w * 0.5, cy);
    ctx.closePath();
    ctx.fill();
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 1.25);
    halo.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.34 + 0.14 * pulse));
    halo.addColorStop(0.55, stapuRgba(STAPU_MARIGOLD, 0.12 + 0.06 * pulse));
    halo.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 1.25, d * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stapuRgba(STAPU_MARIGOLD, 0.34 + 0.16 * pulse);
    tracePoly(ctx, 0, 0);
    ctx.fill();
    ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.95);
    ctx.shadowBlur = 18;
    ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 1);
    ctx.lineWidth = lw * 1.8;
    ctx.lineJoin = 'round';
    tracePoly(ctx, 0, 0);
    ctx.stroke();
    // Motes of light rising out of the box.
    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(255, 240, 200, 0.95)';
    for (let i = 0; i < 6; i++) {
      const u = ((now / 1600 + i / 6) % 1);
      const mx = cx + (jit(i, 3) * 0.42) * w;
      const my = cy + d * 0.3 - u * 0.42 * L;
      ctx.globalAlpha = Math.sin(Math.PI * u) * 0.9;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1.5, 0.008 * L), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  chalkQuad(ctx, box === 'free' ? 21 : 22, lw * 1.25, false, lit ? CHALK_A : stapuRgba(STAPU_CHALK, 0.68));
  mirroredText(ctx, box === 'free' ? '1' : '2', cx, cy, d * 0.78, lit ? stapuRgba(STAPU_CHALK, 0.98) : stapuRgba(STAPU_CHALK, 0.5), 700);

  // A chalk star under the box for every clean landing in it this leg.
  const n = Math.min(HOP_MAX_STARS, v.stars[box]);
  if (n > 0) {
    const s = 0.036 * L;
    const gap = 0.082 * L;
    const sy = cy + d * 0.5 + 0.05 * L;
    ctx.save();
    ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.8);
    ctx.shadowBlur = 6;
    ctx.fillStyle = stapuRgba(STAPU_MARIGOLD, 0.92);
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.9);
    ctx.lineWidth = Math.max(1, 0.004 * L);
    for (let i = 0; i < n; i++) {
      floorStar(ctx, cx + (i - (n - 1) / 2) * gap, sy, s);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A point on the hop-arc from the centre mark to a box, at u (0..1). */
function arcPoint(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, u: number): { x: number; y: number } {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return { x: a * x0 + b * cx + c * x1, y: a * y0 + b * cy + c * y1 };
}

/** The hop-arc: a dotted chalk arc to the glowing box, a spark running along it, a chevron bobbing over the box. */
function drawHopGuide(ctx: CanvasRenderingContext2D, v: HopCourtView, now: number): void {
  const box = v.lit;
  if (!box) return;
  const L = v.LLpx;
  const p1 = hopBoxCourtP(box, v.boxDist);
  const x0 = hopX(v, Math.sign(p1) * 0.12);
  const x1 = hopX(v, p1 - Math.sign(p1) * 0.08);
  const y0 = hopY(v) - 0.02 * L;
  const y1 = hopY(v) - 0.05 * L;
  const cx = (x0 + x1) / 2;
  const cy = Math.min(y0, y1) - 0.46 * L;
  const flying = v.flight === box;
  const spark = flying ? 1 : ((now % HOP_SPARK_MS) / HOP_SPARK_MS);
  const dots = 13;
  ctx.save();
  ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.9);
  for (let i = 0; i <= dots; i++) {
    const u = i / dots;
    const pt = arcPoint(x0, y0, cx, cy, x1, y1, u);
    const near = Math.exp(-((u - spark) ** 2) / 0.006);
    const r = Math.max(2.5, (0.013 + 0.014 * near) * L);
    ctx.shadowBlur = 4 + 10 * near;
    ctx.fillStyle = near > 0.4 ? `rgba(255, 236, 190, ${(0.6 + 0.4 * near).toFixed(3)})` : stapuRgba(STAPU_MARIGOLD, flying ? 0.85 : 0.55);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The landing chevron, bobbing just over the box.
  const bob = Math.sin(now / 220) * 0.02 * L;
  const bx = hopX(v, p1);
  const by = hopY(v) - (HOP_BOX_DEPTH_LL * 0.5 + 0.1) * L + bob;
  const s = 0.075 * L;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = stapuRgba(STAPU_MARIGOLD, 0.95);
  ctx.lineWidth = Math.max(4, 0.026 * L);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - s, by - s * 0.55);
  ctx.lineTo(bx, by + s * 0.25);
  ctx.lineTo(bx + s, by - s * 0.55);
  ctx.stroke();
  ctx.restore();
}

/** A point on the dial's ellipse at angle a. */
function dialAt(cx: number, cy: number, rx: number, ry: number, a: number, k: number): { x: number; y: number } {
  return { x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k };
}

/** The hold dial: twenty chalk ticks fill round the box over the hold; marigold the instant the body is steady. */
function drawHoldDial(ctx: CanvasRenderingContext2D, v: HopCourtView, hf: StapuHopFx, now: number): void {
  const L = v.LLpx;
  const lw = hopLw(L);
  const rx = 0.34 * L;
  const ry = 0.22 * L;
  const ticks = (p: number, filled: number, color: string, alpha: number, glow: boolean, swell: number) => {
    const cx = hopX(v, p);
    const cy = hopY(v);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    for (let i = 0; i < HOP_TICKS; i++) {
      const a = -Math.PI / 2 + (i / HOP_TICKS) * Math.PI * 2;
      const on = i < filled;
      const inner = dialAt(cx, cy, rx, ry, a, 1 * swell);
      const outer = dialAt(cx, cy, rx, ry, a, (on ? 1.2 : 1.1) * swell);
      ctx.shadowBlur = on && glow ? 12 : 0;
      ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.95);
      ctx.strokeStyle = on ? color : stapuRgba(STAPU_CHALK, 0.22);
      ctx.lineWidth = on ? lw * 2.1 : lw * 1.1;
      ctx.beginPath();
      ctx.moveTo(inner.x, inner.y);
      ctx.lineTo(outer.x, outer.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  if (v.holdBox !== null && v.hold !== null) {
    const p = hopBoxCourtP(v.holdBox, v.boxDist);
    const filled = Math.ceil(v.hold * HOP_TICKS);
    if (v.steady) {
      // Steady: a warm glow settles inside the dial.
      const cx = hopX(v, p);
      const cy = hopY(v);
      ctx.save();
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      g.addColorStop(0, stapuRgba(STAPU_MARIGOLD, 0.22));
      g.addColorStop(1, stapuRgba(STAPU_MARIGOLD, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ticks(p, filled, v.steady ? STAPU_MARIGOLD : CHALK_A, 1, v.steady, 1);
    return;
  }

  const age = now - hf.ringAt;
  if (age < 0 || age >= HOP_RING_FADE_MS) return;
  const k = age / HOP_RING_FADE_MS;
  const cx = hopX(v, hf.ringP);
  const cy = hopY(v);
  if (hf.ringKind === 'clean') {
    // The burst: the dial swells and fades, chalk rays fly out, marigold petals scatter.
    ticks(hf.ringP, HOP_TICKS, STAPU_MARIGOLD, 1 - k, true, 1 + 0.35 * easeOut(k));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.85 * (1 - k));
    ctx.shadowColor = stapuRgba(STAPU_MARIGOLD, 0.9);
    ctx.shadowBlur = 8;
    ctx.lineWidth = lw * 1.4;
    const e = easeOut(Math.min(1, k * 1.6));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const r0 = 0.12 * L + 0.2 * L * e;
      const r1 = r0 + 0.1 * L * (1 - k);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.55);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.55);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (let i = 0; i < HOP_PETALS; i++) {
      const a = -Math.PI * (0.1 + 0.8 * ((i + 0.5) / HOP_PETALS)) + jit(i, 7) * 0.15;
      const sp = (0.45 + 0.3 * (0.5 + 0.5 * jit(i, 9))) * L;
      const t = age / 1000;
      const px = cx + Math.cos(a) * sp * t * 1.4;
      const py = cy + Math.sin(a) * sp * t * 1.6 + 1.1 * L * t * t;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + t * 6 * (i % 2 ? 1 : -1));
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = i % 3 === 0 ? '#E8862A' : STAPU_MARIGOLD;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.018 * L, 0.009 * L, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else {
    // Not steady in time: the dial greys out, and a chalk wobble line fades under the box.
    ticks(hf.ringP, HOP_TICKS, stapuRgba(STAPU_CHALK, 0.4), (1 - k) * 0.8, false, 1);
    ctx.save();
    ctx.strokeStyle = stapuRgba(STAPU_CHALK, 0.55 * (1 - k));
    ctx.lineWidth = lw * 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const wy = cy + ry * 1.45;
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = cx - rx * 0.6 + u * rx * 1.2;
      const y = wy + Math.sin(u * Math.PI * 4) * 0.018 * L;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawHopStone(ctx: CanvasRenderingContext2D, v: HopCourtView, hf: StapuHopFx, now: number): void {
  const L = v.LLpx;
  const dur = hf.stoneArc ? HOP_STONE_ARC_MS : HOP_STONE_ROLL_MS;
  const k = Math.min(1, Math.max(0, (now - hf.stoneT0) / dur));
  const u = easeOut(k);
  const p = hf.stoneFrom + (hf.stoneTo - hf.stoneFrom) * u;
  const lift = hf.stoneArc ? Math.sin(Math.PI * k) * 0.22 * L : 0;
  const x = hopX(v, p);
  const base = hopY(v) + HOP_BOX_DEPTH_LL * 0.22 * L;
  const y = base - lift;
  const rx = 0.06 * L;
  const ry = 0.034 * L;
  ctx.save();
  const sh = ctx.createRadialGradient(x, base + ry * 0.5, 0, x, base + ry * 0.5, rx * 1.3);
  sh.addColorStop(0, `rgba(0, 0, 0, ${(0.5 * (1 - lift / (0.4 * L))).toFixed(3)})`);
  sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(x, base + ry * 0.5, rx * 1.3, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.4, y + ry);
  grad.addColorStop(0, STAPU_STONE_LIGHT);
  grad.addColorStop(1, STAPU_STONE_DARK);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = STAPU_TERRACOTTA;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, ry * 0.32);
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.5, y + ry * 0.22);
  ctx.lineTo(x + rx * 0.5, y - ry * 0.22);
  ctx.stroke();
  // Lamp light catching its top.
  ctx.fillStyle = 'rgba(255, 228, 170, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.35, y - ry * 0.42, rx * 0.26, ry * 0.2, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The coral tint at the feet, at the instant of a slip. */
function drawCoralAt(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, fx: StapuFx, now: number): void {
  const age = now - fx.slipAt;
  if (age < 0 || age >= CORAL_MS) return;
  const a = 0.32 * (1 - age / CORAL_MS);
  const r = 0.5 * LLpx;
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, stapuRgba(STAPU_CORAL, a));
  grad.addColorStop(1, stapuRgba(STAPU_CORAL, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Canvas point of the stone resting at court position `p`, for the puff. */
export function hopStonePoint(v: HopCourtView, p: number): { x: number; y: number } {
  return { x: hopX(v, p), y: hopY(v) + HOP_BOX_DEPTH_LL * 0.22 * v.LLpx };
}

export interface HopFloorFrame {
  court: HopCourtView | null;
  body: readonly Lm[] | null;
  /** The free (lifted) foot, for the foot markers. */
  freeFoot?: LegSide;
  /** The hopping ankle, canvas px, for the slip tint; null when unknown. */
  hopFoot?: { x: number; y: number } | null;
  debugPose?: boolean;
  held: boolean;
}

/** Draw one frame of Level 3's floor: the lamp-lit court, the hop-arc, the hold dial and the hopping stone. Clears the canvas first. */
export function drawStapuHopFloor(
  ctx: CanvasRenderingContext2D, w: number, h: number, now: number, fx: StapuFx, hf: StapuHopFx, f: HopFloorFrame,
): void {
  ctx.clearRect(0, 0, w, h);
  const v = f.court;
  if (v) {
    drawLampPool(ctx, v, now);
    const foot = f.hopFoot ?? { x: v.anchorX, y: v.floorY };
    drawCoralAt(ctx, foot.x, foot.y, v.LLpx, fx, now);
    drawHopLane(ctx, v);
    drawHopCentre(ctx, v, now, fx);
    drawHopBox(ctx, v, 'free', now);
    drawHopBox(ctx, v, 'stand', now);
    drawHopGuide(ctx, v, now);
    drawHoldDial(ctx, v, hf, now);
    drawHopStone(ctx, v, hf, now);
  }
  if (f.body) {
    const L = v ? v.LLpx : h * 0.25;
    if (f.debugPose) drawBodyGlow(ctx, f.body, w, h, L);
    if (f.freeFoot) drawFootMarkers(ctx, f.body, w, h, L, f.freeFoot);
  }
  drawParticles(ctx, fx, now, v ? v.LLpx : h * 0.25);
  if (f.held) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, w, h);
  }
}
