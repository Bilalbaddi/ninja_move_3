// ui.ts — Canvas drawing helpers for The Konark Wheel
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Draw raw landmark coords; counter-mirror ONLY for text that must be readable.

import type { NormalizedLandmark, CheckItem, Vec2 } from './types';

const TEAL   = '#00E5CC';
const GOLD   = '#FFD166';
const BRASS  = '#B98457';
const RED    = '#FF4D6A';
const PURPLE = '#a855f7';

// Standing chauka-stance skeleton connections — shoulders, hips, knees, ankles.
const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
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
    ctx.fillStyle = isKnee ? GOLD : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// A glowing gold floor mark at knee height, with a shrinking window ring.
export function drawFloorMark(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  w: number,
  h: number,
  radius: number,
  elapsedInWindow: number,
  windowMs: number,
  hit: boolean,
): void {
  const x = pos.x * w;
  const y = pos.y * h;
  const r = radius * w;

  ctx.save();

  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  glow.addColorStop(0, hit ? 'rgba(255,255,255,0.45)' : 'rgba(255,209,102,0.4)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = hit ? 'rgba(255,255,255,0.35)' : 'rgba(255,209,102,0.28)';
  ctx.fill();
  ctx.strokeStyle = hit ? '#FFFFFF' : GOLD;
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  if (!hit && windowMs > 0) {
    const fraction = Math.max(0, 1 - elapsedInWindow / windowMs);
    const ringR    = r * 1.8 * fraction;
    if (ringR > r) {
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,209,102,${0.35 * fraction})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

// Shoulder-level fault indicator — flashes red when the shoulder line tilts.
export function drawShoulderFaultLight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-ctx.canvas.width, 0);
  const mx = ctx.canvas.width - x;

  const radius = 10;
  ctx.beginPath();
  ctx.arc(mx, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = active ? RED : 'rgba(34,197,94,0.6)';
  if (active) {
    ctx.shadowColor = RED;
    ctx.shadowBlur  = 14;
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 10px "Space Grotesk", sans-serif';
  ctx.fillStyle = active ? RED : 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('SHOULDERS', mx, y + radius + 14);

  ctx.restore();
}

// Ghungroo-tally HUD icon — top-right, fills as bells are earned (out of 4).
export function drawGhungrooTally(
  ctx: CanvasRenderingContext2D,
  w: number,
  bells: number,
  maxBells: number,
): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const startX = w - 54;
  const y = 20;
  for (let i = 0; i < maxBells; i++) {
    const cx = startX - i * 22;
    const filled = i < bells;
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = filled ? GOLD : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = filled ? BRASS : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (filled) {
      ctx.beginPath();
      ctx.arc(cx, y + 3, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = BRASS;
      ctx.fill();
    }
  }

  ctx.font = '700 12px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${bells}/${maxBells}`, startX - (maxBells - 1) * 11, y + 22);

  ctx.restore();
}

// Temple-bell festival visual — a pulsing amber vignette during the Utsav.
export function drawUtsavPulse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 220);
  ctx.save();
  const grd = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, 'rgba(255,209,102,0)');
  grd.addColorStop(1, `rgba(255,209,102,${0.10 + pulse * 0.10})`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Switch-progress label drawn top-centre — counter-mirrored.
export function drawSwitchProgressLabel(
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

// Ghost figure — grounded chauka stance (knees bent, feet apart, facing camera).
export function drawChaukaGhost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const cx        = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.50;
  const kneeY     = h * 0.72;
  const footY     = h * 0.90;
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
  ctx.beginPath(); ctx.moveTo(cx - sw, shoulderY); ctx.lineTo(cx - sw * 1.2, hipY - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw, shoulderY); ctx.lineTo(cx + sw * 1.2, hipY - 10); ctx.stroke();

  // Bent knees splayed wide — the grounded square stance.
  ctx.beginPath(); ctx.moveTo(cx - sw * 0.8, hipY); ctx.lineTo(cx - sw * 1.5, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - sw * 1.5, kneeY); ctx.lineTo(cx - sw * 1.1, footY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 0.8, hipY); ctx.lineTo(cx + sw * 1.5, kneeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + sw * 1.5, kneeY); ctx.lineTo(cx + sw * 1.1, footY); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Calibration checklist HTML (unused by the React overlay, kept for parity with other engines).
export function buildChecklistHTML(checks: CheckItem[]): string {
  return checks
    .map(c => `<div class="check-item ${c.pass ? 'pass' : ''}">${c.pass ? '✓' : '○'} ${c.label}</div>`)
    .join('');
}
