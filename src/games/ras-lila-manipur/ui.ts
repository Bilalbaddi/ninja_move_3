// ui.ts — Canvas drawing helpers for The Ras Lila of Manipur
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.
//
// The chin glide is a depth (z) movement, not a screen-space position, so
// there is no literal "floor mark" to draw the way other games in this set
// do. Instead the near/far lamp target is shown as a glide gauge — a needle
// against a BACK/FORWARD scale, echoing the weight-back meter style already
// used elsewhere in this codebase for a non-positional signal.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const GOLD   = '#FFD166';
const AMBER  = '#FFB547';
const RED    = '#FF4D6A';
const PURPLE = '#a855f7';

// Head + shoulder skeleton — nose, ears, shoulders.
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [7, 0], [0, 8],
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

  const noseHighlight = new Set([0]);
  const allJoints = [0, 7, 8, 11, 12];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isNose = noseHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isNose ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isNose ? GOLD : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glide gauge — a horizontal needle against a BACK / FORWARD scale,
// centred beneath the chin. The active target zone glows; the lamp icon
// lights once the needle sits inside it.
export function drawGlideGauge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  needleFrac: number,     // -1 (full back) .. 0 (neutral) .. +1 (full forward)
  targetSide: 'near' | 'far' | null,
  elapsedInWindow: number,
  windowMs: number,
  hit: boolean,
): void {
  ctx.save();

  const barW = Math.min(260, w * 0.42);
  const barH = 16;
  const barX = (w - barW) / 2;
  const barY = h * 0.14;

  ctx.scale(-1, 1);
  ctx.translate(-w, 0);
  const mx = w - barX - barW;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(mx - 8, barY - 24, barW + 16, barH + 36, 8);
  ctx.fill();

  ctx.font = '700 11px "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('CHIN BACK', mx + barW * 0.16, barY - 8);
  ctx.fillText('CHIN FORWARD', mx + barW * 0.84, barY - 8);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(mx, barY, barW, barH, 4);
  ctx.fill();

  // Target zones — back on the left, forward on the right.
  const zoneW = barW * 0.22;
  if (targetSide === 'far') {
    const fraction = Math.max(0, 1 - elapsedInWindow / Math.max(1, windowMs));
    ctx.fillStyle = hit ? 'rgba(255,255,255,0.5)' : `rgba(255,209,102,${0.25 + fraction * 0.35})`;
    ctx.beginPath();
    ctx.roundRect(mx, barY, zoneW, barH, 4);
    ctx.fill();
  }
  if (targetSide === 'near') {
    const fraction = Math.max(0, 1 - elapsedInWindow / Math.max(1, windowMs));
    ctx.fillStyle = hit ? 'rgba(255,255,255,0.5)' : `rgba(255,209,102,${0.25 + fraction * 0.35})`;
    ctx.beginPath();
    ctx.roundRect(mx + barW - zoneW, barY, zoneW, barH, 4);
    ctx.fill();
  }

  // Needle — clamp -1..1, map to bar x.
  const clamped = Math.max(-1, Math.min(1, needleFrac));
  const needleX = mx + barW / 2 + (clamped * barW) / 2;
  ctx.beginPath();
  ctx.moveTo(needleX, barY - 4);
  ctx.lineTo(needleX, barY + barH + 4);
  ctx.strokeStyle = hit ? '#FFFFFF' : TEAL;
  ctx.lineWidth = 3;
  ctx.shadowColor = hit ? '#FFFFFF' : TEAL;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

// A small firefly-lamp icon that lights near the chin when a target zone
// is currently active — the literal "lamp lights up" visual cue.
export function drawChinLampIcon(
  ctx: CanvasRenderingContext2D,
  nosePos: Vec2,
  w: number,
  h: number,
  active: boolean,
): void {
  const x = nosePos.x * w;
  const y = nosePos.y * h - 34;
  ctx.save();

  if (active) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 26);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = active ? GOLD : 'rgba(255,255,255,0.18)';
  ctx.fill();

  ctx.restore();
}

// Tilt/turn fault indicator — flashes red when the head strays from the centre line.
export function drawTiltTurnFaultLight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-ctx.canvas.width, 0);
  const mx = ctx.canvas.width - x;

  const radius = 10;
  ctx.beginPath();
  ctx.arc(mx, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = active ? RED : 'rgba(34,197,94,0.6)';
  if (active) {
    ctx.shadowColor = RED;
    ctx.shadowBlur  = 14;
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 10px "Space Grotesk", sans-serif';
  ctx.fillStyle = active ? RED : 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('HEAD LINE', mx, y + radius + 14);

  ctx.restore();
}

// Firefly-lamp tally HUD icon — top-right, fills as points are earned (out of 4).
export function drawLampTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  lamps: number,
  maxLamps: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxLamps; i++) {
    const cx = startX - i * 22;
    const filled = i < lamps;
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = filled ? GOLD : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = filled ? AMBER : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${lamps}/${maxLamps}`, startX - (maxLamps - 1) * 11, y + 22);

  ctx.restore();
}

// Cosmetic background-dancer distraction layer — gently swaying silhouettes
// at the left/right edges of the frame. Purely decorative: no scoring hook.
export function drawBackgroundDancers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = PURPLE;

  const dancers: Array<{ xFrac: number; phase: number; scale: number }> = [
    { xFrac: 0.06, phase: 0,   scale: 0.9 },
    { xFrac: 0.12, phase: 1.3, scale: 0.7 },
    { xFrac: 0.94, phase: 0.6, scale: 0.9 },
    { xFrac: 0.88, phase: 2.1, scale: 0.7 },
  ];

  for (const d of dancers) {
    const sway = Math.sin(nowMs / 900 + d.phase) * 10 * d.scale;
    const bob  = Math.sin(nowMs / 650 + d.phase) * 6 * d.scale;
    const cx = d.xFrac * w + sway;
    const headY = h * 0.55 + bob;
    const bodyH = h * 0.22 * d.scale;

    ctx.beginPath();
    ctx.arc(cx, headY, 9 * d.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, headY + 8 * d.scale);
    ctx.lineTo(cx - 12 * d.scale, headY + bodyH);
    ctx.lineTo(cx + 12 * d.scale, headY + bodyH);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// Courtyard glow pulse during the Ras Lila Finale.
export function drawFinalePulse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 200);
  ctx.save();
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(255,209,102,0)');
  grd.addColorStop(1, `rgba(255,209,102,${0.10 + pulse * 0.11})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Glide-progress label drawn top-centre — counter-mirrored.
export function drawGlideProgressLabel(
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

// Ghost figure — seated-or-standing neutral pose, head and shoulders centred.
export function drawNeckGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.42;
  const headY     = h * 0.20;
  const sw        = w * 0.11;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, headY, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, headY + 20); ctx.lineTo(cx, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.1, h * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.1, h * 0.85); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
