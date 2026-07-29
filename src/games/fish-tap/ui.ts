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

// Swim-animation amplitudes (radians) — see UI fix prompt §2.2.
const TAIL_WAG_AMPLITUDE = 0.35;
const FIN_SWING_AMPLITUDE = 0.5;
const FIN_PHASE_OFFSET = 0.8;
const BODY_ROLL_AMPLITUDE = 0.06;

function _drawFinAt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  bw: number,
  bh: number,
  alpha: number,
  tail: string,
  phase: number,
): void {
  const finRootX = cx - bw * 0.1;
  const finRootY = cy + bh * 0.75;
  const finBaseAngle = Math.PI / 2 - 0.4;
  const finAngle = finBaseAngle + Math.sin(phase + FIN_PHASE_OFFSET) * FIN_SWING_AMPLITUDE;
  const finLength = radius * 0.55;
  const finWidth = radius * 0.22;

  const perp = finAngle + Math.PI / 2;
  const p1x = finRootX + Math.cos(perp) * finWidth;
  const p1y = finRootY + Math.sin(perp) * finWidth;
  const p2x = finRootX - Math.cos(perp) * finWidth;
  const p2y = finRootY - Math.sin(perp) * finWidth;
  const tipX = finRootX + Math.cos(finAngle) * finLength;
  const tipY = finRootY + Math.sin(finAngle) * finLength;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.85;
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(p1x, p1y);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(p2x, p2y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function _drawTailAt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bw: number,
  bh: number,
  tail: string,
  phase: number,
): void {
  const tailRootX = cx + bw * 0.7;
  const tailRootY = cy;
  const tailWag = Math.sin(phase) * TAIL_WAG_AMPLITUDE;

  ctx.save();
  ctx.translate(tailRootX, tailRootY);
  ctx.rotate(tailWag);
  ctx.translate(-tailRootX, -tailRootY);

  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(cx + bw * 0.7, cy - bh * 0.7);
  ctx.lineTo(cx + bw * 1.0, cy);
  ctx.lineTo(cx + bw * 0.7, cy + bh * 0.7);
  ctx.closePath();
  ctx.fill();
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
  heading = Math.PI,
  phase = 0,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const bodyColor = body;
  const tailColor = tail;

  const bw = radius * 1.5;
  const bh = radius * 0.9;

  const bodyRoll = Math.sin(phase) * BODY_ROLL_AMPLITUDE;
  ctx.translate(cx, cy);
  ctx.rotate(heading + Math.PI + bodyRoll);
  ctx.translate(-cx, -cy);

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

  _drawTailAt(ctx, cx, cy, bw, bh, tailColor, phase);
  _drawFinAt(ctx, cx, cy, radius, bw, bh, alpha, tailColor, phase);

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx - bw * 0.1, cy - bh * 0.4, bw * 0.35, bh * 0.25, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawBlackFish(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha = 1,
  heading = Math.PI,
  phase = 0,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const bodyColor = '#12161C';
  const tailColor = '#05070A';
  const rimColor  = '#3A4450';

  const bw = radius * 1.5;
  const bh = radius * 0.9;

  ctx.translate(cx, cy);
  ctx.rotate(heading + Math.PI);
  ctx.translate(-cx, -cy);

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy, bw, bh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth   = 2;
  ctx.stroke();

  ctx.fillStyle = '#0A0E17';
  const eyeX = cx - bw * 0.5;
  const eyeY = cy - bh * 0.2;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth   = 1;
  ctx.stroke();

  const tailRootX = cx + bw * 0.7;
  const tailRootY = cy;
  const tailWag = Math.sin(phase) * TAIL_WAG_AMPLITUDE;
  ctx.save();
  ctx.translate(tailRootX, tailRootY);
  ctx.rotate(tailWag);
  ctx.translate(-tailRootX, -tailRootY);

  const tailTipX = cx + bw * 1.0;
  ctx.fillStyle  = tailColor;
  ctx.beginPath();
  ctx.moveTo(cx + bw * 0.7, cy - bh * 0.7);
  ctx.lineTo(tailTipX, cy);
  ctx.lineTo(cx + bw * 0.7, cy + bh * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth   = 1.5;
  ctx.stroke();
  ctx.restore();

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

const SANGAM_WATER_TOP    = 'rgba(10, 20, 48, 0.34)';
const SANGAM_WATER_BOTTOM = 'rgba(6, 12, 32, 0.42)';
const WAVE_COLOR          = 'rgba(120, 170, 220, 0.11)';
const WAVE_LINE_WIDTH     = 2.5;
const WAVE_CRESTS         = 6;
const WAVE_HEADING_A      = (25 * Math.PI) / 180;
const WAVE_HEADING_B      = (-40 * Math.PI) / 180;
const WAVE_SPEED          = 0.0012; // rad advance per ms

function _drawWaveBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heading: number,
  phase: number,
): void {
  const diag       = Math.sqrt(w * w + h * h);
  const wavelength = diag / WAVE_CRESTS;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const cx  = w / 2;
  const cy  = h / 2;

  ctx.save();
  ctx.strokeStyle = WAVE_COLOR;
  ctx.lineWidth   = WAVE_LINE_WIDTH;

  for (let offset = -diag; offset <= diag; offset += wavelength) {
    ctx.beginPath();
    let first = true;
    for (let t = -diag; t <= diag; t += 12) {
      const ripple = Math.sin((t / wavelength) * Math.PI * 2 + phase) * (wavelength * 0.12);
      const px = cx + cos * t - sin * (offset + ripple);
      const py = cy + sin * t + cos * (offset + ripple);
      if (first) { ctx.moveTo(px, py); first = false; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSangamWater(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  inverted: boolean,
): void {
  ctx.save();

  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, SANGAM_WATER_TOP);
  grd.addColorStop(1, SANGAM_WATER_BOTTOM);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);

  const dir   = inverted ? -1 : 1;
  const phase = now * WAVE_SPEED * dir;

  _drawWaveBand(ctx, w, h, WAVE_HEADING_A, phase);
  _drawWaveBand(ctx, w, h, WAVE_HEADING_B, phase);

  ctx.restore();
}

export function drawSangamTint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(107,79,42,${Math.max(0, Math.min(0.28, alpha))})`;
  ctx.fillRect(0, 0, w, h);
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
