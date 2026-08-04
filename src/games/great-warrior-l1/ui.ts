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

export type OrbStyle = 'jelly' | 'wood' | 'metal';

interface OrbMaterial { c0: string; c1: string; rim: string; glow: string; ring: string; }

// Orb material palettes. c0 = lit face, c1 = shaded face, rim = rim-light,
// glow = "r,g,b" for the outer bloom, ring = tier-ring tint.
const ORB_MATERIAL: Record<'jelly' | 'wood' | 'metal', OrbMaterial> = {
  jelly: { c0: '#9BF3BE', c1: '#0A7040', rim: '#DBFFEC', glow: '74,222,128', ring: '#4ADE80' },
  wood:  { c0: '#E3B679', c1: '#4E2F0D', rim: '#F8E0B6', glow: '214,164,95',  ring: '#D9A45E' },
  metal: { c0: '#F6FAFF', c1: '#5F6C79', rim: '#FFFFFF', glow: '190,210,232', ring: '#D8E2EE' },
};

/** A cleared ball keeps its material identity but is lit hard and haloed green. */
function _bustedMaterial(mat: OrbMaterial): OrbMaterial {
  return { c0: '#FFFFFF', c1: mat.c0, rim: '#FFFFFF', glow: '134,239,172', ring: '#BBF7D0' };
}

/** Blend two #rrggbb colours — used for the mid stop of the body gradient. */
function _mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r  = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g  = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

// Draw a single orb in the vertical ladder.
// tier: 0 = lowest target, 3 = highest (and most valuable)
// busted: already cleared in this rep
// style: 'jelly' (Meythari) | 'wood' (Kolthari) | 'metal' (Angathari)
//
// DRAW-ONLY. Hit detection lives in activity.ts and never reads anything here —
// `radius` is used verbatim, nothing in this function may change it.
export function drawOrb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, busted: boolean, tier: number, style: OrbStyle = 'jelly'): void {
  const base = ORB_MATERIAL[style];
  const mat  = busted ? _bustedMaterial(base) : base;
  const t    = typeof performance !== 'undefined' ? performance.now() : 0;

  // Idle wobble — pronounced on jelly, barely there on wood, none on metal.
  const amp    = style === 'jelly' ? 0.055 : style === 'wood' ? 0.018 : 0;
  const wobble = amp === 0 ? 0 : Math.sin(t / 240 + x * 0.015 + y * 0.02) * (busted ? amp * 2.4 : amp);

  ctx.save();

  // 1 — Outer bloom. Higher tiers glow harder so the valuable balls read first.
  const glowAlpha = busted ? 0.62 : 0.14 + tier * 0.075;
  const glowR     = radius * (busted ? 2.7 : 1.95);
  const bloom     = ctx.createRadialGradient(x, y, radius * 0.55, x, y, glowR);
  bloom.addColorStop(0, `rgba(${mat.glow},${glowAlpha})`);
  bloom.addColorStop(0.6, `rgba(${mat.glow},${glowAlpha * 0.32})`);
  bloom.addColorStop(1, `rgba(${mat.glow},0)`);
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  // 2 — Volume-preserving squash/stretch about the ball centre.
  if (wobble !== 0) {
    ctx.translate(x, y);
    ctx.scale(1 + wobble, 1 - wobble);
    ctx.translate(-x, -y);
  }

  const lx = x - radius * 0.34;
  const ly = y - radius * 0.36;

  // 3 — Body. Key light from the upper left.
  const body = ctx.createRadialGradient(lx, ly, radius * 0.08, x, y, radius * 1.06);
  body.addColorStop(0, mat.c0);
  body.addColorStop(0.55, _mixHex(mat.c0, mat.c1, 0.55));
  body.addColorStop(1, mat.c1);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle   = body;
  ctx.globalAlpha = busted ? 1 : style === 'jelly' ? 0.72 + tier * 0.07 : 0.9 + tier * 0.025;
  ctx.fill();
  ctx.globalAlpha = 1;

  // 4 — Material pass, clipped to the sphere.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  if (style === 'wood') {
    // Grain rings + a knot, struck off centre so it reads as turned timber.
    ctx.strokeStyle = 'rgba(60,32,8,0.34)';
    ctx.lineWidth   = Math.max(1, radius * 0.055);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x - radius * 0.18, y + radius * 0.1, radius * (0.26 * i), radius * (0.34 * i), -0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60,32,8,0.30)';
    ctx.beginPath();
    ctx.ellipse(x + radius * 0.42, y - radius * 0.1, radius * 0.1, radius * 0.16, 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'metal') {
    // Brushed anisotropic band across the equator.
    const band = ctx.createLinearGradient(x, y - radius * 0.55, x, y + radius * 0.55);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.42, 'rgba(255,255,255,0.34)');
    band.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    band.addColorStop(0.58, 'rgba(255,255,255,0.30)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(x - radius, y - radius * 0.6, radius * 2, radius * 1.2);
    // Cold bounce light from below.
    const bounce = ctx.createRadialGradient(x + radius * 0.2, y + radius * 0.75, radius * 0.05, x, y, radius);
    bounce.addColorStop(0, 'rgba(190,214,236,0.42)');
    bounce.addColorStop(1, 'rgba(190,214,236,0)');
    ctx.fillStyle = bounce;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  } else {
    // Jelly — bright subsurface core so light appears to pass through.
    const core = ctx.createRadialGradient(lx, ly, radius * 0.02, lx, ly, radius * 0.85);
    core.addColorStop(0, 'rgba(255,255,255,0.5)');
    core.addColorStop(0.45, `rgba(${mat.glow},0.22)`);
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Terminator — deepen the lower right so the sphere turns away from the light.
  const term = ctx.createRadialGradient(lx, ly, radius * 0.35, x + radius * 0.35, y + radius * 0.4, radius * 1.5);
  term.addColorStop(0, 'rgba(0,0,0,0)');
  term.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = term;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();

  // 5 — Rim light down the shaded edge — this is what sells roundness.
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.95, Math.PI * 0.02, Math.PI * 0.56);
  ctx.strokeStyle = mat.rim;
  ctx.lineWidth   = Math.max(0.8, radius * 0.065);
  ctx.lineCap     = 'round';
  ctx.globalAlpha = busted ? 0.9 : 0.45;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap     = 'butt';

  // 6 — Specular highlight + a small secondary glint.
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(-0.6);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.3, radius * 0.19, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x + radius * 0.34, y + radius * 0.38, radius * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();

  // 7 — Tier ring. Thicker and brighter as the targets climb, so the player can
  //      see at a glance which ball is worth the most.
  ctx.beginPath();
  ctx.arc(x, y, radius + radius * 0.16, 0, Math.PI * 2);
  ctx.strokeStyle = busted ? mat.ring : (style === 'jelly' ? TIER_COLORS[tier] : mat.ring);
  ctx.lineWidth   = (busted ? 2.4 : 1) + tier * 0.5;
  ctx.globalAlpha = busted ? 0.95 : 0.34 + tier * 0.1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 8 — A cleared ball gets a second, wider ring so it is unmistakable.
  if (busted) {
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.42, 0, Math.PI * 2);
    ctx.strokeStyle = mat.rim;
    ctx.lineWidth   = 1.6;
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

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

// Kalari arena ground tint — subtle red-mud wash, drawn first, beneath everything.
// Camera feed must stay fully visible: this is a tint only, never an opaque background.
export function drawKalariTint(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(122,58,34,0.14)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Ayudhashala doors — the armour hall's teak leaves, sliding open at the back of the kalari.
// Drawn behind the skeleton. openFrac: 0 = fully shut (skip drawing entirely), 1 = fully open.
const DOOR_TOP_K    = 0.04;
const DOOR_BOTTOM_K = 0.62;
const DOOR_LEFT_K   = 0.28;
const DOOR_RIGHT_K  = 0.72;

export function drawArmouryDoors(ctx: CanvasRenderingContext2D, w: number, h: number, openFrac: number): void {
  const frac = Math.max(0, Math.min(1, openFrac));
  if (frac <= 0) return;

  const top    = h * DOOR_TOP_K;
  const bottom = h * DOOR_BOTTOM_K;
  const left   = w * DOOR_LEFT_K;
  const right  = w * DOOR_RIGHT_K;
  const cx     = (left + right) / 2;
  const leafW  = (right - left) / 2;
  const slide  = frac * leafW;

  ctx.save();
  ctx.globalAlpha = 0.55;

  // Warm interior glow — behind the leaves, strengthens as the doors open
  const midY = (top + bottom) / 2;
  const glow = ctx.createRadialGradient(cx, midY, 0, cx, midY, leafW * 1.4);
  glow.addColorStop(0, `rgba(255,196,110,${0.30 * frac})`);
  glow.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(left, top, right - left, bottom - top);

  _drawDoorLeaf(ctx, cx - slide, top, bottom, leafW, 'left');
  _drawDoorLeaf(ctx, cx + slide, top, bottom, leafW, 'right');

  ctx.restore();
}

// A single teak leaf: aged wood fill, three iron bands, ring handle near the inner edge.
// innerX is the edge closest to the centre gap; the leaf extends outward by leafW from there.
function _drawDoorLeaf(ctx: CanvasRenderingContext2D, innerX: number, top: number, bottom: number, leafW: number, side: 'left' | 'right'): void {
  const outerX = side === 'left' ? innerX - leafW : innerX + leafW;
  const x0 = Math.min(innerX, outerX);
  const x1 = Math.max(innerX, outerX);

  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, '#3A2415');
  grad.addColorStop(1, '#1E120A');
  ctx.fillStyle = grad;
  ctx.fillRect(x0, top, x1 - x0, bottom - top);

  // Iron bands
  ctx.strokeStyle = '#6E6A63';
  ctx.lineWidth   = Math.max(2, leafW * 0.06);
  for (const f of [0.22, 0.5, 0.78]) {
    const y = top + (bottom - top) * f;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }

  // Ring handle near the inner edge
  const hx = innerX + (side === 'left' ? -leafW * 0.12 : leafW * 0.12);
  const hy = top + (bottom - top) * 0.5;
  ctx.strokeStyle = '#8A8378';
  ctx.lineWidth   = Math.max(1.5, leafW * 0.03);
  ctx.beginPath();
  ctx.arc(hx, hy, leafW * 0.08, 0, Math.PI * 2);
  ctx.stroke();
}

// Ayudhashala gear drop — a titanium greave descending on a rope to its settle point.
// px,py: settle position in pixel space. descendFrac: 0 (just spawned, off top) → 1 (settled).
export function drawGearDrop(ctx: CanvasRenderingContext2D, px: number, py: number, radius: number, descendFrac: number): void {
  const frac = Math.max(0, Math.min(1, descendFrac));
  const curY = py * frac;   // rope pays out from the top edge (y=0) down to the settle height

  ctx.save();

  // Rope
  ctx.strokeStyle = 'rgba(200,200,200,0.6)';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(px, 0);
  ctx.lineTo(px, curY);
  ctx.stroke();

  // Glow behind the greave
  const glow = ctx.createRadialGradient(px, curY, radius * 0.2, px, curY, radius * 2.2);
  glow.addColorStop(0, 'rgba(201,214,221,0.5)');
  glow.addColorStop(1, 'rgba(201,214,221,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, curY, radius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Greave silhouette — a stylised titanium boot-guard: wide cuff over a tapered shin plate
  const bw = radius * 1.3;
  const bh = radius * 1.7;
  const grad = ctx.createLinearGradient(px - bw / 2, curY - bh / 2, px + bw / 2, curY + bh / 2);
  grad.addColorStop(0, '#E5EEF2');
  grad.addColorStop(0.5, '#9FB4BE');
  grad.addColorStop(1, '#5B6B73');
  ctx.fillStyle   = grad;
  ctx.strokeStyle = '#C9D6DD';
  ctx.lineWidth   = 1.5;

  ctx.beginPath();
  ctx.moveTo(px - bw / 2, curY - bh / 2);
  ctx.lineTo(px + bw / 2, curY - bh / 2);
  ctx.lineTo(px + bw / 3, curY + bh / 2);
  ctx.lineTo(px - bw / 3, curY + bh / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass rivets
  ctx.fillStyle = '#D8A34E';
  ctx.beginPath(); ctx.arc(px - bw / 3, curY - bh / 3, radius * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + bw / 3, curY - bh / 3, radius * 0.08, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// Ayudhashala banner — "THE AYUDHASHALA OPENS", counter-mirrors for readability like drawCalibrationInstruction.
export function drawAyudhashalaBanner(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.scale(-1, 1);
  ctx.translate(-w, 0);

  const text     = 'THE AYUDHASHALA OPENS';
  const fontSize = Math.max(20, Math.round(w * 0.032));
  ctx.font = `800 ${fontSize}px "Space Grotesk", sans-serif`;

  const padding  = Math.round(fontSize * 0.6);
  const measured = ctx.measureText(text);
  const boxW     = Math.min(measured.width + padding * 2, w * 0.94);
  const boxH     = fontSize + padding * 2;
  const boxX     = (w - boxW) / 2;
  const boxY     = h * 0.32 - boxH / 2;

  ctx.fillStyle   = 'rgba(0,0,0,0.7)';
  ctx.strokeStyle = 'rgba(216,163,78,0.85)';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  const r = Math.round(boxH * 0.3);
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
  ctx.stroke();

  ctx.fillStyle    = '#D8A34E';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur   = 8;
  ctx.fillText(text, w / 2, boxY + boxH / 2, boxW - padding * 2);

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
