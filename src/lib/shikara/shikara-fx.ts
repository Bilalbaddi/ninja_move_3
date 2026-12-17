/**
 * shikara-fx.ts — everything Shikara on Dal Lake draws on the canvas, at the
 * player's own hands: the boatman's heart-shaped walnut paddle held between
 * the wrists (its blade dipping into the lake on a stroke), the sweeping
 * arrow a called stroke follows from the chest down past the hip, the glowing
 * place where the paddle meets the water, the ring that fills while the paddle
 * is held at the chest, ripples and drops when the blade bites, and sparkles
 * when a basket comes aboard.
 *
 * The canvas is the video's size and is mirrored by CSS like the video, so
 * everything is drawn at raw frame positions (`x * w`, `y * h`). Text is the
 * only thing that must be counter-mirrored (the countdown).
 */
import { IDX, clamp, hipMidX, hipMidY, sideSign, vis, type Lm, type Side } from './shikara-geometry';
import type { ShikaraDrawState } from './shikara-round';
import { RIG, rigPoint, type RigPoints } from './shikara-rig';
import { CARVED_GOLD, LOTUS_DEEP, LOTUS_PINK, STEADY_GOLD } from './shikara-palette';

let displayFont = 'Georgia, serif';

/** The layer hands the canvas its display face once the web font is known. */
export function setShikaraDisplayFont(family: string): void {
  if (family) displayFont = family;
}

/** A valid CSS colour, always. */
function rgba(r: number, g: number, b: number, a: number): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const al = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1));
  return `rgba(${ch(r)}, ${ch(g)}, ${ch(b)}, ${al.toFixed(3)})`;
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

interface Particle {
  kind: 'drop' | 'ring' | 'spark' | 'petal';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  born: number;
  life: number;
  /** Water line for drops (they stop and turn into rings there). */
  floor: number;
  color: string;
  spin: number;
}

export interface ShikaraFx {
  parts: Particle[];
  /** The paddle's drawn angle from straight down (radians, + toward raw +x), eased. */
  angle: number;
  /** The side the paddle last leaned to (it stays there between strokes). */
  side: Side;
  /** The blade last bit the water at this time. */
  biteAt: number;
  lastT: number;
}

export function createShikaraFx(): ShikaraFx {
  return { parts: [], angle: 0, side: 'right', biteAt: -1e9, lastT: -1 };
}

let seed = 11;
function rnd(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

const MAX_PARTS = 160;

function push(fx: ShikaraFx, p: Particle): void {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push(p);
}

/** The blade bites the water at (x, y): rings spreading, and drops thrown up off the blade. */
export function fxBite(fx: ShikaraFx, x: number, y: number, scale: number, t: number): void {
  fx.biteAt = t;
  for (let i = 0; i < 3; i++) {
    push(fx, { kind: 'ring', x, y, vx: 0, vy: 0, size: scale * (0.12 + i * 0.05), born: t + i * 120, life: 1100, floor: y, color: '#E8F6F4', spin: 0 });
  }
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.0;
    const v = scale * (1.4 + rnd() * 1.6);
    push(fx, {
      kind: 'drop', x: x + (rnd() - 0.5) * scale * 0.1, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: scale * (0.012 + rnd() * 0.014),
      born: t, life: 900, floor: y + scale * 0.02, color: '#DDF1EE', spin: 0,
    });
  }
}

/** A basket aboard: golden sparkles and a few marigold petals. */
export function fxBasket(fx: ShikaraFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const v = scale * (0.4 + rnd() * 0.8);
    push(fx, {
      kind: rnd() < 0.6 ? 'spark' : 'petal', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - scale * 0.5, size: scale * (0.02 + rnd() * 0.025),
      born: t, life: 1200, floor: y + scale, color: rnd() < 0.5 ? '#F7A41D' : '#FFD27A', spin: rnd() * 6,
    });
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, fx: ShikaraFx, t: number): void {
  const dt = fx.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, (t - fx.lastT) / 1000));
  fx.lastT = t;
  const keep: Particle[] = [];
  for (const p of fx.parts) {
    const age = t - p.born;
    if (age < 0) {
      keep.push(p);
      continue;
    }
    if (age > p.life) continue;
    const k = age / p.life;
    if (p.kind === 'drop') {
      p.vy += 9 * p.size * 60 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y >= p.floor && p.vy > 0) {
        p.kind = 'ring';
        p.born = t;
        p.life = 600;
        p.size *= 5;
        p.y = p.floor;
        keep.push(p);
        continue;
      }
      ctx.fillStyle = rgba(225, 245, 242, 0.9 * (1 - k));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      const r = p.size * (1 + k * 2.4);
      ctx.strokeStyle = rgba(232, 246, 244, 0.55 * (1 - k));
      ctx.lineWidth = Math.max(1, p.size * 0.12 * (1 - k * 0.6));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const s = p.size * (1 - k * 0.5);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin + k * 3);
      ctx.fillStyle = rgba(255, 226, 150, 1 - k);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? s * 0.32 : s;
        const a = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      p.vy += 0.8 * p.size * 60 * dt;
      p.vx *= 0.98;
      p.x += p.vx * dt + Math.sin(age / 180 + p.spin) * p.size * 0.6;
      p.y += p.vy * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin + age / 300);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    keep.push(p);
  }
  fx.parts = keep;
}

// ---------------------------------------------------------------------------
// The paddle
// ---------------------------------------------------------------------------

/** The heart-shaped Kashmiri paddle blade, pointing down +y from its neck at y = 0; `len` long, `wid` wide. */
function bladePath(ctx: CanvasRenderingContext2D, len: number, wid: number): void {
  const hw = wid / 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(hw * 0.25, len * 0.02, hw * 1.05, len * 0.08, hw * 1.0, len * 0.38);
  ctx.bezierCurveTo(hw * 0.95, len * 0.66, hw * 0.4, len * 0.86, 0, len);
  ctx.bezierCurveTo(-hw * 0.4, len * 0.86, -hw * 0.95, len * 0.66, -hw * 1.0, len * 0.38);
  ctx.bezierCurveTo(-hw * 1.05, len * 0.08, -hw * 0.25, len * 0.02, 0, 0);
  ctx.closePath();
}

/** A painted chinar leaf in the middle of the blade, as the boatmen paint theirs. */
function bladeMotif(ctx: CanvasRenderingContext2D, cy: number, s: number): void {
  ctx.save();
  ctx.translate(0, cy);
  ctx.fillStyle = 'rgba(214, 70, 60, 0.9)';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.62;
    const r = i === 2 ? s : s * 0.78;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r + s * 0.3);
    const a2 = a + 0.31;
    ctx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45 + s * 0.3);
  }
  ctx.lineTo(0, s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.85)';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.lineTo(0, -s * 0.55);
  ctx.stroke();
  ctx.restore();
}

/**
 * The paddle between the wrists. It leans toward the side the hands are on
 * (and stays leaning to the last side between strokes), more the further out
 * they go; under the waterline the blade turns green-dark and glassy.
 */
function drawPaddle(ctx: CanvasRenderingContext2D, fx: ShikaraFx, lm: readonly Lm[], rig: RigPoints, w: number, h: number, mu: number): void {
  const L = lm[IDX.L_WRIST];
  const R = lm[IDX.R_WRIST];
  if (vis(L) < 0.1 && vis(R) < 0.1) return;
  const gx = ((L.x + R.x) / 2) * w;
  const gy = ((L.y + R.y) / 2) * h;
  if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
  const TR = rig.trY * h;

  if (Math.abs(mu) > 0.14) fx.side = mu > 0 ? 'left' : 'right';
  const open = clamp(Math.abs(mu) / 0.75, 0, 1);
  const theta = (0.16 + 0.5 * open) * (sideSign(fx.side) * rig.frame.leftDir);
  fx.angle += (theta - fx.angle) * 0.35;
  const a = fx.angle;

  const shaftTop = -0.34 * TR;
  const neck = 0.74 * TR;
  const bladeLen = 0.46 * TR;
  const bladeW = 0.27 * TR;
  const shaftW = Math.max(3, 0.05 * TR);
  const waterY = rig.waterY * h;

  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-a);

  // A soft shadow under the paddle, so it sits on the picture.
  ctx.shadowColor = 'rgba(10, 6, 2, 0.45)';
  ctx.shadowBlur = TR * 0.05;
  ctx.shadowOffsetY = TR * 0.015;

  // The shaft: polished walnut, lit along one edge.
  const sg = ctx.createLinearGradient(-shaftW / 2, 0, shaftW / 2, 0);
  sg.addColorStop(0, '#3A2214');
  sg.addColorStop(0.35, '#9A6A40');
  sg.addColorStop(0.6, '#6E4528');
  sg.addColorStop(1, '#2A180E');
  ctx.fillStyle = sg;
  // A rounded rod drawn by hand: older Safari has no roundRect.
  const r0 = shaftW / 2;
  const y1 = neck + bladeLen * 0.1;
  ctx.beginPath();
  ctx.moveTo(-r0, shaftTop + r0);
  ctx.arc(0, shaftTop + r0, r0, Math.PI, 0);
  ctx.lineTo(r0, y1);
  ctx.lineTo(-r0, y1);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // The knob at the top.
  ctx.fillStyle = '#4A2C18';
  ctx.beginPath();
  ctx.ellipse(0, shaftTop, shaftW * 0.95, shaftW * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Brass bands either side of the grip.
  ctx.fillStyle = CARVED_GOLD;
  for (const y of [-0.16 * TR, 0.16 * TR, neck - 0.02 * TR]) ctx.fillRect(-shaftW * 0.62, y, shaftW * 1.24, Math.max(1.5, TR * 0.012));

  // The blade.
  ctx.save();
  ctx.translate(0, neck);
  const bg = ctx.createLinearGradient(-bladeW / 2, 0, bladeW / 2, bladeLen);
  bg.addColorStop(0, '#A87346');
  bg.addColorStop(0.5, '#7A4A28');
  bg.addColorStop(1, '#4A2A16');
  ctx.shadowColor = 'rgba(10, 6, 2, 0.4)';
  ctx.shadowBlur = TR * 0.04;
  ctx.fillStyle = bg;
  bladePath(ctx, bladeLen, bladeW);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // Painted rim and grain.
  ctx.strokeStyle = 'rgba(240, 194, 90, 0.85)';
  ctx.lineWidth = Math.max(1, TR * 0.008);
  ctx.save();
  ctx.scale(0.86, 0.9);
  ctx.translate(0, bladeLen * 0.04);
  bladePath(ctx, bladeLen, bladeW);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(40, 20, 8, 0.25)';
  ctx.lineWidth = Math.max(0.6, TR * 0.003);
  for (const dx of [-0.22, -0.08, 0.06, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(bladeW * dx, bladeLen * 0.08);
    ctx.quadraticCurveTo(bladeW * dx * 1.2, bladeLen * 0.5, bladeW * dx * 0.5, bladeLen * 0.9);
    ctx.stroke();
  }
  bladeMotif(ctx, bladeLen * 0.42, bladeW * 0.2);
  // Highlight on the lit side.
  ctx.globalCompositeOperation = 'lighter';
  const hl = ctx.createLinearGradient(-bladeW / 2, 0, bladeW / 2, 0);
  hl.addColorStop(0, 'rgba(255, 220, 170, 0.18)');
  hl.addColorStop(0.4, 'rgba(255, 220, 170, 0)');
  ctx.fillStyle = hl;
  bladePath(ctx, bladeLen, bladeW);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  ctx.restore();

  // Under the water: the blade's lower part goes glassy green-dark, with a bright line where it enters.
  const tipX = gx + Math.sin(a) * (neck + bladeLen);
  const tipY = gy + Math.cos(a) * (neck + bladeLen);
  const s = Math.cos(a) > 0.2 ? (waterY - gy) / Math.cos(a) : 0;
  const ex = gx + Math.sin(a) * s;
  const hullHalf = rig.beamDx * w * 0.95;
  const hullX = rig.hipX * w;
  if (tipY > waterY && Math.cos(a) > 0.2 && Math.abs(ex - hullX) > hullHalf) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterY, w, h - waterY);
    ctx.clip();
    ctx.translate(gx, gy);
    ctx.rotate(-a);
    ctx.translate(0, neck);
    ctx.fillStyle = 'rgba(18, 70, 76, 0.62)';
    bladePath(ctx, bladeLen, bladeW * 1.04);
    ctx.fill();
    ctx.fillStyle = 'rgba(18, 70, 76, 0.5)';
    ctx.fillRect(-shaftW, -neck, shaftW * 2, neck);
    ctx.restore();
    // The water's skin parting round the paddle.
    ctx.strokeStyle = 'rgba(236, 248, 244, 0.75)';
    ctx.lineWidth = Math.max(1.5, TR * 0.01);
    ctx.beginPath();
    ctx.ellipse(ex, waterY, bladeW * 0.7, bladeW * 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
    void tipX;
  }
}

// ---------------------------------------------------------------------------
// Guidance
// ---------------------------------------------------------------------------

/** The sweep a called stroke follows: from the chest, round and down past the hip on its side, with the water glowing where the paddle dips. */
function drawGuide(ctx: CanvasRenderingContext2D, rig: RigPoints, side: Side, hx: number, hy: number, w: number, h: number, t: number, armed: boolean): void {
  const k = sideSign(side);
  const P = (u: number, v: number) => {
    const p = rigPoint(rig, u, v, hx, hy);
    return { x: p.x * w, y: p.y * h };
  };
  const TR = rig.trY * h;
  const a = P(RIG.HOME_U + k * 0.12, RIG.HOME_V);
  const c = P(k * (RIG.DIP_U + 0.18), RIG.HOME_V + 0.06);
  const d = P(k * RIG.DIP_U, RIG.DIP_V);
  const pulse = 0.5 + 0.5 * Math.sin(t / 260);

  ctx.save();
  // The dip: a ring of glowing water beside the hip.
  const rr = TR * 0.2;
  const glow = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, rr * 1.9);
  glow.addColorStop(0, rgba(255, 226, 150, 0.42 + 0.18 * pulse));
  glow.addColorStop(0.55, rgba(255, 200, 110, 0.16));
  glow.addColorStop(1, rgba(255, 200, 110, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(d.x, d.y, rr * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(255, 236, 190, 0.85);
  ctx.lineWidth = Math.max(2, TR * 0.014);
  ctx.setLineDash([TR * 0.03, TR * 0.025]);
  ctx.lineDashOffset = -t / 40;
  ctx.beginPath();
  ctx.ellipse(d.x, d.y, rr * (1 + 0.08 * pulse), rr * 0.62 * (1 + 0.08 * pulse), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // The sweep, flowing from the chest to the water.
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 190, 90, 0.9)';
  ctx.shadowBlur = TR * 0.06;
  ctx.strokeStyle = rgba(255, 214, 122, armed ? 0.95 : 0.5);
  ctx.lineWidth = Math.max(3, TR * 0.028);
  ctx.setLineDash([TR * 0.06, TR * 0.05]);
  ctx.lineDashOffset = -t / 22;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(c.x, c.y, d.x, d.y - rr * 0.6);
  ctx.stroke();
  ctx.setLineDash([]);
  // The arrowhead.
  const ang = Math.atan2(d.y - rr * 0.6 - c.y, d.x - c.x);
  const hs = TR * 0.085;
  ctx.fillStyle = rgba(255, 226, 150, armed ? 1 : 0.55);
  ctx.beginPath();
  const tipX = d.x - Math.cos(ang) * rr * 0.1;
  const tipY = d.y - rr * 0.5;
  ctx.moveTo(tipX + Math.cos(ang) * hs * 0.4, tipY + Math.sin(ang) * hs * 0.4);
  ctx.lineTo(tipX + Math.cos(ang + 2.5) * hs, tipY + Math.sin(ang + 2.5) * hs);
  ctx.lineTo(tipX + Math.cos(ang - 2.5) * hs, tipY + Math.sin(ang - 2.5) * hs);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The ring at the chest that fills while the paddle is held there. */
function drawHomeRing(ctx: CanvasRenderingContext2D, rig: RigPoints, hx: number, hy: number, w: number, h: number, frac: number, t: number): void {
  const p = rigPoint(rig, RIG.HOME_U, RIG.HOME_V, hx, hy);
  const x = p.x * w;
  const y = p.y * h;
  const r = rig.trY * h * 0.2;
  ctx.save();
  ctx.strokeStyle = rgba(255, 246, 229, 0.45 + 0.15 * Math.sin(t / 300));
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.setLineDash([r * 0.18, r * 0.14]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (frac > 0) {
    ctx.strokeStyle = STEADY_GOLD;
    ctx.shadowColor = 'rgba(255, 200, 100, 0.9)';
    ctx.shadowBlur = r * 0.4;
    ctx.lineWidth = Math.max(3, r * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac));
    ctx.stroke();
  }
  ctx.restore();
}

/** The hands are down and a stroke is called: two chevrons up toward the chest. */
function drawBackChevrons(ctx: CanvasRenderingContext2D, rig: RigPoints, hx: number, hy: number, w: number, h: number, t: number): void {
  const p = rigPoint(rig, 0, 0.62, hx, hy);
  const x = p.x * w;
  const y = p.y * h;
  const s = rig.trY * h * 0.07;
  ctx.save();
  ctx.strokeStyle = rgba(255, 246, 229, 0.85);
  ctx.lineWidth = Math.max(2, s * 0.35);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const ph = ((t / 700 + i * 0.5) % 1);
    const yy = y - ph * s * 2.4;
    ctx.globalAlpha = Math.sin(ph * Math.PI);
    ctx.beginPath();
    ctx.moveTo(x - s, yy + s * 0.5);
    ctx.lineTo(x, yy - s * 0.4);
    ctx.lineTo(x + s, yy + s * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The frame
// ---------------------------------------------------------------------------

export interface ShikaraDrawInput {
  lm: readonly Lm[] | null;
  rig: RigPoints;
  ds: ShikaraDrawState;
  /** The wrists' sideways position (body frame), for the paddle's lean. */
  mu: number;
  debugPose: boolean;
}

export function drawShikaraFrame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: ShikaraFx, s: ShikaraDrawInput): void {
  const { lm, rig, ds } = s;
  const hx = lm ? hipMidX(lm) : rig.hipX;
  const hy = lm ? hipMidY(lm) : rig.hipY;

  if (ds.stage === 'ready' && ds.readyFrac !== null) drawHomeRing(ctx, rig, hx, hy, w, h, ds.readyFrac, t);
  if (ds.stage === 'stretch' && ds.side) {
    drawGuide(ctx, rig, ds.side, hx, hy, w, h, t, ds.armed);
    if (!ds.armed) drawBackChevrons(ctx, rig, hx, hy, w, h, t);
  }
  // The paddle is held through the stretches and the moment before them; at rest it is laid down.
  if (lm && (ds.stage === 'ready' || ds.stage === 'stretch')) drawPaddle(ctx, fx, lm, rig, w, h, s.mu);
  drawParticles(ctx, fx, t);
  if (lm && s.debugPose) drawDebugPose(ctx, lm, w, h);
}

/** Where the blade meets the water now (for the bite's ripples), raw px. */
export function bladeWaterPoint(fx: ShikaraFx, lm: readonly Lm[], rig: RigPoints, w: number, h: number): { x: number; y: number } {
  const L = lm[IDX.L_WRIST];
  const R = lm[IDX.R_WRIST];
  const gx = ((L.x + R.x) / 2) * w;
  const gy = ((L.y + R.y) / 2) * h;
  const waterY = rig.waterY * h;
  const c = Math.max(0.25, Math.cos(fx.angle));
  const sLen = Math.max(0, (waterY - gy) / c);
  return { x: gx + Math.sin(fx.angle) * sLen, y: waterY };
}

function drawDebugPose(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_ELBOW], [IDX.L_ELBOW, IDX.L_WRIST],
    [IDX.R_SHOULDER, IDX.R_ELBOW], [IDX.R_ELBOW, IDX.R_WRIST],
    [IDX.L_HIP, IDX.L_KNEE], [IDX.L_KNEE, IDX.L_ANKLE],
    [IDX.R_HIP, IDX.R_KNEE], [IDX.R_KNEE, IDX.R_ANKLE],
  ];
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 255, 200, 0.85)';
  ctx.lineWidth = 3;
  for (const [a, b] of pairs) {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Calibration: the body light and the countdown
// ---------------------------------------------------------------------------

/** A soft dawn-coloured outline of the body while the camera measures it, a warm glow at the hands. */
export function drawBodyLight(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_ELBOW], [IDX.L_ELBOW, IDX.L_WRIST],
    [IDX.R_SHOULDER, IDX.R_ELBOW], [IDX.R_ELBOW, IDX.R_WRIST],
    [IDX.L_HIP, IDX.L_KNEE], [IDX.L_KNEE, IDX.L_ANKLE],
    [IDX.R_HIP, IDX.R_KNEE], [IDX.R_KNEE, IDX.R_ANKLE],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(250, 190, 170, 0.85)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255, 228, 214, 0.72)';
  ctx.lineWidth = Math.max(3, h * 0.005);
  for (const [a, b] of pairs) {
    if (vis(lm[a]) < 0.4 || vis(lm[b]) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.shadowColor = 'rgba(255, 200, 120, 0.9)';
  ctx.fillStyle = 'rgba(255, 228, 176, 0.95)';
  for (const i of [IDX.L_WRIST, IDX.R_WRIST]) {
    if (vis(lm[i]) < 0.4) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, Math.max(4, h * 0.008), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A lotus in bloom, seen from the side: eight pink petals in two rows. */
export function drawLotus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, open: number): void {
  ctx.save();
  ctx.translate(x, y);
  const petal = (ang: number, len: number, wid: number, c0: string, c1: string) => {
    ctx.save();
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, c1);
    g.addColorStop(1, c0);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.7, -len * 0.8, 0, -len);
    ctx.bezierCurveTo(-wid * 0.7, -len * 0.8, -wid, -len * 0.3, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 40, 80, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.02);
    ctx.stroke();
    ctx.restore();
  };
  const spread = 0.35 + 0.65 * open;
  for (let i = -3; i <= 3; i += 2) petal(i * 0.36 * spread, r * 0.95, r * 0.36, LOTUS_PINK, LOTUS_DEEP);
  for (let i = -2; i <= 2; i += 2) petal(i * 0.3 * spread, r * 1.08, r * 0.34, '#FFD3E0', LOTUS_PINK);
  ctx.fillStyle = '#F7D36A';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.18, r * 0.2, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The 3-2-1, counter-mirrored so it reads correctly, with a lotus opening behind the numeral. */
export function drawShikaraCountdown(
  ctx: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, cx: number, cy: number, t: number,
  /** The width the player can see (an object-cover crop shows less than the frame), px. */
  visibleW: number = w,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 30, 0.45)';
  ctx.fillRect(0, 0, w, h);
  const r = h * 0.12;
  const beat = (t % 1000) / 1000;
  const scale = 1 + 0.12 * Math.max(0, 1 - beat * 3);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  halo.addColorStop(0, 'rgba(255, 190, 170, 0.35)');
  halo.addColorStop(1, 'rgba(255, 190, 170, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  drawLotus(ctx, cx, cy + r * 0.75, r * 1.05 * scale, Math.min(1, (4 - n) / 3 + beat / 3));
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Georgia's lining figures: the display serif's old-style 1 reads as an I.
  ctx.font = `700 ${Math.round(h * 0.11 * scale)}px Georgia, 'Times New Roman', serif`;
  ctx.lineWidth = Math.max(4, h * 0.008);
  ctx.strokeStyle = 'rgba(80, 20, 40, 0.85)';
  ctx.strokeText(String(n), 0, -r * 0.1);
  ctx.fillStyle = '#FFF8E6';
  ctx.fillText(String(n), 0, -r * 0.1);
  // The line, wrapped to the visible width (two lines at most), and shrunk if a word still will not fit.
  const maxW = Math.max(40, visibleW * 0.88);
  let size = Math.round(h * 0.03);
  ctx.font = `600 ${size}px ${displayFont}`;
  const words = line.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && ctx.measureText(next).width > maxW) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) lines.splice(1, lines.length - 1, lines.slice(1).join(' '));
  const widest = Math.max(...lines.map(l => ctx.measureText(l).width));
  if (widest > maxW) {
    size = Math.max(10, Math.floor(size * (maxW / widest)));
    ctx.font = `600 ${size}px ${displayFont}`;
  }
  ctx.fillStyle = '#F2F6FF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 8;
  lines.forEach((l, i) => ctx.fillText(l, 0, r * 1.75 + i * size * 1.2));
  ctx.restore();
}
