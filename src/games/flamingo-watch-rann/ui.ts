// ui.ts — Canvas drawing helpers for The Flamingo Watch of the Rann
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL = '#00E5CC';
const AMBER = '#FFB547';
const SALT = '#F4EDE4';
const GREEN = '#22C55E';
const PURPLE = '#a855f7';

// Full-body skeleton connections (standing + reach — includes heel/foot landmarks).
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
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
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const handHighlight = new Set([15, 16]);
  const allJoints = [0, 11, 12, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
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

// Glowing salt-mark reach target. `phase` reflects the current attempt state.
export function drawMark(
  ctx: CanvasRenderingContext2D,
  mark: Vec2,
  w: number,
  h: number,
  radius: number,
  phase: 'WAIT' | 'HOLD' | 'RISE',
  holdFrac: number,
): void {
  const x = mark.x * w;
  const y = mark.y * h;
  const r = radius * w;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  const glowColor = phase === 'WAIT' ? 'rgba(244,237,228,0.30)' : 'rgba(0,229,204,0.4)';
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, 'rgba(244,237,228,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = phase === 'WAIT' ? 'rgba(244,237,228,0.22)' : 'rgba(0,229,204,0.3)';
  ctx.fill();
  ctx.strokeStyle = phase === 'WAIT' ? SALT : TEAL;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (phase === 'HOLD' && holdFrac > 0) {
    ctx.beginPath();
    ctx.arc(x, y, r * 1.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdFrac);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (phase === 'RISE') {
    ctx.beginPath();
    ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

// Salt-crystal feather-tally HUD icon — top-right, counter-mirrored.
export function drawFeatherTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  feathers: number,
  maxFeathers: number,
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

  // simple feather glyph
  ctx.save();
  ctx.translate(x - boxW + 50, y + boxH / 2);
  ctx.rotate(-0.4);
  ctx.fillStyle = SALT;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${feathers}/${maxFeathers}`, x - boxW + 62, y + boxH / 2 + 1);

  ctx.restore();
}

// Leg-progress label drawn top-centre — counter-mirrored.
export function drawLegProgressLabel(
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

// Heat-shimmer edge distraction — cosmetic only, no scoring hook (build spec §4.4).
// A soft animated refraction/wobble band around the frame edges.
export function drawHeatShimmer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
): void {
  ctx.save();
  const bandFrac = 0.09;
  const t = now / 900;

  const drawBand = (grd: CanvasGradient, x: number, y: number, bw: number, bh: number) => {
    ctx.fillStyle = grd;
    ctx.fillRect(x, y, bw, bh);
  };

  const wobble = 0.05 + 0.035 * Math.sin(t);

  const top = ctx.createLinearGradient(0, 0, 0, h * bandFrac);
  top.addColorStop(0, `rgba(244,237,228,${wobble})`);
  top.addColorStop(1, 'rgba(244,237,228,0)');
  drawBand(top, 0, 0, w, h * bandFrac);

  const bottom = ctx.createLinearGradient(0, h, 0, h * (1 - bandFrac));
  bottom.addColorStop(0, `rgba(244,237,228,${wobble})`);
  bottom.addColorStop(1, 'rgba(244,237,228,0)');
  drawBand(bottom, 0, h * (1 - bandFrac), w, h * bandFrac);

  const wobble2 = 0.05 + 0.035 * Math.sin(t + Math.PI / 2);
  const left = ctx.createLinearGradient(0, 0, w * bandFrac, 0);
  left.addColorStop(0, `rgba(244,237,228,${wobble2})`);
  left.addColorStop(1, 'rgba(244,237,228,0)');
  drawBand(left, 0, 0, w * bandFrac, h);

  const right = ctx.createLinearGradient(w, 0, w * (1 - bandFrac), 0);
  right.addColorStop(0, `rgba(244,237,228,${wobble2})`);
  right.addColorStop(1, 'rgba(244,237,228,0)');
  drawBand(right, w * (1 - bandFrac), 0, w * bandFrac, h);

  ctx.restore();
}

// Countdown numbers — counter-mirrored.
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

// Ghost figure — standing upright (calibration stages A1/A2).
export function drawStandingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx = w / 2;
  const shoulderY = h * 0.28;
  const hipY = h * 0.55;
  const shoulderW = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx + shoulderW, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.8, hipY); ctx.lineTo(cx + shoulderW * 0.8, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx - shoulderW * 1.2, hipY - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW, shoulderY); ctx.lineTo(cx + shoulderW * 1.2, hipY - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.4, hipY); ctx.lineTo(cx - shoulderW * 0.4, h * 0.93); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW * 0.4, hipY); ctx.lineTo(cx + shoulderW * 0.4, h * 0.93); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Ghost figure — single-leg flamingo stance (standing leg planted, other lifted).
export function drawSingleLegGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  standIsRight: boolean,
): void {
  const cx = w / 2;
  const shoulderY = h * 0.28;
  const hipY = h * 0.55;
  const sw = w * 0.10;
  const standX = standIsRight ? cx + sw * 0.4 : cx - sw * 0.4;
  const liftX = standIsRight ? cx - sw * 0.4 : cx + sw * 0.4;

  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.8, hipY); ctx.lineTo(cx + sw * 0.8, hipY); ctx.stroke();

  // standing leg — straight to the floor
  ctx.beginPath(); ctx.moveTo(standX, hipY); ctx.lineTo(standX, h * 0.92); ctx.stroke();

  // lifted leg — bent, foot off the floor
  const liftKneeY = h * 0.68;
  const liftFootY = h * 0.80;
  ctx.beginPath(); ctx.moveTo(liftX, hipY); ctx.lineTo(liftX * 0.9 + cx * 0.1, liftKneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(liftX * 0.9 + cx * 0.1, liftKneeY); ctx.lineTo(cx, liftFootY); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, liftFootY, 4, 0, Math.PI * 2); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
