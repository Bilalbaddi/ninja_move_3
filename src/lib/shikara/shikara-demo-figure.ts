/**
 * shikara-demo-figure.ts — development preview only: a soft stand-in figure
 * drawn from the scripted performer's landmarks, where the camera picture
 * would be, so the dev preview and its screenshots show a seated person in
 * the boat (at Level 3, a person with no chair, standing or holding the
 * sit). Never used with a real camera.
 */
import { IDX, type Lm } from './shikara-geometry';

function limb(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
}

/** A figure in a cream kurta and dark trousers, on a plain chair (or, with `chair: false`, with none). */
export function drawDemoFigure(ctx: CanvasRenderingContext2D, lm: readonly Lm[] | null, w: number, h: number, opts: { chair?: boolean } = {}): void {
  ctx.clearRect(0, 0, w, h);
  // A plain room behind: a wall and a floor line.
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#6E6A72');
  wall.addColorStop(0.62, '#5A5660');
  wall.addColorStop(0.63, '#4A4038');
  wall.addColorStop(1, '#3A322C');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  if (!lm) return;
  const P = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  const ls = P(IDX.L_SHOULDER);
  const rs = P(IDX.R_SHOULDER);
  const lh = P(IDX.L_HIP);
  const rh = P(IDX.R_HIP);
  const sw = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  const nose = P(IDX.NOSE);

  // The chair: seat and back behind the hips.
  if (opts.chair !== false) {
    ctx.fillStyle = '#5A3A22';
    const seatY = (lh.y + rh.y) / 2 + sw * 0.12;
    ctx.fillRect(Math.min(lh.x, rh.x) - sw * 0.35, seatY - sw * 1.3, Math.abs(lh.x - rh.x) + sw * 0.7, sw * 1.3);
    ctx.fillStyle = '#4A2E1A';
    ctx.fillRect(Math.min(lh.x, rh.x) - sw * 0.45, seatY, Math.abs(lh.x - rh.x) + sw * 0.9, sw * 0.12);
  }

  // Legs.
  for (const [hip, knee, ankle] of [[IDX.L_HIP, IDX.L_KNEE, IDX.L_ANKLE], [IDX.R_HIP, IDX.R_KNEE, IDX.R_ANKLE]]) {
    limb(ctx, [P(hip), P(knee), P(ankle)], sw * 0.3, '#2E3442');
  }
  // Torso: a kurta.
  ctx.fillStyle = '#E9DFC8';
  ctx.beginPath();
  ctx.moveTo(ls.x, ls.y);
  ctx.lineTo(rs.x, rs.y);
  ctx.lineTo(rh.x + (rh.x - lh.x) * 0.15, rh.y + sw * 0.15);
  ctx.lineTo(lh.x + (lh.x - rh.x) * 0.15, lh.y + sw * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.fillRect(Math.min(ls.x, rs.x) + sw * 0.45, ls.y, sw * 0.08, lh.y - ls.y);
  // Arms.
  limb(ctx, [P(IDX.L_SHOULDER), P(IDX.L_ELBOW), P(IDX.L_WRIST)], sw * 0.2, '#E3D7BC');
  limb(ctx, [P(IDX.R_SHOULDER), P(IDX.R_ELBOW), P(IDX.R_WRIST)], sw * 0.2, '#E3D7BC');
  ctx.fillStyle = '#C99B76';
  for (const i of [IDX.L_WRIST, IDX.R_WRIST]) {
    const p = P(i);
    ctx.beginPath();
    ctx.arc(p.x, p.y, sw * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  // Neck and head.
  const sm = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  limb(ctx, [sm, { x: nose.x, y: nose.y + sw * 0.3 }], sw * 0.22, '#C99B76');
  ctx.fillStyle = '#C99B76';
  ctx.beginPath();
  ctx.ellipse(nose.x, nose.y - sw * 0.05, sw * 0.27, sw * 0.33, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1E18';
  ctx.beginPath();
  ctx.ellipse(nose.x, nose.y - sw * 0.2, sw * 0.29, sw * 0.22, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}
