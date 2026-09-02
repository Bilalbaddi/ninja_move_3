// ui.ts — Canvas drawing helpers for The Seraikella Chhau
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.
//
// The downward nod is a vertical (y) displacement of the nose relative to
// the shoulder line, not a literal on-screen position to reach — so there is
// no floor mark to aim at. Instead a glowing drum-mark appears below the
// chin at a fixed height each cycle while a vertical gauge tracks the actual
// nod progress, echoing the tilt-gauge style already used by The Hornbill
// Watch for its own non-positional neck mechanic.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL = '#00E5CC';
const AMBER = '#FFB547';
const RED = '#FF4D6A';
const PURPLE = '#a855f7';
const CREAM = '#F5E6C8';
const CRIMSON = '#E85D4C';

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
    ctx.fillStyle = isNose ? CRIMSON : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

/** Simple hand-drum glyph — a barrel body with two skin heads. */
function _drawDrumGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2 * scale;

  ctx.beginPath();
  ctx.moveTo(cx - 14 * scale, cy - 9 * scale);
  ctx.lineTo(cx - 10 * scale, cy + 9 * scale);
  ctx.lineTo(cx + 10 * scale, cy + 9 * scale);
  ctx.lineTo(cx + 14 * scale, cy - 9 * scale);
  ctx.closePath();
  ctx.globalAlpha = 0.75;
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 9 * scale, 14 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 9 * scale, 10 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * The glowing drum-mark, fixed below the chin's neutral position.
 * `phase` tracks which half of the nod is still open: DOWN (nodding to meet
 * it) or RETURN (returning to centre). `windowFrac` (0–1) is how much of the
 * shrinking window remains.
 */
export function drawDrumMark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase: 'DOWN' | 'RETURN',
  windowFrac: number,
  flashAlpha: number,
): void {
  const cx = w / 2;
  const cy = h * 0.58;
  ctx.save();

  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'DOWN' ? TEAL : CRIMSON;

  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
  glow.addColorStop(0, phase === 'DOWN' ? 'rgba(0,229,204,0.35)' : 'rgba(232,93,76,0.3)');
  glow.addColorStop(1, 'rgba(0,229,204,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();

  _drawDrumGlyph(ctx, cx, cy, 1.4, color);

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
 * The nod gauge — a vertical needle against a CENTRE / DOWN scale, tracking
 * how far the neck has flexed toward the downward-nod threshold.
 */
export function drawNodGauge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  needleFrac: number, // 0 (neutral) .. 1 (fully nodded down)
  phase: 'DOWN' | 'RETURN',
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
  ctx.fillText('CENTRE', mx + barW / 2, barY - 12);
  ctx.fillText('DOWN', mx + barW / 2, barY + barH + 18);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(mx, barY, barW, barH, 4);
  ctx.fill();

  const clamped = Math.max(0, Math.min(1, needleFrac));
  const needleY = barY + barH * clamped;
  ctx.beginPath();
  ctx.moveTo(mx - 4, needleY);
  ctx.lineTo(mx + barW + 4, needleY);
  ctx.strokeStyle = phase === 'DOWN' ? TEAL : CRIMSON;
  ctx.lineWidth = 3;
  ctx.shadowColor = phase === 'DOWN' ? TEAL : CRIMSON;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

/** Side-tilt fault indicator — flashes red when the head tilts off the centre line. */
export function drawSideTiltFaultLight(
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
  ctx.fillText('SIDE TILT', mx, y + radius + 14);

  ctx.restore();
}

/** Mask-nod tally HUD icon — top-right, fills as mask nods are earned (out of 4). */
export function drawMaskNodTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  maskNods: number,
  maxMaskNods: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxMaskNods; i++) {
    const cx = startX - i * 22;
    const filled = i < maskNods;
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
  ctx.fillText(`${maskNods}/${maxMaskNods}`, startX - (maxMaskNods - 1) * 11, y + 22);

  ctx.restore();
}

/** Simple Chhau mask glyph — a painted oval face with arched brows and a crown point. */
function _drawMaskGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5 * scale;

  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 13 * scale, 16 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22 * scale);
  ctx.lineTo(cx - 5 * scale, cy - 14 * scale);
  ctx.lineTo(cx + 5 * scale, cy - 14 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx - 5 * scale, cy - 2 * scale, 2.4 * scale, 0, Math.PI * 2);
  ctx.arc(cx + 5 * scale, cy - 2 * scale, 2.4 * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fill();
  ctx.restore();
}

/** Mask-painting overlay + fading vignette — the Mask Reveal's opening beat and duration cue. */
export function drawMaskRevealOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  fadeFrac: number,
): void {
  ctx.save();
  if (fadeFrac > 0) {
    ctx.fillStyle = `rgba(232,93,76,${0.35 * fadeFrac})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.globalAlpha = 0.35;
  const masks: Array<{ xFrac: number; yFrac: number; speed: number; phase: number; scale: number }> = [
    { xFrac: 0.16, yFrac: 0.18, speed: 0.0003, phase: 0, scale: 1.1 },
    { xFrac: 0.84, yFrac: 0.22, speed: 0.00022, phase: 500, scale: 0.85 },
    { xFrac: 0.5, yFrac: 0.12, speed: 0.00026, phase: 950, scale: 0.95 },
  ];
  for (const m of masks) {
    const pulse = 0.9 + 0.15 * Math.sin((nowMs + m.phase) * m.speed);
    _drawMaskGlyph(ctx, w * m.xFrac, h * m.yFrac, m.scale * pulse, CREAM);
  }
  ctx.restore();
}

/** Nod-progress label drawn top-centre — counter-mirrored. */
export function drawNodProgressLabel(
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
export function drawChhauGhost(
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
