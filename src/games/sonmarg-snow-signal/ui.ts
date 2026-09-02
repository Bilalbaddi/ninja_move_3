// ui.ts — Canvas drawing helpers for The Sonmarg Snow Signal
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, CalibrationData } from './types';

const TEAL = '#00E5CC';
const ICE = '#BFE9FF';
const AMBER = '#FFB547';
const MUD = '#7C93A6';
const GREEN = '#22C55E';
const PURPLE = '#a855f7';

// Full-body skeleton connections — shoulders, elbows, wrists, hips.
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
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

  const handHighlight = new Set([15, 16]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHand = handHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHand ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHand ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

/**
 * The real, full-height sweep — a pale-blue arc from hip level, up and over
 * the head, back down to hip level on the other side. `phase` tracks which
 * half of the path is still open; `progress` (0–1) marks how much of the
 * shrinking window is left.
 */
export function drawArcTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cal: CalibrationData,
  phase: 'RISE' | 'FALL',
  windowFrac: number,
  flashAlpha: number,
): void {
  const cx = cal.shoulderMid.x * w;
  const topY = cal.overheadY * h;
  const lowY = cal.wristRestY * h;
  const span = cal.shoulderW * w * 2.1;

  ctx.save();

  const glowColor = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'RISE' ? 'rgba(0,229,204,0.55)' : ICE;

  ctx.beginPath();
  ctx.moveTo(cx - span, lowY);
  ctx.quadraticCurveTo(cx - span * 0.55, topY, cx, topY);
  ctx.quadraticCurveTo(cx + span * 0.55, topY, cx + span, lowY);
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 5;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Endpoint markers — hip-level start/end, overhead peak.
  const endpointColor = phase === 'RISE' ? TEAL : AMBER;
  for (const ex of [cx - span, cx + span]) {
    ctx.beginPath();
    ctx.arc(ex, lowY, 8, 0, Math.PI * 2);
    ctx.fillStyle = `${endpointColor}55`;
    ctx.fill();
    ctx.strokeStyle = endpointColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, topY, 10, 0, Math.PI * 2);
  ctx.fillStyle = phase === 'RISE' ? 'rgba(0,229,204,0.35)' : 'rgba(255,181,71,0.35)';
  ctx.fill();
  ctx.strokeStyle = phase === 'RISE' ? TEAL : AMBER;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Shrinking window ring around the overhead peak.
  if (windowFrac > 0) {
    ctx.beginPath();
    ctx.arc(cx, topY, 10 + 14 * windowFrac, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * windowFrac})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/** The dimmer half-height decoy arc — must be left untraced. */
export function drawDecoyArc(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cal: CalibrationData,
): void {
  const cx = cal.shoulderMid.x * w;
  const topY = cal.halfY * h;
  const lowY = cal.wristRestY * h;
  const span = cal.shoulderW * w * 1.5;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - span, lowY);
  ctx.quadraticCurveTo(cx - span * 0.55, topY, cx, topY);
  ctx.quadraticCurveTo(cx + span * 0.55, topY, cx + span, lowY);
  ctx.strokeStyle = MUD;
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 5]);
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** White sky flash + fading vignette — the Snowstorm Rush's opening beat. */
export function drawStormFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fadeFrac: number,
): void {
  if (fadeFrac <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${0.5 * fadeFrac})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Frost-thread tally — top-right, counter-mirrored. */
export function drawFrostTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  threads: number,
  maxThreads: number,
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

  ctx.save();
  ctx.translate(x - boxW + 50, y + boxH / 2);
  ctx.rotate(-0.3);
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(7, 0, 2, 0, Math.PI * 2);
  ctx.fillStyle = ICE;
  ctx.fill();
  ctx.restore();

  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${threads}/${maxThreads}`, x - boxW + 62, y + boxH / 2 + 1);

  ctx.restore();
}

/** Sweep-progress label drawn top-centre — counter-mirrored. */
export function drawSweepProgressLabel(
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

// Ghost figure — standing, arms relaxed at sides, headroom above for the overhead sweep.
export function drawSnowAngelGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx = w / 2;
  const shoulderY = h * 0.30;
  const hipY = h * 0.58;
  const sw = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, shoulderY - h * 0.10, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, shoulderY - h * 0.10 + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.7, hipY); ctx.lineTo(cx + sw * 0.7, hipY); ctx.stroke();
  // Arms hanging relaxed at the sides.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.1, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.1, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.4, hipY); ctx.lineTo(cx - sw * 0.4, h * 0.93); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.4, hipY); ctx.lineTo(cx + sw * 0.4, h * 0.93); ctx.stroke();

  // Faint arc above the head, hinting at the overhead sweep to come.
  ctx.beginPath();
  ctx.arc(cx, shoulderY - h * 0.10, h * 0.22, Math.PI * 1.15, Math.PI * 1.85);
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
