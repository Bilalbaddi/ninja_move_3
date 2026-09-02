// ui.ts — Canvas drawing helpers for The Bathukamma Flower Stack
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL    = '#00E5CC';
const AMBER   = '#FFB547';
const PETAL   = '#FF7BAC';
const GOLD    = '#FFD27A';
const GREEN   = '#22C55E';
const RED     = '#EF4444';
const PURPLE  = '#a855f7';

// Lower-body skeleton connections — hips, knees, ankles, heels, foot-index.
const CONNECTIONS: [number, number][] = [
  [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31],
  [24, 26], [26, 28], [28, 30], [30, 32],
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

  const heelHighlight = new Set([29, 30]);
  const allJoints = [23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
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

// The glowing height-bar above the heels. `liftFrac` (0..1, can exceed 1) is
// how close the current heel rise is to the target band; `phase` drives
// color — rising (UP) amber, lowering (DOWN) teal.
export function drawHeightBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heelRestX: number,
  heelRestY: number,
  liftThreshold: number,
  liftFrac: number,
  phase: 'UP' | 'DOWN',
): void {
  const barX  = heelRestX * w;
  const barY  = (heelRestY - liftThreshold) * h;
  const color = phase === 'DOWN' ? TEAL : AMBER;
  const halfW = w * 0.09;

  ctx.save();

  const glow = ctx.createLinearGradient(barX - halfW, barY, barX + halfW, barY);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.5, phase === 'DOWN' ? 'rgba(0,229,204,0.55)' : 'rgba(255,181,71,0.55)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = glow;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(barX - halfW, barY);
  ctx.lineTo(barX + halfW, barY);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(barX - halfW, barY);
  ctx.lineTo(barX + halfW, barY);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const frac = Math.max(0, Math.min(1, liftFrac));
  const trailY = (heelRestY - liftThreshold * frac) * h;
  ctx.beginPath();
  ctx.moveTo(barX, heelRestY * h);
  ctx.lineTo(barX, trailY);
  ctx.strokeStyle = `${color}66`;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Knee-bend-consistency indicator — a ring near the knee midpoint, green
// while both knees stay within their softly-bent baseline, red the instant
// they drift toward straightening/locking to assist the rise.
export function drawKneeConsistencyIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kneeMidX: number,
  kneeMidY: number,
  controlled: boolean,
): void {
  const color = controlled ? 'rgba(34,197,94,0.65)' : 'rgba(239,68,68,0.8)';
  ctx.save();
  ctx.beginPath();
  ctx.arc(kneeMidX * w, kneeMidY * h, 16, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// Flower-tier HUD icon — top-right, building a visible flower stack as tiers
// are collected (out of 4), widest tier at the base like the real bathukamma.
export function drawFlowerTierTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  tiers: number,
  maxTiers: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const cx = w - 40;
  const baseY = 62;
  const tierH = 11;

  for (let i = 0; i < maxTiers; i++) {
    const filled = i < tiers;
    const tierIdx = maxTiers - 1 - i; // widest (base) tier drawn first, at the bottom
    const ty = baseY - tierIdx * tierH;
    const rx = 24 - i * 3.5;

    ctx.beginPath();
    ctx.ellipse(cx, ty, rx, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = filled ? PETAL : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = filled ? GOLD : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${tiers}/${maxTiers}`, cx, baseY + 22);

  ctx.restore();
}

// Procession-call visual cue for the Procession Rush — a warm, pulsing
// magenta vignette with small marching motes sweeping across the frame.
export function drawProcessionCue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 180);
  ctx.save();
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(255,123,172,0)');
  grd.addColorStop(1, `rgba(255,123,172,${0.10 + pulse * 0.11})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = `rgba(255,210,122,${0.14 + pulse * 0.1})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 97 + nowMs * 0.12) % (w + 40)) - 20;
    const y = ((i * 133 + nowMs * 0.2) % (h + 40)) - 20;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Rise-progress label drawn top-centre — counter-mirrored.
export function drawRiseProgressLabel(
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

// Ghost figure — standing tall, knees soft (calibration reference pose).
export function drawStandingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.52;
  const sw        = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.8, hipY); ctx.lineTo(cx + sw * 0.8, hipY); ctx.stroke();

  // Arms relaxed down at the sides.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.15, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.15, hipY); ctx.stroke();

  // Legs, knees softly bent.
  const kneeY = h * 0.73;
  const footY = h * 0.92;
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.6, hipY); ctx.lineTo(cx - sw * 0.7, kneeY); ctx.lineTo(cx - sw * 0.6, footY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.6, hipY); ctx.lineTo(cx + sw * 0.7, kneeY); ctx.lineTo(cx + sw * 0.6, footY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, PETAL, GOLD, GREEN, RED, PURPLE };
