/**
 * curl-demo-figure.ts — paints the scripted performer for the development
 * preview: a person sitting side-on on a chair in a plain room, drawn from the
 * 33 landmarks, so the preview's camera picture looks like a camera picture.
 * Never used with a real camera.
 */
import { ARM_IDX, IDX, nearSide, type Lm } from './curl-geometry';

function limb(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

export function drawSeatedFigure(ctx: CanvasRenderingContext2D, lm: readonly Lm[] | null, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#8C8378');
  wall.addColorStop(0.78, '#776E64');
  wall.addColorStop(0.781, '#5C4A3C');
  wall.addColorStop(1, '#4A3A2E');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  // A window's soft light on the wall.
  const glow = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.3, h * 0.3, w * 0.4);
  glow.addColorStop(0, 'rgba(255, 240, 210, 0.25)');
  glow.addColorStop(1, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  if (!lm) return;
  const side = nearSide(lm);
  const a = ARM_IDX[side];
  const P = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  const S = P(a.shoulder);
  const E = P(a.elbow);
  const W = P(a.wrist);
  const H = P(a.hip);
  const K = P(a.knee);
  const N = P(IDX.NOSE);
  const tr = Math.hypot(S.x - H.x, S.y - H.y);
  const f = K.x > H.x ? 1 : -1;
  // The chair, side-on: back behind the hips, seat under the thighs.
  ctx.fillStyle = '#5A3A24';
  ctx.fillRect(Math.min(H.x - f * tr * 0.32, H.x - f * tr * 0.2) - tr * 0.03, H.y - tr * 0.9, tr * 0.08, tr * 1.75);
  ctx.fillRect(Math.min(H.x - f * tr * 0.3, K.x), H.y + tr * 0.12, Math.abs(K.x - H.x) + tr * 0.3, tr * 0.08);
  ctx.fillRect(K.x - f * tr * 0.05 - tr * 0.03, H.y + tr * 0.12, tr * 0.06, tr * 0.75);
  // The far arm, the legs, the trunk, the head, the near arm.
  const far = ARM_IDX[side === 'left' ? 'right' : 'left'];
  if ((lm[far.wrist].visibility ?? 0) > 0.3) limb(ctx, [P(far.shoulder), P(far.elbow), P(far.wrist)], tr * 0.13, '#9C8E78');
  limb(ctx, [H, K, { x: K.x, y: K.y + tr * 0.85 }], tr * 0.22, '#2E3442');
  limb(ctx, [S, H], tr * 0.42, '#D9CBA8');
  limb(ctx, [S, { x: N.x - f * tr * 0.12, y: N.y + tr * 0.12 }], tr * 0.16, '#B98A64');
  ctx.fillStyle = '#B98A64';
  ctx.beginPath();
  ctx.ellipse(N.x - f * tr * 0.08, N.y - tr * 0.04, tr * 0.16, tr * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1E18';
  ctx.beginPath();
  ctx.ellipse(N.x - f * tr * 0.12, N.y - tr * 0.13, tr * 0.16, tr * 0.12, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  limb(ctx, [S, E, W], tr * 0.15, '#CDBB96');
  ctx.fillStyle = '#B98A64';
  ctx.beginPath();
  ctx.arc(W.x, W.y, tr * 0.075, 0, Math.PI * 2);
  ctx.fill();
}
