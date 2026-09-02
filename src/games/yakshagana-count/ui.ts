// ui.ts — Canvas drawing helpers for The Yakshagana Count
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { HandLandmark, CheckItem } from './types';

const CREAM = '#FFF7E0';
const TEAL = '#00E5CC';
const AMBER = '#FFB547';
const CRIMSON = '#E85A4F';
const PURPLE = '#a855f7';
const GOLD = '#F2C879';

// Standard 21-point hand topology — thumb, index, middle, ring, pinky + palm base.
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const THUMB_TIP = 4;
const FINGERTIPS = new Set([8, 12, 16, 20]);

export function drawHandSkeleton(
  hands: HandLandmark[][] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  if (!hands) return;
  for (const hand of hands) {
    for (const [i, j] of HAND_CONNECTIONS) {
      const a = hand[i];
      const b = hand[j];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.strokeStyle = 'rgba(0,229,204,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let idx = 0; idx < hand.length; idx++) {
      const lm = hand[idx];
      if (!lm) continue;
      const isThumb = idx === THUMB_TIP;
      const isTip = FINGERTIPS.has(idx);
      ctx.beginPath();
      ctx.arc(lm.x * w, lm.y * h, isThumb ? 7 : isTip ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = isThumb ? CRIMSON : isTip ? AMBER : 'rgba(0,229,204,0.5)';
      ctx.fill();
    }
  }
}

/**
 * The glowing fingertip target — the fingertip currently lit in the
 * index→middle→ring→little sequence. `windowFrac` shrinks the glow ring as
 * the touch window runs out (the light dimming before the touch lands).
 */
export function drawFingertipTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  xFrac: number,
  yFrac: number,
  windowFrac: number,
  flashAlpha: number,
): void {
  const x = xFrac * w;
  const y = yFrac * h;
  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : TEAL;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, 2, x, y, 24);
  glow.addColorStop(0, `${CREAM}99`);
  glow.addColorStop(1, `${CREAM}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (windowFrac > 0) {
    ctx.beginPath();
    ctx.arc(x, y, 8 + 14 * windowFrac, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.4 * windowFrac})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/** Full-screen warm flash — the oil lamps catching for the performance beat. */
export function drawPerformanceBeatFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fadeFrac: number,
): void {
  if (fadeFrac <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(242,200,121,${0.45 * fadeFrac})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Kireeta tally — top-right, counter-mirrored. */
export function drawKireetaTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  beatCounts: number,
  maxBeatCounts: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 54, y = 14;
  const boxW = 76, boxH = 30;

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(x - boxW + 34, y, boxW, boxH, 8);
  ctx.fill();

  // Simple crown glyph — three peaks.
  const cx = x - boxW + 50, cy = y + boxH / 2;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy + 4);
  ctx.lineTo(cx - 6, cy - 2);
  ctx.lineTo(cx - 3, cy + 1);
  ctx.lineTo(cx, cy - 4);
  ctx.lineTo(cx + 3, cy + 1);
  ctx.lineTo(cx + 6, cy - 2);
  ctx.lineTo(cx + 6, cy + 4);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();

  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${beatCounts}/${maxBeatCounts}`, x - boxW + 62, y + boxH / 2 + 1);

  ctx.restore();
}

/** Touch-progress label drawn top-centre — counter-mirrored. */
export function drawTouchProgressLabel(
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

// Ghost hand — dashed outline hinting at an open hand with thumb ready, used during calibration.
export function drawHandGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx = w / 2;
  const cy = h * 0.5;
  const r = Math.min(w, h) * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * 0.75 + (i / 4) * Math.PI * 1.5;
    const fx = cx + Math.cos(angle) * r * 2.1;
    const fy = cy + Math.sin(angle) * r * 2.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r * 0.7, cy + Math.sin(angle) * r * 0.7);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
