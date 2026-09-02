// ui.ts — Canvas drawing helpers for The Net Menders of Goa
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL     = '#00E5CC';
const AMBER    = '#FFB547';
const SEAGLASS = '#7FE0C9';
const SAND     = '#D9B382';
const GREEN    = '#22C55E';
const PURPLE   = '#a855f7';
const RED      = '#EF4444';
const TIDE     = '#2FA6C7';

// Side-lying skeleton — shoulder-elbow-hip-knee-ankle chain for both sides.
const CONNECTIONS: [number, number][] = [
  [11, 12], [23, 24], [11, 23], [12, 24],
  [11, 13],
  [12, 14],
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
  const allJoints = [11, 12, 13, 14, 23, 24, 25, 26, 27, 28];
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

// The glowing band above the top hip's rest position. `liftFrac` (0..1, can
// exceed 1) is how close the current hip height is to the band; `phase`
// drives color — rising (UP) amber, lowering (DOWN) teal.
export function drawHipTargetBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topHipRest: Vec2,
  liftThreshold: number,
  liftFrac: number,
  phase: 'UP' | 'DOWN',
): void {
  const bandX  = topHipRest.x * w;
  const bandY  = (topHipRest.y - liftThreshold) * h;
  const color  = phase === 'DOWN' ? TEAL : AMBER;
  const halfW  = w * 0.09;

  ctx.save();

  const glow = ctx.createLinearGradient(bandX - halfW, bandY, bandX + halfW, bandY);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.5, phase === 'DOWN' ? 'rgba(0,229,204,0.55)' : 'rgba(255,181,71,0.55)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = glow;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(bandX - halfW, bandY);
  ctx.lineTo(bandX + halfW, bandY);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(bandX - halfW, bandY);
  ctx.lineTo(bandX + halfW, bandY);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const frac = Math.max(0, Math.min(1, liftFrac));
  const trailY = (topHipRest.y - liftThreshold * frac) * h;
  ctx.beginPath();
  ctx.moveTo(bandX, topHipRest.y * h);
  ctx.lineTo(bandX, trailY);
  ctx.strokeStyle = `${color}66`;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Lowering-speed indicator drawn near the top hip — green while the descent
// stays under control, red the instant it drops too fast.
export function drawLoweringSpeedIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topHip: Vec2,
  controlled: boolean,
): void {
  const color = controlled ? 'rgba(34,197,94,0.65)' : 'rgba(239,68,68,0.8)';
  ctx.save();
  ctx.beginPath();
  ctx.arc(topHip.x * w, topHip.y * h, 18, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// Sea-glass HUD icon — top-right, fills as pieces are collected.
export function drawSeaGlassTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  seaGlass: number,
  maxSeaGlass: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 70, y = 14;
  for (let i = 0; i < maxSeaGlass; i++) {
    const fx = x + i * 20;
    const collected = i < seaGlass;
    ctx.beginPath();
    ctx.moveTo(fx, y + 9);
    ctx.lineTo(fx + 5, y + 1);
    ctx.lineTo(fx + 10, y + 4);
    ctx.lineTo(fx + 8, y + 12);
    ctx.lineTo(fx + 2, y + 12);
    ctx.closePath();
    ctx.fillStyle = collected ? SEAGLASS : 'rgba(255,255,255,0.2)';
    ctx.fill();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${seaGlass}/${maxSeaGlass}`, x + (maxSeaGlass * 20) / 2, y + 26);

  ctx.restore();
}

// Incoming-tide visual cue for the Evening Tide — rippling teal-blue water
// bands sweeping in across the bottom of the frame.
export function drawTideTrail(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fade: number,
): void {
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.22 * fade;
  const bandH = h * 0.07;
  ctx.fillStyle = TIDE;
  for (let i = -1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(i * bandH * 2, h);
    ctx.lineTo(i * bandH * 2 + bandH, h);
    ctx.lineTo(i * bandH * 2 + bandH - bandH * 0.6, h - bandH * 0.6);
    ctx.lineTo(i * bandH * 2 - bandH * 0.6, h - bandH * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Lift-progress label drawn top-centre — counter-mirrored.
export function drawLiftProgressLabel(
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

// Ghost figure — side-lying, forearm-propped, front-facing (calibration stage).
export function drawLyingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const bodyY    = h * 0.60;
  const headX    = w * 0.24;
  const elbowX   = w * 0.30;
  const elbowY   = h * 0.70;
  const hipX     = w * 0.52;
  const kneeX    = w * 0.68;
  const ankleX   = w * 0.82;
  const hipLiftY = bodyY - h * 0.09;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(headX, bodyY, 16, 0, Math.PI * 2); ctx.stroke();
  // Shoulder-to-hip torso line (lifted, mid-rep pose).
  ctx.beginPath(); ctx.moveTo(headX + 16, bodyY); ctx.lineTo(hipX, hipLiftY); ctx.stroke();
  // Propping forearm — shoulder down to elbow, planted on the floor.
  ctx.beginPath(); ctx.moveTo(headX + 16, bodyY); ctx.lineTo(elbowX, elbowY); ctx.stroke();
  // Legs, bottom leg flat on the floor.
  ctx.beginPath(); ctx.moveTo(hipX, hipLiftY); ctx.lineTo(kneeX, bodyY); ctx.lineTo(ankleX, bodyY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, SEAGLASS, SAND, GREEN, PURPLE, RED, TIDE };
