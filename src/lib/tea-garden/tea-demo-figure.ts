/**
 * tea-demo-figure.ts — development preview only: a soft stand-in figure drawn
 * from the scripted performer's landmarks, where the camera picture would be,
 * so the dev preview and its screenshots show a person standing in the row.
 * Never used with a real camera.
 */
import { IDX, type Lm } from './tea-geometry';

function limb(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
}

/** A figure in a cream kurta and dark trousers, standing in a plain room. */
export function drawDemoFigure(ctx: CanvasRenderingContext2D, lm: readonly Lm[] | null, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#6E6A72');
  wall.addColorStop(0.8, '#5A5660');
  wall.addColorStop(0.81, '#4A4038');
  wall.addColorStop(1, '#3A322C');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  if (!lm) return;
  const P = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  const ls = P(IDX.L_SHOULDER);
  const rs = P(IDX.R_SHOULDER);
  const lh = P(IDX.L_HIP);
  const rh = P(IDX.R_HIP);
  const sw = Math.max(Math.hypot(ls.x - rs.x, ls.y - rs.y), h * 0.05);
  const nose = P(IDX.NOSE);

  // Legs.
  for (const [hip, knee, ankle] of [[IDX.L_HIP, IDX.L_KNEE, IDX.L_ANKLE], [IDX.R_HIP, IDX.R_KNEE, IDX.R_ANKLE]]) {
    limb(ctx, [P(hip), P(knee), P(ankle)], sw * 0.26, '#2E3442');
  }
  for (const a of [IDX.L_ANKLE, IDX.R_ANKLE]) {
    const p = P(a);
    ctx.fillStyle = '#1E1A18';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + sw * 0.08, sw * 0.16, sw * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torso: a kurta reaching to mid-thigh.
  ctx.fillStyle = '#E9DFC8';
  ctx.beginPath();
  ctx.moveTo(ls.x, ls.y);
  ctx.lineTo(rs.x, rs.y);
  ctx.lineTo(rh.x + (rh.x - lh.x) * 0.3, rh.y + sw * 0.55);
  ctx.lineTo(lh.x + (lh.x - rh.x) * 0.3, lh.y + sw * 0.55);
  ctx.closePath();
  ctx.fill();
  // Arms.
  limb(ctx, [P(IDX.L_SHOULDER), P(IDX.L_ELBOW), P(IDX.L_WRIST)], sw * 0.17, '#E3D7BC');
  limb(ctx, [P(IDX.R_SHOULDER), P(IDX.R_ELBOW), P(IDX.R_WRIST)], sw * 0.17, '#E3D7BC');
  ctx.fillStyle = '#C99B76';
  for (const i of [IDX.L_WRIST, IDX.R_WRIST]) {
    const p = P(i);
    ctx.beginPath();
    ctx.arc(p.x, p.y + sw * 0.04, sw * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  // Neck and head.
  const sm = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  limb(ctx, [sm, { x: nose.x, y: nose.y + sw * 0.3 }], sw * 0.2, '#C99B76');
  ctx.fillStyle = '#C99B76';
  ctx.beginPath();
  ctx.ellipse(nose.x, nose.y - sw * 0.05, sw * 0.25, sw * 0.31, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1E18';
  ctx.beginPath();
  ctx.ellipse(nose.x, nose.y - sw * 0.2, sw * 0.27, sw * 0.2, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}
