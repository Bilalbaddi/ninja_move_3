// ui.ts — Canvas drawing helpers for NN6 Fish Tap
// Direct port of ui.js (canvas-only functions).
// Mirror convention: CSS transform scaleX(-1) on canvas; raw lm.x * w for skeleton coords.
// Fish positions stored in canvas coords; CSS mirror handles visual display.

import type { NormalizedLandmark } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';

const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
];

export function drawSkeleton(
  landmarks: NormalizedLandmark[],
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  if (!landmarks) return;

  for (const [i, j] of CONNECTIONS) {
    const a = landmarks[i], b = landmarks[j];
    if (!a || !b || (a.visibility ?? 0) < 0.2 || (b.visibility ?? 0) < 0.2) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.strokeStyle = 'rgba(0,229,204,0.6)';
    ctx.lineWidth   = 2;
    ctx.stroke();
  }

  const joints    = [11, 12, 13, 14, 15, 16, 23, 24];
  const handJoints = new Set([15, 16, 19, 20]);

  for (const idx of joints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHand = handJoints.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHand ? 10 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHand ? TEAL : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }

  for (const idx of [19, 20]) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.15) continue;
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, 8, 0, Math.PI * 2);
    ctx.fillStyle = AMBER;
    ctx.fill();
  }
}

export function drawCalibrationGhost(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cx       = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.55;
  const shoulderW = w * 0.10;

  ctx.save();
  ctx.globalAlpha  = 0.15;
  ctx.strokeStyle  = TEAL;
  ctx.lineWidth    = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath();
  ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx + shoulderW, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.8, hipY); ctx.lineTo(cx + shoulderW * 0.8, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx - shoulderW * 2.5, shoulderY - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW, shoulderY); ctx.lineTo(cx + shoulderW * 2.5, shoulderY - 10); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

export function drawCalibrationInstruction(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
): void {
  if (!text) return;
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const fontSize = Math.max(18, Math.round(w * 0.028));
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;

  const padding  = Math.round(fontSize * 0.55);
  const measured = ctx.measureText(text);
  const boxW     = Math.min(measured.width + padding * 2, w * 0.90);
  const boxH     = fontSize + padding * 2;
  const boxX     = (w - boxW) / 2;
  const boxY     = Math.max(16, h * 0.025);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  const r = Math.round(boxH * 0.35);
  ctx.moveTo(boxX + r, boxY);
  ctx.lineTo(boxX + boxW - r, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + r, r);
  ctx.lineTo(boxX + boxW, boxY + boxH - r);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX + boxW - r, boxY + boxH, r);
  ctx.lineTo(boxX + r, boxY + boxH);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY + boxH - r, r);
  ctx.lineTo(boxX, boxY + r);
  ctx.arcTo(boxX, boxY, boxX + r, boxY, r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle    = '#FFFFFF';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur   = 8;
  ctx.fillText(text, w / 2, boxY + boxH / 2, boxW - padding * 2);
  ctx.restore();
}

export function drawFish(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha = 1,
  body: string = TEAL,
  tail: string = '#00B3A0',
  dir: 1 | -1 = -1,
  phase = 0,
): void {
  const clampedAlpha = Math.max(0, Math.min(1, alpha));

  ctx.save();
  ctx.globalAlpha = clampedAlpha;

  // dir -1 reproduces the original (pre-mirror-fix) geometry exactly; dir +1 mirrors about (cx, cy).
  ctx.translate(cx, cy);
  ctx.scale(dir === -1 ? 1 : -1, 1);
  ctx.rotate(Math.sin(phase) * 0.06); // body roll
  ctx.translate(-cx, -cy);

  const bodyColor = body;
  const tailColor = tail;

  const bw = radius * 1.5;
  const bh = radius * 0.9;

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy, bw, bh, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0A0E17';
  const eyeX = cx - bw * 0.5;
  const eyeY = cy - bh * 0.2;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // pectoral fin — flaps about its root
  const finRootX = cx - bw * 0.05;
  const finRootY = cy + bh * 0.55;
  ctx.save();
  ctx.translate(finRootX, finRootY);
  ctx.rotate(Math.sin(phase + 0.8) * 0.5);
  ctx.globalAlpha = clampedAlpha * 0.85;
  ctx.fillStyle   = tailColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bw * 0.28, bh * 0.35);
  ctx.lineTo(-bw * 0.05, bh * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // tail — wags about its root (cx + bw * 0.7, cy); wag = 0 reproduces original triangle exactly
  const tailRootX = cx + bw * 0.7;
  ctx.save();
  ctx.translate(tailRootX, cy);
  ctx.rotate(Math.sin(phase) * 0.35);
  ctx.fillStyle = tailColor;
  ctx.beginPath();
  ctx.moveTo(0, -bh * 0.7);
  ctx.lineTo(bw * 0.3, 0);
  ctx.lineTo(0, bh * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx - bw * 0.1, cy - bh * 0.4, bw * 0.35, bh * 0.25, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawPearl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const grd = ctx.createRadialGradient(
    cx - radius * 0.3, cy - radius * 0.3, radius * 0.1,
    cx, cy, radius,
  );
  grd.addColorStop(0, '#FFFFFF');
  grd.addColorStop(0.55, '#CFE9FF');
  grd.addColorStop(1, '#8FB6D9');

  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.35, cy - radius * 0.35, radius * 0.22, radius * 0.14, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawMangroveRoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.strokeStyle = 'rgba(24, 40, 34, 0.55)';
  ctx.fillStyle   = 'rgba(24, 40, 34, 0.55)';
  ctx.lineCap     = 'round';

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-4, 18, 2, 34);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(14, 20, 12, 38);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(-14, 14, -16, 30);
  ctx.stroke();

  ctx.restore();
}

export function drawHandGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active = false,
): void {
  ctx.save();
  const radius = active ? 28 : 20;
  const grd    = ctx.createRadialGradient(x, y, 2, x, y, radius);
  grd.addColorStop(0, active ? 'rgba(0,229,204,0.5)' : 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawDeepWater(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
): void {
  ctx.save();

  // depth wash — deeper, blue-green vs L1's shallower brown-green
  const wash = ctx.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, 'rgba(30, 58, 62, 0.20)');
  wash.addColorStop(1, 'rgba(14, 34, 42, 0.30)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // light bands — 3 steep, dim shafts (less light reaches this depth than L1)
  const BAND_COUNT = 3;
  const BAND_ANGLE = (6 * Math.PI) / 180;
  for (let i = 0; i < BAND_COUNT; i++) {
    const bx = w * ((i + 1) / (BAND_COUNT + 1));
    const bandW = w * 0.05;
    const band = ctx.createLinearGradient(bx, 0, bx + Math.tan(BAND_ANGLE) * h, h);
    band.addColorStop(0, 'rgba(190, 225, 220, 0.07)');
    band.addColorStop(1, 'rgba(190, 225, 220, 0)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(bx - bandW, 0);
    ctx.lineTo(bx + bandW, 0);
    ctx.lineTo(bx + bandW + Math.tan(BAND_ANGLE) * h, h);
    ctx.lineTo(bx - bandW + Math.tan(BAND_ANGLE) * h, h);
    ctx.closePath();
    ctx.fill();
  }

  // drifting motes — slow, upward, wrapping
  const MOTE_COUNT = 20;
  ctx.fillStyle = 'rgba(180, 210, 200, 0.10)';
  for (let i = 0; i < MOTE_COUNT; i++) {
    const seedX  = (i * 137.5) % 100 / 100;
    const speed  = 12 + (i % 5) * 4;
    const y = h - ((now / 1000) * speed + i * 53) % (h + 20);
    const x = seedX * w + Math.sin(now / 1000 * 0.3 + i) * (w * 0.02);
    const r = 1 + (i % 2);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
