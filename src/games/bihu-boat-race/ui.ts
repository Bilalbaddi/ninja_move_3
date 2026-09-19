// ui.ts — Canvas drawing helpers for The Bihu Boat Race
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.
//
// This game calibrates the player lying face down, seen from the SIDE — not
// the standing, camera-facing pose every other game in this repo assumes.
// The skeleton and ghost drawings below are deliberately simple line-and-dot
// renders (shoulder/elbow/wrist only) since a profile view of a prone body
// doesn't read well as a standing stick figure.

import type { NormalizedLandmark, CheckItem, StrokePosition } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const REED   = '#4CAF7D';
const REACH  = '#7DE3FF';   // reach cue
const PULL   = '#FF7A45';   // pull cue

// Arm skeleton — shoulder, elbow, wrist, both sides.
const CONNECTIONS: [number, number][] = [
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  [11, 12],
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

  const jointHighlight = new Set([15, 16]);
  const allJoints = [11, 12, 13, 14, 15, 16];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHand = jointHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHand ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHand ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// Oar-handle reach target — sits ahead of the hands, drifts further out with
// each stroke (purely visual escalation, see build spec §4.2). `driftFrac`
// is 0 (first stroke) to 1 (final stroke) and only changes the target's
// on-screen distance, never the underlying scoring geometry.
export function drawStrokeTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  position: StrokePosition,
  driftFrac: number,
  now: number,
): void {
  const baseX = w * 0.30;
  const drift = w * 0.22 * Math.max(0, Math.min(1, driftFrac));
  const x = baseX - drift;
  const y = h * 0.52;

  const pulse = 1 + 0.08 * Math.sin(now / 220);
  const color = position === 'reach' ? REACH : PULL;

  ctx.save();
  const r = 14 * pulse;
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
  glow.addColorStop(0, `${color}88`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// Reed-cord HUD icon — top-right, fills as reeds are collected.
export function drawReedCord(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  reeds: number,
  maxReeds: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const spacing = 20;
  const startX = w - 24;
  const y = 26;

  for (let i = 0; i < maxReeds; i++) {
    const x = startX - i * spacing;
    const filled = i < reeds;
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y + 9);
    ctx.strokeStyle = filled ? REED : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = filled ? 4 : 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${reeds}/${maxReeds}`, startX - (maxReeds - 1) * spacing / 2, y + 24);

  ctx.restore();
}

// Streak progress label — bottom centre, counter-mirrored.
export function drawStreakLabel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  streak: number,
  target: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const text = `Stroke streak ${streak}/${target}`;
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  const padding = 10;
  const measured = ctx.measureText(text);
  const boxW = measured.width + padding * 2;
  const boxH = 26;
  const boxX = (w - boxW) / 2;
  const boxY = h - 46;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 8);
  ctx.fill();

  ctx.fillStyle = TEAL;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, boxY + boxH / 2);
  ctx.restore();
}

// Final Stretch — full-screen pulsing drum-beat glow, doubled tempo cue.
export function drawFinalStretchOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  reducedMotion = false,
): void {
  ctx.save();
  // Reduced motion: a steady tint, no pulsing.
  const pulse = reducedMotion ? 0.10 : 0.10 + 0.06 * Math.sin(now / 130);
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(255,122,69,0)');
  grd.addColorStop(1, `rgba(255,122,69,${pulse})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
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

// Ghost figure — prone, side-on rowing pull (used during calibration).
export function drawProneGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const torsoY = h * 0.55;
  const headX  = w * 0.72;
  const hipX   = w * 0.30;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(headX, torsoY - h * 0.02, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(headX - 14, torsoY); ctx.lineTo(hipX, torsoY); ctx.stroke();
  // Arm reaching forward, elbow bent back toward the hip on the pull.
  ctx.beginPath();
  ctx.moveTo(headX - 20, torsoY - 4);
  ctx.lineTo(headX - 60, torsoY - 18);
  ctx.lineTo(headX - 100, torsoY - 10);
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
