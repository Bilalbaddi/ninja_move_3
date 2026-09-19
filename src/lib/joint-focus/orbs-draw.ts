/**
 * orbs-draw.ts — paints an OrbRender onto the (CSS scaleX(-1)) fun canvas.
 *
 * Geometry is drawn in RAW landmark space, exactly like the spotlight ring —
 * the canvas element's CSS mirror flips it to match the mirrored preview, so
 * an orb for the patient's RIGHT heel lands on the right of the screen. Text
 * is counter-mirrored so it reads normally.
 *
 * Never colour alone: GREEN = round orb + checkmark on a hit + the word;
 * RED = hatched square-cornered band (or a dashed line) + a "!" triangle + the
 * word. Copy is encouraging — red means "that's not the movement".
 */
import type { OrbRender, OrbDraw, RedDraw, BurstDraw } from './orbs';

const GREEN = '#22C55E';
const GREEN_LIGHT = '#86EFAC';
const RED = '#FF5A4E';
const BLUE = '#5AA9FF';
const GOLD = '#E8B04B';

function label(ctx: CanvasRenderingContext2D, w: number, text: string, cx: number, cy: number, color: string, px: number): void {
  if (!text) return;
  ctx.save();
  ctx.scale(-1, 1);
  ctx.font = `700 ${px}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, -cx, cy);
  ctx.fillStyle = color;
  ctx.fillText(text, -cx, cy);
  ctx.restore();
  void w;
}

function tick(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.5, cy);
  ctx.lineTo(cx - r * 0.12, cy + r * 0.42);
  ctx.lineTo(cx + r * 0.55, cy - r * 0.4);
  ctx.lineWidth = Math.max(3, r * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawOrb(ctx: CanvasRenderingContext2D, w: number, h: number, o: OrbDraw, reduced: boolean): void {
  const cx = o.x * w, cy = o.y * h;
  const r = Math.max(14, o.radius * h) * (1 + 0.06 * o.pulse);
  const isReturn = o.kind === 'return';
  ctx.save();
  ctx.globalAlpha = o.alpha * (isReturn ? 0.6 : 1);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(34,197,94,0.22)';
  ctx.fill();
  ctx.lineWidth = isReturn ? 3 : 5;
  ctx.strokeStyle = GREEN;
  if (isReturn) ctx.setLineDash([8, 6]);
  if (!reduced) { ctx.shadowColor = GREEN; ctx.shadowBlur = 14; }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  // inner ring — a second shape cue that this is the target
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = GREEN_LIGHT;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = o.alpha;
  label(ctx, w, o.phaseLabel || o.label, cx, cy - r - 14, GREEN_LIGHT, Math.max(16, Math.round(w * 0.022)));
  ctx.restore();
}

function drawBurst(ctx: CanvasRenderingContext2D, w: number, h: number, b: BurstDraw, reduced: boolean): void {
  const cx = b.x * w, cy = b.y * h;
  const r = Math.max(14, b.radius * h);
  const fade = 1 - b.t;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  if (!reduced) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1 + 1.4 * b.t), 0, Math.PI * 2);
    ctx.lineWidth = 6 * fade + 1;
    ctx.strokeStyle = GREEN;
    ctx.stroke();
  }
  tick(ctx, cx, cy, r, GREEN_LIGHT);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  label(ctx, w, `✓ ${b.word}`, cx, cy - r - 14, GREEN_LIGHT, Math.max(18, Math.round(w * 0.026)));
  ctx.restore();
}

function drawRed(ctx: CanvasRenderingContext2D, w: number, h: number, r: RedDraw, reduced: boolean): void {
  if (r.alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = r.alpha;
  const color = r.lit ? RED : BLUE;
  if (r.shape === 'line') {
    const cx = r.x * w, cy = r.y * h, half = (r.w * w) / 2;
    ctx.beginPath();
    ctx.moveTo(cx - half, cy);
    ctx.lineTo(cx + half, cy);
    ctx.lineWidth = r.lit ? 7 : 4;
    ctx.setLineDash(r.lit ? [14, 8] : []); // dashed when red, solid when blue: shape differs, not just colour
    ctx.strokeStyle = color;
    if (!reduced) { ctx.shadowColor = color; ctx.shadowBlur = r.lit ? 12 : 6; }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.restore();
    const text = r.lit ? `⚠ ${r.label}` : '';
    if (text) label(ctx, w, text, cx, cy - 22, RED, Math.max(16, Math.round(w * 0.022)));
    return;
  }
  const bx = (r.x - r.w / 2) * w, by = (r.y - r.h / 2) * h, bw = r.w * w, bh = r.h * h;
  ctx.fillStyle = 'rgba(255,90,78,0.20)';
  ctx.fillRect(bx, by, bw, bh);
  // diagonal hatching — a texture only the red indicator has
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,90,78,0.55)';
  ctx.lineWidth = 3;
  const step = 18;
  ctx.beginPath();
  for (let d = -bh; d < bw; d += step) { ctx.moveTo(bx + d, by + bh); ctx.lineTo(bx + d + bh, by); }
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = RED;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.restore();
  // "!" triangle + word
  const cx = bx + bw / 2;
  const tri = Math.max(12, Math.min(bw, bh) * 0.16);
  ctx.save();
  ctx.globalAlpha = r.alpha;
  ctx.beginPath();
  ctx.moveTo(cx, by - tri * 2.6);
  ctx.lineTo(cx - tri, by - tri * 0.9);
  ctx.lineTo(cx + tri, by - tri * 0.9);
  ctx.closePath();
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = r.alpha;
  label(ctx, w, r.label, cx, by - tri * 3.6, RED, Math.max(16, Math.round(w * 0.022)));
  ctx.restore();
  void GOLD;
}

/** Paint one frame. Call after clearRect on the fun canvas. */
export function drawOrbs(ctx: CanvasRenderingContext2D, w: number, h: number, frame: OrbRender, reducedMotion: boolean): void {
  if (frame.red) drawRed(ctx, w, h, frame.red, reducedMotion);
  for (const g of frame.greens) drawOrb(ctx, w, h, g, reducedMotion);
  for (const b of frame.bursts) drawBurst(ctx, w, h, b, reducedMotion);
}
