/**
 * range-arc.ts — the arc beside the active joint (Section 6): how close the
 * movement is to its target. READ-ONLY: it draws the fraction the engine already
 * computed (`hud.liveRangeFrac`, via `rangeGaugePercent`); it computes nothing.
 *
 * Never colour alone: the filled sweep grows with the value, a full arc gains a
 * tick, and the track is always visible. Drawn in raw landmark space on the
 * CSS-mirrored fun canvas, like the spotlight ring.
 */
import { rangeGaugePercent } from './range-gauge';

/** The engine's own fraction → 0..1 arc fill, or null when there is no usable reading. */
export function arcFillFrom(liveRangeFrac: number | null | undefined): number | null {
  if (liveRangeFrac === null || liveRangeFrac === undefined) return null;
  const pct = rangeGaugePercent(liveRangeFrac, 1);
  return pct === null ? null : pct / 100;
}

const START = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;

/**
 * Draws the arc centred `offsetPx` to the side of (cx, cy) so it sits NEXT to the joint,
 * not over it. `fill` is 0..1.
 */
export function drawRangeArc(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, radiusPx: number, fill: number,
  color: string, alpha: number, reduced: boolean,
): void {
  const f = Math.max(0, Math.min(1, fill));
  const right = cx + radiusPx * 2.1;
  const x = right + radiusPx * 1.4 > ctx.canvas.width ? cx - radiusPx * 2.1 : right; // keep it on screen
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(5, radiusPx * 0.34);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(x, cy, radiusPx, START, START + SWEEP); ctx.stroke();
  if (f > 0.005) {
    ctx.strokeStyle = color;
    if (!reduced) { ctx.shadowColor = color; ctx.shadowBlur = 8; }
    ctx.beginPath(); ctx.arc(x, cy, radiusPx, START, START + SWEEP * f); ctx.stroke();
  }
  if (f >= 0.999) {
    // A tick at full range — shape, not just colour.
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(3, radiusPx * 0.2);
    ctx.beginPath();
    ctx.moveTo(x - radiusPx * 0.28, cy);
    ctx.lineTo(x - radiusPx * 0.05, cy + radiusPx * 0.24);
    ctx.lineTo(x + radiusPx * 0.32, cy - radiusPx * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}
