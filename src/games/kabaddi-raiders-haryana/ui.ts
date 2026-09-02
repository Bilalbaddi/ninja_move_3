// ui.ts — Canvas drawing helpers for The Kabaddi Raiders of Haryana
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL   = '#00E5CC';
const MUD    = '#C9A46A';
const AMBER  = '#FFB547';
const GREEN  = '#22C55E';
const CORAL  = '#FF6F59';

// Side-on supine skeleton — shoulders, hips, knees, ankles.
const CONNECTIONS: [number, number][] = [
  [11, 12], [23, 24], [11, 23], [12, 24],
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

  const kneeHighlight = new Set([25, 26]);
  const allJoints = [11, 12, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isKnee = kneeHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isKnee ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isKnee ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

/**
 * The glowing marker lit above the knees' resting height. `phase` tracks
 * which half of the tuck is still open: RISE (knees curling toward the
 * chest) or LOWER (returning with control). `windowFrac` (0-1) is how much
 * of the shrinking window is left.
 */
export function drawKneeMarker(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  markX: number,
  markY: number,
  radius: number,
  phase: 'RISE' | 'LOWER',
  windowFrac: number,
  flashAlpha: number,
): void {
  const cx = markX * w;
  const cy = markY * h;
  const r  = radius * w;

  ctx.save();

  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'RISE' ? TEAL : MUD;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = phase === 'RISE' ? 'rgba(0,229,204,0.18)' : 'rgba(201,164,106,0.18)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (windowFrac > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1.15 + 0.35 * windowFrac), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * windowFrac})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/** Small indicator near the shoulders showing whether they're staying grounded. */
export function drawShoulderGroundedIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shoulderX: number,
  shoulderY: number,
  grounded: boolean,
): void {
  ctx.save();
  const cx = shoulderX * w;
  const cy = shoulderY * h;
  const r = Math.max(10, w * 0.02);

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = grounded ? GREEN : CORAL;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.5, cy);
  ctx.lineTo(cx + r * 0.5, cy);
  ctx.strokeStyle = grounded ? GREEN : CORAL;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/** Raid-point HUD icon — top-right, a folded kambal that unrolls a fold per point earned. */
export function drawRaidPointHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  raidPoints: number,
  maxRaidPoints: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const bandW = 90, bandH = 20;
  const x = w - bandW - 20, y = 14;

  ctx.strokeStyle = MUD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + bandH / 2);
  ctx.lineTo(x + bandW, y + bandH / 2);
  ctx.stroke();

  for (let i = 0; i < maxRaidPoints; i++) {
    const bx = x + bandW * ((i + 1) / (maxRaidPoints + 1));
    const earned = i < raidPoints;
    ctx.beginPath();
    ctx.arc(bx, y + bandH / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = earned ? MUD : 'rgba(201,164,106,0.2)';
    ctx.fill();
    ctx.strokeStyle = earned ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${raidPoints}/${maxRaidPoints} raid pts`, x + bandW / 2, y + bandH + 16);

  ctx.restore();
}

/** Coral flash + fading vignette — the Final Raid's opening beat. */
export function drawFinalRaidFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fadeFrac: number,
): void {
  if (fadeFrac <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(255,111,89,${0.4 * fadeFrac})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Tuck-progress label drawn top-centre — counter-mirrored. */
export function drawTuckProgressLabel(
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

// Ghost figure — lying supine, side-on, knees curling toward the chest.
export function drawSupineGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const floorY = h * 0.58;
  const cx     = w / 2;
  const sw     = w * 0.16;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  // Head + torso lying flat along the floor line.
  ctx.beginPath(); ctx.arc(cx - sw * 1.6, floorY, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 1.6 + 16, floorY); ctx.lineTo(cx, floorY); ctx.stroke();

  // Hip, thigh and shin curling the knee up toward the chest.
  const hipX = cx, hipY = floorY;
  const kneeX = cx + sw * 0.6, kneeY = floorY - h * 0.14;
  const ankleX = cx + sw * 0.3, ankleY = floorY - h * 0.02;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(ankleX, ankleY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export { GREEN, CORAL };
