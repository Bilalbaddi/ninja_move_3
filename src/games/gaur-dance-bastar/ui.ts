// ui.ts — Canvas drawing helpers for The Gaur Dance of Bastar
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL = '#00E5CC';
const HORN = '#C9A46A';
const FEATHER = '#F5E6C8';
const AMBER = '#FFB547';
const CORAL = '#FF6F59';
const GREEN = '#22C55E';
const PURPLE = '#a855f7';

// Standing skeleton — hips, knees, ankles, heels, shoulders (see build prompt §4.1).
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  [23, 25], [25, 27], [27, 29],
  [24, 26], [26, 28], [28, 30],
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
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const heelHighlight = new Set([29, 30]);
  const allJoints = [11, 12, 23, 24, 25, 26, 27, 28, 29, 30];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHeel = heelHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHeel ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHeel ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

/**
 * The glowing mark, lit behind and slightly above one heel. `phase` tracks
 * which half of the kick is still open: RISE (straight leg driving up to the
 * mark) or LOWER (returning with control). `windowFrac` (0–1) is how much of
 * the shrinking window is left.
 */
export function drawHeelMark(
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
  const r = radius * w;

  ctx.save();

  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'RISE' ? TEAL : HORN;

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

  // Inner horn-tip glyph, hinting at the gaur's curved horn.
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

/** Small arc gauge next to the kicking hip showing how close the knee is to fully straight. */
export function drawLegAngleIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hipX: number,
  hipY: number,
  angleFrac: number,
  isStraight: boolean,
): void {
  ctx.save();
  const cx = hipX * w;
  const cy = hipY * h;
  const r = Math.max(14, w * 0.03);

  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, angleFrac)));
  ctx.strokeStyle = isStraight ? GREEN : AMBER;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/** Headdress-tally HUD icon — top-right, adds a feather as each bead is earned. */
export function drawHeaddressTallyHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  beads: number,
  maxBeads: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const bandW = 90, bandH = 20;
  const x = w - bandW - 20, y = 14;

  ctx.strokeStyle = HORN;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + bandH / 2);
  ctx.lineTo(x + bandW, y + bandH / 2);
  ctx.stroke();

  for (let i = 0; i < maxBeads; i++) {
    const bx = x + bandW * ((i + 1) / (maxBeads + 1));
    const threaded = i < beads;
    ctx.beginPath();
    ctx.arc(bx, y + bandH / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = threaded ? FEATHER : 'rgba(245,230,200,0.2)';
    ctx.fill();
    ctx.strokeStyle = threaded ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${beads}/${maxBeads} feathers`, x + bandW / 2, y + bandH + 16);

  ctx.restore();
}

/** Coral flash + fading vignette — the Festival Circle's opening beat. */
export function drawFestivalCircleFlash(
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

/** Kick-progress label drawn top-centre — counter-mirrored. */
export function drawKickProgressLabel(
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

  const padding = Math.round(fontSize * 0.5);
  const measured = ctx.measureText(text);
  const boxW = Math.min(measured.width + padding * 2, w * 0.85);
  const boxH = fontSize + padding * 2;
  const boxX = (w - boxW) / 2;
  const boxY = h * 0.062;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, Math.round(boxH * 0.35));
  ctx.fill();

  ctx.fillStyle = PURPLE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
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

  const padding = Math.round(fontSize * 0.55);
  const measured = ctx.measureText(text);
  const boxW = Math.min(measured.width + padding * 2, w * 0.90);
  const boxH = fontSize + padding * 2;
  const boxX = (w - boxW) / 2;
  const boxY = Math.max(16, h * 0.025);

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

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 8;
  ctx.fillText(text, w / 2, boxY + boxH / 2, boxW - padding * 2);

  ctx.restore();
}

// Large countdown numbers — counter-mirrored.
export function drawCountdown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  n: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const fontSize = Math.round(w * 0.18);
  ctx.font = `800 ${fontSize}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = n > 0 ? '#FFFFFF' : GREEN;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 20;
  ctx.fillText(n > 0 ? String(n) : 'GO!', w / 2, h / 2);
  ctx.restore();
}

// Ghost figure — standing tall, one leg mid-kick behind and up, horned headdress hinted.
export function drawStandingKickGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx = w / 2;
  const shoulderY = h * 0.30;
  const hipY = h * 0.56;
  const sw = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, shoulderY - h * 0.09, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, shoulderY - h * 0.09 + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.7, hipY); ctx.lineTo(cx + sw * 0.7, hipY); ctx.stroke();

  // Standing leg, straight down.
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.4, hipY); ctx.lineTo(cx - sw * 0.4, h * 0.93); ctx.stroke();

  // Kicking leg, straight, driven back and up behind the body.
  const kneeX = cx + sw * 0.3, kneeY = hipY + h * 0.08;
  const heelX = cx + sw * 0.9, heelY = hipY - h * 0.02;
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.4, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(heelX, heelY); ctx.stroke();
  ctx.beginPath(); ctx.arc(heelX, heelY, 4, 0, Math.PI * 2); ctx.stroke();

  // Faint horned headdress arc above the head.
  ctx.beginPath();
  ctx.arc(cx, shoulderY - h * 0.09 - 6, 22, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export { CORAL };
