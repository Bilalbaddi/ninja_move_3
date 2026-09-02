// ui.ts — Canvas drawing helpers for The Mallakhamb Pole
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const ROPE   = '#C9A46A';
const GREEN  = '#22C55E';
const RED    = '#EF4444';
const GOLD   = '#FFD700';

// Full-body skeleton — wrists, elbows, shoulders, hips, knees, ankles.
const CONNECTIONS: [number, number][] = [
  [11, 12], [23, 24], [11, 23], [12, 24],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  [23, 25], [25, 27],
  [24, 26], [26, 28],
];

export function drawSkeleton(
  landmarks: NormalizedLandmark[],
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  if (!landmarks) return;

  for (const [i, j] of CONNECTIONS) {
    const a = landmarks[i];
    const b = landmarks[j];
    if (!a || !b || (a.visibility ?? 0) < 0.2 || (b.visibility ?? 0) < 0.2) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.strokeStyle = 'rgba(0,229,204,0.55)';
    ctx.lineWidth   = 2;
    ctx.stroke();
  }

  const hipHighlight = new Set([23, 24]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHip = hipHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHip ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHip ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glowing horizontal hip-height line the player must lift into and hold.
export function drawHipLine(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  targetHipY: number,
  centerX: number,
  halfWidth: number,
  exhibition: boolean,
  holdFrac: number,
  faultFlashAlpha: number,
): void {
  const y  = targetHipY * h;
  const cx = centerX * w;
  const hw = Math.max(w * 0.18, halfWidth * w);
  const color = exhibition ? GOLD : TEAL;

  ctx.save();

  const glow = ctx.createLinearGradient(cx - hw, y, cx + hw, y);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.5, exhibition ? 'rgba(255,215,0,0.55)' : 'rgba(0,229,204,0.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = glow;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - hw, y);
  ctx.lineTo(cx + hw, y);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - hw, y);
  ctx.lineTo(cx + hw, y);
  ctx.stroke();

  // Hold-duration progress fill, growing from the centre outward.
  if (holdFrac > 0) {
    const fillHw = hw * Math.min(1, holdFrac);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - fillHw, y);
    ctx.lineTo(cx + fillHw, y);
    ctx.stroke();
  }

  if (faultFlashAlpha > 0) {
    ctx.fillStyle = `rgba(239,68,68,${faultFlashAlpha * 0.25})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

// Knotted-rope HUD icon — top-right, ties a new knot as each is earned.
export function drawRopeHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  knots: number,
  maxKnots: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const ropeW = 90, ropeH = 20;
  const x = w - ropeW - 20, y = 14;

  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + ropeH / 2);
  ctx.lineTo(x + ropeW, y + ropeH / 2);
  ctx.stroke();

  for (let i = 0; i < maxKnots; i++) {
    const kx = x + ropeW * ((i + 1) / (maxKnots + 1));
    const tied = i < knots;
    ctx.beginPath();
    ctx.arc(kx, y + ropeH / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = tied ? ROPE : 'rgba(201,164,106,0.2)';
    ctx.fill();
    ctx.strokeStyle = tied ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${knots}/${maxKnots} knots`, x + ropeW / 2, y + ropeH + 16);

  ctx.restore();
}

// Hold-progress label drawn top-centre — counter-mirrored.
export function drawHoldProgressLabel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
): void {
  if (!text) return;
  ctx.save();

  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const fontSize = Math.max(16, Math.round(w * 0.026));
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;

  const padding  = Math.round(fontSize * 0.5);
  const measured = ctx.measureText(text);
  const boxW     = Math.min(measured.width + padding * 2, w * 0.85);
  const boxH     = fontSize + padding * 2;
  const boxX     = (w - boxW) / 2;
  const boxY     = h * 0.062;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, Math.round(boxH * 0.35));
  ctx.fill();

  ctx.fillStyle    = AMBER;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur   = 6;
  ctx.fillText(text, w / 2, boxY + boxH / 2, boxW - padding * 2);
  ctx.restore();
}

// Calibration instruction text box — counter-mirrored for readability.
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

  ctx.fillStyle = 'rgba(0,0,0,0.65)';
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

// Ghost figure — seated, hands and feet planted (calibration stage).
export function drawSeatedGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const shoulderY = h * 0.32;
  const hipY      = h * 0.55;
  const ankleY    = h * 0.62;
  const cx        = w / 2;
  const sw        = w * 0.14;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, shoulderY - h * 0.09, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, shoulderY - h * 0.09 + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  // Legs extended forward, hands planted behind — a seated pre-table posture.
  ctx.beginPath(); ctx.moveTo(cx, hipY); ctx.lineTo(cx + sw * 1.6, ankleY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.4, hipY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export { GREEN, RED };
