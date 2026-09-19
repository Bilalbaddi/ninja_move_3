// ui.ts — Canvas drawing helpers for The Bhangra Kickback
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL = '#00E5CC';
const GOLD = '#E8B04B';
const SAFFRON = '#F2A93B';
const AMBER = '#FFB547';
const CORAL = '#FF6F59';
const GREEN = '#22C55E';
const PURPLE = '#a855f7';

// Standing skeleton — hips, knees and ankles (see build prompt §0/§1 and
// calibration.ts header for why ankles were added for the side-on fix).
const CONNECTIONS: [number, number][] = [
  [23, 24],
  [23, 25],
  [24, 26],
  [25, 27],
  [26, 28],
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

  const kneeHighlight = new Set([25, 26]);
  const allJoints = [23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isKnee = kneeHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isKnee ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isKnee ? GOLD : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }

  // Belly — derived hip-midpoint core reference (see types.ts CalibrationData
  // note); drawn as a small steady marker, not a raw MediaPipe landmark.
  const lh = landmarks[23], rh = landmarks[24];
  if (lh && rh && (lh.visibility ?? 0) >= 0.2 && (rh.visibility ?? 0) >= 0.2) {
    const bx = ((lh.x + rh.x) / 2) * w;
    const by = ((lh.y + rh.y) / 2) * h - (rh.x - lh.x) * w * 0.15;
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(242,169,59,0.55)';
    ctx.fill();
  }
}

/**
 * The glowing marker, lit behind one heel. `phase` tracks which half of the
 * kickback is still active: KICK (the bent leg driving back and up to the
 * mark) or LOWER (bringing it back down). `windowFrac` (0-1) is how much of
 * the shrinking window is left.
 */
export function drawKickMark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  markX: number,
  markY: number,
  radius: number,
  phase: 'KICK' | 'LOWER',
  windowFrac: number,
  flashAlpha: number,
): void {
  const cx = markX * w;
  const cy = markY * h;
  const r = radius * w;

  ctx.save();

  const color = flashAlpha > 0 ? `rgba(255,255,255,${flashAlpha})` : phase === 'KICK' ? TEAL : GOLD;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = phase === 'KICK' ? 'rgba(0,229,204,0.18)' : 'rgba(232,176,75,0.18)';
  ctx.fill();

  // Inner drum-beat glyph, hinting at the dhol.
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

/** Small arc gauge next to the kicking hip showing how far the knee has
 *  travelled up toward the mark. */
export function drawKickIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hipX: number,
  hipY: number,
  kickFrac: number,
  reached: boolean,
): void {
  ctx.save();
  const cx = hipX * w;
  const cy = hipY * h;
  const r = Math.max(14, w * 0.03);

  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, kickFrac)));
  ctx.strokeStyle = reached ? GREEN : AMBER;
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

/** Dhol-beat tally HUD icon — top-right, adds a beat as each is earned. */
export function drawDholBeatTallyHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  beats: number,
  maxBeats: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const bandW = 90, bandH = 20;
  const x = w - bandW - 20, y = 14;

  ctx.strokeStyle = SAFFRON;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + bandH / 2);
  ctx.lineTo(x + bandW, y + bandH / 2);
  ctx.stroke();

  for (let i = 0; i < maxBeats; i++) {
    const bx = x + bandW * ((i + 1) / (maxBeats + 1));
    const drawn = i < beats;
    // Small dhol-drum glyph — two nested circles standing in for a beat.
    ctx.beginPath();
    ctx.arc(bx, y + bandH / 2, 8, 0, Math.PI * 2);
    ctx.strokeStyle = drawn ? GOLD : 'rgba(232,176,75,0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, y + bandH / 2, 4, 0, Math.PI * 2);
    ctx.strokeStyle = drawn ? '#FFFFFF' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 18px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${beats}/${maxBeats} beats`, x + bandW / 2, y + bandH + 22);

  ctx.restore();
}

// G7: prefers-reduced-motion — set once by game-layer; skips the full-frame
// flash (cosmetic only; never read by any scoring/detection decision).
let reducedMotion = false;
export function setReducedMotion(b: boolean): void { reducedMotion = b; }

/** Coral flash + fading vignette — the Baisakhi Beat's opening call. */
export function drawBaisakhiBeatFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fadeFrac: number,
): void {
  if (fadeFrac <= 0 || reducedMotion) return;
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

  const fontSize = Math.max(18, Math.round(w * 0.026));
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

// Ghost figure — side-on profile, standing tall, bent knee kicked BACKWARD
// (hip extension) rather than lifted vertically (see calibration.ts header —
// this is the FIX_BHANGRA_KICKBACK.md §2 Option A side-on redesign).
//
// Drawn in raw (unmirrored) canvas coordinates, exactly like the live
// skeleton — the CSS scaleX(-1) mirror on the canvas element flips both
// identically for display, so a fixed drawing convention here stays
// consistent with what a real player's mirrored landmarks look like. Front
// (head/chest) is drawn toward +x; the kicking leg extends toward -x
// (backward), matching CalibrationData.facingSign's fixed +1 convention —
// this is why the instruction copy says "facing the left edge of your
// screen" (that raw +x front direction is what a selfie-mirrored display
// shows on the viewer's left; see types.ts CalibrationData note).
export function drawStandingKickbackGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const hipX = w * 0.46, hipY = h * 0.56;
  const shoulderX = w * 0.47, shoulderY = h * 0.30;
  const headR = 16;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  // Head + spine, tipped very slightly toward the front (+x) foot.
  ctx.beginPath(); ctx.arc(shoulderX + w * 0.01, shoulderY - h * 0.09, headR, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY - h * 0.09 + headR); ctx.lineTo(hipX, hipY); ctx.stroke();

  // Standing (front) leg, straight down toward +x.
  const standFootX = hipX + w * 0.05;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(standFootX, h * 0.93); ctx.stroke();

  // Kicking (back) leg — hip extension: thigh drives backward (-x) from the
  // hip, shin trailing further back and slightly up, NOT a vertical raise.
  const kneeX = hipX - w * 0.12, kneeY = hipY + h * 0.06;
  const heelX = hipX - w * 0.20, heelY = hipY + h * 0.01;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(heelX, heelY); ctx.stroke();
  ctx.beginPath(); ctx.arc(kneeX, kneeY, 4, 0, Math.PI * 2); ctx.stroke();

  // Faint drum-beat rings behind the kicked-back heel.
  ctx.beginPath();
  ctx.arc(heelX - 8, heelY, 10, 0, Math.PI * 2);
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
