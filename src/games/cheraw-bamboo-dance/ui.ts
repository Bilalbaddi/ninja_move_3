// ui.ts — Canvas drawing helpers for The Cheraw Bamboo Dance
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const BAMBOO = '#C9A66B';
const BEAD   = '#E8C170';
const GREEN  = '#22C55E';
const PURPLE = '#a855f7';
const RED    = '#EF4444';

// Front-facing skeleton — shoulder-hip-knee-ankle chain for both sides.
const CONNECTIONS: [number, number][] = [
  [11, 12], [23, 24], [11, 23], [12, 24],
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
    ctx.fillStyle = isKnee ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// The glowing bamboo-line pair at knee-hover height — one line per knee.
// `liftFracs` (0..1, can exceed 1) is how close each knee's current height is
// to the target; `phase` drives color — rising (UP) amber, held (HOLD)
// purple, lowering (DOWN) teal.
export function drawBambooLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  leftRestX: number, leftRestY: number, leftLiftFrac: number,
  rightRestX: number, rightRestY: number, rightLiftFrac: number,
  liftThreshold: number,
  phase: 'UP' | 'HOLD' | 'DOWN',
): void {
  const color = phase === 'HOLD' ? PURPLE : phase === 'DOWN' ? TEAL : AMBER;
  const halfW = w * 0.07;

  const drawLine = (restX: number, restY: number, liftFrac: number) => {
    const lineX = restX * w;
    const lineY = (restY - liftThreshold) * h;

    ctx.save();
    const glow = ctx.createLinearGradient(lineX - halfW, lineY, lineX + halfW, lineY);
    glow.addColorStop(0, 'rgba(0,0,0,0)');
    glow.addColorStop(0.5, `${color}88`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = glow;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(lineX - halfW, lineY);
    ctx.lineTo(lineX + halfW, lineY);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(lineX - halfW, lineY);
    ctx.lineTo(lineX + halfW, lineY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const frac = Math.max(0, Math.min(1, liftFrac));
    const trailY = (restY - liftThreshold * frac) * h;
    ctx.beginPath();
    ctx.moveTo(lineX, restY * h);
    ctx.lineTo(lineX, trailY);
    ctx.strokeStyle = `${color}66`;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  };

  drawLine(leftRestX, leftRestY, leftLiftFrac);
  drawLine(rightRestX, rightRestY, rightLiftFrac);
}

// Evenness indicator — two small bars comparing left/right knee lift height.
// Green when close to matched, amber/red as the asymmetry grows.
export function drawEvennessIndicator(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  leftLiftFrac: number,
  rightLiftFrac: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const barW = 10;
  const barMaxH = 44;
  const gap = 14;
  const baseY = h * 0.5 + barMaxH / 2;
  const cx = w - 46;

  const asym = Math.abs(leftLiftFrac - rightLiftFrac);
  const color = asym <= 0.25 ? GREEN : asym <= 0.5 ? AMBER : RED;

  const drawBar = (x: number, frac: number) => {
    const bh = Math.max(2, Math.min(1.3, frac) * barMaxH);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, baseY - barMaxH, barW, barMaxH);
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - bh, barW, bh);
  };

  drawBar(cx - gap - barW, leftLiftFrac);
  drawBar(cx + gap, rightLiftFrac);

  ctx.font = '700 10px "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('EVEN', cx, baseY + 14);

  ctx.restore();
}

// Bamboo-bead HUD icon — top-right, fills as beads are threaded.
export function drawBeadTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  beads: number,
  maxBeads: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const x = w - 70, y = 14;
  for (let i = 0; i < maxBeads; i++) {
    const fx = x + i * 20;
    const collected = i < beads;
    ctx.beginPath();
    ctx.arc(fx + 5, y + 6, 6, 0, Math.PI * 2);
    ctx.fillStyle = collected ? BEAD : 'rgba(255,255,255,0.2)';
    ctx.fill();
    if (collected) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${beads}/${maxBeads}`, x + (maxBeads * 20) / 2, y + 26);

  ctx.restore();
}

// Pole-clap visual cue for the Bamboo Quickstep — two bamboo bars sweeping
// in from top and bottom, clapping shut and open across the frame.
export function drawPoleClap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clapPhase: number, // 0..1, 0 = fully open, 1 = fully shut
): void {
  ctx.save();
  const barH = h * 0.05;
  const closeAmount = 0.5 - Math.abs(clapPhase - 0.5);
  const travel = h * 0.32 * (closeAmount * 2);

  ctx.globalAlpha = 0.85;
  ctx.fillStyle = BAMBOO;

  ctx.fillRect(0, travel, w, barH);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, travel, w, barH);

  const bottomY = h - barH - travel;
  ctx.fillRect(0, bottomY, w, barH);
  ctx.strokeRect(0, bottomY, w, barH);

  ctx.restore();
}

// Hover-progress label drawn top-centre — counter-mirrored.
export function drawHoverProgressLabel(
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

// Ghost figure — seated, cross-legged, facing the camera (calibration stage).
export function drawSeatedGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const headY     = h * 0.22;
  const shoulderY = h * 0.32;
  const hipY      = h * 0.58;
  const kneeY     = h * 0.66;
  const shoulderW = w * 0.11;
  const hipW      = w * 0.09;
  const kneeW     = w * 0.20;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, headY, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, headY + 16); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx + shoulderW, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - hipW, hipY); ctx.lineTo(cx + hipW, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx - shoulderW * 1.1, hipY - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW, shoulderY); ctx.lineTo(cx + shoulderW * 1.1, hipY - 8); ctx.stroke();
  // Cross-legged / kneeling legs, folded knees out to the sides.
  ctx.beginPath(); ctx.moveTo(cx - hipW, hipY); ctx.lineTo(cx - kneeW, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + hipW, hipY); ctx.lineTo(cx + kneeW, kneeY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}

export const COLORS = { TEAL, AMBER, BAMBOO, BEAD, GREEN, PURPLE, RED };
