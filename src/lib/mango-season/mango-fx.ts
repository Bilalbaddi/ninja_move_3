/**
 * mango-fx.ts — everything Mango Season draws on the canvas, on the player's
 * own body: the ripe Alphonso hanging on its stem above them, the mango in
 * their hands (gold after a steady landing), the dust of a landing, the ring
 * of stillness at the feet, and the bamboo gauge beside them in the squat.
 *
 * The canvas is the video's size and is mirrored by CSS like the video, so
 * everything is drawn at raw frame positions (`x * w`, `y * h`). Text is the
 * only thing that must be counter-mirrored (the countdown).
 */
import { IDX, LEG_IDX, WRIST_MIN_VIS, ankleMidX, vis, type Lm } from './mango-geometry';
import { BASKET_DEPTH } from './mango-squat';
import {
  BAMBOO, BAMBOO_DARK, LEAF, LEAF_COPPER, LEAF_DEEP, LEAF_LIGHT, MANGO_BLUSH, MANGO_GOLD, MANGO_SAFFRON,
} from './mango-palette';

let displayFont = 'Georgia, serif';

/** The layer hands the canvas its display face once the web font is known. */
export function setMangoDisplayFont(family: string): void {
  if (family) displayFont = family;
}

// ---------------------------------------------------------------------------
// The mango itself
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

/** `#RRGGBB` to channels. */
export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Channels a..b by u (clamped). */
export function mixRgb(a: Rgb, b: Rgb, u: number): Rgb {
  const k = Math.max(0, Math.min(1, Number.isFinite(u) ? u : 0));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** A valid CSS colour, always. */
export function rgba(c: Rgb, alpha: number): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  return `rgba(${ch(c[0])}, ${ch(c[1])}, ${ch(c[2])}, ${a.toFixed(3)})`;
}

/**
 * One Alphonso, centred at (x, y), radius r: a plump, slightly kidney-shaped
 * fruit with a broad shoulder at the stem, a little beak low on one side, a
 * saffron body, a red-orange blush on the sun side and a green tinge at the
 * shoulder. `ripe` 0 is yellow-green, 1 fully ripe; `gold` 0..1 turns it to
 * the shining gold of a steady landing.
 */
export function drawMango(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tilt: number, ripe = 1, gold = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Soft shadow under the fruit.
  ctx.fillStyle = 'rgba(30, 18, 6, 0.28)';
  ctx.beginPath();
  ctx.ellipse(r * 0.12, r * 0.2, r * 0.95, r * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12);
    ctx.bezierCurveTo(r * 0.78, -r * 1.14, r * 1.02, -r * 0.42, r * 0.92, r * 0.22);
    ctx.bezierCurveTo(r * 0.84, r * 0.82, r * 0.38, r * 1.12, -r * 0.06, r * 1.08);
    // The beak, low on the left.
    ctx.bezierCurveTo(-r * 0.42, r * 1.06, -r * 0.62, r * 0.9, -r * 0.7, r * 0.62);
    ctx.bezierCurveTo(-r * 0.86, r * 0.62, -r * 0.98, r * 0.4, -r * 0.92, r * 0.1);
    ctx.bezierCurveTo(-r * 0.9, -r * 0.62, -r * 0.62, -r * 1.1, 0, -r * 1.12);
    ctx.closePath();
  };

  const baseMid = mixRgb(mixRgb(hexRgb('#B9C64A'), hexRgb(MANGO_SAFFRON), ripe), hexRgb(MANGO_GOLD), gold);
  const baseDeep = mixRgb(mixRgb(hexRgb('#7E9A2E'), hexRgb('#D9831C'), ripe), hexRgb('#E9A817'), gold);
  const blush = mixRgb(mixRgb(hexRgb('#C9A43A'), hexRgb(MANGO_BLUSH), ripe), hexRgb('#FFB233'), gold);

  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.25);
  g.addColorStop(0, rgba(mixRgb(hexRgb('#FFF3B0'), hexRgb('#FFFBE0'), gold), 1));
  g.addColorStop(0.35, rgba(baseMid, 1));
  g.addColorStop(1, rgba(baseDeep, 1));
  ctx.fillStyle = g;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  // The blush on the sun side.
  const bl = ctx.createRadialGradient(r * 0.66, -r * 0.12, 0, r * 0.66, -r * 0.12, r * 0.95);
  bl.addColorStop(0, rgba(blush, 0.85));
  bl.addColorStop(1, rgba(blush, 0));
  ctx.fillStyle = bl;
  ctx.fillRect(-r * 1.2, -r * 1.3, r * 2.4, r * 2.6);
  // The green tinge at the shoulder, fading as it ripens.
  const sh = ctx.createRadialGradient(0, -r * 1.1, 0, 0, -r * 1.1, r * 0.75);
  sh.addColorStop(0, `rgba(110, 140, 40, ${(0.55 * (1 - gold)).toFixed(3)})`);
  sh.addColorStop(1, 'rgba(110, 140, 40, 0)');
  ctx.fillStyle = sh;
  ctx.fillRect(-r * 1.2, -r * 1.3, r * 2.4, r * 2.6);
  // Lenticels: fine pale freckles.
  ctx.fillStyle = 'rgba(255, 246, 210, 0.35)';
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const rr = r * (0.25 + ((i * 37) % 10) / 16);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr * 0.8, Math.sin(a) * rr, Math.max(0.6, r * 0.022), 0, Math.PI * 2);
    ctx.fill();
  }
  // Rim light on the shadow side.
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.35)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  body();
  ctx.stroke();
  ctx.restore();

  // Gloss.
  ctx.fillStyle = `rgba(255, 255, 240, ${(0.55 + 0.25 * gold).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.5, r * 0.2, r * 0.32, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, -r * 0.82, r * 0.08, r * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // The stem stub.
  ctx.strokeStyle = '#5A4A22';
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.08);
  ctx.lineTo(r * 0.04, -r * 1.3);
  ctx.stroke();
  ctx.restore();
}

/** A mango leaf: long, pointed, glossy, with a pale midrib. Points along +x from (0,0). */
function drawLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const w = len * 0.2;
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, color);
  g.addColorStop(1, LEAF_DEEP);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -w, len * 0.7, -w * 0.9, len, 0);
  ctx.bezierCurveTo(len * 0.7, w * 0.8, len * 0.25, w * 0.95, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 240, 190, 0.35)';
  ctx.lineWidth = Math.max(0.8, len * 0.02);
  ctx.beginPath();
  ctx.moveTo(len * 0.04, 0);
  ctx.quadraticCurveTo(len * 0.5, -w * 0.12, len * 0.95, 0);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The hanging mango
// ---------------------------------------------------------------------------

/**
 * The target: a ripe mango on a long stem that comes down from the top of the
 * picture, with a spray of leaves where it joins the twig, a warm glow that
 * breathes, and a faint ring for the hands to reach into.
 */
export function drawHangingMango(
  ctx: CanvasRenderingContext2D, x: number, y: number, r: number, topY: number, t: number, glow: boolean,
): void {
  const sway = Math.sin(t / 900) * r * 0.12;
  const mx = x + sway;
  const stemTop = Math.min(y - r * 2.2, topY);
  ctx.save();

  if (glow) {
    const pulse = 0.5 + 0.5 * Math.sin(t / 380);
    const halo = ctx.createRadialGradient(mx, y, r * 0.6, mx, y, r * (2.6 + pulse * 0.5));
    halo.addColorStop(0, `rgba(255, 214, 110, ${(0.55 + pulse * 0.2).toFixed(3)})`);
    halo.addColorStop(0.45, `rgba(255, 180, 70, ${(0.18 + pulse * 0.1).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Light rays.
    ctx.save();
    ctx.translate(mx, y);
    ctx.rotate(t / 4000);
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      const lg = ctx.createLinearGradient(r * 1.1, 0, r * 2.6, 0);
      lg.addColorStop(0, `rgba(255, 235, 170, ${(0.28 + 0.12 * pulse).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(255, 235, 170, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(r * 1.1, -r * 0.08);
      ctx.lineTo(r * 2.6, -r * 0.22);
      ctx.lineTo(r * 2.6, r * 0.22);
      ctx.lineTo(r * 1.1, r * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // The reach ring.
    ctx.setLineDash([r * 0.22, r * 0.18]);
    ctx.lineDashOffset = -t / 60;
    ctx.strokeStyle = `rgba(255, 240, 200, ${(0.45 + pulse * 0.3).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath();
    ctx.arc(mx, y, r * 1.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The stem, from the twig above.
  ctx.strokeStyle = '#4C5A24';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.3, stemTop);
  ctx.bezierCurveTo(x - r * 0.1, stemTop + (y - stemTop) * 0.4, mx + r * 0.25, y - r * 1.9, mx + r * 0.04, y - r * 1.25);
  ctx.stroke();
  // The twig and its spray of leaves (new leaves come out copper).
  ctx.strokeStyle = '#5B3F26';
  ctx.lineWidth = Math.max(3, r * 0.2);
  ctx.beginPath();
  ctx.moveTo(x - r * 2.6, stemTop - r * 0.4);
  ctx.quadraticCurveTo(x - r * 0.6, stemTop - r * 0.1, x + r * 2.2, stemTop - r * 0.7);
  ctx.stroke();
  const L = r * 2.4;
  drawLeaf(ctx, x - r * 0.4, stemTop, L, 2.35, LEAF);
  drawLeaf(ctx, x - r * 0.2, stemTop, L * 1.1, 0.55, LEAF_LIGHT);
  drawLeaf(ctx, x - r * 0.3, stemTop, L * 0.95, 1.45, LEAF);
  drawLeaf(ctx, x + r * 0.9, stemTop - r * 0.4, L * 0.8, 0.2, LEAF_COPPER);
  drawLeaf(ctx, x - r * 1.6, stemTop - r * 0.2, L * 0.85, 2.85, LEAF_LIGHT);

  drawMango(ctx, mx, y, r, sway / r * 0.25, 1, 0);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Particles: leaves, sparkles, dust
// ---------------------------------------------------------------------------

interface Particle {
  kind: 'leaf' | 'spark' | 'dust' | 'petal';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  born: number;
  life: number;
  color: string;
}

export interface MangoFx {
  parts: Particle[];
  /** A soft gold flash on the held mango, from this time. */
  goldenAt: number;
  /** The landing hold ring popped (filled) at this time. */
  ringDoneAt: number;
  /** The gauge flashed gold at this time (basket reached). */
  gaugeFlashAt: number;
}

export function createMangoFx(): MangoFx {
  return { parts: [], goldenAt: -1e9, ringDoneAt: -1e9, gaugeFlashAt: -1e9 };
}

let seed = 1;
function rnd(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

/** The mango leaves the branch: leaves spin away and golden sparks fly. */
export function fxPluck(fx: MangoFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    fx.parts.push({
      kind: 'leaf', x, y: y - scale * 0.15, vx: Math.cos(a) * scale * (0.25 + rnd() * 0.5), vy: -scale * (0.1 + rnd() * 0.3),
      rot: rnd() * 6, vr: (rnd() - 0.5) * 6, size: scale * (0.12 + rnd() * 0.08), born: t, life: 1400 + rnd() * 600,
      color: rnd() < 0.25 ? LEAF_COPPER : rnd() < 0.5 ? LEAF_LIGHT : LEAF,
    });
  }
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = scale * (0.4 + rnd() * 0.9);
    fx.parts.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: 0,
      size: scale * (0.018 + rnd() * 0.02), born: t, life: 600 + rnd() * 400, color: rnd() < 0.5 ? MANGO_GOLD : '#FFF4C9',
    });
  }
}

/** Soft red-earth dust at the feet on landing. */
export function fxDust(fx: MangoFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    fx.parts.push({
      kind: 'dust', x: x + side * scale * rnd() * 0.25, y, vx: side * scale * (0.15 + rnd() * 0.35), vy: -scale * (0.05 + rnd() * 0.15),
      rot: 0, vr: 0, size: scale * (0.05 + rnd() * 0.06), born: t, life: 700 + rnd() * 500,
      color: rnd() < 0.5 ? 'rgba(196, 128, 86, 1)' : 'rgba(226, 184, 140, 1)',
    });
  }
}

/** The held mango turns golden: a ring of sparkles. */
export function fxGolden(fx: MangoFx, x: number, y: number, scale: number, t: number): void {
  fx.goldenAt = t;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const sp = scale * (0.35 + rnd() * 0.3);
    fx.parts.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: 0,
      size: scale * (0.02 + rnd() * 0.018), born: t, life: 800 + rnd() * 300, color: i % 3 === 0 ? '#FFFFFF' : MANGO_GOLD,
    });
  }
}

/** Marigold-coloured petals and leaves drifting down across the whole picture (the finale). */
export function fxShower(fx: MangoFx, w: number, h: number, t: number): void {
  for (let i = 0; i < 46; i++) {
    fx.parts.push({
      kind: rnd() < 0.6 ? 'petal' : 'leaf', x: rnd() * w, y: -rnd() * h * 0.3, vx: (rnd() - 0.5) * h * 0.04, vy: h * (0.08 + rnd() * 0.08),
      rot: rnd() * 6, vr: (rnd() - 0.5) * 3, size: h * (0.008 + rnd() * 0.008), born: t + rnd() * 1200, life: 4200,
      color: rnd() < 0.5 ? MANGO_SAFFRON : rnd() < 0.5 ? '#F7C948' : LEAF_LIGHT,
    });
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, fx: MangoFx, t: number): void {
  const keep: Particle[] = [];
  for (const p of fx.parts) {
    const age = t - p.born;
    if (age < 0) {
      keep.push(p);
      continue;
    }
    if (age > p.life) continue;
    keep.push(p);
    const s = age / 1000;
    const grav = p.kind === 'spark' ? 0.6 : p.kind === 'dust' ? -0.05 : 0.12;
    const x = p.x + p.vx * s;
    const y = p.y + p.vy * s + grav * (p.size * 40) * s * s;
    const u = age / p.life;
    const a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.translate(x, y);
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      const k = p.size;
      ctx.moveTo(0, -k * 2.4);
      ctx.lineTo(k * 0.5, -k * 0.5);
      ctx.lineTo(k * 2.4, 0);
      ctx.lineTo(k * 0.5, k * 0.5);
      ctx.lineTo(0, k * 2.4);
      ctx.lineTo(-k * 0.5, k * 0.5);
      ctx.lineTo(-k * 2.4, 0);
      ctx.lineTo(-k * 0.5, -k * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'dust') {
      const r = p.size * (1 + u * 1.6);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, p.color.replace(', 1)', ', 0.45)'));
      g.addColorStop(1, p.color.replace(', 1)', ', 0)'));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'petal') {
      ctx.rotate(p.rot + p.vr * s);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.restore();
      drawLeaf(ctx, x, y, p.size * 4, p.rot + p.vr * s, p.color);
      continue;
    }
    ctx.restore();
  }
  fx.parts = keep;
}

// ---------------------------------------------------------------------------
// At the feet and beside the body
// ---------------------------------------------------------------------------

/** Two soft pools of shade under the feet, so the player stands IN the orchard. */
function drawFootShade(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, LLpx: number, floorY: number | null): void {
  const y = floorY !== null ? floorY * h : ((lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2) * h;
  const x = ankleMidX(lm) * w;
  const g = ctx.createRadialGradient(x, y + LLpx * 0.06, 0, x, y + LLpx * 0.06, LLpx * 0.55);
  g.addColorStop(0, 'rgba(40, 20, 8, 0.32)');
  g.addColorStop(1, 'rgba(40, 20, 8, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + LLpx * 0.06, LLpx * 0.55, LLpx * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The ring of stillness: a gold ring round both feet that fills over the two-second hold. */
function drawHoldRing(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, frac: number, t: number): void {
  const rx = LLpx * 0.5;
  const ry = LLpx * 0.13;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
  ctx.lineWidth = Math.max(3, LLpx * 0.022);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (frac > 0) {
    ctx.shadowColor = 'rgba(255, 200, 80, 0.9)';
    ctx.shadowBlur = LLpx * 0.06;
    ctx.strokeStyle = MANGO_GOLD;
    ctx.lineWidth = Math.max(4, LLpx * 0.03);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Little leaves sprouting round the ring as it fills.
    const n = Math.floor(frac * 8);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * (i + 0.5)) / 8;
      drawLeaf(ctx, x + Math.cos(a) * rx, y + Math.sin(a) * ry, LLpx * 0.07, a - 0.6 + Math.sin(t / 500 + i) * 0.1, i % 2 ? LEAF_LIGHT : LEAF);
    }
  }
  ctx.restore();
}

/**
 * The bamboo gauge beside the body during the squat: from standing hip
 * height down past knee height, a woven-basket mark at the depth that drops
 * the mango in, and a little mango riding down with the hips.
 */
function drawSquatGauge(
  ctx: CanvasRenderingContext2D, x: number, hipY: number, kneeY: number, depth: number, LLpx: number, flash: number, inward: 1 | -1,
): void {
  const top = hipY - LLpx * 0.06;
  const span = kneeY - hipY;
  const bottom = kneeY + span * 0.12;
  const wPole = Math.max(6, LLpx * 0.045);
  ctx.save();
  // The pole.
  const pg = ctx.createLinearGradient(x - wPole, 0, x + wPole, 0);
  pg.addColorStop(0, BAMBOO_DARK);
  pg.addColorStop(0.5, BAMBOO);
  pg.addColorStop(1, BAMBOO_DARK);
  ctx.fillStyle = pg;
  const rr = wPole / 2;
  ctx.beginPath();
  ctx.moveTo(x - rr, top + rr);
  ctx.arc(x, top + rr, rr, Math.PI, 0);
  ctx.lineTo(x + rr, bottom - rr);
  ctx.arc(x, bottom - rr, rr, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  // Nodes.
  ctx.strokeStyle = 'rgba(80, 52, 20, 0.7)';
  ctx.lineWidth = Math.max(1.5, wPole * 0.18);
  for (let i = 1; i < 4; i++) {
    const ny = top + ((bottom - top) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x - wPole / 2, ny);
    ctx.lineTo(x + wPole / 2, ny);
    ctx.stroke();
  }
  // The basket mark.
  const by = hipY + span * BASKET_DEPTH;
  ctx.strokeStyle = flash > 0 ? MANGO_GOLD : 'rgba(255, 246, 225, 0.9)';
  ctx.lineWidth = Math.max(2.5, LLpx * 0.016);
  ctx.setLineDash([LLpx * 0.03, LLpx * 0.02]);
  ctx.beginPath();
  ctx.moveTo(x - LLpx * 0.12, by);
  ctx.lineTo(x + LLpx * 0.12, by);
  ctx.stroke();
  ctx.setLineDash([]);
  // A tiny woven basket on the mark, on the side toward the body.
  const bw = LLpx * 0.11;
  const bh = LLpx * 0.06;
  const bx = inward === 1 ? x + LLpx * 0.13 : x - LLpx * 0.13 - bw;
  ctx.fillStyle = BAMBOO;
  ctx.beginPath();
  ctx.moveTo(bx, by - bh * 0.2);
  ctx.lineTo(bx + bw, by - bh * 0.2);
  ctx.lineTo(bx + bw * 0.85, by + bh);
  ctx.lineTo(bx + bw * 0.15, by + bh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = BAMBOO_DARK;
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const yy = by - bh * 0.2 + (bh * 1.2 * i) / 4;
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.05, yy);
    ctx.lineTo(bx + bw * 0.95, yy);
    ctx.stroke();
  }
  // The rider: a small mango at the hips' depth.
  const d = Math.max(0, Math.min(1.15, depth));
  const ry = hipY + span * d;
  const reached = depth >= BASKET_DEPTH;
  if (reached || flash > 0) {
    const glow = ctx.createRadialGradient(x, ry, 0, x, ry, LLpx * 0.12);
    glow.addColorStop(0, 'rgba(255, 210, 90, 0.75)');
    glow.addColorStop(1, 'rgba(255, 210, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, ry, LLpx * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  drawMango(ctx, x, ry, LLpx * 0.04, 0.3, 1, reached ? 1 : 0);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The play frame
// ---------------------------------------------------------------------------

export interface MangoDrawInput {
  lm: readonly Lm[] | null;
  /** Leg length in canvas pixels. */
  LLpx: number;
  /** The hanging mango, raw coordinates (0..1), or null. */
  target: { x: number; y: number; r: number; glow: boolean } | null;
  held: 'none' | 'held' | 'golden';
  holdFrac: number | null;
  depth: number | null;
  /** Standing hip and knee mid-point heights (raw), for the gauge. */
  standHipY: number;
  standKneeY: number;
  /** Which raw-x direction is the player's left (the gauge stands on the player's left). */
  leftDir: 1 | -1;
  floorY: number | null;
  /** The visible frame's top, raw (the stem comes down from there). */
  topY: number;
  debugPose: boolean;
}

export function drawMangoFrame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: MangoFx, s: MangoDrawInput): void {
  const lm = s.lm;
  if (lm) drawFootShade(ctx, lm, w, h, s.LLpx, s.floorY);

  if (s.target) {
    drawHangingMango(ctx, s.target.x * w, s.target.y * h, s.target.r * h, s.topY * h, t, s.target.glow);
  }

  if (lm && s.holdFrac !== null) {
    const y = s.floorY !== null ? s.floorY * h : ((lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2) * h;
    drawHoldRing(ctx, ankleMidX(lm) * w, y + s.LLpx * 0.02, s.LLpx, s.holdFrac, t);
  }

  if (lm && s.depth !== null) {
    const hipX = ((lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2) * w;
    const gx = hipX + s.leftDir * s.LLpx * 0.62;
    drawSquatGauge(ctx, gx, s.standHipY * h, s.standKneeY * h, s.depth, s.LLpx, t - fx.gaugeFlashAt < 600 ? 1 : 0, (-s.leftDir) as 1 | -1);
  }

  // The mango in the hands: between the wrists when both are seen, else above the chest.
  if (lm && s.held !== 'none') {
    const pos = heldMangoPos(lm, w, h, s.LLpx);
    const gold = s.held === 'golden' ? 1 : 0;
    if (gold) {
      const since = t - fx.goldenAt;
      const pulse = 0.5 + 0.5 * Math.sin(t / 300);
      const halo = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, s.LLpx * (0.22 + (since < 600 ? 0.12 * (1 - since / 600) : 0)));
      halo.addColorStop(0, `rgba(255, 220, 110, ${(0.55 + 0.2 * pulse).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 220, 110, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, s.LLpx * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    drawMango(ctx, pos.x, pos.y, s.LLpx * 0.075, 0.25, 1, gold);
  }

  drawParticles(ctx, fx, t);
  if (lm && s.debugPose) drawDebugPose(ctx, lm, w, h);
}

/** Where the held mango sits, in canvas pixels. */
export function heldMangoPos(lm: readonly Lm[], w: number, h: number, LLpx: number): { x: number; y: number } {
  const l = lm[IDX.L_WRIST];
  const r = lm[IDX.R_WRIST];
  if (vis(l) >= WRIST_MIN_VIS && vis(r) >= WRIST_MIN_VIS) {
    return { x: ((l.x + r.x) / 2) * w, y: ((l.y + r.y) / 2) * h - LLpx * 0.05 };
  }
  const sx = ((lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2) * w;
  const sy = ((lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2) * h;
  return { x: sx, y: sy + LLpx * 0.18 };
}

function drawDebugPose(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_WRIST], [IDX.R_SHOULDER, IDX.R_WRIST],
    [LEG_IDX.left.hip, LEG_IDX.left.knee], [LEG_IDX.left.knee, LEG_IDX.left.ankle],
    [LEG_IDX.right.hip, LEG_IDX.right.knee], [LEG_IDX.right.knee, LEG_IDX.right.ankle],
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

/** A soft warm outline of the body while the camera measures it. */
export function drawBodyLight(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_WRIST], [IDX.R_SHOULDER, IDX.R_WRIST],
    [IDX.L_HIP, IDX.L_KNEE], [IDX.L_KNEE, IDX.L_ANKLE],
    [IDX.R_HIP, IDX.R_KNEE], [IDX.R_KNEE, IDX.R_ANKLE],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 190, 90, 0.8)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.7)';
  ctx.lineWidth = Math.max(3, h * 0.005);
  for (const [a, b] of pairs) {
    if (vis(lm[a]) < 0.4 || vis(lm[b]) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 236, 190, 0.95)';
  for (const i of [IDX.L_WRIST, IDX.R_WRIST, IDX.L_ANKLE, IDX.R_ANKLE]) {
    if (vis(lm[i]) < 0.4) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, Math.max(4, h * 0.007), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The 3-2-1, counter-mirrored so it reads correctly, with a mango behind the numeral. */
export function drawMangoCountdown(
  ctx: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, cx: number, cy: number, t: number,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(24, 14, 6, 0.42)';
  ctx.fillRect(0, 0, w, h);
  const r = h * 0.12;
  const beat = (t % 1000) / 1000;
  const scale = 1 + 0.12 * Math.max(0, 1 - beat * 3);
  drawMango(ctx, cx, cy, r * scale, 0.2, 1, 0.2);
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(h * 0.13 * scale)}px ${displayFont}`;
  ctx.lineWidth = Math.max(4, h * 0.008);
  ctx.strokeStyle = 'rgba(90, 40, 10, 0.85)';
  ctx.strokeText(String(n), 0, h * 0.008);
  ctx.fillStyle = '#FFF8E6';
  ctx.fillText(String(n), 0, h * 0.008);
  ctx.font = `600 ${Math.round(h * 0.03)}px ${displayFont}`;
  ctx.fillStyle = '#FFF1D2';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(line, 0, r * 1.7);
  ctx.restore();
}
