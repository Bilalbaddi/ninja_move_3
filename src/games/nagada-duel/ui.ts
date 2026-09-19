// ui.ts — Canvas drawing helpers for The Nagada Duel
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, CueType } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const EMBER  = '#FF6B35';
const WARM   = '#FF7A45';   // low DHA cue
const BRIGHT = '#7DE3FF';   // high TA cue
const DULL   = '#8A8F98';   // decoy cue

// Plank skeleton connections — shoulders, elbows, wrists, hips.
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

  const jointHighlight = new Set([15, 16]);
  const allJoints = [11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isHand = jointHighlight.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isHand ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isHand ? AMBER : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

const CUE_COLOR: Record<CueType, string> = { low: WARM, high: BRIGHT, decoy: DULL };
const CUE_LABEL: Record<CueType, string> = { low: 'DHA — FOREARMS DOWN', high: 'TA — HANDS UP', decoy: 'HOLD STILL' };

// Centre-screen cue flash. `progress` is 0 (just fired) to 1 (fully faded).
export function drawCueFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  type: CueType,
  progress: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const color = CUE_COLOR[type];
  const alpha = (1 - p) * (type === 'decoy' ? 0.35 : 0.55);

  ctx.save();
  const r = Math.min(w, h) * (0.22 + p * 0.06);
  const glow = ctx.createRadialGradient(w / 2, h / 2, r * 0.2, w / 2, h / 2, r);
  glow.addColorStop(0, `${color}55`);
  glow.addColorStop(1, `${color}00`);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (p < 0.5) {
    ctx.save();
    ctx.scale(-1, 1);
    ctx.translate(-w, 0);
    ctx.globalAlpha = 1 - p * 2;
    const fontSize = Math.max(16, Math.round(w * 0.032));
    ctx.font = `800 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillText(CUE_LABEL[type], w / 2, h * 0.14);
    ctx.restore();
  }
}

// Ember-jar HUD icon — top-right, fills as embers are won.
export function drawEmberJar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  embers: number,
  maxEmbers: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const jarW = 34, jarH = 44;
  const x = w - 54, y = 14;

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y + 6, jarW, jarH, 6);
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(x + jarW * 0.28, y, jarW * 0.44, 8, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.stroke();

  const frac = maxEmbers > 0 ? Math.max(0, Math.min(1, embers / maxEmbers)) : 0;
  const fillH = (jarH - 4) * frac;
  if (fillH > 0) {
    const grd = ctx.createLinearGradient(0, y + jarH + 4 - fillH, 0, y + jarH + 4);
    grd.addColorStop(0, '#FFC15E');
    grd.addColorStop(1, EMBER);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + jarH + 4 - fillH, jarW - 4, fillH, 4);
    ctx.fill();
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${embers}/${maxEmbers}`, x + jarW / 2, y + jarH + 22);

  ctx.restore();
}

// Chingari Toofan — full-screen ember-orange storm glow.
export function drawStormOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
): void {
  ctx.save();
  // prefers-reduced-motion: a steady tint, no pulsing.
  let reduced = false;
  try { reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { reduced = false; }
  const pulse = reduced ? 0.10 : 0.10 + 0.05 * Math.sin(now / 180);
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(255,107,53,0)');
  grd.addColorStop(1, `rgba(255,107,53,${pulse})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Streak progress label — bottom centre, counter-mirrored.
export function drawStreakLabel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  streak: number,
  target: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const text = `Streak ${streak}/${target}`;
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  const padding = 10;
  const measured = ctx.measureText(text);
  const boxW = measured.width + padding * 2;
  const boxH = 26;
  const boxX = (w - boxW) / 2;
  const boxY = h - 46;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 8);
  ctx.fill();

  ctx.fillStyle = TEAL;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, boxY + boxH / 2);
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

// Ghost figure — plank position (used during calibration).
export function drawPlankGhost(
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
  // Straight arms to the floor (hands position)
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.1, hipY + h * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.1, hipY + h * 0.06); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
