// ui.ts — Canvas drawing helpers for FA7 High Front Kick
//
// Coordinate system: canvas has CSS transform scaleX(-1).
// Landmark x → canvas x via lm.x * w (no manual mirror — CSS flip handles display).
// Policy: CSS-flip canvas, draw raw landmark coords.
//
// Render order (enforced by callers):
//   clearRect → skeleton connections → joint dots → orb ladder → red zone → pop effects → gauge
//
// Note: updateCalibrationChecklist and updateCalibrationProgress are DOM functions
// removed here — the game-layer handles UI state via React callbacks.

import type { NormalizedLandmark } from './types';

const TEAL   = '#00E5CC';
const AMBER  = '#FFB547';
const GREEN  = '#22C55E';

// Tier label colors — brighter as tier increases
const TIER_COLORS = ['#4ADE80', '#22C55E', '#16A34A', '#15803D'];

// Full-body skeleton connections
const CONNECTIONS: [number, number][] = [
  [11, 12],           // Shoulders
  [11, 23], [12, 24], // Torso sides
  [23, 24],           // Hips
  [11, 13], [13, 15], // Left arm
  [12, 14], [14, 16], // Right arm
  [23, 25], [25, 27], // Left leg
  [24, 26], [26, 28], // Right leg
];

export interface OrbTarget {
  x: number;
  y: number;
  tier: number;
}

export function drawSkeleton(landmarks: NormalizedLandmark[], ctx: CanvasRenderingContext2D, w: number, h: number): void {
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

  const highlight = new Set([27, 28, 31, 32]);  // ankles + feet highlighted for kick
  const headJoint = new Set([0]);
  const allJoints = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  for (const idx of allJoints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.2) continue;
    const isKickPoint = highlight.has(idx);
    const isHead      = headJoint.has(idx);
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, isKickPoint ? 9 : isHead ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isKickPoint ? AMBER : isHead ? TEAL : 'rgba(0,229,204,0.5)';
    ctx.fill();
  }
}

// Metal (Angathari) ball palette — cool brushed steel, brighter for higher tiers
const METAL_COLORS = ['#B7C0C9', '#C7CFD6', '#D7DEE3', '#E3E8ED'];

// Draw a single orb in the vertical ladder
// tier: 0=waist, 1=chest, 2=shoulder, 3=head
// busted: already hit in this rep
// style: 'jelly' (default) | 'wood' | 'metal' — Angathari (Level 3) uses 'metal'
export function drawOrb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, busted: boolean, tier: number, style: 'jelly' | 'wood' | 'metal' = 'jelly'): void {
  ctx.save();

  const isMetal = style === 'metal';

  // Outer glow — stronger for higher tiers
  const glowColor = isMetal ? '148,163,184' : '34,197,94';
  const glowAlpha = busted ? 0.6 : 0.15 + tier * 0.08;
  const glowR     = radius * (busted ? 2.5 : 1.8);
  const glow      = ctx.createRadialGradient(x, y, radius * 0.3, x, y, glowR);
  glow.addColorStop(0, `rgba(${glowColor},${glowAlpha})`);
  glow.addColorStop(1, `rgba(${glowColor},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Ball fill — brighter for higher tier; fully lit when busted
  const c0 = isMetal ? (busted ? '#F1F5F9' : METAL_COLORS[tier]) : (busted ? '#86EFAC' : TIER_COLORS[tier]);
  const c1 = isMetal ? (busted ? '#94A3B8' : '#5A646F') : (busted ? '#16A34A' : '#064E3B');
  const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
  grad.addColorStop(0, c0);
  grad.addColorStop(1, c1);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.globalAlpha = busted ? 1.0 : 0.55 + tier * 0.12;
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Border
  ctx.strokeStyle = isMetal ? (busted ? '#F8FAFC' : '#8B96A3') : (busted ? '#BBF7D0' : GREEN);
  ctx.lineWidth   = busted ? 3 : 1.5;
  ctx.stroke();

  // Highlight dot
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.3, y - radius * 0.3, radius * 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Ayudhashala helm drop — rope + helm silhouette, at forehead height
export function drawGearDrop(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, ropeTopY: number, claimed: boolean): void {
  ctx.save();

  // Rope
  ctx.strokeStyle = 'rgba(200,200,200,0.6)';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(x, ropeTopY);
  ctx.lineTo(x, y - radius);
  ctx.stroke();

  if (!claimed) {
    // Outer glow
    const glow = ctx.createRadialGradient(x, y, radius * 0.3, x, y, radius * 2.2);
    glow.addColorStop(0, 'rgba(226,232,240,0.5)');
    glow.addColorStop(1, 'rgba(226,232,240,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Helm silhouette (dome + brim)
    const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.4, radius * 0.1, x, y, radius);
    grad.addColorStop(0, '#F1F5F9');
    grad.addColorStop(1, '#64748B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth   = 2;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(x - radius * 1.15, y - 3, radius * 2.3, 8);

    // Crest
    ctx.fillStyle = '#B45309';
    ctx.fillRect(x - 3, y - radius * 1.5, 6, radius * 0.6);
  }

  ctx.restore();
}

// Armoury Rush war-gear piece — smaller metallic disc on a rope at forehead height
export function drawRushPiece(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, ropeTopY: number): void {
  ctx.save();

  ctx.strokeStyle = 'rgba(200,200,200,0.6)';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(x, ropeTopY);
  ctx.lineTo(x, y - radius);
  ctx.stroke();

  const glow = ctx.createRadialGradient(x, y, radius * 0.3, x, y, radius * 2.4);
  glow.addColorStop(0, 'rgba(255,170,60,0.45)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
  grad.addColorStop(0, '#E3E8ED');
  grad.addColorStop(1, '#5A646F');
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.3, y - radius * 0.3, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Ayudhashala armoury doors — teak leaves with iron bands, sliding open from centre to reveal
// a warm interior glow. Drawn behind the skeleton; camera feed must stay visible throughout.
export function drawArmouryDoors(ctx: CanvasRenderingContext2D, w: number, h: number, openFrac: number): void {
  if (openFrac <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.55;

  const x0    = w * 0.28;
  const x1    = w * 0.72;
  const y0    = h * 0.04;
  const y1    = h * 0.62;
  const cx    = (x0 + x1) / 2;
  const cy    = (y0 + y1) / 2;
  const doorH = y1 - y0;
  const leafW = (x1 - x0) / 2;
  const slide = openFrac * leafW;

  // Warm interior glow, behind the leaves — strengthens with openFrac
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, leafW * 2.2);
  glow.addColorStop(0, `rgba(255,196,110,${0.30 * openFrac})`);
  glow.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - leafW * 2.5, y0, leafW * 5, doorH);

  _drawDoorLeaf(ctx, cx - leafW - slide, y0, leafW, doorH, 'left');
  _drawDoorLeaf(ctx, cx + slide, y0, leafW, doorH, 'right');

  ctx.restore();
}

function _drawDoorLeaf(ctx: CanvasRenderingContext2D, lx: number, ly: number, lw: number, lh: number, side: 'left' | 'right'): void {
  ctx.save();

  // Leaf fill — dark aged teak
  const grad = ctx.createLinearGradient(lx, ly, lx, ly + lh);
  grad.addColorStop(0, '#3A2415');
  grad.addColorStop(1, '#1E120A');
  ctx.fillStyle = grad;
  ctx.fillRect(lx, ly, lw, lh);

  // Iron bands
  ctx.fillStyle = '#6E6A63';
  const bandH = Math.max(2, lh * 0.035);
  for (const frac of [0.16, 0.5, 0.84]) {
    ctx.fillRect(lx, ly + lh * frac - bandH / 2, lw, bandH);
  }

  // Ring handle near the inner edge
  const handleX = side === 'left' ? lx + lw * 0.88 : lx + lw * 0.12;
  const handleY = ly + lh * 0.5;
  ctx.strokeStyle = '#6E6A63';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.arc(handleX, handleY, lw * 0.07, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

// Kalari arena tint — subtle full-canvas wash beneath everything; camera feed must stay visible
export function drawKalariTint(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(122,58,34,0.14)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Armoury Rush lamp-flare — warm overlay, ramps in then holds for the window
export function drawLampFlare(ctx: CanvasRenderingContext2D, w: number, h: number, progress: number): void {
  ctx.save();
  const alpha = Math.min(1, progress) * 0.18;
  ctx.fillStyle = `rgba(255,170,60,${alpha})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Full-width banner for Ayudhashala / Armoury Rush announcements — counter-mirrors for readability
export function drawAyudhashalaBanner(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, progress: number): void {
  if (progress >= 1) return;
  ctx.save();

  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const alpha = progress < 0.85 ? 1 : (1 - progress) / 0.15;
  ctx.globalAlpha = alpha;

  const fontSize = Math.max(20, Math.round(w * 0.038));
  ctx.font = `900 ${fontSize}px "Space Grotesk", sans-serif`;

  const boxY = h * 0.32;
  const boxH = fontSize * 2.2;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, boxY, w, boxH);

  ctx.fillStyle    = '#FFB547';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur   = 10;
  ctx.fillText(text, w / 2, boxY + boxH / 2);

  ctx.restore();
}

// Draw the red lean zone (head drifting here = cheat)
export function drawRedZone(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.save();

  // Pulsing glow
  const glow = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius * 2.5);
  glow.addColorStop(0, 'rgba(239,68,68,0.35)');
  glow.addColorStop(1, 'rgba(239,68,68,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Zone circle (dashed)
  ctx.strokeStyle = 'rgba(239,68,68,0.75)';
  ctx.lineWidth   = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

// Draw label for the red lean zone (counters CSS flip for readability)
export function drawRedZoneLabel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-w, 0);
  const mx = w - x;
  ctx.font         = `bold 13px "Space Grotesk", sans-serif`;
  ctx.fillStyle    = 'rgba(239,68,68,0.85)';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor  = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur   = 4;
  ctx.fillText('LEAN ZONE', mx, y - 10);
  ctx.restore();
}

// Pop ring effect — used for orb bust and lean penalty
export function drawBallPop(ctx: CanvasRenderingContext2D, x: number, y: number, progress: number, color = GREEN): void {
  if (progress >= 1) return;
  ctx.save();
  const r     = 22 + progress * 42;
  const alpha = (1 - progress) * 0.85;
  ctx.globalAlpha  = alpha;
  ctx.strokeStyle  = color;
  ctx.lineWidth    = 3.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Score label — counter-mirrors canvas so text reads correctly
export function drawScoreLabel(ctx: CanvasRenderingContext2D, x: number, y: number, progress: number, label: string, color = GREEN): void {
  if (progress >= 1 || progress > 0.6) return;
  ctx.save();
  ctx.globalAlpha = (0.6 - progress) / 0.6;

  ctx.scale(-1, 1);
  ctx.translate(-ctx.canvas.width, 0);
  const mx = ctx.canvas.width - x;

  ctx.font         = `bold 22px "Space Grotesk", sans-serif`;
  ctx.fillStyle    = color;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur   = 6;
  ctx.fillText(label, mx, y - progress * 60);
  ctx.restore();
}

// Kick height gauge — vertical bar on left edge
export function drawKickGauge(ctx: CanvasRenderingContext2D, w: number, h: number, kickNorm: number, tiers: Array<{ key: string; pts: number; label: string }>, landmarkTargets: OrbTarget[] | null): void {
  ctx.save();
  const gx      = 20;
  const gBottom = h * 0.90;
  const gTop    = h * 0.10;
  const gH      = gBottom - gTop;
  const gWidth  = 10;

  // Background track
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(gx, gTop, gWidth, gH, 5);
  ctx.fill();

  // Fill based on kick height
  const fillH = gH * Math.min(1, kickNorm);
  ctx.fillStyle = `rgba(34,197,94,${0.5 + kickNorm * 0.5})`;
  ctx.beginPath();
  ctx.roundRect(gx, gBottom - fillH, gWidth, fillH, 5);
  ctx.fill();

  // Tier markers
  if (landmarkTargets) {
    const tLabels = ['W', 'C', 'S', 'H'];  // Waist, Chest, Shoulder, Head
    for (let t = 0; t < 4; t++) {
      const orb = landmarkTargets[t];
      const orbY = orb?.y;
      if (!orbY) continue;
      const py = orbY * h;
      // Marker tick (no transform)
      ctx.strokeStyle = 'rgba(34,197,94,0.6)';
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(gx - 4, py);
      ctx.lineTo(gx + gWidth + 4, py);
      ctx.stroke();
      // Counter-mirror for label (save/restore each iteration)
      ctx.save();
      ctx.scale(-1, 1);
      ctx.translate(-w, 0);
      ctx.font         = 'bold 10px "Space Grotesk", sans-serif';
      ctx.fillStyle    = 'rgba(34,197,94,0.8)';
      ctx.textAlign    = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tLabels[t], w - (gx + gWidth + 8), py);
      ctx.restore();
    }
  }

  void tiers; // parameter kept for API compatibility with activity.ts caller
  ctx.restore();
}

// Ghost figure — standing upright with arms at sides
export function drawStandingGhost(ctx: CanvasRenderingContext2D, w: number, h: number): void {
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
  // Both legs
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.4, hipY); ctx.lineTo(cx - shoulderW * 0.4, h * 0.93); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW * 0.4, hipY); ctx.lineTo(cx + shoulderW * 0.4, h * 0.93); ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Ghost figure — high front kick pose (one leg raised straight up)
export function drawKickGhost(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cx        = w / 2;
  const shoulderY = h * 0.28;
  const hipY      = h * 0.55;
  const shoulderW = w * 0.10;

  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = TEAL;
  ctx.lineWidth   = 2;
  ctx.setLineDash([8, 6]);

  // Head
  ctx.beginPath(); ctx.arc(cx, h * 0.18, 18, 0, Math.PI * 2); ctx.stroke();
  // Spine
  ctx.beginPath(); ctx.moveTo(cx, h * 0.18 + 18); ctx.lineTo(cx, hipY); ctx.stroke();
  // Shoulders
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx + shoulderW, shoulderY); ctx.stroke();
  // Hips
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.8, hipY); ctx.lineTo(cx + shoulderW * 0.8, hipY); ctx.stroke();
  // Arms relaxed
  ctx.beginPath(); ctx.moveTo(cx - shoulderW, shoulderY); ctx.lineTo(cx - shoulderW * 1.2, hipY - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + shoulderW, shoulderY); ctx.lineTo(cx + shoulderW * 1.2, hipY - 10); ctx.stroke();
  // Standing leg (left)
  ctx.beginPath(); ctx.moveTo(cx - shoulderW * 0.4, hipY); ctx.lineTo(cx - shoulderW * 0.4, h * 0.93); ctx.stroke();
  // Kicking leg (right — raised straight up)
  ctx.beginPath();
  ctx.moveTo(cx + shoulderW * 0.4, hipY);
  ctx.lineTo(cx + shoulderW * 0.4, hipY - h * 0.30);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

// Draw calibration instruction text on canvas — counter-mirrors for readability
export function drawCalibrationInstruction(ctx: CanvasRenderingContext2D, w: number, h: number, text: string): void {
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
