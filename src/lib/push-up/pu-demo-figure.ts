/**
 * pu-demo-figure.ts — paints the scripted performer for the development
 * preview: a person standing side-on at a wall in a plain room, drawn from
 * the 33 landmarks, so the preview's camera picture looks like a camera
 * picture. Never used with a real camera.
 */
import { ARM_IDX, IDX, LEG_IDX, nearSide, type Lm } from './pu-geometry';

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

/** Where the room's wall is, raw x share (set from the first frame with the hands on it). */
let wallAt: { x: number; facing: number } | null = null;

export function drawWallFigure(ctx: CanvasRenderingContext2D, lm: readonly Lm[] | null, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const room = ctx.createLinearGradient(0, 0, 0, h);
  room.addColorStop(0, '#8E867B');
  room.addColorStop(0.84, '#7B7268');
  room.addColorStop(0.841, '#5E4C3E');
  room.addColorStop(1, '#4A3B30');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.35, h * 0.3, 0, w * 0.35, h * 0.3, w * 0.45);
  glow.addColorStop(0, 'rgba(255, 240, 210, 0.22)');
  glow.addColorStop(1, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  if (!lm) return;
  const side = nearSide(lm);
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const P = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  const S = P(a.shoulder);
  const E = P(a.elbow);
  const W = P(a.wrist);
  const H = P(a.hip);
  const K = P(g.knee);
  const A = P(g.ankle);
  const N = P(IDX.NOSE);
  const tr = Math.hypot(S.x - H.x, S.y - H.y);
  const f = N.x > S.x ? 1 : -1;
  // The room's wall the hands rest on: from the hands out to the edge.
  if (!wallAt && Math.abs(W.y - S.y) < tr * 0.6) wallAt = { x: lm[a.wrist].x, facing: f };
  if (wallAt) {
    const wx = wallAt.x * w + wallAt.facing * 3;
    ctx.fillStyle = '#A9A196';
    if (wallAt.facing > 0) ctx.fillRect(wx, 0, w - wx, h);
    else ctx.fillRect(0, 0, wx, h);
  }
  // The far arm, the legs, the trunk, the head, the near arm.
  const far = ARM_IDX[side === 'left' ? 'right' : 'left'];
  if ((lm[far.wrist].visibility ?? 0) > 0.3) limb(ctx, [P(far.shoulder), P(far.elbow), P(far.wrist)], tr * 0.13, '#9C8E78');
  limb(ctx, [H, K, A], tr * 0.24, '#2E3442');
  ctx.fillStyle = '#1F1F24';
  ctx.beginPath();
  ctx.ellipse(A.x + f * tr * 0.12, A.y + tr * 0.04, tr * 0.2, tr * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  limb(ctx, [S, H], tr * 0.44, '#D9CBA8');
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
  ctx.ellipse(W.x, W.y - tr * 0.06, tr * 0.05, tr * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Forget the room's wall (a new preview). */
export function resetWallFigure(): void {
  wallAt = null;
}

/**
 * The scripted performer on the mat, for the development preview: a person
 * kneeling side-on on a mat in a plain room, the phone on the floor. Drawn
 * from the 33 landmarks. Never used with a real camera.
 */
export function drawMatFigure(ctx: CanvasRenderingContext2D, lm: readonly Lm[] | null, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const side = lm ? nearSide(lm) : 'left';
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const P = (i: number) => ({ x: (lm as readonly Lm[])[i].x * w, y: (lm as readonly Lm[])[i].y * h });
  // The room: a wall, and the floor seen from floor level (a narrow band at the knees, wide in front).
  const floorY = lm ? Math.max(P(a.wrist).y, P(g.knee).y) + h * 0.02 : h * 0.82;
  const room = ctx.createLinearGradient(0, 0, 0, h);
  room.addColorStop(0, '#8E867B');
  room.addColorStop(Math.max(0.01, (floorY - h * 0.04) / h), '#7B7268');
  room.addColorStop(Math.min(0.99, (floorY - h * 0.04) / h + 0.001), '#6A5A4A');
  room.addColorStop(1, '#3F3127');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.4, h * 0.3, 0, w * 0.4, h * 0.3, w * 0.5);
  glow.addColorStop(0, 'rgba(255, 240, 210, 0.2)');
  glow.addColorStop(1, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  if (!lm) return;
  const S = P(a.shoulder);
  const E = P(a.elbow);
  const W = P(a.wrist);
  const H = P(a.hip);
  const K = P(g.knee);
  const A = P(g.ankle);
  const N = P(IDX.NOSE);
  const tr = Math.hypot(S.x - H.x, S.y - H.y);
  // A grey exercise mat under the player.
  const lo = Math.min(K.x, A.x, N.x) - tr * 0.5;
  const hi = Math.max(K.x, A.x, N.x) + tr * 0.5;
  ctx.fillStyle = '#4C5A6A';
  ctx.beginPath();
  ctx.moveTo(lo + tr * 0.1, floorY - tr * 0.06);
  ctx.lineTo(hi - tr * 0.1, floorY - tr * 0.06);
  ctx.lineTo(hi, floorY + tr * 0.14);
  ctx.lineTo(lo, floorY + tr * 0.14);
  ctx.closePath();
  ctx.fill();
  const far = ARM_IDX[side === 'left' ? 'right' : 'left'];
  if ((lm[far.wrist].visibility ?? 0) > 0.3) limb(ctx, [P(far.shoulder), P(far.elbow), P(far.wrist)], tr * 0.13, '#9C8E78');
  // Shins and the crossed feet behind the knees, the thigh, the trunk, the head, the near arm.
  limb(ctx, [K, A], tr * 0.2, '#2E3442');
  limb(ctx, [H, K], tr * 0.26, '#2E3442');
  limb(ctx, [S, H], tr * 0.44, '#D9CBA8');
  const f = N.x > S.x ? 1 : -1;
  limb(ctx, [S, { x: N.x - f * tr * 0.1, y: N.y - tr * 0.02 }], tr * 0.16, '#B98A64');
  ctx.fillStyle = '#B98A64';
  ctx.beginPath();
  ctx.ellipse(N.x - f * tr * 0.06, N.y - tr * 0.1, tr * 0.17, tr * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1E18';
  ctx.beginPath();
  ctx.ellipse(N.x - f * tr * 0.14, N.y - tr * 0.16, tr * 0.14, tr * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  limb(ctx, [S, E, W], tr * 0.15, '#CDBB96');
  ctx.fillStyle = '#B98A64';
  ctx.beginPath();
  ctx.ellipse(W.x + f * tr * 0.06, W.y + tr * 0.02, tr * 0.11, tr * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
}
