// ui.ts — Canvas drawing helpers for The Hojagiri Dance
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2, CirclePhase } from './types';

const TEAL    = '#00E5CC';
const AMBER   = '#FFB547';
const GREEN   = '#22C55E';
const RED     = '#EF4444';
const GOLD    = '#E8C468';
const PURPLE  = '#a855f7';

// Standing skeleton — shoulder-hip-knee-ankle chain, both sides.
const CONNECTIONS: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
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

  const ankleHighlight = new Set([27, 28]);
  const allJoints = [11, 12, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isAnkle = ankleHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isAnkle ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isAnkle ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

const PHASE_ANGLES: Record<CirclePhase, number> = {
  FORWARD: 0,
  UP: -90,
  BACK: 180,
  DOWN: 90,
};
const PHASE_ORDER: CirclePhase[] = ['FORWARD', 'UP', 'BACK', 'DOWN'];

// The glowing ring beside the tested leg, with a traced-path indicator —
// phases already completed this rep glow bright, the current target phase
// pulses, phases still to come stay dim. `outwardSign` mirrors the ring's
// FORWARD/BACK markers onto the correct side of the ring for the leg being
// tested (see calibration.ts).
export function drawCircleTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ringCenter: Vec2,
  ringRadius: number,
  outwardSign: 1 | -1,
  phase: CirclePhase,
  windowFrac: number,
): void {
  const cx = ringCenter.x * w;
  const cy = ringCenter.y * h;
  const r  = ringRadius * w;
  const phaseIdx = PHASE_ORDER.indexOf(phase);

  ctx.save();

  // Base ring outline.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,229,204,0.28)';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);

  // Shrinking window ring — time left in this rep's attempt.
  const frac = Math.max(0, Math.min(1, windowFrac));
  if (frac > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.55 + 0.45 * frac), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,181,71,${0.35 * frac})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Four phase markers around the ring.
  for (let i = 0; i < PHASE_ORDER.length; i++) {
    const key = PHASE_ORDER[i];
    const angleDeg = key === 'FORWARD' || key === 'BACK' ? PHASE_ANGLES[key] * outwardSign : PHASE_ANGLES[key];
    const rad = (angleDeg * Math.PI) / 180;
    const mx = cx + Math.cos(rad) * r;
    const my = cy + Math.sin(rad) * r;

    const done = i < phaseIdx;
    const active = i === phaseIdx;
    const color = done ? GREEN : active ? AMBER : 'rgba(255,255,255,0.35)';

    ctx.beginPath();
    ctx.arc(mx, my, active ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    if (active) {
      ctx.shadowColor = AMBER;
      ctx.shadowBlur = 14;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

// Standing-leg stability indicator — a small ring at the standing ankle,
// green while planted, red the instant it drifts too far from rest.
export function drawStandingLegIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  standingAnklePos: Vec2,
  stable: boolean,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(standingAnklePos.x * w, standingAnklePos.y * h, 16, 0, Math.PI * 2);
  ctx.strokeStyle = stable ? 'rgba(34,197,94,0.65)' : 'rgba(239,68,68,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// Anklet-ring HUD tally, top-right — fills as pitcher rings are collected.
export function drawAnkletTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  ringsCollected: number,
  maxRings: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 76, y = 14;
  for (let i = 0; i < maxRings; i++) {
    const fx = x + i * 22 + 8;
    const collected = i < ringsCollected;
    ctx.beginPath();
    ctx.arc(fx, y + 8, 7, 0, Math.PI * 2);
    ctx.strokeStyle = collected ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = collected ? 3 : 2;
    if (collected) {
      ctx.shadowColor = GOLD;
      ctx.shadowBlur = 8;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${ringsCollected}/${maxRings}`, x + (maxRings * 22) / 2, y + 30);

  ctx.restore();
}

// Pitcher-balance visual cue — a warm glow sweeping the frame edges during
// the Pitcher Turn, evoking the dancer balancing the pitcher overhead.
export function drawPitcherBalanceCue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  active: boolean,
): void {
  if (!active) return;
  ctx.save();
  const glow = ctx.createRadialGradient(w / 2, h * 0.08, 4, w / 2, h * 0.08, w * 0.5);
  glow.addColorStop(0, 'rgba(232,196,104,0.30)');
  glow.addColorStop(1, 'rgba(232,196,104,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.restore();
}

// Rep-progress label drawn top-centre — counter-mirrored.
export function drawProgressLabel(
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

// Ghost figure — standing upright (calibration stage).
export function drawStandingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.55;
  const shoulderW = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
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

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, GREEN, RED, GOLD, PURPLE };
