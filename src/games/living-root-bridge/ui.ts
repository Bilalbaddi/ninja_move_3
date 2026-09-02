// ui.ts — Canvas drawing helpers for The Living Root Bridge
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL = '#00E5CC';
const AMBER = '#FFB547';
const WET = '#3B6B5C';
const GREEN = '#22C55E';
const PURPLE = '#a855f7';

// Full-body skeleton connections — includes heel/foot-index landmarks (essential
// for the heel-plant / toes-lifted read this game hinges on).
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

  const footHighlight = new Set([29, 30, 31, 32]);
  const allJoints = [0, 11, 12, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isFoot = footHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isFoot ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isFoot ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// Glowing heel-shaped footprint mark — the real, heel-down/toes-lifted target.
export function drawFootprintMark(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  w: number,
  h: number,
  radius: number,
  side: 'RIGHT' | 'LEFT',
  holdFrac: number,
): void {
  const x = pos.x * w;
  const y = pos.y * h;
  const r = radius * w;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  glow.addColorStop(0, 'rgba(0,229,204,0.38)');
  glow.addColorStop(1, 'rgba(0,229,204,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Heel-shaped mark: a rounded heel disc with a narrower toe-lift arc above it.
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,229,204,0.26)';
  ctx.fill();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // toe-lift arc — fills clockwise as the hold progresses
  if (holdFrac > 0) {
    ctx.beginPath();
    ctx.arc(x, y - r * 1.3, r * 0.4, -Math.PI, -Math.PI + Math.PI * 2 * holdFrac);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();

  // side label, counter-mirrored
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);
  const mx = w - x;
  ctx.font = '700 11px "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  ctx.fillText(side === 'RIGHT' ? 'R' : 'L', mx, y + r + 16);
  ctx.restore();
}

// The darker, glistening wet-root decoy mark — avoid it.
export function drawWetRootDecoy(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  w: number,
  h: number,
  radius: number,
): void {
  const x = pos.x * w;
  const y = pos.y * h;
  const r = radius * w * 0.85;

  ctx.save();
  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.8);
  glow.addColorStop(0, 'rgba(59,107,92,0.35)');
  glow.addColorStop(1, 'rgba(59,107,92,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.8, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(59,107,92,0.3)';
  ctx.fill();
  ctx.strokeStyle = WET;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // glistening highlight
  ctx.beginPath();
  ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.2, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fill();
  ctx.restore();
}

// Rain pearl / gourd HUD icon — top-right, fills as pearls are collected.
export function drawGourdHUD(
  ctx: CanvasRenderingContext2D,
  w: number,
  pearls: number,
  maxPearls: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const gw = 30, gh = 36;
  const x = w - 52, y = 14;

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x + gw / 2, y + gh * 0.6, gw / 2, gh * 0.4, 0, 0, Math.PI * 2);
  ctx.moveTo(x + gw * 0.32, y + gh * 0.25);
  ctx.ellipse(x + gw / 2, y + gh * 0.18, gw * 0.18, gh * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  const frac = maxPearls > 0 ? Math.max(0, Math.min(1, pearls / maxPearls)) : 0;
  if (frac > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + gw / 2, y + gh * 0.6, gw / 2 - 2, gh * 0.4 - 2, 0, 0, Math.PI * 2);
    ctx.clip();
    const fillTop = y + gh - (gh * 0.75) * frac;
    ctx.fillStyle = 'rgba(0,229,204,0.55)';
    ctx.fillRect(x, fillTop, gw, gh);
    ctx.restore();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${pearls}/${maxPearls}`, x + gw / 2, y + gh + 14);

  ctx.restore();
}

// Step-progress label drawn top-centre — counter-mirrored.
export function drawStepProgressLabel(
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

// Building rain-and-mist distraction — cosmetic only, no scoring hook (build spec §4.4).
// intensityFrac climbs from 0 (game start) to 1 (0:30) — the only difficulty
// escalation beyond the avoid-marks, since this game has no rush mechanic.
export function drawRainMist(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  intensityFrac: number,
  now: number,
): void {
  const frac = Math.max(0, Math.min(1, intensityFrac));
  if (frac <= 0) return;

  ctx.save();

  // mist bands at top/bottom, thickening with intensity
  const bandFrac = 0.06 + 0.05 * frac;
  const top = ctx.createLinearGradient(0, 0, 0, h * bandFrac);
  top.addColorStop(0, `rgba(207,239,234,${0.10 * frac})`);
  top.addColorStop(1, 'rgba(207,239,234,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * bandFrac);

  const bottom = ctx.createLinearGradient(0, h, 0, h * (1 - bandFrac));
  bottom.addColorStop(0, `rgba(207,239,234,${0.10 * frac})`);
  bottom.addColorStop(1, 'rgba(207,239,234,0)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, h * (1 - bandFrac), w, h * bandFrac);

  // falling rain streaks — count and opacity scale with intensity
  const streakCount = Math.round(8 + frac * 22);
  ctx.strokeStyle = `rgba(207,239,234,${0.16 + 0.22 * frac})`;
  ctx.lineWidth = 1;
  const t = now / 260;
  for (let i = 0; i < streakCount; i++) {
    const seed = i * 137.5;
    const xBase = (seed % w + t * 40) % (w + 40) - 20;
    const yOff = ((seed * 1.7 + t * 260) % (h + 60)) - 30;
    ctx.beginPath();
    ctx.moveTo(xBase, yOff);
    ctx.lineTo(xBase - 6, yOff + 18);
    ctx.stroke();
  }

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

// Ghost figure — standing upright (calibration stage).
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

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
