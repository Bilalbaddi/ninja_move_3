// ui.ts — Canvas drawing helpers for The Potter's Wheel of Auroville
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const CLAY   = '#C97B4A';
const GOLD   = '#E8B45A';
const PURPLE = '#a855f7';

// Seated lower-body skeleton connections — hips, knees, ankles (plus torso/shoulders for context).
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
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

  const kneeHighlight = new Set([25, 26]);
  const allJoints = [11, 12, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isKnee = kneeHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isKnee ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isKnee ? CLAY : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// A glowing clay-coil mark above the active knee, with a shrinking window
// ring. `pos` is recomputed live every frame from the active hip's current
// landmark position (see activity.ts), so the mark tracks the player rather
// than a fixed calibrated point.
export function drawKneeTargetMark(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  w: number,
  h: number,
  radius: number,
  elapsedInWindow: number,
  windowMs: number,
  hit: boolean,
): void {
  const x = pos.x * w;
  const y = pos.y * h;
  const r = radius * w;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  glow.addColorStop(0, hit ? 'rgba(255,255,255,0.45)' : 'rgba(201,123,74,0.4)');
  glow.addColorStop(1, 'rgba(201,123,74,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = hit ? 'rgba(255,255,255,0.35)' : 'rgba(201,123,74,0.30)';
  ctx.fill();
  ctx.strokeStyle = hit ? '#FFFFFF' : CLAY;
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  if (!hit && windowMs > 0) {
    const fraction = Math.max(0, 1 - elapsedInWindow / windowMs);
    const ringR    = r * 1.8 * fraction;
    if (ringR > r) {
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(201,123,74,${0.35 * fraction})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

// Active-leg indicator — a small bracket around the knee currently in play.
export function drawActiveLegIndicator(
  ctx: CanvasRenderingContext2D,
  kneePos: Vec2,
  w: number,
  h: number,
  radius: number,
): void {
  const x = kneePos.x * w;
  const y = kneePos.y * h;
  const r = radius * w * 1.6;

  ctx.save();
  ctx.strokeStyle = 'rgba(0,229,204,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Spinning potter's-wheel HUD element — top-left, spins faster as clean
// kicks accumulate (a steadier kick keeps the wheel turning at speed).
export function drawPottersWheel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  cleanKicks: number,
  totalKicks: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const cx = w - 42;
  const cy = h - 44;
  const r  = 22;

  const speedFrac = Math.min(1, cleanKicks / Math.max(1, totalKicks));
  const angularSpeed = 0.0016 + speedFrac * 0.006; // radians/ms, faster as reps accumulate
  const angle = nowMs * angularSpeed;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();
  ctx.strokeStyle = CLAY;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  for (let i = 0; i < 6; i++) {
    const spokeAngle = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(spokeAngle) * r * 0.85, Math.sin(spokeAngle) * r * 0.85);
    ctx.strokeStyle = 'rgba(232,180,90,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// Clay-coil HUD icon — top-right, fills as coils are earned (out of 4).
export function drawClayCoilTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  coils: number,
  maxCoils: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxCoils; i++) {
    const cx = startX - i * 22;
    const filled = i < coils;
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 1.5);
    ctx.strokeStyle = filled ? CLAY : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = filled ? GOLD : 'rgba(255,255,255,0.12)';
    ctx.fill();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${coils}/${maxCoils}`, startX - (maxCoils - 1) * 11, y + 22);

  ctx.restore();
}

// Kiln/drying vignette during the Firing Deadline.
export function drawFiringDeadlinePulse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 170);
  ctx.save();
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(201,123,74,0)');
  grd.addColorStop(1, `rgba(201,123,74,${0.10 + pulse * 0.11})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Kick-progress label drawn top-centre — counter-mirrored.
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

// Ghost figure — seated, knees bent, feet resting near the floor (calibration reference pose).
export function drawSeatedGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.24;
  const hipY      = h * 0.5;
  const kneeY     = h * 0.72;
  const ankleY    = h * 0.90;
  const sw        = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, h * 0.15, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h * 0.15 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.8, hipY); ctx.lineTo(cx + sw * 0.8, hipY); ctx.stroke();

  // Thighs (hip to knee) and shanks (knee to ankle), both legs.
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.6, hipY); ctx.lineTo(cx - sw * 0.9, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.9, kneeY); ctx.lineTo(cx - sw * 0.9, ankleY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.6, hipY); ctx.lineTo(cx + sw * 0.9, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.9, kneeY); ctx.lineTo(cx + sw * 0.9, ankleY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
