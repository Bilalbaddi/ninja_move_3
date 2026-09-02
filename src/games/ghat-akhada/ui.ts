// ui.ts — Canvas drawing helpers for The Ghat Akhada
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const MUD    = '#8A6A4A';
const GREEN  = '#22C55E';
const PURPLE = '#a855f7';

// Diamond-hand plank skeleton connections — shoulders, elbows, wrists, hips.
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

// Glowing amber handprint (the real, full-depth target) with a shrinking window ring.
export function drawPrintTarget(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  w: number,
  h: number,
  radius: number,
  elapsedInWindow: number,
  windowMs: number,
  touched: boolean,
): void {
  const x = pos.x * w;
  const y = pos.y * h;
  const r = radius * w;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  glow.addColorStop(0, touched ? 'rgba(255,255,255,0.45)' : 'rgba(255,181,71,0.4)');
  glow.addColorStop(1, 'rgba(255,181,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = touched ? 'rgba(255,255,255,0.35)' : 'rgba(255,181,71,0.28)';
  ctx.fill();
  ctx.strokeStyle = touched ? '#FFFFFF' : AMBER;
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  if (!touched && windowMs > 0) {
    const fraction = Math.max(0, 1 - elapsedInWindow / windowMs);
    const ringR    = r * 1.8 * fraction;
    if (ringR > r) {
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,181,71,${0.35 * fraction})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

// The dimmer shallow decoy print — same shape, muted mud tone.
export function drawDecoyTarget(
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
  glow.addColorStop(0, 'rgba(138,106,74,0.3)');
  glow.addColorStop(1, 'rgba(138,106,74,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(138,106,74,0.22)';
  ctx.fill();
  ctx.strokeStyle = MUD;
  ctx.lineWidth   = 2;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Six handprints in a diamond ring around the chest — the Guru's Challenge.
export function drawGuruRing(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  w: number,
  h: number,
  markRadius: number,
  activeIdx: number,
  clearedCount: number,
): void {
  const cy = h * 0.5;
  const ringR = w * 0.09;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    const x = centerX * w + Math.cos(angle) * ringR;
    const y = cy + Math.sin(angle) * ringR * 0.6;
    const r = markRadius * w * 0.7;

    const isActive  = i === activeIdx;
    const isCleared = i < clearedCount;

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = isCleared ? 'rgba(34,197,94,0.3)' : isActive ? 'rgba(255,181,71,0.35)' : 'rgba(255,181,71,0.12)';
    ctx.fill();
    ctx.strokeStyle = isCleared ? GREEN : isActive ? AMBER : 'rgba(255,181,71,0.4)';
    ctx.lineWidth = isActive ? 3 : 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

// Mitti-jar HUD icon — top-right, fills as tokens are pressed.
export function drawMittiJar(
  ctx: CanvasRenderingContext2D,
  w: number,
  tokens: number,
  maxTokens: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const jarW = 34, jarH = 40;
  const x = w - 54, y = 14;

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y + 4, jarW, jarH, 6);
  ctx.stroke();

  const frac = maxTokens > 0 ? Math.max(0, Math.min(1, tokens / maxTokens)) : 0;
  const fillH = (jarH - 4) * frac;
  if (fillH > 0) {
    const grd = ctx.createLinearGradient(0, y + jarH + 2 - fillH, 0, y + jarH + 2);
    grd.addColorStop(0, '#C9A46A');
    grd.addColorStop(1, MUD);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + jarH + 2 - fillH, jarW - 4, fillH, 4);
    ctx.fill();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${tokens}/${maxTokens}`, x + jarW / 2, y + jarH + 20);

  ctx.restore();
}

// Rep-progress label drawn top-centre — counter-mirrored.
export function drawRepProgressLabel(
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

// Ghost figure — diamond-hand plank (calibration stage).
export function drawDiamondPlankGhost(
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
  // Arms angling inward to a diamond directly under the chest.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - 6, hipY + h * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + 6, hipY + h * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 6, hipY + h * 0.06); ctx.lineTo(cx, hipY + h * 0.09); ctx.lineTo(cx + 6, hipY + h * 0.06); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
