/**
 * monsoon-march-fx.ts — what Level 1's march on the spot draws on the canvas,
 * at the player's own legs (the source: "I march on the spot, lifting each
 * knee above the flood water drawn on the screen"):
 *
 *   the spot       a chalk ring on the wet road where the feet stood; it turns
 *                  coral, with an arrow home, when the feet wander off it.
 *   the flood      rainwater drawn from the road up to the water line, faint
 *                  enough that the legs always show through it, rain
 *                  dimpling the road round the feet.
 *   the water line a shimmering wavy line across the legs, between two bamboo
 *                  depth sticks, at the height the knees must rise over. Above
 *                  a knee that is over it, the line glows gold.
 *   the knees      a light at each knee: cool under the line, gold over it;
 *                  while a knee is up and still under, a dotted lead shows how
 *                  far it has to go.
 *   the lane       leaves, paper boats and ripples on the road glide past the
 *                  feet toward the camera, one stretch with every clean step
 *                  ("the lane moves toward me with every clean step"); the
 *                  boats bob.
 *   a wave         Level 3: a crest rolls along the water line as the scooter's
 *                  wave comes; gold chevrons rise over the knee to lift, and
 *                  once it is up a ring round it fills over the three seconds.
 *
 * The canvas is the video's size and is mirrored by CSS like the video, so
 * everything is drawn at raw frame positions (`x * w`, `y * h`).
 */
import { IDX, type Lm, type Side } from './monsoon-geometry';
import { drawParticles, type MonsoonFx } from './monsoon-fx';
import type { MarchDrawState } from './monsoon-march-round';
import { BAMBOO, BAMBOO_DARK, CORAL, DRY_GOLD, PAPER, PUDDLE_SHINE } from './monsoon-palette';

/** A valid CSS colour, always. */
function rgba(r: number, g: number, b: number, a: number): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const al = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1));
  return `rgba(${ch(r)}, ${ch(g)}, ${ch(b)}, ${al.toFixed(3)})`;
}

/** Deterministic noise from an integer. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Half the water line's span either side of the spot, LL (the arms swing inside it, the sticks stand outside). */
export const LINE_HALF_LL = 0.62;
/** How far the lane glides with each clean step, as a share of its loop. */
const FLOW_PER_STEP = 0.14;
/** A step's glide takes this long, ms. */
const FLOW_GLIDE_MS = 450;

// ---------------------------------------------------------------------------
// The road
// ---------------------------------------------------------------------------

/** The chalk ring of the spot (coral when the feet are off it). */
function drawSpot(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, off: boolean, t: number): void {
  const rx = LLpx * 0.34;
  const ry = rx * 0.24;
  ctx.save();
  ctx.lineWidth = Math.max(2, LLpx * 0.012);
  ctx.setLineDash([LLpx * 0.05, LLpx * 0.03]);
  ctx.lineDashOffset = -t / 60;
  ctx.strokeStyle = off ? rgba(224, 120, 86, 0.85 + 0.15 * Math.sin(t / 160)) : 'rgba(244, 235, 216, 0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The way back to the spot, on the road beside the feet. */
function drawHomeArrow(ctx: CanvasRenderingContext2D, from: number, to: number, y: number, LLpx: number, t: number): void {
  const dir = Math.sign(to - from) || 1;
  const len = Math.abs(to - from);
  if (len < LLpx * 0.08) return;
  const pulse = 0.5 + 0.5 * Math.sin(t / 180);
  ctx.save();
  ctx.strokeStyle = CORAL;
  ctx.fillStyle = CORAL;
  ctx.globalAlpha = 0.65 + 0.35 * pulse;
  ctx.lineWidth = Math.max(3, LLpx * 0.022);
  ctx.lineCap = 'round';
  const tip = to - dir * LLpx * 0.05;
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(tip - dir * LLpx * 0.06, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tip, y);
  ctx.lineTo(tip - dir * LLpx * 0.08, y - LLpx * 0.05);
  ctx.lineTo(tip - dir * LLpx * 0.08, y + LLpx * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Rain dimpling the road round the feet: small rings that open and fade. */
function drawRainOnRoad(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, alpha: number, t: number): void {
  ctx.save();
  ctx.lineWidth = Math.max(1, LLpx * 0.005);
  for (let i = 0; i < 14; i++) {
    const period = 900 + hash(i) * 700;
    const age = ((t + hash(i + 40) * period) % period) / period;
    const k = Math.floor((t + hash(i + 40) * period) / period);
    const px = x + (hash(i * 7 + k) - 0.5) * LLpx * 1.5;
    const py = y + (hash(i * 13 + k) - 0.5) * LLpx * 0.2;
    const r = LLpx * (0.012 + age * 0.05);
    ctx.strokeStyle = rgba(207, 230, 245, alpha * 0.5 * (1 - age));
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** A paper boat, folded from newspaper, `s` its length in px. */
function drawBoat(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = 'rgba(90, 80, 60, 0.6)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.05);
  ctx.lineTo(s * 0.5, -s * 0.05);
  ctx.lineTo(s * 0.34, s * 0.18);
  ctx.lineTo(-s * 0.34, s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, -s * 0.05);
  ctx.lineTo(0, -s * 0.42);
  ctx.lineTo(s * 0.26, -s * 0.05);
  ctx.closePath();
  ctx.fillStyle = '#E9DFC9';
  ctx.fill();
  ctx.stroke();
  // Newsprint.
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.35)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * (0.02 + i * 0.05));
    ctx.lineTo(s * 0.28, s * (0.02 + i * 0.05));
    ctx.stroke();
  }
}

/** A peepal leaf, washed down the lane, `s` its length in px. */
function drawLeaf(ctx: CanvasRenderingContext2D, s: number, rot: number): void {
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(96, 140, 72, 0.95)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.quadraticCurveTo(-s * 0.1, -s * 0.32, s * 0.5, 0);
  ctx.quadraticCurveTo(-s * 0.1, s * 0.32, -s * 0.5, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 70, 30, 0.7)';
  ctx.lineWidth = Math.max(1, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.lineTo(s * 0.45, 0);
  ctx.stroke();
}

/**
 * The lane gliding past: leaves, boats and ripples come from behind the
 * player and float out past the feet toward the camera, one stretch with each
 * clean step.
 */
function drawLaneFlow(ctx: CanvasRenderingContext2D, ds: MarchDrawState, x: number, sole: number, LLpx: number, t: number): void {
  const glide = ds.flow > 0 ? ds.flow - 1 + ease((t - ds.flowAt) / FLOW_GLIDE_MS) : 0;
  const phase = glide * FLOW_PER_STEP;
  const N = 6;
  for (let i = 0; i < N; i++) {
    const d = (((i / N + phase) % 1) + 1) % 1;
    const side = i % 2 === 0 ? 1 : -1;
    const a = ds.water * Math.sin(Math.PI * d);
    if (a <= 0.02) continue;
    const px = x + side * (0.42 + 0.5 * d + hash(i) * 0.06) * LLpx;
    const py = sole - 0.1 * LLpx + d * 0.3 * LLpx;
    const s = LLpx * (0.07 + 0.1 * d);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.translate(px, py + Math.sin(t / 320 + i) * LLpx * 0.008);
    const kind = i % 3;
    if (kind === 0) {
      ctx.rotate(Math.sin(t / 420 + i) * 0.12);
      drawBoat(ctx, s);
    } else if (kind === 1) {
      drawLeaf(ctx, s * 0.8, hash(i + 9) * Math.PI + glide * 0.3);
    } else {
      ctx.strokeStyle = 'rgba(207, 230, 245, 0.7)';
      ctx.lineWidth = Math.max(1, s * 0.05);
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, s * (0.5 + r * 0.4), s * (0.5 + r * 0.4) * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// The flood and its line
// ---------------------------------------------------------------------------

/**
 * Rainwater from the road up to the line, in soft vertical strips that fade
 * at the sides: a tint, never a wall, so the legs show through.
 */
function drawFlood(ctx: CanvasRenderingContext2D, x0: number, x1: number, lineY: number, sole: number, alpha: number): void {
  if (sole <= lineY) return;
  const strips = 16;
  const w = (x1 - x0) / strips;
  const g = ctx.createLinearGradient(0, lineY, 0, sole + (sole - lineY) * 0.1);
  g.addColorStop(0, rgba(110, 165, 205, 0.16 * alpha));
  g.addColorStop(0.6, rgba(80, 130, 175, 0.12 * alpha));
  g.addColorStop(1, rgba(60, 105, 150, 0.05 * alpha));
  ctx.save();
  ctx.fillStyle = g;
  for (let i = 0; i < strips; i++) {
    const u = (i + 0.5) / strips;
    const edge = ease(Math.min(1, Math.min(u, 1 - u) / 0.22));
    ctx.globalAlpha = edge;
    ctx.fillRect(x0 + i * w, lineY, w + 0.5, sole - lineY);
  }
  ctx.restore();
}

/** A bamboo depth stick standing in the water, notched at the line. */
function drawStick(ctx: CanvasRenderingContext2D, x: number, sole: number, lineY: number, LLpx: number, alpha: number): void {
  const top = lineY - LLpx * 0.12;
  const wpx = Math.max(3, LLpx * 0.022);
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(x - wpx, 0, x + wpx, 0);
  g.addColorStop(0, BAMBOO_DARK);
  g.addColorStop(0.45, BAMBOO);
  g.addColorStop(1, BAMBOO_DARK);
  ctx.fillStyle = g;
  ctx.fillRect(x - wpx / 2, top, wpx, sole - top);
  // Nodes of the bamboo.
  ctx.fillStyle = 'rgba(80, 55, 25, 0.8)';
  for (let y = top + LLpx * 0.1; y < sole; y += LLpx * 0.16) ctx.fillRect(x - wpx * 0.6, y, wpx * 1.2, Math.max(1, LLpx * 0.006));
  // The mark at the line.
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - wpx * 1.4, lineY - Math.max(1.5, LLpx * 0.006), wpx * 2.8, Math.max(3, LLpx * 0.012));
  ctx.restore();
}

/** A wave's crest rolls along the line for this long, ms. */
const CREST_MS = 1800;

/**
 * The water line: a shimmering wave across the legs, glowing gold above a
 * knee that is over it. `crest` (0..1, Level 3) is a wave rolling along it
 * from one end to the other.
 */
function drawWaterLine(
  ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, LLpx: number, t: number, alpha: number, golds: readonly number[],
  crest: number | null = null,
): void {
  const amp = LLpx * 0.007;
  const cx = crest === null ? 0 : x1 + (x0 - x1) * crest;
  const ca = crest === null ? 0 : LLpx * 0.05 * Math.sin(Math.PI * crest);
  const bump = (x: number) => (crest === null ? 0 : ca * Math.exp(-(((x - cx) / (LLpx * 0.16)) ** 2)));
  const yAt = (x: number) => y - bump(x) + Math.sin(x / (LLpx * 0.09) + t / 380) * amp + Math.sin(x / (LLpx * 0.037) - t / 260) * amp * 0.4;
  const stepPx = Math.max(4, LLpx * 0.02);
  const path = () => {
    ctx.beginPath();
    for (let x = x0; x <= x1 + 0.1; x += stepPx) {
      if (x === x0) ctx.moveTo(x, yAt(x));
      else ctx.lineTo(x, yAt(x));
    }
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // A soft glow under the crisp line.
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(120, 190, 240, 0.35)';
  ctx.lineWidth = Math.max(6, LLpx * 0.04);
  path();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 246, 255, 0.95)';
  ctx.lineWidth = Math.max(2.5, LLpx * 0.013);
  path();
  ctx.stroke();
  // Gold over each knee that is above it.
  for (const gx of golds) {
    const half = LLpx * 0.14;
    const g = ctx.createLinearGradient(gx - half, 0, gx + half, 0);
    g.addColorStop(0, 'rgba(255, 210, 122, 0)');
    g.addColorStop(0.5, 'rgba(255, 210, 122, 1)');
    g.addColorStop(1, 'rgba(255, 210, 122, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(4, LLpx * 0.024);
    ctx.beginPath();
    for (let x = gx - half; x <= gx + half; x += stepPx) {
      if (x === gx - half) ctx.moveTo(x, yAt(x));
      else ctx.lineTo(x, yAt(x));
    }
    ctx.stroke();
  }
  // Drips of light running along it.
  for (let i = 0; i < 5; i++) {
    const u = ((t / 4200 + i / 5) % 1 + 1) % 1;
    const x = x0 + (x1 - x0) * u;
    ctx.fillStyle = rgba(255, 255, 255, 0.8 * Math.sin(Math.PI * u));
    ctx.beginPath();
    ctx.arc(x, yAt(x), Math.max(1.5, LLpx * 0.007), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A light at a knee: cool under the line, gold over it. While it is up but under, a dotted lead to the line. */
function drawKnee(ctx: CanvasRenderingContext2D, x: number, y: number, lineY: number, LLpx: number, up: boolean, over: boolean, t: number): void {
  const r = LLpx * 0.05;
  ctx.save();
  if (up && !over && y > lineY + r * 0.6) {
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.85)';
    ctx.lineWidth = Math.max(2, LLpx * 0.01);
    ctx.setLineDash([LLpx * 0.018, LLpx * 0.022]);
    ctx.lineDashOffset = t / 40;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 210, 122, 0.9)';
    ctx.beginPath();
    ctx.moveTo(x, lineY - LLpx * 0.012);
    ctx.lineTo(x - LLpx * 0.03, lineY + LLpx * 0.03);
    ctx.lineTo(x + LLpx * 0.03, lineY + LLpx * 0.03);
    ctx.closePath();
    ctx.fill();
  }
  if (over) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, 'rgba(255, 220, 150, 0.75)');
    g.addColorStop(1, 'rgba(255, 210, 122, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = Math.max(2.5, LLpx * 0.014);
  ctx.strokeStyle = over ? DRY_GOLD : up ? 'rgba(255, 236, 200, 0.95)' : 'rgba(207, 230, 245, 0.8)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = over ? DRY_GOLD : PUDDLE_SHINE;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Level 3: rising chevrons over the knee to lift, before it is up. */
function drawLiftChevrons(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, t: number): void {
  const s = LLpx * 0.05;
  ctx.save();
  ctx.strokeStyle = DRY_GOLD;
  ctx.lineWidth = Math.max(2.5, LLpx * 0.014);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const u = ((t / 900 + i / 3) % 1 + 1) % 1;
    const cy = y - LLpx * 0.08 - u * LLpx * 0.16;
    ctx.globalAlpha = Math.sin(Math.PI * u);
    ctx.beginPath();
    ctx.moveTo(x - s, cy + s * 0.6);
    ctx.lineTo(x, cy - s * 0.2);
    ctx.lineTo(x + s, cy + s * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** Level 3: the ring round the held knee, filling over the hold; full and gold once held. */
function drawHoldRing(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, frac: number): void {
  const r = LLpx * 0.1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, LLpx * 0.018);
  ctx.strokeStyle = 'rgba(244, 235, 216, 0.35)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  if (frac > 0) {
    ctx.strokeStyle = DRY_GOLD;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac));
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The play frame
// ---------------------------------------------------------------------------

export interface MarchDrawInput {
  lm: readonly Lm[] | null;
  /** Leg length in canvas pixels. */
  LLpx: number;
  ds: MarchDrawState;
}

export function drawMarchFrame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: MonsoonFx, s: MarchDrawInput): void {
  const { ds, LLpx, lm } = s;
  const sole = ds.floorY * h + LLpx * 0.05;
  const spot = ds.spotX * w;
  const x0 = spot - LINE_HALF_LL * LLpx;
  const x1 = spot + LINE_HALF_LL * LLpx;
  const water = ds.water;

  drawSpot(ctx, spot, sole, LLpx, ds.offSpot, t);
  if (water > 0) {
    drawRainOnRoad(ctx, spot, sole, LLpx, water, t);
    drawLaneFlow(ctx, ds, spot, sole, LLpx, t);
  }

  if (ds.lineY !== null && water > 0) {
    const lineY = ds.lineY * h;
    // The water rises from the road to the line as the drum starts.
    const shownY = sole - (sole - lineY) * ease(water);
    drawFlood(ctx, x0, x1, shownY, sole, water);
    drawStick(ctx, x0 - LLpx * 0.04, sole, shownY, LLpx, water);
    drawStick(ctx, x1 + LLpx * 0.04, sole, shownY, LLpx, water);
    const golds: number[] = [];
    if (lm && ds.knees) {
      for (const side of ['left', 'right'] as const) {
        if (ds.knees[side].over) golds.push(lm[side === 'left' ? IDX.L_KNEE : IDX.R_KNEE].x * w);
      }
    }
    const crest = ds.wave && ds.wave.sinceMs < CREST_MS ? Math.max(0, ds.wave.sinceMs) / CREST_MS : null;
    drawWaterLine(ctx, x0, x1, shownY, LLpx, t, water, golds, crest);
    if (lm && ds.knees) {
      for (const side of ['left', 'right'] as const) {
        const k = lm[side === 'left' ? IDX.L_KNEE : IDX.R_KNEE];
        const kn = ds.knees[side];
        drawKnee(ctx, k.x * w, k.y * h, shownY, LLpx, kn.up, kn.over, t);
      }
    }
    if (lm && ds.wave) {
      const k = lm[ds.wave.foot === 'left' ? IDX.L_KNEE : IDX.R_KNEE];
      if (ds.wave.phase === 'wait') drawLiftChevrons(ctx, k.x * w, k.y * h, LLpx, t);
      else if (ds.wave.phase === 'holding' || ds.wave.phase === 'down') drawHoldRing(ctx, k.x * w, k.y * h, LLpx, ds.wave.holdFrac);
    }
  }

  if (lm && ds.offSpot) {
    const fx0 = ((lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2) * w;
    drawHomeArrow(ctx, fx0, spot, sole - LLpx * 0.02, LLpx, t);
  }

  drawParticles(ctx, fx, t);
}

/** Where a foot is, in canvas pixels (the engine places its ripples and splashes there). */
export function anklePx(lm: readonly Lm[], side: Side, w: number, h: number): { x: number; y: number } {
  const a = lm[side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
  return { x: a.x * w, y: a.y * h };
}

/** Where a knee is, in canvas pixels. */
export function kneePx(lm: readonly Lm[], side: Side, w: number, h: number): { x: number; y: number } {
  const k = lm[side === 'left' ? IDX.L_KNEE : IDX.R_KNEE];
  return { x: k.x * w, y: k.y * h };
}
