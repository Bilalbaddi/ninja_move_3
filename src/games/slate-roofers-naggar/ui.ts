// ui.ts — Canvas drawing helpers for The Slate Roofers of Naggar
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const SLATE  = '#8A93A6';
const GREEN  = '#22C55E';
const PURPLE = '#a855f7';
const STORM  = '#7DA6C9';

// Straight-arm plank skeleton connections — shoulders, elbows, wrists, hips.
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
    ctx.lineWidth   = 2;
    ctx.stroke();
  }

  const elbowHighlight = new Set([13, 14]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isElbow = elbowHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isElbow ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isElbow ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glowing chest-height horizontal band — the scapular-push target.
// Unlike a circular print target, this spans most of the frame width, since the
// signal being asked for is a shoulder-line height, not a point in space.
export function drawChestBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bandY: number,
  thickness: number,
  elapsedInWindow: number,
  windowMs: number,
  phase: 'DOWN' | 'RISE',
  touched: boolean,
): void {
  const y = bandY * h;
  const t = Math.max(4, thickness * h);
  const marginX = w * 0.12;

  ctx.save();

  const glow = ctx.createLinearGradient(0, y - t * 3, 0, y + t * 3);
  const baseColor = touched ? '255,255,255' : phase === 'DOWN' ? '255,181,71' : '125,166,201';
  glow.addColorStop(0, `rgba(${baseColor},0)`);
  glow.addColorStop(0.5, `rgba(${baseColor},0.32)`);
  glow.addColorStop(1, `rgba(${baseColor},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(marginX, y - t * 3, w - marginX * 2, t * 6);

  ctx.fillStyle = touched ? 'rgba(255,255,255,0.5)' : `rgba(${baseColor},0.4)`;
  ctx.fillRect(marginX, y - t / 2, w - marginX * 2, t);
  ctx.strokeStyle = touched ? '#FFFFFF' : phase === 'DOWN' ? AMBER : STORM;
  ctx.lineWidth = 2;
  ctx.strokeRect(marginX, y - t / 2, w - marginX * 2, t);

  if (!touched && windowMs > 0) {
    const fraction = Math.max(0, 1 - elapsedInWindow / windowMs);
    ctx.fillStyle = `rgba(${baseColor},${0.25 * fraction})`;
    ctx.fillRect(marginX, y - t / 2, (w - marginX * 2) * fraction, t);
  }

  ctx.restore();
}

// Elbow-lock indicator — distinct from the shoulder-displacement gauge below.
// A small padlock-style pill, top-left of centre, reading LOCKED (green) or BENT (red).
export function drawElbowLockIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  locked: boolean,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const text = locked ? 'ELBOWS LOCKED' : 'ELBOWS BENT';
  const color = locked ? GREEN : '#EF4444';
  const fontSize = Math.max(11, Math.round(w * 0.016));
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;

  const padding = Math.round(fontSize * 0.6);
  const measured = ctx.measureText(text);
  const boxW = measured.width + padding * 2;
  const boxH = fontSize + padding * 1.6;
  const boxX = w * 0.5 - boxW - 8;
  const boxY = h * 0.88;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, boxH * 0.3);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, boxX + boxW / 2, boxY + boxH / 2);

  ctx.restore();
}

// Shoulder-displacement gauge — a small vertical meter distinct from the elbow-lock
// indicator, showing how far the chest line has moved toward the band this rep.
export function drawShoulderDisplacementGauge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fraction: number, // 0 = at neutral, 1 = fully at the band
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const gaugeW = 10;
  const gaugeH = 70;
  const x = w * 0.5 + 8;
  const y = h * 0.88 - gaugeH;

  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, gaugeW, gaugeH, 4);
  ctx.stroke();

  const clamped = Math.max(0, Math.min(1, fraction));
  const fillH = gaugeH * clamped;
  ctx.fillStyle = STORM;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + gaugeH - fillH, gaugeW - 2, Math.max(2, fillH - 1), 3);
  ctx.fill();

  ctx.restore();
}

// Slate-chip HUD icon — top-right, fills as chips settle into place.
export function drawSlateChipHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  chips: number,
  maxChips: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const chipW = 30, chipH = 8, gap = 4;
  const x = w - 60, startY = 14;

  for (let i = 0; i < maxChips; i++) {
    const y = startY + i * (chipH + gap);
    const filled = i < chips;
    ctx.fillStyle = filled ? SLATE : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, chipW, chipH, 3);
    ctx.fill();
    ctx.strokeStyle = filled ? '#C9CEDA' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${chips}/${maxChips}`, x + chipW / 2, startY + maxChips * (chipH + gap) + 14);

  ctx.restore();
}

// Wind/storm visual cue — diagonal streaks + a pulsing label, shown only during
// the 0:20-0:28 storm window.
export function drawStormOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pulsePhase: number, // 0..1, cycles for animation
): void {
  ctx.save();
  ctx.globalAlpha = 0.14 + 0.05 * Math.sin(pulsePhase * Math.PI * 2);
  ctx.strokeStyle = STORM;
  ctx.lineWidth = 2;
  const streakLen = w * 0.14;
  for (let i = 0; i < 10; i++) {
    const baseX = ((i * w) / 10 + pulsePhase * w * 0.3) % (w + streakLen) - streakLen;
    const y = (i * h) / 9;
    ctx.beginPath();
    ctx.moveTo(baseX, y);
    ctx.lineTo(baseX + streakLen, y - h * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

// Push-progress label drawn top-centre — counter-mirrored.
export function drawPushProgressLabel(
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

// Ghost figure — straight-arm plank (calibration stage). Elbows shown locked
// straight, distinct from Ghat Akhada's diamond-hand ghost.
export function drawStraightArmPlankGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const shoulderY = h * 0.30;
  const hipY      = h * 0.58;
  const cx        = w / 2;
  const sw        = w * 0.16;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, shoulderY - h * 0.10, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, shoulderY - h * 0.10 + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.7, hipY); ctx.lineTo(cx + sw * 0.7, hipY); ctx.stroke();
  // Straight arms angling down to hands placed roughly under the shoulders — no
  // inward diamond taper, unlike Ghat Akhada's ghost.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 0.95, hipY + h * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 0.95, hipY + h * 0.06); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
