// ui.ts — Canvas drawing helpers for The Coral Divers of Lakshadweep
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const CORAL  = '#FF7A7A';
const GREEN  = '#22C55E';
const PURPLE = '#a855f7';
const RED    = '#EF4444';
const BLUE   = '#3b82f6';

// Side-lying leg skeleton — hips, knees, ankles for both legs.
const CONNECTIONS: [number, number][] = [
  [23, 24],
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

  const allJoints = [23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glowing target mark above the top ankle. `liftFrac` (0..1, can exceed 1)
// is how close the current ankle height is to the mark; `phase` drives color —
// rising (UP) amber, lowering (DOWN) teal.
export function drawLiftTargetMark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topAnkleRest: Vec2,
  liftThreshold: number,
  liftFrac: number,
  phase: 'UP' | 'DOWN',
): void {
  const markX = topAnkleRest.x * w;
  const markY = (topAnkleRest.y - liftThreshold) * h;
  const color = phase === 'DOWN' ? TEAL : AMBER;

  ctx.save();
  ctx.beginPath();
  ctx.arc(markX, markY, 14, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.fillStyle = `${color}33`;
  ctx.fill();
  ctx.shadowBlur = 0;

  const frac = Math.max(0, Math.min(1, liftFrac));
  const trailY = (topAnkleRest.y - liftThreshold * frac) * h;
  ctx.beginPath();
  ctx.moveTo(topAnkleRest.x * w, topAnkleRest.y * h);
  ctx.lineTo(topAnkleRest.x * w, trailY);
  ctx.strokeStyle = `${color}66`;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Lowering-speed indicator drawn near the top ankle — green while the descent
// stays under control, red the instant it drops too fast.
export function drawLoweringSpeedIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topAnkle: Vec2,
  controlled: boolean,
): void {
  const color = controlled ? 'rgba(34,197,94,0.65)' : 'rgba(239,68,68,0.8)';
  ctx.save();
  ctx.beginPath();
  ctx.arc(topAnkle.x * w, topAnkle.y * h, 16, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// Coral-fragment HUD icon — top-right, fills as fragments are collected.
export function drawCoralTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  fragments: number,
  maxFragments: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 70, y = 14;
  for (let i = 0; i < maxFragments; i++) {
    const fx = x + i * 20;
    const collected = i < fragments;
    ctx.beginPath();
    ctx.moveTo(fx, y + 8);
    ctx.lineTo(fx + 5, y);
    ctx.lineTo(fx + 10, y + 5);
    ctx.lineTo(fx + 6, y + 12);
    ctx.closePath();
    ctx.fillStyle = collected ? CORAL : 'rgba(255,255,255,0.2)';
    ctx.fill();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${fragments}/${maxFragments}`, x + (maxFragments * 20) / 2, y + 26);

  ctx.restore();
}

// Reef/boat visual cue for the Reef Call — rippling blue-teal bands across the
// top of the frame, like sonar or reef-water shimmer.
export function drawReefCallTrail(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fade: number,
): void {
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.22 * fade;
  const bandH = h * 0.08;
  ctx.fillStyle = BLUE;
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

// Ghost figure — side-lying, front-facing (calibration stage).
export function drawLyingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const bodyY   = h * 0.62;
  const headX   = w * 0.24;
  const hipX    = w * 0.52;
  const ankleX  = w * 0.82;
  const legLiftY = bodyY - h * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(headX, bodyY, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(headX + 16, bodyY); ctx.lineTo(hipX, bodyY); ctx.stroke();
  // Bottom leg, flat on the floor.
  ctx.beginPath(); ctx.moveTo(hipX, bodyY); ctx.lineTo(ankleX, bodyY); ctx.stroke();
  // Top leg, lifted.
  ctx.beginPath(); ctx.moveTo(hipX, bodyY); ctx.lineTo(ankleX, legLiftY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, CORAL, GREEN, PURPLE, RED, BLUE };
