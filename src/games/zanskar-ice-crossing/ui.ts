// ui.ts — Canvas drawing helpers for The Zanskar Ice Crossing
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const ICE    = '#7DD8F0';
const AMBER  = '#FFB547';
const CRYSTAL = '#B8ECFF';
const GREEN  = '#22C55E';
const RED    = '#EF4444';
const WIND   = '#E8F7FF';

// Full-body skeleton — shoulders, hips, knees, ankles.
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
    ctx.strokeStyle = 'rgba(125,216,240,0.55)';
    ctx.lineWidth   = 2;
    ctx.stroke();
  }

  const hipHighlight = new Set([23, 24]);
  const kneeHighlight = new Set([25, 26]);
  const allJoints = [11, 12, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHip = hipHighlight.has(idx);
    const isKnee = kneeHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHip ? 8 : (isKnee ? 6 : 5), 0, Math.PI * 2);
    ctx.fillStyle = isHip ? AMBER : (isKnee ? ICE : 'rgba(125,216,240,0.5)');
    ctx.fill();
  }
}

// The glowing horizontal bridge line the player's hips must stay above.
export function drawHipLine(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  targetHipY: number,
  centerX: number,
  halfWidth: number,
  frozenCrossing: boolean,
  faultFlashAlpha: number,
): void {
  const y  = targetHipY * h;
  const cx = centerX * w;
  const hw = Math.max(w * 0.18, halfWidth * w);
  const color = frozenCrossing ? '#FFD700' : ICE;

  ctx.save();

  const glow = ctx.createLinearGradient(cx - hw, y, cx + hw, y);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.5, frozenCrossing ? 'rgba(255,215,0,0.55)' : 'rgba(125,216,240,0.5)');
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

  if (faultFlashAlpha > 0) {
    ctx.fillStyle = `rgba(239,68,68,${faultFlashAlpha * 0.25})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

// The glowing mark above the active-side knee, and its lift progress.
export function drawKneeMark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kneeX: number,
  kneeY: number,
  liftFrac: number,
  frozenCrossing: boolean,
): void {
  const markX = kneeX * w;
  const markY = kneeY * h - h * 0.10;
  const color = frozenCrossing ? '#FFD700' : ICE;

  ctx.save();
  ctx.beginPath();
  ctx.arc(markX, markY, 16, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (liftFrac > 0) {
    ctx.beginPath();
    ctx.arc(markX, markY, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, liftFrac));
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(markX, markY, 4, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// Ice-crystal HUD icon — top-right, catches the light as each is earned.
export function drawCrystalHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  crystals: number,
  maxCrystals: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const barW = 90, barH = 20;
  const x = w - barW - 20, y = 14;

  ctx.strokeStyle = CRYSTAL;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y + barH / 2);
  ctx.lineTo(x + barW, y + barH / 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let i = 0; i < maxCrystals; i++) {
    const kx = x + barW * ((i + 1) / (maxCrystals + 1));
    const caught = i < crystals;
    const cy = y + barH / 2;
    ctx.beginPath();
    ctx.moveTo(kx, cy - 8);
    ctx.lineTo(kx + 6, cy);
    ctx.lineTo(kx, cy + 8);
    ctx.lineTo(kx - 6, cy);
    ctx.closePath();
    ctx.fillStyle = caught ? CRYSTAL : 'rgba(184,236,255,0.2)';
    ctx.fill();
    ctx.strokeStyle = caught ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${crystals}/${maxCrystals} crystals`, x + barW / 2, y + barH + 16);

  ctx.restore();
}

// March-progress label drawn top-centre — counter-mirrored.
export function drawMarchProgressLabel(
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

function _prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { return false; }
}

// Wind cue for the Frozen Crossing — drifting streaks across the frame.
// prefers-reduced-motion: the streaks hold still (same overlay, no drifting).
export function drawWindCue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSecIn: number,
): void {
  const tSec = _prefersReducedMotion() ? 0 : tSecIn;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = WIND;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const rowY = h * (0.15 + i * 0.13);
    const speed = 260 + i * 40;
    const offset = ((tSec * speed) % (w + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(offset, rowY);
    ctx.lineTo(offset + 70, rowY);
    ctx.stroke();
  }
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

// Ghost figure — lying supine, hips lifted into a bridge (calibration stage).
export function drawBridgeGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const groundY   = h * 0.62;
  const bridgeY   = h * 0.48;
  const shoulderX = w * 0.34;
  const hipX      = w * 0.5;
  const kneeX     = w * 0.62;
  const ankleX    = w * 0.66;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = ICE;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  // shoulders on the ground, hips lifted, knees bent, feet planted.
  ctx.beginPath(); ctx.moveTo(shoulderX, groundY); ctx.lineTo(hipX, bridgeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX, bridgeY); ctx.lineTo(kneeX, groundY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(kneeX, groundY); ctx.lineTo(ankleX, groundY); ctx.stroke();
  ctx.beginPath(); ctx.arc(shoulderX - 14, groundY, 14, 0, Math.PI * 2); ctx.stroke();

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
