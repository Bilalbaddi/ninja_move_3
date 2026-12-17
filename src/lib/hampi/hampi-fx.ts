/**
 * hampi-fx.ts — everything the Boulders of Hampi canvas draws, for every
 * level. The canvas is mirrored by CSS (as the video is) and sized to the
 * camera frame, so a raw landmark at `x * w` lands on the player's real foot.
 * Text is drawn through a counter-mirror so it reads the right way round.
 *
 * The rocks themselves are painted once, in the scene below the canvas; here
 * are only the things that move: the call of the lit rock, the ring that
 * fills through the hold and turns gold, the shadow under the standing foot,
 * the dust of a landing, the sparks of a still one, and the splash of a slide.
 */
import { IDX, type Lm } from './hampi-geometry';
import { GOLD, GOLD_LIGHT, OCHRE_PALE, SPLASH, SUN, SUN_CORE, TERRACOTTA, hampiRgba } from './hampi-palette';
import type { SettleLevel } from './hampi-settle';

let displayFont = 'Georgia';

/** The display face for canvas text (set once by the fonts module). */
export function setHampiDisplayFont(family: string): void {
  displayFont = family;
}

// ---------------------------------------------------------------------------
// The rock's flat top, shared with the painted scene so the two always agree
// ---------------------------------------------------------------------------

/** The flat top of a rock, round its centre: half-width, half-depth (the floor seen from hip height), and its centre's drop below the floor line, all × LL. */
export const ROCK_TOP = { RX: 0.27, RY: 0.075, DROP: 0.3 } as const;

/**
 * What changes with the place a level is played in. The River Bank's flat
 * rocks are wide and nearly touch; out in the Boulder Field the rock tops are
 * narrower crowns with a gap of air between them (the same centres, so the
 * same distance), and a slide sends grit rattling down the gap instead of a
 * splash of river.
 */
export type HampiLookKey = 'riverbank' | 'boulderfield';

export const ROCK_LOOK: Readonly<Record<HampiLookKey, { topRX: number; slide: 'splash' | 'scree' }>> = Object.freeze({
  riverbank: { topRX: ROCK_TOP.RX, slide: 'splash' },
  boulderfield: { topRX: 0.16, slide: 'scree' },
});

export function rockTopOf(cx: number, floorY: number, LLpx: number, topRX: number = ROCK_TOP.RX): { cx: number; cy: number; rx: number; ry: number } {
  const ry = ROCK_TOP.RY * LLpx;
  return { cx, cy: floorY + ROCK_TOP.DROP * ry, rx: topRX * LLpx, ry };
}

// ---------------------------------------------------------------------------
// Calibration: a warm glow on the points the camera needs, and the countdown
// ---------------------------------------------------------------------------

const GLOW_POINTS = [
  IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_WRIST, IDX.R_WRIST,
  IDX.L_HIP, IDX.R_HIP, IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE,
] as const;

const GLOW_BONES: readonly (readonly [number, number])[] = [
  [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP], [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
  [IDX.L_HIP, IDX.L_KNEE], [IDX.L_KNEE, IDX.L_ANKLE], [IDX.R_HIP, IDX.R_KNEE], [IDX.R_KNEE, IDX.R_ANKLE],
];

export function drawHampiBodyGlow(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = hampiRgba(GOLD_LIGHT, 0.32);
  ctx.lineWidth = Math.max(2, h * 0.004);
  ctx.beginPath();
  for (const [a, b] of GLOW_BONES) {
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
  }
  ctx.stroke();
  const r = Math.max(4, h * 0.008);
  for (const i of GLOW_POINTS) {
    const x = lm[i].x * w;
    const y = lm[i].y * h;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, hampiRgba(SUN_CORE, 0.95));
    g.addColorStop(0.35, hampiRgba(SUN, 0.7));
    g.addColorStop(1, hampiRgba(SUN, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Text the right way round on the mirrored canvas, centred on `cx`. */
function mirroredText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number): void {
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(-1, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** The 3-2-1: a rising sun with the number in it, and the line beneath. */
export function drawHampiCountdown(
  ctx: CanvasRenderingContext2D, w: number, h: number, secLeft: number, line: string, cx: number, cy: number, now: number,
): void {
  ctx.save();
  const R = Math.min(w, h) * 0.15;
  const pulse = 1 + 0.03 * Math.sin(now / 160);
  // The rays.
  ctx.translate(cx, cy);
  ctx.rotate(now / 9000);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    const g = ctx.createLinearGradient(R * 0.9, 0, R * 2.1, 0);
    g.addColorStop(0, hampiRgba(SUN, 0.5));
    g.addColorStop(1, hampiRgba(SUN, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(R * 0.95, -R * 0.06);
    ctx.lineTo(R * (i % 2 ? 1.7 : 2.1), 0);
    ctx.lineTo(R * 0.95, R * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  // The disc.
  const disc = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R * pulse);
  disc.addColorStop(0, '#FFF7DC');
  disc.addColorStop(0.55, '#FFD474');
  disc.addColorStop(1, '#F29A3A');
  ctx.shadowColor = hampiRgba(SUN, 0.85);
  ctx.shadowBlur = R * 0.6;
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, R * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hampiRgba('#7A3B12', 0.35);
  ctx.lineWidth = Math.max(1.5, R * 0.025);
  ctx.beginPath();
  ctx.arc(cx, cy, R * pulse * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  // The number.
  ctx.fillStyle = '#5A2410';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(R * 1.15)}px ${displayFont}, Georgia, serif`;
  mirroredText(ctx, String(secLeft), cx, cy + R * 0.06);
  // The line.
  ctx.font = `600 ${Math.round(Math.max(16, R * 0.3))}px ${displayFont}, Georgia, serif`;
  ctx.fillStyle = '#FFF4DA';
  ctx.shadowColor = 'rgba(40, 16, 8, 0.75)';
  ctx.shadowBlur = 10;
  mirroredText(ctx, line, cx, cy + R * 1.65);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Moving effects
// ---------------------------------------------------------------------------

interface Particle { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; kind: 'dust' | 'spark' | 'drop' | 'grit' }
interface Ring { x: number; y: number; rx: number; ry: number; born: number; life: number; color: string }

export interface HampiFx {
  parts: Particle[];
  rings: Ring[];
}

export function createHampiFx(): HampiFx {
  return { parts: [], rings: [] };
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** The foot meets the rock: a low puff of granite dust either side. */
export function fxLand(fx: HampiFx, x: number, y: number, LLpx: number, t: number): void {
  for (let i = 0; i < 14; i++) {
    const dir = i % 2 ? 1 : -1;
    fx.parts.push({ x: x + dir * rnd(0, 0.05) * LLpx, y, vx: dir * rnd(0.15, 0.6) * LLpx, vy: -rnd(0.05, 0.3) * LLpx, r: rnd(0.012, 0.03) * LLpx, born: t, life: rnd(500, 900), kind: 'dust' });
  }
}

/** The rock turns gold: sparks rising off it and a ring of light spreading across its top. */
export function fxGold(fx: HampiFx, x: number, y: number, LLpx: number, t: number): void {
  for (let i = 0; i < 26; i++) {
    fx.parts.push({ x: x + rnd(-0.22, 0.22) * LLpx, y: y + rnd(-0.03, 0.03) * LLpx, vx: rnd(-0.08, 0.08) * LLpx, vy: -rnd(0.25, 0.75) * LLpx, r: rnd(0.006, 0.016) * LLpx, born: t + rnd(0, 250), life: rnd(900, 1600), kind: 'spark' });
  }
  fx.rings.push({ x, y, rx: 0.3 * LLpx, ry: 0.085 * LLpx, born: t, life: 900, color: GOLD_LIGHT });
}

/** A slide: the river splashes up against the rock. */
export function fxSplash(fx: HampiFx, x: number, y: number, LLpx: number, t: number): void {
  for (let i = 0; i < 22; i++) {
    const a = rnd(-Math.PI * 0.9, -Math.PI * 0.1);
    const s = rnd(0.5, 1.3) * LLpx;
    fx.parts.push({ x: x + rnd(-0.15, 0.15) * LLpx, y: y + 0.12 * LLpx, vx: Math.cos(a) * s * 0.6, vy: Math.sin(a) * s, r: rnd(0.008, 0.02) * LLpx, born: t, life: rnd(600, 1000), kind: 'drop' });
  }
  fx.rings.push({ x, y: y + 0.14 * LLpx, rx: 0.35 * LLpx, ry: 0.07 * LLpx, born: t, life: 1100, color: SPLASH });
}

/** A slide in the boulder field: grit and chips skitter off the rock's edge and rattle down the gap, in a puff of dust. */
export function fxScree(fx: HampiFx, x: number, y: number, LLpx: number, t: number): void {
  for (let i = 0; i < 18; i++) {
    const dir = i % 2 ? 1 : -1;
    fx.parts.push({ x: x + dir * rnd(0.12, 0.22) * LLpx, y: y + rnd(-0.01, 0.02) * LLpx, vx: dir * rnd(0.1, 0.45) * LLpx, vy: -rnd(0.05, 0.4) * LLpx, r: rnd(0.008, 0.02) * LLpx, born: t + rnd(0, 120), life: rnd(700, 1200), kind: 'grit' });
  }
  for (let i = 0; i < 10; i++) {
    const dir = i % 2 ? 1 : -1;
    fx.parts.push({ x: x + dir * rnd(0.05, 0.2) * LLpx, y, vx: dir * rnd(0.1, 0.4) * LLpx, vy: -rnd(0.02, 0.2) * LLpx, r: rnd(0.02, 0.04) * LLpx, born: t, life: rnd(700, 1100), kind: 'dust' });
  }
}

/** A leap leaves the rock: a breath of dust kicked off the take-off foot. */
export function fxTakeoff(fx: HampiFx, x: number, y: number, LLpx: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const dir = i % 2 ? 1 : -1;
    fx.parts.push({ x: x + dir * rnd(0, 0.04) * LLpx, y, vx: dir * rnd(0.08, 0.35) * LLpx, vy: -rnd(0.02, 0.18) * LLpx, r: rnd(0.01, 0.024) * LLpx, born: t, life: rnd(400, 700), kind: 'dust' });
  }
}

function drawEffects(ctx: CanvasRenderingContext2D, fx: HampiFx, t: number, LLpx: number): void {
  const g = 2.2 * LLpx; // px per second squared
  fx.parts = fx.parts.filter(p => t - p.born < p.life);
  for (const p of fx.parts) {
    const age = t - p.born;
    if (age < 0) continue;
    const k = age / p.life;
    const s = age / 1000;
    let x = p.x + p.vx * s;
    let y = p.y + p.vy * s;
    if (p.kind === 'drop' || p.kind === 'grit') y += 0.5 * g * s * s;
    if (p.kind === 'dust') {
      x = p.x + p.vx * s * (1 - k * 0.5);
      y = p.y + p.vy * s * (1 - k * 0.6);
    }
    const a = p.kind === 'spark' ? Math.sin(Math.PI * Math.min(1, k * 1.2)) : 1 - k;
    if (p.kind === 'spark') {
      const r = p.r * (1 + 2 * (1 - k));
      const grd = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
      grd.addColorStop(0, hampiRgba(SUN_CORE, a));
      grd.addColorStop(0.4, hampiRgba(GOLD_LIGHT, a * 0.7));
      grd.addColorStop(1, hampiRgba(GOLD, 0));
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'drop') {
      ctx.fillStyle = hampiRgba(SPLASH, 0.85 * a);
      ctx.beginPath();
      ctx.ellipse(x, y, p.r, p.r * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'grit') {
      // A chip of granite, tumbling: lit on one face.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age / 90 + p.vx);
      ctx.fillStyle = hampiRgba('#8C5A47', 0.95 * a);
      ctx.fillRect(-p.r, -p.r * 0.7, p.r * 2, p.r * 1.4);
      ctx.fillStyle = hampiRgba('#F2C8A0', 0.8 * a);
      ctx.fillRect(-p.r, -p.r * 0.7, p.r, p.r * 0.7);
      ctx.restore();
    } else {
      ctx.fillStyle = hampiRgba('#E9C9A6', 0.5 * a);
      ctx.beginPath();
      ctx.arc(x, y, p.r * (1 + k * 2.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  fx.rings = fx.rings.filter(r => t - r.born < r.life);
  for (const r of fx.rings) {
    const k = (t - r.born) / r.life;
    ctx.strokeStyle = hampiRgba(r.color, 0.8 * (1 - k));
    ctx.lineWidth = Math.max(1.5, LLpx * 0.012 * (1 - k * 0.6));
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.rx * (0.6 + k * 0.7), r.ry * (0.6 + k * 0.7), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// The play frame
// ---------------------------------------------------------------------------

export interface RockView {
  /** Canvas px. */
  cx: number;
}

export interface HampiPlayView {
  /** The two rocks' centres (canvas px) and the floor line; null before the first rock is placed. */
  rocks: { a: number; b: number; floorY: number } | null;
  LLpx: number;
  /** The rock glowing for the first stance, or the lit rock, and whether it is the first. */
  lit: 'A' | 'B' | null;
  litIsStart: boolean;
  /** The rock being held, 0..1 through the hold, still yet, how the body moves. */
  holdRock: 'A' | 'B' | null;
  hold: number | null;
  steady: boolean;
  sway: SettleLevel;
  /** The standing foot, canvas px (x at the ankle, y on the floor line), or null. */
  standFoot: { x: number; y: number } | null;
  /** The free foot right now, canvas px, and whether it is off the floor. */
  freeFoot: { x: number; y: number; up: boolean } | null;
  /** The full skeleton (development only). */
  body: readonly Lm[] | null;
  debugPose: boolean;
  held: boolean;
  /** Half the width of a rock's flat top, LL (the place's: `ROCK_LOOK`). */
  topRX: number;
}

function softShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(30, 14, 8, ${a})`);
  g.addColorStop(0.6, `rgba(30, 14, 8, ${a * 0.5})`);
  g.addColorStop(1, 'rgba(30, 14, 8, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The call of the lit rock: its top breathing with warm light, rings rising off it, a footprint where the foot goes. */
function drawCall(ctx: CanvasRenderingContext2D, top: { cx: number; cy: number; rx: number; ry: number }, t: number, start: boolean): void {
  const k = 0.5 + 0.5 * Math.sin(t / 260);
  ctx.save();
  // The top, glowing.
  const g = ctx.createRadialGradient(top.cx, top.cy, 0, top.cx, top.cy, top.rx);
  g.addColorStop(0, hampiRgba(SUN_CORE, 0.38 + 0.2 * k));
  g.addColorStop(0.6, hampiRgba(SUN, 0.22 + 0.12 * k));
  g.addColorStop(1, hampiRgba(SUN, 0));
  ctx.translate(top.cx, top.cy);
  ctx.scale(1, top.ry / top.rx);
  ctx.translate(-top.cx, -top.cy);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(top.cx, top.cy, top.rx * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Rings spreading out over it, one after another.
  for (let i = 0; i < 2; i++) {
    const p = ((t / 1400) + i * 0.5) % 1;
    ctx.strokeStyle = hampiRgba(GOLD_LIGHT, 0.75 * (1 - p));
    ctx.lineWidth = Math.max(1.5, top.rx * 0.03);
    ctx.beginPath();
    ctx.ellipse(top.cx, top.cy, top.rx * (0.35 + 0.75 * p), top.ry * (0.35 + 0.75 * p), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The edge, drawn crisply.
  ctx.strokeStyle = hampiRgba(SUN_CORE, 0.6 + 0.3 * k);
  ctx.lineWidth = Math.max(2, top.rx * 0.035);
  ctx.beginPath();
  ctx.ellipse(top.cx, top.cy, top.rx * 0.92, top.ry * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  // A footprint where the foot goes: a sole and five toes, glowing (the toes toward the camera: the player faces it).
  const fw = top.rx * 0.2;
  const fh = top.ry * 0.62;
  ctx.fillStyle = hampiRgba(start ? SUN_CORE : '#FFF6DE', 0.55 + 0.35 * k);
  ctx.beginPath();
  ctx.ellipse(top.cx, top.cy - fh * 0.12, fw, fh * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    ctx.beginPath();
    ctx.ellipse(top.cx + Math.sin(a) * fw * 0.95, top.cy + fh * 0.42 + Math.cos(a) * fh * 0.08, fw * 0.17, fh * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The ring round the standing foot that fills through the hold: gold when still, pale while swaying, terracotta in a wobble. */
function drawHoldRing(
  ctx: CanvasRenderingContext2D, top: { cx: number; cy: number; rx: number; ry: number }, x: number, frac: number, steady: boolean, sway: SettleLevel, t: number,
): void {
  const rx = top.rx * 0.78;
  const ry = top.ry * 0.95;
  const cx = x;
  const cy = top.cy;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, top.rx * 0.07);
  ctx.strokeStyle = 'rgba(40, 20, 12, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  const color = steady ? GOLD_LIGHT : sway === 'calm' ? SUN : sway === 'sway' ? OCHRE_PALE : TERRACOTTA;
  ctx.strokeStyle = color;
  ctx.shadowColor = hampiRgba(color, 0.9);
  ctx.shadowBlur = steady ? 16 + 6 * Math.sin(t / 120) : 8;
  ctx.beginPath();
  // From the front of the rock, round clockwise (as seen on screen; the canvas is mirrored).
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI / 2, Math.PI / 2 + Math.PI * 2 * Math.max(0.02, frac));
  ctx.stroke();
  ctx.restore();
}

export function drawHampiPlay(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: HampiFx, v: HampiPlayView): void {
  ctx.clearRect(0, 0, w, h);
  if (v.debugPose && v.body) drawDebugPose(ctx, v.body, w, h);
  const L = v.LLpx;
  if (v.rocks) {
    const at = (r: 'A' | 'B') => rockTopOf(r === 'A' ? v.rocks!.a : v.rocks!.b, v.rocks!.floorY, L, v.topRX);
    if (v.lit && !v.held) drawCall(ctx, at(v.lit), t, v.litIsStart);
    if (v.standFoot) softShadow(ctx, v.standFoot.x, at(v.holdRock ?? 'A').cy - L * 0.01, L * 0.12, L * 0.035, 0.5);
    if (v.freeFoot && v.freeFoot.up) softShadow(ctx, v.freeFoot.x, v.rocks.floorY + L * 0.03, L * 0.08, L * 0.02, 0.22);
    if (v.holdRock && v.hold !== null && v.standFoot) drawHoldRing(ctx, at(v.holdRock), v.standFoot.x, v.hold, v.steady, v.sway, t);
  }
  drawEffects(ctx, fx, t, L);
}

/** Development only: the full pose, thin. */
function drawDebugPose(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [a, b] of GLOW_BONES) {
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
  }
  ctx.moveTo(lm[IDX.L_SHOULDER].x * w, lm[IDX.L_SHOULDER].y * h);
  ctx.lineTo(lm[IDX.L_WRIST].x * w, lm[IDX.L_WRIST].y * h);
  ctx.moveTo(lm[IDX.R_SHOULDER].x * w, lm[IDX.R_SHOULDER].y * h);
  ctx.lineTo(lm[IDX.R_WRIST].x * w, lm[IDX.R_WRIST].y * h);
  ctx.stroke();
  ctx.restore();
}
