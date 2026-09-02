// ui.ts — Canvas drawing helpers for The Kandi Bearers of Kedarnath
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const SAFFRON = '#FF7A33';
const GREEN  = '#22C55E';
const PURPLE = '#a855f7';
const RED    = '#EF4444';

// Standing skeleton connections — shoulders, elbows, wrists, hips.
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

  const shoulderHighlight = new Set([11, 12]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isShoulder = shoulderHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isShoulder ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isShoulder ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glowing height-bar target above the shoulders. `liftFrac` (0..1) is how
// close the current shoulder elevation is to the bar; `phase` drives color —
// climbing (UP) amber, settling (DOWN) teal, resolved white.
export function drawShoulderHeightBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shoulderMidNeutral: Vec2,
  elevationThreshold: number,
  liftFrac: number,
  phase: 'UP' | 'DOWN' | 'resolved',
): void {
  const barY = (shoulderMidNeutral.y - elevationThreshold * 1.15) * h;
  const barX0 = (shoulderMidNeutral.x - 0.16) * w;
  const barX1 = (shoulderMidNeutral.x + 0.16) * w;

  const color = phase === 'resolved' ? '#FFFFFF' : phase === 'DOWN' ? TEAL : AMBER;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(barX0, barY);
  ctx.lineTo(barX1, barY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.stroke();

  const frac = Math.max(0, Math.min(1, liftFrac));
  const fillY = (shoulderMidNeutral.y + (frac - 1) * elevationThreshold * 1.15) * h;
  ctx.strokeStyle = `${color}66`;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(barX0, fillY);
  ctx.lineTo(barX1, fillY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Small indicator that shows whether the arms are staying still (shrug should
// be shoulders-only). Drawn near the wrist landmarks.
export function drawArmStillnessIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  leftWrist: Vec2 | null,
  rightWrist: Vec2 | null,
  armsStill: boolean,
): void {
  const color = armsStill ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.7)';
  for (const wrist of [leftWrist, rightWrist]) {
    if (!wrist) continue;
    ctx.save();
    ctx.beginPath();
    ctx.arc(wrist.x * w, wrist.y * h, 12, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

// Prayer-flag HUD icon — top-right, fills as flags are tied.
export function drawFlagTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  flags: number,
  maxFlags: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 78, y = 14;
  for (let i = 0; i < maxFlags; i++) {
    const fx = x + i * 16;
    const collected = i < flags;
    ctx.beginPath();
    ctx.moveTo(fx, y);
    ctx.lineTo(fx + 12, y + 4);
    ctx.lineTo(fx, y + 8);
    ctx.closePath();
    ctx.fillStyle = collected ? SAFFRON : 'rgba(255,255,255,0.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx, y - 2);
    ctx.lineTo(fx, y + 12);
    ctx.strokeStyle = collected ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${flags}/${maxFlags}`, x + (maxFlags * 16) / 2, y + 26);

  ctx.restore();
}

// Steepening-trail visual cue for the Final Ascent — diagonal warning bands
// across the top of the frame.
export function drawFinalAscentTrail(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fade: number,
): void {
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.22 * fade;
  const bandH = h * 0.08;
  ctx.fillStyle = SAFFRON;
  for (let i = -1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * bandH * 2, 0);
    ctx.lineTo(i * bandH * 2 + bandH, 0);
    ctx.lineTo(i * bandH * 2 + bandH - bandH * 0.6, bandH * 0.6);
    ctx.lineTo(i * bandH * 2 - bandH * 0.6, bandH * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Shrug-progress label drawn top-centre — counter-mirrored.
export function drawShrugProgressLabel(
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

  ctx.fillStyle    = PURPLE;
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

// Ghost figure — standing, front-facing (calibration stage).
export function drawStandingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const headY     = h * 0.22;
  const shoulderY = h * 0.30;
  const hipY      = h * 0.58;
  const ankleY    = h * 0.90;
  const cx        = w / 2;
  const sw        = w * 0.13;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, headY, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, headY + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.6, hipY); ctx.lineTo(cx + sw * 0.6, hipY); ctx.stroke();
  // Arms hanging relaxed at the sides.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.1, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.1, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.5, hipY); ctx.lineTo(cx - sw * 0.4, ankleY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.5, hipY); ctx.lineTo(cx + sw * 0.4, ankleY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, SAFFRON, GREEN, PURPLE, RED };
