// ui.ts — Canvas drawing helpers for The Mango Orchards of Andhra
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem } from './types';

const TEAL   = '#00E5CC';
const GOLD   = '#FFB13D';
const PURPLE = '#a855f7';

// Upper-body skeleton connections — shoulders, elbows, wrists.
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  [11, 23], [12, 24],
  [23, 24],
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

  const wristHighlight = new Set([15, 16]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isWrist = wristHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isWrist ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isWrist ? GOLD : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// A glowing mango on a branch, straight ahead at chest height, with a
// shrinking window ring. driftFrac (0..1) purely nudges the mango's drawn
// position/scale further out over the round for visual escalation — it
// never changes hit-detection geometry (that runs on arm-extension angles).
export function drawMangoTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  radius: number,
  elapsedInWindow: number,
  windowMs: number,
  reached: boolean,
  driftFrac: number,
): void {
  const cx = w / 2;
  const cy = h * (0.34 - driftFrac * 0.05);
  const r  = radius * w * (1 - driftFrac * 0.18);

  ctx.save();

  // Branch
  ctx.strokeStyle = 'rgba(76,175,106,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 2.4, cy - r * 0.6);
  ctx.lineTo(cx + r * 2.4, cy - r * 0.6);
  ctx.stroke();

  const glow = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.2);
  glow.addColorStop(0, reached ? 'rgba(255,255,255,0.45)' : 'rgba(255,177,61,0.4)');
  glow.addColorStop(1, 'rgba(255,177,61,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.85, r, 0, 0, Math.PI * 2);
  ctx.fillStyle = reached ? 'rgba(255,255,255,0.35)' : 'rgba(255,177,61,0.32)';
  ctx.fill();
  ctx.strokeStyle = reached ? '#FFFFFF' : GOLD;
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  if (!reached && windowMs > 0) {
    const fraction = Math.max(0, 1 - elapsedInWindow / windowMs);
    const ringR    = r * 1.8 * fraction;
    if (ringR > r) {
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,177,61,${0.35 * fraction})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

// Mango-basket HUD icon — top-right, fills as ripe mangoes are earned (out of 3).
export function drawMangoBasketTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  mangoes: number,
  maxMangoes: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxMangoes; i++) {
    const cx = startX - i * 22;
    const filled = i < mangoes;
    ctx.beginPath();
    ctx.ellipse(cx, y, 7, 8.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = filled ? GOLD : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = filled ? '#FFD27A' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${mangoes}/${maxMangoes}`, startX - (maxMangoes - 1) * 11, y + 24);

  ctx.restore();
}

// Wind/falling-fruit vignette during the Monsoon Rush.
export function drawMonsoonRushPulse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 180);
  ctx.save();
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(76,175,106,0)');
  grd.addColorStop(1, `rgba(76,175,106,${0.10 + pulse * 0.11})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);

  // Falling-leaf streaks for a windy feel.
  ctx.strokeStyle = `rgba(230,255,240,${0.12 + pulse * 0.1})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 97 + nowMs * 0.12) % (w + 40)) - 20;
    const y = ((i * 133 + nowMs * 0.2) % (h + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 26);
    ctx.stroke();
  }
  ctx.restore();
}

// Pick-progress label drawn top-centre — counter-mirrored.
export function drawPickProgressLabel(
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

// Ghost figure — standing tall, arms relaxed (calibration reference pose).
export function drawStandingGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.52;
  const sw        = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  ctx.beginPath(); ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx + sw, shoulderY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.8, hipY); ctx.lineTo(cx + sw * 0.8, hipY); ctx.stroke();

  // Arms relaxed down at the sides.
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.15, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.15, hipY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
