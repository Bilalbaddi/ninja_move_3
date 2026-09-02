// ui.ts — Canvas drawing helpers for The Hornbill Watch
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.
//
// The upward tilt is a vertical (y) displacement of the nose relative to the
// shoulder line, not a literal on-screen position to reach — so there is no
// floor mark to aim at. Instead a glowing hornbill silhouette appears high in
// the frame at a randomised height each cycle (purely cosmetic, per build
// spec §4.2) while a vertical gauge tracks the actual tilt progress, echoing
// the glide-gauge style already used by The Ras Lila of Manipur for its own
// non-positional neck mechanic.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL = '#00E5CC';
const SKY = '#7DD3FC';
const AMBER = '#FFB547';
const RED = '#FF4D6A';
const PURPLE = '#a855f7';
const CREAM = '#F5E6C8';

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
    ctx.lineWidth = 2;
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
    ctx.fillStyle = isNose ? SKY : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

/** Simple hornbill silhouette glyph — a rounded body with a curved-bill head. */
function _drawHornbillGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 14 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 12 * scale, cy - 4 * scale);
  ctx.quadraticCurveTo(cx + 22 * scale, cy - 10 * scale, cx + 26 * scale, cy - 2 * scale);
  ctx.quadraticCurveTo(cx + 20 * scale, cy, cx + 12 * scale, cy - 4 * scale);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 10 * scale, cy - 2 * scale);
  ctx.lineTo(cx - 22 * scale, cy - 9 * scale);
  ctx.lineTo(cx - 8 * scale, cy + 2 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * The glowing hornbill silhouette, high in the frame at a randomised
 * (cosmetic-only) height. `phase` tracks which half of the sighting is still
 * open: UP (tilting to spot it) or RETURN (returning to centre). `windowFrac`
 * (0–1) is how much of the shrinking window remains.
 */
export function drawHornbillSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heightFrac: number,
  phase: 'UP' | 'RETURN',
  windowFrac: number,
  flashAlpha: number,
): void {
  const cx = w / 2;
  const cy = h * heightFrac;
  ctx.save();

  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'UP' ? TEAL : SKY;

  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
  glow.addColorStop(0, phase === 'UP' ? 'rgba(0,229,204,0.35)' : 'rgba(125,211,252,0.3)');
  glow.addColorStop(1, 'rgba(0,229,204,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();

  _drawHornbillGlyph(ctx, cx, cy, 1.1, color);

  if (windowFrac > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, 34 + 10 * windowFrac, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.3 * windowFrac})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * The tilt gauge — a vertical needle against a CENTRE / UP scale, tracking
 * how far the neck has extended toward the upward-tilt threshold.
 */
export function drawTiltGauge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  needleFrac: number, // 0 (neutral) .. 1 (fully tilted up)
  phase: 'UP' | 'RETURN',
): void {
  ctx.save();

  const barH = Math.min(180, h * 0.28);
  const barW = 16;
  const barX = w * 0.08;
  const barY = h * 0.36;

  ctx.scale(-1, 1);
  ctx.translate(-w, 0);
  const mx = w - barX - barW;

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(mx - 8, barY - 26, barW + 16, barH + 40, 8);
  ctx.fill();

  ctx.font = '700 11px "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('UP', mx + barW / 2, barY - 12);
  ctx.fillText('CENTRE', mx + barW / 2, barY + barH + 18);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(mx, barY, barW, barH, 4);
  ctx.fill();

  const clamped = Math.max(0, Math.min(1, needleFrac));
  const needleY = barY + barH * (1 - clamped);
  ctx.beginPath();
  ctx.moveTo(mx - 4, needleY);
  ctx.lineTo(mx + barW + 4, needleY);
  ctx.strokeStyle = phase === 'UP' ? TEAL : SKY;
  ctx.lineWidth = 3;
  ctx.shadowColor = phase === 'UP' ? TEAL : SKY;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

/** Side-lean fault indicator — flashes red when the head leans off the centre line. */
export function drawSideLeanFaultLight(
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
    ctx.shadowBlur = 14;
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 10px "Space Grotesk", sans-serif';
  ctx.fillStyle = active ? RED : 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('SIDE LEAN', mx, y + radius + 14);

  ctx.restore();
}

/** Feather-tally HUD icon — top-right, fills as sightings are earned (out of 4). */
export function drawFeatherTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  feathers: number,
  maxFeathers: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxFeathers; i++) {
    const cx = startX - i * 22;
    const filled = i < feathers;
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = filled ? CREAM : 'rgba(255,255,255,0.12)';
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
  ctx.fillText(`${feathers}/${maxFeathers}`, startX - (maxFeathers - 1) * 11, y + 22);

  ctx.restore();
}

/** Flying-flock overlay + fading vignette — the Flock Pass's opening beat and duration cue. */
export function drawFlockPassOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  fadeFrac: number,
): void {
  ctx.save();
  if (fadeFrac > 0) {
    ctx.fillStyle = `rgba(125,211,252,${0.35 * fadeFrac})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.globalAlpha = 0.35;
  const birds: Array<{ yFrac: number; speed: number; phase: number; scale: number }> = [
    { yFrac: 0.14, speed: 0.00018, phase: 0, scale: 0.7 },
    { yFrac: 0.20, speed: 0.00013, phase: 400, scale: 0.55 },
    { yFrac: 0.09, speed: 0.00021, phase: 900, scale: 0.6 },
  ];
  for (const b of birds) {
    const t = (nowMs + b.phase) * b.speed;
    const x = ((t % 1.4) - 0.2) * w;
    _drawHornbillGlyph(ctx, x, h * b.yFrac, b.scale, SKY);
  }
  ctx.restore();
}

/** Tilt-progress label drawn top-centre — counter-mirrored. */
export function drawTiltProgressLabel(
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

// Ghost figure — seated-or-standing neutral pose, head and shoulders centred.
export function drawNeckGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx = w / 2;
  const shoulderY = h * 0.42;
  const headY = h * 0.20;
  const sw = w * 0.11;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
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
