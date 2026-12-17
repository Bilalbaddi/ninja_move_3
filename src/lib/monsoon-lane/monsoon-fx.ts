/**
 * monsoon-fx.ts — everything Monsoon Lane draws on the canvas, at the
 * player's own feet: the puddle with the rain dimpling it, the bamboo bar
 * resting on two stacks of bricks across it, the dry basalt steps either side,
 * a light at each ankle (gold once it is over the bar), the path a foot
 * should take, the ring of stillness, splashes and sparkles. At Level 2 (the
 * `flood` look) the lane is under floodwater: the steps are stepping stones,
 * the puddle is a pothole hidden in the flood, and the bar is a striped
 * municipal barrier on two traffic cones. At Level 3 (the `tide` look) the
 * sea is in the lane: an open manhole wells up under a bamboo pole lashed
 * across two blue drums, and during the wait on one leg the scooter's wave
 * surges out under the lifted foot while a ring fills round it.
 *
 * The canvas is the video's size and is mirrored by CSS like the video, so
 * everything is drawn at raw frame positions (`x * w`, `y * h`). A lane
 * position `u` (LL) sits at `centerX * w + u * LLpx * sign`. Text is the only
 * thing that must be counter-mirrored (the countdown).
 *
 * Floor pieces are drawn see-through, so the player's real feet always show.
 */
import { IDX, LANE, vis, type Lm, type Side } from './monsoon-geometry';
import type { MonsoonDrawState } from './monsoon-round';
import {
  BAMBOO, BAMBOO_DARK, BASALT, BASALT_LIGHT, BRICK, BRICK_DARK, CORAL, DRY_GOLD, JALEBI, JALEBI_SYRUP, PUDDLE_DEEP, PUDDLE_SHINE, SODIUM,
} from './monsoon-palette';

let displayFont = 'Georgia, serif';

/** The layer hands the canvas its display face once the web font is known. */
export function setMonsoonDisplayFont(family: string): void {
  if (family) displayFont = family;
}

/** A valid CSS colour, always. */
function rgba(r: number, g: number, b: number, a: number): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const al = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1));
  return `rgba(${ch(r)}, ${ch(g)}, ${ch(b)}, ${al.toFixed(3)})`;
}

/** Deterministic noise from an integer. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

interface Particle {
  kind: 'drop' | 'spark' | 'ring' | 'glint';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  born: number;
  life: number;
  /** Floor line for drops (they stop and turn into rings there). */
  floor: number;
  color: string;
}

export interface MonsoonFx {
  parts: Particle[];
  /** The bar was clipped at this time (it shakes). */
  clipAt: number;
  /** A foot rose over the bar at this time (the bar glows). */
  clearAt: number;
  /** The puddle was splashed at this time (its water sloshes). */
  splashAt: number;
  /** A dry crossing at this time (a warm wash at the feet). */
  dryAt: number;
  /** Level 3: the wave's drawn height (eased toward the wait's), and when it was last eased. */
  surge: number;
  surgeT: number;
}

export function createMonsoonFx(): MonsoonFx {
  return { parts: [], clipAt: -1e9, clearAt: -1e9, splashAt: -1e9, dryAt: -1e9, surge: 0, surgeT: -1 };
}

let seed = 7;
function rnd(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

/** A splash: water thrown up from (x, y), falling back to the floor as rings. */
export function fxSplash(fx: MonsoonFx, x: number, y: number, floorY: number, LLpx: number, t: number): void {
  fx.splashAt = t;
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
    const sp = LLpx * (0.7 + rnd() * 1.3);
    fx.parts.push({
      kind: 'drop', x: x + (rnd() - 0.5) * LLpx * 0.12, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      size: LLpx * (0.012 + rnd() * 0.016), born: t + rnd() * 60, life: 1100, floor: floorY + (rnd() - 0.3) * LLpx * 0.05,
      color: rnd() < 0.7 ? 'rgba(206, 228, 246, 1)' : 'rgba(255, 255, 255, 1)',
    });
  }
  for (let i = 0; i < 3; i++) {
    fx.parts.push({
      kind: 'ring', x: x + (rnd() - 0.5) * LLpx * 0.1, y: floorY, vx: 0, vy: 0, size: LLpx * (0.08 + i * 0.05),
      born: t + i * 120, life: 900, floor: floorY, color: 'rgba(206, 228, 246, 1)',
    });
  }
}

/** A foot rises over the bar: a little fountain of gold sparks off the foot. */
export function fxClear(fx: MonsoonFx, x: number, y: number, LLpx: number, t: number): void {
  fx.clearAt = t;
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = LLpx * (0.25 + rnd() * 0.45);
    fx.parts.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - LLpx * 0.2, size: LLpx * (0.012 + rnd() * 0.012),
      born: t, life: 650 + rnd() * 300, floor: Infinity, color: rnd() < 0.6 ? DRY_GOLD : '#FFF6DA',
    });
  }
}

/** Both feet down on the stone: a soft ripple ring. */
export function fxLand(fx: MonsoonFx, x: number, floorY: number, LLpx: number, t: number): void {
  fx.parts.push({ kind: 'ring', x, y: floorY, vx: 0, vy: 0, size: LLpx * 0.3, born: t, life: 800, floor: floorY, color: 'rgba(230, 240, 250, 1)' });
}

/** A dry crossing: warm sparks rising round the feet like lamplight caught in the rain. */
export function fxDry(fx: MonsoonFx, x: number, floorY: number, LLpx: number, t: number): void {
  fx.dryAt = t;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    fx.parts.push({
      kind: 'glint', x: x + Math.cos(a) * LLpx * 0.32, y: floorY + Math.sin(a) * LLpx * 0.07, vx: Math.cos(a) * LLpx * 0.06,
      vy: -LLpx * (0.35 + rnd() * 0.35), size: LLpx * (0.01 + rnd() * 0.012), born: t + rnd() * 200, life: 1300, floor: Infinity,
      color: i % 3 === 0 ? '#FFFFFF' : DRY_GOLD,
    });
  }
  fx.parts.push({ kind: 'ring', x, y: floorY, vx: 0, vy: 0, size: LLpx * 0.55, born: t, life: 1100, floor: floorY, color: 'rgba(255, 214, 140, 1)' });
}

/** Every live particle, and the dead ones cleared away (the march's drawing shares them). */
export function drawParticles(ctx: CanvasRenderingContext2D, fx: MonsoonFx, t: number): void {
  const keep: Particle[] = [];
  for (const p of fx.parts) {
    const age = t - p.born;
    if (age < 0) {
      keep.push(p);
      continue;
    }
    if (age > p.life) continue;
    const s = age / 1000;
    const u = age / p.life;
    if (p.kind === 'ring') {
      keep.push(p);
      const r = p.size * (0.3 + u * 1.1);
      ctx.save();
      ctx.strokeStyle = p.color.replace(', 1)', `, ${(0.7 * (1 - u)).toFixed(3)})`);
      ctx.lineWidth = Math.max(1.2, p.size * 0.06 * (1 - u));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const grav = p.kind === 'drop' ? 9 : p.kind === 'spark' ? 1.2 : -0.2;
    const x = p.x + p.vx * s;
    const y = p.y + p.vy * s + grav * p.size * 40 * s * s;
    const falling = p.vy + 2 * grav * p.size * 40 * s > 0;
    if (p.kind === 'drop' && falling && y >= p.floor && age > 120) {
      // Back in the water: a small ring where it fell.
      fx.parts.push({ kind: 'ring', x, y: p.floor, vx: 0, vy: 0, size: p.size * 5, born: t, life: 520, floor: p.floor, color: 'rgba(206, 228, 246, 1)' });
      continue;
    }
    keep.push(p);
    const a = u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.translate(x, y);
    if (p.kind === 'drop') {
      // A teardrop, pointing along its motion.
      const vy = p.vy + 2 * grav * p.size * 40 * s;
      ctx.rotate(Math.atan2(vy, p.vx) - Math.PI / 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, p.size * 2.4);
      ctx.bezierCurveTo(p.size, p.size * 0.6, p.size, -p.size, 0, -p.size);
      ctx.bezierCurveTo(-p.size, -p.size, -p.size, p.size * 0.6, 0, p.size * 2.4);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.shadowColor = 'rgba(255, 210, 120, 0.9)';
      ctx.shadowBlur = p.size * 3;
      const k = p.size;
      ctx.beginPath();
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
    }
    ctx.restore();
  }
  // Never let a runaway effect pile up.
  fx.parts = keep.length > 400 ? keep.slice(keep.length - 400) : keep;
}

// ---------------------------------------------------------------------------
// The floor: steps, the puddle, the bar
// ---------------------------------------------------------------------------

/** A worn, rain-darkened basalt paving slab, centred at (x, y), `wpx` wide. */
function drawStep(ctx: CanvasRenderingContext2D, x: number, y: number, wpx: number, LLpx: number, glow: number, t: number): void {
  const hw = wpx / 2;
  const ry = LLpx * 0.055;
  const thick = LLpx * 0.022;
  ctx.save();
  if (glow > 0) {
    const pulse = 0.6 + 0.4 * Math.sin(t / 420);
    const g = ctx.createRadialGradient(x, y, 0, x, y, hw * 1.25);
    g.addColorStop(0, rgba(255, 200, 110, 0.32 * glow * pulse));
    g.addColorStop(1, rgba(255, 200, 110, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, hw * 1.25, ry * 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The slab's front edge.
  ctx.fillStyle = 'rgba(28, 30, 34, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x - hw, y);
  ctx.lineTo(x - hw * 0.97, y + thick);
  ctx.quadraticCurveTo(x, y + ry + thick * 1.4, x + hw * 0.97, y + thick);
  ctx.lineTo(x + hw, y);
  ctx.closePath();
  ctx.fill();
  // The top, slick with rain.
  const top = ctx.createLinearGradient(x, y - ry, x, y + ry);
  top.addColorStop(0, 'rgba(120, 128, 138, 0.55)');
  top.addColorStop(0.5, `${BASALT}8C`);
  top.addColorStop(1, 'rgba(46, 50, 56, 0.6)');
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.ellipse(x, y, hw, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speckle and a lit rim on the far edge.
  ctx.fillStyle = `${BASALT_LIGHT}55`;
  for (let i = 0; i < 12; i++) {
    const a = hash(i * 3.1 + x * 0.001) * Math.PI * 2;
    const rr = Math.sqrt(hash(i * 7.7)) * 0.85;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * hw * rr, y + Math.sin(a) * ry * rr, Math.max(1, LLpx * 0.006), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = glow > 0 ? rgba(255, 214, 150, 0.55 + 0.3 * glow) : 'rgba(210, 222, 236, 0.35)';
  ctx.lineWidth = Math.max(1.5, LLpx * 0.008);
  ctx.beginPath();
  ctx.ellipse(x, y, hw, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();
}

/** The puddle's outline: an ellipse made irregular by a few slow harmonics. */
function puddlePath(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, n: number, t: number, slosh: number): void {
  const h = [hash(n), hash(n + 1), hash(n + 2), hash(n + 3), hash(n + 4), hash(n + 5)];
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const k = 1
      + 0.07 * Math.sin(2 * a + h[0] * 6.28)
      + 0.05 * Math.sin(3 * a + h[1] * 6.28)
      + 0.035 * Math.sin(5 * a + h[2] * 6.28)
      + slosh * 0.05 * Math.sin(4 * a + t / 90);
    const px = x + Math.cos(a) * rx * k * (0.94 + h[3] * 0.12);
    const py = y + Math.sin(a) * ry * k * (0.9 + h[4] * 0.2);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * A soft, breathing rim of light round the water while a crossing is called,
 * so the puddle reads clearly against any real floor from two metres away.
 */
function drawWaterGlow(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, t: number, alpha: number): void {
  const rx = LANE.PUDDLE_HALF * LLpx * 1.14;
  const ry = rx * 0.48;
  const pulse = 0.5 + 0.5 * Math.sin(t / 520);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(150, 210, 255, 0.95)';
  ctx.shadowBlur = LLpx * 0.06;
  ctx.strokeStyle = `rgba(190, 228, 255, ${(0.45 + 0.3 * pulse).toFixed(3)})`;
  ctx.lineWidth = Math.max(2.5, LLpx * 0.012);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The puddle at (x, y): wet ground, then the water, the rain dimpling it, the lamp in it. */
function drawPuddle(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, fill: number, n: number, t: number, fx: MonsoonFx): void {
  if (fill <= 0) return;
  const grow = 0.35 + 0.65 * fill;
  const rx = LANE.PUDDLE_HALF * LLpx * 1.08 * grow;
  const ry = rx * 0.46;
  const slosh = Math.max(0, 1 - (t - fx.splashAt) / 1200);
  ctx.save();
  ctx.globalAlpha = Math.min(1, fill * 1.4);

  // Damp ground round it.
  const wet = ctx.createRadialGradient(x, y, rx * 0.6, x, y, LANE.WET_HALF * LLpx * 1.15);
  wet.addColorStop(0, 'rgba(18, 24, 32, 0.4)');
  wet.addColorStop(1, 'rgba(18, 24, 32, 0)');
  ctx.fillStyle = wet;
  ctx.beginPath();
  ctx.ellipse(x, y, LANE.WET_HALF * LLpx * 1.15, ry * 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // The water: the sky at the far edge, deep blue in the middle, the near edge in shade.
  const water = ctx.createLinearGradient(x, y - ry, x, y + ry);
  water.addColorStop(0, 'rgba(176, 198, 216, 0.82)');
  water.addColorStop(0.35, 'rgba(90, 128, 158, 0.78)');
  water.addColorStop(0.75, `${PUDDLE_DEEP}D0`);
  water.addColorStop(1, 'rgba(20, 34, 48, 0.85)');
  ctx.fillStyle = water;
  puddlePath(ctx, x, y, rx, ry, n * 13, t, slosh);
  ctx.fill();

  ctx.save();
  puddlePath(ctx, x, y, rx, ry, n * 13, t, slosh);
  ctx.clip();
  // The street light, reflected.
  const lampX = x - rx * 0.35;
  const lamp = ctx.createRadialGradient(lampX, y - ry * 0.1, 0, lampX, y - ry * 0.1, rx * 0.7);
  lamp.addColorStop(0, rgba(255, 200, 110, 0.55));
  lamp.addColorStop(0.4, rgba(255, 170, 80, 0.2));
  lamp.addColorStop(1, rgba(255, 170, 80, 0));
  ctx.fillStyle = lamp;
  ctx.fillRect(x - rx * 1.2, y - ry * 1.4, rx * 2.4, ry * 2.8);
  // Long, wavering streaks of reflected light.
  ctx.strokeStyle = 'rgba(232, 242, 250, 0.42)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const yy = y - ry * 0.55 + i * ry * 0.26;
    const wob = Math.sin(t / 260 + i * 1.7) * rx * 0.05;
    ctx.lineWidth = Math.max(1, LLpx * (0.006 - i * 0.0008));
    ctx.beginPath();
    ctx.moveTo(x - rx * (0.55 - i * 0.06) + wob, yy);
    ctx.lineTo(x + rx * (0.15 + i * 0.1) + wob, yy);
    ctx.stroke();
  }
  // Raindrops dimpling the surface: rings that grow and fade.
  for (let i = 0; i < 7; i++) {
    const cycle = t / 1000 * 0.9 + i * 0.37;
    const ph = cycle - Math.floor(cycle);
    const id = Math.floor(cycle) * 7 + i;
    const px = x + (hash(id) - 0.5) * rx * 1.5;
    const py = y + (hash(id + 0.5) - 0.5) * ry * 1.3;
    const rr = LLpx * 0.05 * (0.2 + ph);
    ctx.strokeStyle = `rgba(226, 238, 248, ${(0.6 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, LLpx * 0.004);
    ctx.beginPath();
    ctx.ellipse(px, py, rr, rr * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // A bright lip on the far edge, a dark one on the near.
  ctx.lineWidth = Math.max(1.4, LLpx * 0.007);
  ctx.strokeStyle = `${PUDDLE_SHINE}99`;
  ctx.save();
  puddlePath(ctx, x, y, rx, ry, n * 13, t, slosh);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.12, rx * 0.98, ry * 0.98, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** One stack of bricks, its top at `topY`, standing on `floorY`. */
function drawBricks(ctx: CanvasRenderingContext2D, x: number, floorY: number, topY: number, LLpx: number): void {
  const bw = LLpx * 0.085;
  const total = Math.max(LLpx * 0.03, floorY - topY);
  const n = Math.max(2, Math.round(total / (LLpx * 0.034)));
  const bh = total / n;
  const depth = LLpx * 0.02;
  ctx.save();
  // Shadow on the ground.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, floorY, bw * 0.75, LLpx * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < n; i++) {
    const by = floorY - (i + 1) * bh;
    const off = (i % 2 === 0 ? -1 : 1) * bw * 0.04;
    const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
    g.addColorStop(0, BRICK_DARK);
    g.addColorStop(0.35, BRICK);
    g.addColorStop(1, BRICK_DARK);
    ctx.fillStyle = g;
    ctx.fillRect(x - bw / 2 + off, by, bw, bh - Math.max(1, bh * 0.08));
    // Mortar-dark line and a wet sheen on top.
    ctx.fillStyle = 'rgba(255, 200, 170, 0.22)';
    ctx.fillRect(x - bw / 2 + off, by, bw, Math.max(1, bh * 0.14));
  }
  // The top face of the stack, in perspective.
  ctx.fillStyle = 'rgba(200, 120, 90, 0.85)';
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, topY);
  ctx.lineTo(x - bw / 2 + depth * 0.6, topY - depth * 0.5);
  ctx.lineTo(x + bw / 2 + depth * 0.6, topY - depth * 0.5);
  ctx.lineTo(x + bw / 2, topY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The bamboo bar across the puddle at height `y`, from x0 to x1. */
function drawBar(
  ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, floorY: number, LLpx: number, t: number, fx: MonsoonFx, lit: boolean, alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  drawBricks(ctx, x0, floorY, y + LLpx * 0.012, LLpx);
  drawBricks(ctx, x1, floorY, y + LLpx * 0.012, LLpx);

  // A clipped bar shakes, and blushes coral for a moment.
  const since = t - fx.clipAt;
  const shake = since >= 0 && since < 700 ? Math.sin(since / 28) * (1 - since / 700) * LLpx * 0.025 : 0;
  const clipTint = since >= 0 && since < 900 ? 1 - since / 900 : 0;
  const glow = lit ? 1 : Math.max(0, 1 - (t - fx.clearAt) / 700);
  const r = Math.max(4, LLpx * 0.024);
  const ya = y + shake;
  const yb = y - shake;
  const len = Math.hypot(x1 - x0, yb - ya);
  const ang = Math.atan2(yb - ya, x1 - x0);

  ctx.save();
  ctx.translate(x0, ya);
  ctx.rotate(ang);
  if (glow > 0) {
    ctx.shadowColor = rgba(255, 210, 120, 0.95 * glow);
    ctx.shadowBlur = LLpx * 0.08 * glow;
  }
  // Drop shadow on the water below.
  const pole = ctx.createLinearGradient(0, -r, 0, r);
  pole.addColorStop(0, '#F3D49A');
  pole.addColorStop(0.35, BAMBOO);
  pole.addColorStop(1, BAMBOO_DARK);
  ctx.fillStyle = pole;
  ctx.beginPath();
  ctx.moveTo(-r * 0.6, -r);
  ctx.lineTo(len + r * 0.6, -r);
  ctx.arc(len + r * 0.6, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(-r * 0.6, r);
  ctx.arc(-r * 0.6, 0, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Nodes.
  ctx.strokeStyle = 'rgba(90, 60, 24, 0.75)';
  ctx.lineWidth = Math.max(1.2, r * 0.35);
  const step = LLpx * 0.09;
  for (let s = step * 0.6; s < len; s += step) {
    ctx.beginPath();
    ctx.moveTo(s, -r);
    ctx.lineTo(s, r);
    ctx.stroke();
  }
  // Rain beading on top.
  ctx.fillStyle = 'rgba(240, 248, 255, 0.7)';
  for (let i = 0; i < 6; i++) {
    const s = (hash(i + 40) * 0.9 + 0.05) * len;
    ctx.beginPath();
    ctx.arc(s, -r * 0.7, Math.max(0.8, r * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  // A gold line along the top when a foot is over it; coral after a clip.
  if (glow > 0) {
    ctx.strokeStyle = rgba(255, 226, 150, 0.9 * glow);
    ctx.lineWidth = Math.max(1.5, r * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(len, -r * 0.85);
    ctx.stroke();
  }
  if (clipTint > 0) {
    ctx.fillStyle = `${CORAL}${Math.round(clipTint * 140).toString(16).padStart(2, '0')}`;
    ctx.fillRect(0, -r, len, r * 2);
  }
  ctx.restore();

  // Twine lashing at each end.
  ctx.strokeStyle = 'rgba(214, 190, 140, 0.9)';
  ctx.lineWidth = Math.max(1, LLpx * 0.005);
  for (const [xx, yy] of [[x0, ya], [x1, yb]] as const) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(xx - r * 1.2 + k * r * 0.5, yy - r * 1.2);
      ctx.lineTo(xx + r * 1.2 + k * r * 0.5, yy + r * 1.2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The Flooded Lane (Level 2): floodwater, a hidden pothole, a barrier
// ---------------------------------------------------------------------------

/**
 * The floodwater over the whole lane: a broad, see-through sheet round the
 * player's feet, the rain dimpling it and the street lights lying on it in
 * long, wavering streaks. Light enough that the real feet always show.
 */
function drawFloodSheet(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, t: number): void {
  const rx = LLpx * 1.15;
  const ry = LLpx * 0.13;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
  g.addColorStop(0, 'rgba(40, 64, 78, 0.34)');
  g.addColorStop(0.6, 'rgba(34, 56, 70, 0.26)');
  g.addColorStop(1, 'rgba(34, 56, 70, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.15, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // The street lights lying on the water: amber streaks that waver.
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const xx = x + side * rx * (0.42 + hash(i + 3) * 0.4);
    const yy = y - ry * 0.35 + hash(i + 9) * ry * 0.9;
    const len = rx * (0.06 + hash(i + 17) * 0.1);
    const wob = Math.sin(t / 330 + i * 1.9) * len * 0.25;
    const a = 0.16 + 0.12 * (0.5 + 0.5 * Math.sin(t / 510 + i));
    ctx.strokeStyle = i % 3 === 0 ? rgba(226, 238, 248, a) : rgba(255, 196, 110, a + 0.06);
    ctx.lineWidth = Math.max(1, LLpx * 0.007);
    ctx.beginPath();
    ctx.moveTo(xx - len / 2 + wob, yy);
    ctx.lineTo(xx + len / 2 + wob, yy);
    ctx.stroke();
  }
  // Rain on the flood: rings that grow and fade.
  for (let i = 0; i < 10; i++) {
    const cycle = (t / 1000) * 0.8 + i * 0.29;
    const ph = cycle - Math.floor(cycle);
    const id = Math.floor(cycle) * 10 + i + 500;
    const px = x + (hash(id) - 0.5) * rx * 1.7;
    const py = y + (hash(id + 0.5) - 0.5) * ry * 1.2;
    const rr = LLpx * 0.045 * (0.2 + ph);
    ctx.strokeStyle = `rgba(214, 230, 244, ${(0.42 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, LLpx * 0.0035);
    ctx.beginPath();
    ctx.ellipse(px, py, rr, rr * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Water lapping round a stepping stone in the flood: slow rings spreading from its edge. */
function drawLapping(ctx: CanvasRenderingContext2D, x: number, y: number, wpx: number, LLpx: number, t: number, phase: number): void {
  const hw = wpx / 2;
  const ry = LLpx * 0.055;
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const ph = ((t / 2400) + i * 0.5 + phase) % 1;
    const k = 1.02 + ph * 0.32;
    ctx.strokeStyle = `rgba(206, 226, 242, ${(0.4 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, LLpx * 0.005 * (1 - ph * 0.6));
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.2, hw * k, ry * k * 1.25, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The pothole hidden under the flood at (x, y): dark water turning slowly round into it. */
function drawPothole(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, fill: number, n: number, t: number, fx: MonsoonFx): void {
  if (fill <= 0) return;
  const grow = 0.35 + 0.65 * fill;
  const rx = LANE.PUDDLE_HALF * LLpx * 1.18 * grow;
  const ry = rx * 0.46;
  const slosh = Math.max(0, 1 - (t - fx.splashAt) / 1200);
  ctx.save();
  ctx.globalAlpha = Math.min(1, fill * 1.4);

  // Churned water round the hole.
  const churn = ctx.createRadialGradient(x, y, rx * 0.5, x, y, rx * 1.9);
  churn.addColorStop(0, 'rgba(70, 86, 80, 0.38)');
  churn.addColorStop(1, 'rgba(70, 86, 80, 0)');
  ctx.fillStyle = churn;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.9, ry * 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // The hole: murky, darkest at its heart.
  const deep = ctx.createRadialGradient(x, y + ry * 0.1, 0, x, y, rx);
  deep.addColorStop(0, 'rgba(6, 12, 16, 0.92)');
  deep.addColorStop(0.45, 'rgba(22, 36, 40, 0.86)');
  deep.addColorStop(0.85, 'rgba(58, 78, 76, 0.8)');
  deep.addColorStop(1, 'rgba(96, 116, 110, 0.72)');
  ctx.fillStyle = deep;
  puddlePath(ctx, x, y, rx, ry, n * 17 + 3, t, slosh);
  ctx.fill();

  ctx.save();
  puddlePath(ctx, x, y, rx, ry, n * 17 + 3, t, slosh);
  ctx.clip();
  // The water turning round into the hole: arcs of foam, wheeling slowly.
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const r = rx * (0.92 - k * 0.2);
    const a0 = t / (1500 - k * 180) + k * 1.7;
    ctx.strokeStyle = `rgba(214, 230, 236, ${(0.34 - k * 0.05).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, LLpx * (0.007 - k * 0.0012));
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.34, 0, a0, a0 + 2.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.96, r * 0.33, 0, a0 + Math.PI, a0 + Math.PI + 1.4);
    ctx.stroke();
  }
  // The barrier's hazard lamp, blinking on the water.
  const blink = 0.5 + 0.5 * Math.sin(t / 260);
  const glow = ctx.createRadialGradient(x - rx * 0.45, y - ry * 0.2, 0, x - rx * 0.45, y - ry * 0.2, rx * 0.8);
  glow.addColorStop(0, rgba(255, 170, 60, 0.42 * blink));
  glow.addColorStop(1, rgba(255, 170, 60, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - rx * 1.4, y - ry * 1.6, rx * 2.8, ry * 3.2);
  // The barrier's red and white, broken up on the ripples.
  for (let i = 0; i < 6; i++) {
    const yy = y - ry * 0.6 + i * ry * 0.22;
    const wob = Math.sin(t / 240 + i * 1.3) * rx * 0.06;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(232, 72, 60, 0.32)' : 'rgba(240, 240, 236, 0.3)';
    ctx.lineWidth = Math.max(1, LLpx * 0.006);
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.62 + wob, yy);
    ctx.lineTo(x + rx * 0.5 + wob, yy);
    ctx.stroke();
  }
  // Bubbles welling up from the hole and bursting.
  for (let i = 0; i < 5; i++) {
    const cycle = t / 1000 * 0.7 + i * 0.41;
    const ph = cycle - Math.floor(cycle);
    const id = Math.floor(cycle) * 5 + i + 900;
    const px = x + (hash(id) - 0.5) * rx * 0.7;
    const py = y + (hash(id + 0.3) - 0.5) * ry * 0.6;
    const br = LLpx * 0.008 * (0.6 + ph);
    ctx.strokeStyle = `rgba(226, 238, 244, ${(0.7 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, LLpx * 0.0025);
    ctx.beginPath();
    ctx.arc(px, py, br, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // A marigold and a mango leaf, carried round and round the hole.
  const orbit = (t / 2600) % (Math.PI * 2);
  const fx0 = x + Math.cos(orbit) * rx * 0.62;
  const fy0 = y + Math.sin(orbit) * ry * 0.62;
  ctx.fillStyle = '#F7A41D';
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2 + t / 1800;
    ctx.beginPath();
    ctx.ellipse(fx0 + Math.cos(a) * LLpx * 0.009, fy0 + Math.sin(a) * LLpx * 0.0045, LLpx * 0.008, LLpx * 0.005, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FFD25A';
  ctx.beginPath();
  ctx.arc(fx0, fy0, LLpx * 0.005, 0, Math.PI * 2);
  ctx.fill();
  const lx = x + Math.cos(orbit + 2.6) * rx * 0.74;
  const ly = y + Math.sin(orbit + 2.6) * ry * 0.74;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(orbit * 1.3);
  ctx.fillStyle = 'rgba(62, 125, 58, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-LLpx * 0.022, 0);
  ctx.quadraticCurveTo(0, -LLpx * 0.009, LLpx * 0.022, 0);
  ctx.quadraticCurveTo(0, LLpx * 0.009, -LLpx * 0.022, 0);
  ctx.fill();
  ctx.restore();

  // A lip of foam where the flood tips over the hole's edge.
  ctx.save();
  puddlePath(ctx, x, y, rx, ry, n * 17 + 3, t, slosh);
  ctx.setLineDash([LLpx * 0.012, LLpx * 0.018]);
  ctx.lineDashOffset = -t / 40;
  ctx.strokeStyle = 'rgba(226, 236, 240, 0.55)';
  ctx.lineWidth = Math.max(1.2, LLpx * 0.006);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.restore();
}

/** An orange traffic cone with two reflective bands, standing in the flood, its tip at `topY`. */
function drawCone(ctx: CanvasRenderingContext2D, x: number, floorY: number, topY: number, LLpx: number, t: number, phase: number): void {
  const baseW = LLpx * 0.13;
  const baseH = LLpx * 0.022;
  const botW = LLpx * 0.1;
  const topW = LLpx * 0.03;
  const yb = floorY - baseH;
  const h = Math.max(LLpx * 0.05, yb - topY);
  const wAt = (f: number) => botW + (topW - botW) * f;
  ctx.save();
  // Its reflection in the floodwater, broken by the ripples.
  for (let i = 0; i < 4; i++) {
    const yy = floorY + LLpx * (0.012 + i * 0.012);
    const wob = Math.sin(t / 300 + i * 1.6 + phase) * LLpx * 0.008;
    ctx.fillStyle = `rgba(242, 106, 27, ${(0.22 - i * 0.045).toFixed(3)})`;
    ctx.fillRect(x - botW * (0.45 - i * 0.06) + wob, yy, botW * (0.9 - i * 0.12), Math.max(1, LLpx * 0.006));
  }
  // The square rubber base.
  ctx.fillStyle = '#1C1F24';
  ctx.beginPath();
  ctx.moveTo(x - baseW / 2, floorY);
  ctx.lineTo(x - baseW * 0.44, yb);
  ctx.lineTo(x + baseW * 0.44, yb);
  ctx.lineTo(x + baseW / 2, floorY);
  ctx.closePath();
  ctx.fill();
  // The body.
  const body = ctx.createLinearGradient(x - botW / 2, 0, x + botW / 2, 0);
  body.addColorStop(0, '#B33F0C');
  body.addColorStop(0.32, '#FF7A26');
  body.addColorStop(0.5, '#FF9548');
  body.addColorStop(1, '#A6380A');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - botW / 2, yb);
  ctx.lineTo(x - topW / 2, topY);
  ctx.lineTo(x + topW / 2, topY);
  ctx.lineTo(x + botW / 2, yb);
  ctx.closePath();
  ctx.fill();
  // Two bands of reflective white, catching the street light.
  for (const [f0, f1] of [[0.24, 0.38], [0.56, 0.68]] as const) {
    const y0 = yb - h * f0;
    const y1 = yb - h * f1;
    const band = ctx.createLinearGradient(x - wAt(f0) / 2, 0, x + wAt(f0) / 2, 0);
    band.addColorStop(0, '#9FA6AD');
    band.addColorStop(0.4, '#F4F6F8');
    band.addColorStop(0.55, '#FFFFFF');
    band.addColorStop(1, '#8E959C');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(x - wAt(f0) / 2, y0);
    ctx.lineTo(x - wAt(f1) / 2, y1);
    ctx.lineTo(x + wAt(f1) / 2, y1);
    ctx.lineTo(x + wAt(f0) / 2, y0);
    ctx.closePath();
    ctx.fill();
  }
  // Wet: a bright edge down one side, rain beads.
  ctx.strokeStyle = 'rgba(255, 220, 190, 0.6)';
  ctx.lineWidth = Math.max(1, LLpx * 0.004);
  ctx.beginPath();
  ctx.moveTo(x - botW * 0.18, yb - LLpx * 0.006);
  ctx.lineTo(x - topW * 0.1, topY + LLpx * 0.01);
  ctx.stroke();
  // The water line lapping round the base.
  const ph = ((t / 1800) + phase) % 1;
  ctx.strokeStyle = `rgba(214, 232, 246, ${(0.5 * (1 - ph)).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, LLpx * 0.004);
  ctx.beginPath();
  ctx.ellipse(x, floorY, baseW * (0.55 + ph * 0.4), LLpx * (0.012 + ph * 0.01), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * The municipal barrier across the pothole at height `y`: a red-and-white
 * striped pole resting on two traffic cones, a small warning sign hanging from
 * it, an amber hazard lamp blinking on each cone. It glows gold while a foot
 * is over it, and shakes and blushes coral when a foot clips it.
 */
function drawBarricade(
  ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, floorY: number, LLpx: number, t: number, fx: MonsoonFx, lit: boolean, alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = Math.max(3, LLpx * 0.02);
  drawCone(ctx, x0, floorY, y + r * 0.9, LLpx, t, 0);
  drawCone(ctx, x1, floorY, y + r * 0.9, LLpx, t, 0.5);

  const since = t - fx.clipAt;
  const shake = since >= 0 && since < 700 ? Math.sin(since / 28) * (1 - since / 700) * LLpx * 0.025 : 0;
  const clipTint = since >= 0 && since < 900 ? 1 - since / 900 : 0;
  const glow = lit ? 1 : Math.max(0, 1 - (t - fx.clearAt) / 700);
  const ya = y + shake;
  const yb = y - shake;
  const len = Math.hypot(x1 - x0, yb - ya);
  const ang = Math.atan2(yb - ya, x1 - x0);

  ctx.save();
  ctx.translate(x0, ya);
  ctx.rotate(ang);
  const pole = (): void => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r);
    ctx.lineTo(len + r * 0.6, -r);
    ctx.arc(len + r * 0.6, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-r * 0.6, r);
    ctx.arc(-r * 0.6, 0, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  };
  if (glow > 0) {
    ctx.shadowColor = rgba(255, 210, 120, 0.95 * glow);
    ctx.shadowBlur = LLpx * 0.08 * glow;
  }
  ctx.fillStyle = '#F1F0EA';
  pole();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Red diagonal stripes.
  ctx.save();
  pole();
  ctx.clip();
  ctx.fillStyle = '#D9302A';
  const sw = LLpx * 0.05;
  for (let s = -r * 3; s < len + r * 3; s += sw * 2) {
    ctx.beginPath();
    ctx.moveTo(s, r);
    ctx.lineTo(s + sw, r);
    ctx.lineTo(s + sw + r * 1.6, -r);
    ctx.lineTo(s + r * 1.6, -r);
    ctx.closePath();
    ctx.fill();
  }
  // Round: light along the top, shade along the bottom.
  const shade = ctx.createLinearGradient(0, -r, 0, r);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  shade.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(20, 20, 30, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r * 2, -r, len + r * 4, r * 2);
  ctx.restore();
  // Rain beading on top.
  ctx.fillStyle = 'rgba(240, 248, 255, 0.75)';
  for (let i = 0; i < 7; i++) {
    const s = (hash(i + 60) * 0.9 + 0.05) * len;
    ctx.beginPath();
    ctx.arc(s, -r * 0.7, Math.max(0.8, r * 0.17), 0, Math.PI * 2);
    ctx.fill();
  }
  if (glow > 0) {
    ctx.strokeStyle = rgba(255, 226, 150, 0.9 * glow);
    ctx.lineWidth = Math.max(1.5, r * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(len, -r * 0.85);
    ctx.stroke();
  }
  if (clipTint > 0) {
    ctx.fillStyle = `${CORAL}${Math.round(clipTint * 150).toString(16).padStart(2, '0')}`;
    pole();
    ctx.fill();
  }
  // A small warning sign hanging from the middle: a yellow diamond.
  const sx = len / 2;
  const sd = LLpx * 0.034;
  const swing = Math.sin(t / 700) * 0.08 + shake * 0.02;
  ctx.save();
  ctx.translate(sx, r * 0.6);
  ctx.rotate(swing);
  ctx.strokeStyle = 'rgba(30, 30, 34, 0.8)';
  ctx.lineWidth = Math.max(0.8, LLpx * 0.003);
  ctx.beginPath();
  ctx.moveTo(-sd * 0.5, 0);
  ctx.lineTo(0, sd * 0.55);
  ctx.lineTo(sd * 0.5, 0);
  ctx.stroke();
  ctx.translate(0, sd * 1.6);
  ctx.fillStyle = '#1F2430';
  ctx.beginPath();
  ctx.moveTo(0, -sd * 1.08);
  ctx.lineTo(sd * 1.08, 0);
  ctx.lineTo(0, sd * 1.08);
  ctx.lineTo(-sd * 1.08, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F6C700';
  ctx.beginPath();
  ctx.moveTo(0, -sd * 0.9);
  ctx.lineTo(sd * 0.9, 0);
  ctx.lineTo(0, sd * 0.9);
  ctx.lineTo(-sd * 0.9, 0);
  ctx.closePath();
  ctx.fill();
  // "!" — drawn, so it needs no counter-mirroring.
  ctx.fillStyle = '#1F2430';
  ctx.fillRect(-sd * 0.09, -sd * 0.5, sd * 0.18, sd * 0.58);
  ctx.beginPath();
  ctx.arc(0, sd * 0.32, sd * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // An amber hazard lamp on each cone, blinking in turn.
  for (const [xx, yy, ph] of [[x0, ya, 0], [x1, yb, Math.PI]] as const) {
    const on = Math.max(0, Math.sin(t / 260 + ph));
    const ly = yy - r * 2.3;
    ctx.fillStyle = '#2A2D33';
    ctx.fillRect(xx - r * 0.35, ly, r * 0.7, r * 1.4);
    if (on > 0.05) {
      const halo = ctx.createRadialGradient(xx, ly, 0, xx, ly, LLpx * 0.09);
      halo.addColorStop(0, rgba(255, 196, 80, 0.75 * on));
      halo.addColorStop(0.35, rgba(255, 150, 40, 0.28 * on));
      halo.addColorStop(1, rgba(255, 150, 40, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(xx, ly, LLpx * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = on > 0.05 ? rgba(255, 214, 120, 0.6 + 0.4 * on) : '#8A5A1E';
    ctx.beginPath();
    ctx.arc(xx, ly, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// High Tide (Level 3): the sea in the lane, an open manhole welling up, a
// bamboo pole on two blue drums, and the scooter's wave surging past
// ---------------------------------------------------------------------------

/**
 * The tide over the lane: cold, moonlit seawater round the player's feet,
 * foam streaks drifting along with the current, the moon glinting on it and
 * the rain dimpling it. Light enough that the real feet always show.
 */
function drawTideSheet(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, t: number): void {
  const rx = LLpx * 1.25;
  const ry = LLpx * 0.14;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
  g.addColorStop(0, 'rgba(40, 74, 88, 0.36)');
  g.addColorStop(0.6, 'rgba(32, 60, 74, 0.26)');
  g.addColorStop(1, 'rgba(32, 60, 74, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.15, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  // The current: foam streaks drifting along the lane, fading in and out.
  for (let i = 0; i < 7; i++) {
    const ph = (t / 3600 + i / 7) % 1;
    const xx = x - rx * 0.9 + rx * 1.8 * ph;
    const yy = y - ry * 0.5 + hash(i + 31) * ry * 1.2;
    const len = rx * (0.07 + hash(i + 41) * 0.08);
    ctx.strokeStyle = rgba(222, 238, 244, 0.3 * Math.sin(Math.PI * ph));
    ctx.lineWidth = Math.max(1, LLpx * 0.0055);
    ctx.beginPath();
    ctx.moveTo(xx - len / 2, yy);
    ctx.quadraticCurveTo(xx, yy - ry * 0.08, xx + len / 2, yy);
    ctx.stroke();
  }
  // The moon on the water: silver glints that come and go.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const xx = x + side * rx * (0.3 + hash(i + 5) * 0.55);
    const yy = y - ry * 0.4 + hash(i + 13) * ry * 0.9;
    const tw = Math.max(0, Math.sin(t / 300 + i * 2.1));
    const a = 0.55 * tw * tw * tw;
    if (a < 0.02) continue;
    const len = LLpx * (0.02 + hash(i + 23) * 0.025);
    ctx.strokeStyle = rgba(236, 244, 255, a);
    ctx.lineWidth = Math.max(1, LLpx * 0.006);
    ctx.beginPath();
    ctx.moveTo(xx - len / 2, yy);
    ctx.lineTo(xx + len / 2, yy);
    ctx.stroke();
  }
  // Rain on the water.
  for (let i = 0; i < 9; i++) {
    const cycle = (t / 1000) * 0.8 + i * 0.31;
    const ph = cycle - Math.floor(cycle);
    const id = Math.floor(cycle) * 9 + i + 700;
    const px = x + (hash(id) - 0.5) * rx * 1.7;
    const py = y + (hash(id + 0.5) - 0.5) * ry * 1.2;
    const rr = LLpx * 0.045 * (0.2 + ph);
    ctx.strokeStyle = `rgba(214, 230, 244, ${(0.4 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, LLpx * 0.0035);
    ctx.beginPath();
    ctx.ellipse(px, py, rr, rr * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The scooter's wave, surging out over the wet ground from the manhole and
 * back again (`level` 0..1), its foaming crest rolling across (`travel`
 * 0..1). At its height it reaches under the lifted foot, never the standing
 * one, which is on its stone.
 */
function drawSurge(ctx: CanvasRenderingContext2D, X: (u: number) => number, y: number, LLpx: number, t: number, level: number, travel: number): void {
  if (level <= 0.01) return;
  const x = X(0);
  const half = LANE.PUDDLE_HALF * 1.1 + level * 0.25;
  const rx = Math.abs(X(half) - x);
  const ry = rx * 0.42;
  ctx.save();
  // The water piled up by the wave: green-grey and churning.
  const water = ctx.createRadialGradient(x, y, rx * 0.15, x, y, rx);
  water.addColorStop(0, rgba(58, 96, 104, 0.5 * level));
  water.addColorStop(0.7, rgba(70, 112, 120, 0.42 * level));
  water.addColorStop(1, rgba(150, 190, 196, 0.2 * level));
  ctx.fillStyle = water;
  puddlePath(ctx, x, y, rx, ry, 77, t, 0.6 * level);
  ctx.fill();
  // The foaming edge, bright where the moon catches it.
  ctx.save();
  ctx.shadowColor = rgba(220, 240, 255, 0.8 * level);
  ctx.shadowBlur = LLpx * 0.04;
  ctx.setLineDash([LLpx * 0.018, LLpx * 0.012]);
  ctx.lineDashOffset = -t / 30;
  ctx.strokeStyle = rgba(236, 246, 250, 0.75 * level);
  ctx.lineWidth = Math.max(1.5, LLpx * 0.01);
  puddlePath(ctx, x, y, rx, ry, 77, t, 0.6 * level);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // The crest rolling across the surge: a raised curl of white water.
  const cx = X(half * (1 - 2 * travel));
  const crestH = LLpx * 0.07 * level;
  const cw = LLpx * 0.06;
  const crest = ctx.createLinearGradient(cx, y - crestH, cx, y + ry);
  crest.addColorStop(0, rgba(250, 253, 255, 0.85 * level));
  crest.addColorStop(0.45, rgba(170, 214, 224, 0.55 * level));
  crest.addColorStop(1, rgba(90, 140, 150, 0));
  ctx.fillStyle = crest;
  ctx.beginPath();
  ctx.moveTo(cx - cw, y + ry * 0.8);
  ctx.quadraticCurveTo(cx - cw * 0.6, y - crestH, cx, y - crestH * 1.05);
  ctx.quadraticCurveTo(cx + cw * 0.7, y - crestH * 0.9, cx + cw * 1.1, y + ry * 0.7);
  ctx.closePath();
  ctx.fill();
  // Spray thrown off the crest: drops arcing up and falling back.
  ctx.fillStyle = rgba(236, 246, 252, 0.8 * level);
  for (let i = 0; i < 9; i++) {
    const ph = (t / 520 + i / 9) % 1;
    const dx = (hash(i + 90) - 0.5) * cw * 2.6;
    const up = Math.sin(Math.PI * ph) * crestH * (1.2 + hash(i + 95) * 1.6);
    const r = Math.max(0.8, LLpx * (0.004 + hash(i + 99) * 0.004)) * (1 - ph * 0.5);
    ctx.beginPath();
    ctx.arc(cx + dx, y - crestH * 0.6 - up, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The open manhole at (x, y): an iron ring, the high tide welling up through it, its cover knocked aside. */
function drawManhole(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, fill: number, t: number, fx: MonsoonFx, surge: number): void {
  if (fill <= 0) return;
  const grow = 0.35 + 0.65 * fill;
  const rx = LANE.PUDDLE_HALF * LLpx * 1.04 * grow;
  const ry = rx * 0.46;
  const slosh = Math.max(0, 1 - (t - fx.splashAt) / 1200);
  ctx.save();
  ctx.globalAlpha = Math.min(1, fill * 1.4);

  // Water spilling over the street round it.
  const spill = ctx.createRadialGradient(x, y, rx * 0.5, x, y, rx * 2);
  spill.addColorStop(0, 'rgba(60, 92, 98, 0.36)');
  spill.addColorStop(1, 'rgba(60, 92, 98, 0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 2, ry * 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // The cover, knocked off and lying half under the water on the far side.
  ctx.save();
  ctx.translate(x + rx * 1.32, y + ry * 0.4);
  ctx.rotate(-0.12);
  const lid = ctx.createLinearGradient(0, -ry * 0.5, 0, ry * 0.5);
  lid.addColorStop(0, '#5C6266');
  lid.addColorStop(1, '#262A2E');
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.6, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.52, ry * 0.47, 0, 0, Math.PI * 2);
  ctx.clip();
  // The cast cross-hatch.
  ctx.strokeStyle = 'rgba(14, 16, 18, 0.55)';
  ctx.lineWidth = Math.max(0.8, LLpx * 0.003);
  for (let k = -4; k <= 4; k++) {
    ctx.beginPath();
    ctx.moveTo(k * rx * 0.12 - rx * 0.3, -ry);
    ctx.lineTo(k * rx * 0.12 + rx * 0.3, ry);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k * rx * 0.12 + rx * 0.3, -ry);
    ctx.lineTo(k * rx * 0.12 - rx * 0.3, ry);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(214, 226, 234, 0.45)';
  ctx.lineWidth = Math.max(1, LLpx * 0.004);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.6, ry * 0.55, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // Rust bleeding into the water round it.
  ctx.fillStyle = 'rgba(140, 70, 30, 0.22)';
  ctx.beginPath();
  ctx.ellipse(rx * 0.1, ry * 0.42, rx * 0.5, ry * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The iron ring of the shaft.
  const rim = ctx.createLinearGradient(x, y - ry, x, y + ry);
  rim.addColorStop(0, '#6A7074');
  rim.addColorStop(0.5, '#3A3F43');
  rim.addColorStop(1, '#1E2124');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // The shaft, brimming: dark at its heart, the water boiling up out of it.
  const ix = rx * 0.8;
  const iy = ry * 0.78;
  const deep = ctx.createRadialGradient(x, y, 0, x, y, ix);
  deep.addColorStop(0, rgba(150, 196, 204, 0.55 + 0.3 * surge));
  deep.addColorStop(0.3, 'rgba(34, 62, 70, 0.92)');
  deep.addColorStop(1, 'rgba(8, 16, 20, 0.95)');
  ctx.fillStyle = deep;
  puddlePath(ctx, x, y, ix, iy, 401, t, slosh + 0.3 + surge * 0.5);
  ctx.fill();
  ctx.save();
  puddlePath(ctx, x, y, ix, iy, 401, t, slosh + 0.3 + surge * 0.5);
  ctx.clip();
  // Rings pushed up from below and spreading out.
  for (let k = 0; k < 4; k++) {
    const ph = (t / (900 - surge * 300) + k / 4) % 1;
    ctx.strokeStyle = rgba(222, 240, 246, 0.55 * (1 - ph));
    ctx.lineWidth = Math.max(1, LLpx * 0.005 * (1 - ph * 0.5));
    ctx.beginPath();
    ctx.ellipse(x, y, ix * ph, iy * ph, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The boil: foam heaving at the middle.
  ctx.fillStyle = rgba(236, 246, 250, 0.35 + 0.25 * surge);
  for (let i = 0; i < 6; i++) {
    const a = t / 400 + i * 1.05;
    const rr = ix * (0.12 + 0.1 * Math.sin(t / 230 + i));
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.35, ix * 0.1, iy * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Bolt heads round the ring, and its wet, lit far edge.
  ctx.fillStyle = 'rgba(20, 22, 24, 0.8)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rx * 0.9, y + Math.sin(a) * ry * 0.89, Math.max(0.8, LLpx * 0.0045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(214, 228, 238, 0.5)';
  ctx.lineWidth = Math.max(1.2, LLpx * 0.005);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  // Foam slopping over the rim.
  ctx.setLineDash([LLpx * 0.01, LLpx * 0.016]);
  ctx.lineDashOffset = -t / 45;
  ctx.strokeStyle = rgba(230, 242, 246, 0.5 + 0.3 * surge);
  ctx.lineWidth = Math.max(1, LLpx * 0.006);
  ctx.beginPath();
  ctx.ellipse(x, y, ix * 1.04, iy * 1.04, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** A blue plastic drum standing in the water, its lid at `topY`. */
function drawDrum(ctx: CanvasRenderingContext2D, x: number, floorY: number, topY: number, LLpx: number, t: number, phase: number): void {
  const w = LLpx * 0.11;
  const ery = w * 0.2;
  const top = Math.min(topY, floorY - LLpx * 0.05);
  const h = floorY - top;
  ctx.save();
  // Its reflection, broken by the ripples.
  for (let i = 0; i < 4; i++) {
    const yy = floorY + LLpx * (0.012 + i * 0.012);
    const wob = Math.sin(t / 320 + i * 1.6 + phase) * LLpx * 0.008;
    ctx.fillStyle = `rgba(60, 130, 220, ${(0.24 - i * 0.05).toFixed(3)})`;
    ctx.fillRect(x - w * (0.45 - i * 0.06) + wob, yy, w * (0.9 - i * 0.12), Math.max(1, LLpx * 0.006));
  }
  // The body: a ribbed cylinder, lit from the street light on one side.
  const body = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  body.addColorStop(0, '#0B2C58');
  body.addColorStop(0.28, '#1F64BC');
  body.addColorStop(0.42, '#6FB0F0');
  body.addColorStop(0.58, '#2A72CC');
  body.addColorStop(1, '#0A2850');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top);
  ctx.lineTo(x - w / 2, floorY);
  ctx.ellipse(x, floorY, w / 2, ery, 0, Math.PI, 0, true);
  ctx.lineTo(x + w / 2, top);
  ctx.closePath();
  ctx.fill();
  // Two rolling hoops round it.
  for (const f of [0.3, 0.66]) {
    const yy = floorY - h * f;
    ctx.strokeStyle = 'rgba(150, 200, 250, 0.55)';
    ctx.lineWidth = Math.max(1.2, LLpx * 0.006);
    ctx.beginPath();
    ctx.ellipse(x, yy, w / 2, ery, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(4, 18, 40, 0.45)';
    ctx.lineWidth = Math.max(1, LLpx * 0.004);
    ctx.beginPath();
    ctx.ellipse(x, yy + LLpx * 0.006, w / 2, ery, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  // The lid, with its two bungs.
  ctx.fillStyle = '#2B6DC4';
  ctx.beginPath();
  ctx.ellipse(x, top, w / 2, ery, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16478A';
  ctx.beginPath();
  ctx.ellipse(x, top + ery * 0.12, w * 0.42, ery * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const dx of [-0.22, 0.24]) {
    ctx.fillStyle = '#E9EEF4';
    ctx.beginPath();
    ctx.ellipse(x + dx * w, top + ery * 0.05, w * 0.07, ery * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wet: a streak of light down its side, and rain drops on it.
  ctx.fillStyle = 'rgba(230, 244, 255, 0.32)';
  ctx.fillRect(x - w * 0.12, top + ery, Math.max(1, w * 0.05), Math.max(0, h - ery * 2));
  ctx.fillStyle = 'rgba(236, 246, 255, 0.75)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(x + (hash(i + phase * 10 + 3) - 0.5) * w * 0.8, top + h * (0.2 + hash(i + 7) * 0.7), Math.max(0.7, LLpx * 0.0035), 0, Math.PI * 2);
    ctx.fill();
  }
  // The water lapping round its foot.
  const ph = ((t / 1700) + phase) % 1;
  ctx.strokeStyle = `rgba(214, 232, 246, ${(0.5 * (1 - ph)).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, LLpx * 0.004);
  ctx.beginPath();
  ctx.ellipse(x, floorY, w * (0.6 + ph * 0.4), LLpx * (0.013 + ph * 0.01), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * The marker over the open manhole at height `y`: an old bamboo pole lashed
 * across two blue drums with nylon rope, a strip of red cloth tied to its
 * middle and streaming in the sea wind. It glows gold while a foot is over
 * it, and shakes and blushes coral when a foot clips it.
 */
function drawTidePole(
  ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, floorY: number, LLpx: number, t: number, fx: MonsoonFx, lit: boolean, alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = Math.max(3, LLpx * 0.019);
  drawDrum(ctx, x0, floorY, y + r * 0.9, LLpx, t, 0);
  drawDrum(ctx, x1, floorY, y + r * 0.9, LLpx, t, 0.5);

  const since = t - fx.clipAt;
  const shake = since >= 0 && since < 700 ? Math.sin(since / 28) * (1 - since / 700) * LLpx * 0.025 : 0;
  const clipTint = since >= 0 && since < 900 ? 1 - since / 900 : 0;
  const glow = lit ? 1 : Math.max(0, 1 - (t - fx.clearAt) / 700);
  const ya = y + shake;
  const yb = y - shake;
  const len = Math.hypot(x1 - x0, yb - ya);
  const ang = Math.atan2(yb - ya, x1 - x0);

  ctx.save();
  ctx.translate(x0, ya);
  ctx.rotate(ang);
  const pole = (): void => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.4, -r);
    ctx.lineTo(len + r * 1.4, -r);
    ctx.arc(len + r * 1.4, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-r * 1.4, r);
    ctx.arc(-r * 1.4, 0, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  };
  if (glow > 0) {
    ctx.shadowColor = rgba(255, 210, 120, 0.95 * glow);
    ctx.shadowBlur = LLpx * 0.08 * glow;
  }
  // Old, sea-greyed bamboo.
  const cane = ctx.createLinearGradient(0, -r, 0, r);
  cane.addColorStop(0, '#E8D6A8');
  cane.addColorStop(0.35, '#BFA36A');
  cane.addColorStop(1, '#6E5A34');
  ctx.fillStyle = cane;
  pole();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  pole();
  ctx.clip();
  // Nodes, and dark weathering along the grain.
  ctx.strokeStyle = 'rgba(70, 52, 24, 0.75)';
  ctx.lineWidth = Math.max(1.2, r * 0.35);
  for (let s = LLpx * 0.05; s < len; s += LLpx * 0.095) {
    ctx.beginPath();
    ctx.moveTo(s, -r);
    ctx.lineTo(s, r);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60, 64, 60, 0.3)';
  ctx.lineWidth = Math.max(0.8, r * 0.18);
  for (let i = 0; i < 3; i++) {
    const yy = -r * 0.5 + i * r * 0.45;
    ctx.beginPath();
    ctx.moveTo(-r, yy);
    ctx.lineTo(len + r, yy + r * 0.08);
    ctx.stroke();
  }
  ctx.restore();
  // Rain beading on top.
  ctx.fillStyle = 'rgba(240, 248, 255, 0.75)';
  for (let i = 0; i < 7; i++) {
    const s = (hash(i + 140) * 0.9 + 0.05) * len;
    ctx.beginPath();
    ctx.arc(s, -r * 0.7, Math.max(0.8, r * 0.17), 0, Math.PI * 2);
    ctx.fill();
  }
  if (glow > 0) {
    ctx.strokeStyle = rgba(255, 226, 150, 0.9 * glow);
    ctx.lineWidth = Math.max(1.5, r * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(len, -r * 0.85);
    ctx.stroke();
  }
  if (clipTint > 0) {
    ctx.fillStyle = `${CORAL}${Math.round(clipTint * 150).toString(16).padStart(2, '0')}`;
    pole();
    ctx.fill();
  }
  // Blue nylon rope lashing the pole to each drum.
  ctx.strokeStyle = '#3FA0E8';
  ctx.lineWidth = Math.max(1, LLpx * 0.0055);
  for (const end of [0, len]) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(end - r * 1.1 + k * r * 0.55, -r * 1.15);
      ctx.lineTo(end + r * 1.1 + k * r * 0.55, r * 1.15);
      ctx.stroke();
    }
  }
  // The red cloth tied at the middle, streaming in the wind.
  const mx = len / 2;
  const clothL = LLpx * 0.075;
  const wave = (k: number) => Math.sin(t / 150 + k * 1.7) * LLpx * 0.008 * k;
  ctx.fillStyle = '#7E1414';
  ctx.beginPath();
  ctx.ellipse(mx, 0, r * 0.7, r * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const cloth = ctx.createLinearGradient(mx, 0, mx + clothL, clothL * 0.6);
  cloth.addColorStop(0, '#E0352C');
  cloth.addColorStop(1, '#9C1A16');
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(mx, -r * 0.4);
  ctx.quadraticCurveTo(mx + clothL * 0.5, -r * 0.2 + wave(1), mx + clothL, r * 0.6 + wave(2));
  ctx.lineTo(mx + clothL * 0.92, r * 1.6 + wave(2.2));
  ctx.quadraticCurveTo(mx + clothL * 0.45, r * 1.4 + wave(1.2), mx, r * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mx, r * 0.2);
  ctx.quadraticCurveTo(mx + clothL * 0.25, r * 1.8 + wave(0.8), mx + clothL * 0.55, r * 3 + wave(1.5));
  ctx.lineTo(mx + clothL * 0.42, r * 3.3 + wave(1.6));
  ctx.quadraticCurveTo(mx + clothL * 0.12, r * 2 + wave(0.7), mx - r * 0.2, r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Level 3, before the foot is up: chevrons rising over the foot to lift. */
function drawLiftCue(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = (t / 1100 + i / 3) % 1;
    const yy = y - LLpx * (0.06 + ph * 0.2);
    const k = LLpx * 0.045;
    const a = Math.sin(Math.PI * ph);
    ctx.strokeStyle = rgba(255, 232, 180, 0.9 * a);
    ctx.shadowColor = rgba(255, 196, 100, 0.9 * a);
    ctx.shadowBlur = LLpx * 0.03;
    ctx.lineWidth = Math.max(2.5, LLpx * 0.014);
    ctx.beginPath();
    ctx.moveTo(x - k, yy + k * 0.6);
    ctx.lineTo(x, yy);
    ctx.lineTo(x + k, yy + k * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** Level 3, while the foot is held up: a ring round the lifted foot that fills in three beats over the wait. */
function drawWaitRing(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, frac: number, t: number): void {
  const r = LLpx * 0.1;
  const gap = 0.12;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + (i / 3) * Math.PI * 2 + gap;
    const a1 = -Math.PI / 2 + ((i + 1) / 3) * Math.PI * 2 - gap;
    ctx.strokeStyle = 'rgba(226, 238, 250, 0.32)';
    ctx.lineWidth = Math.max(3, LLpx * 0.016);
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.stroke();
    const seg = Math.max(0, Math.min(1, frac * 3 - i));
    if (seg > 0) {
      ctx.shadowColor = 'rgba(255, 196, 100, 0.95)';
      ctx.shadowBlur = LLpx * 0.05;
      ctx.strokeStyle = seg >= 1 ? DRY_GOLD : SODIUM;
      ctx.lineWidth = Math.max(4, LLpx * 0.022);
      ctx.beginPath();
      ctx.arc(x, y, r, a0, a0 + (a1 - a0) * seg);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }
  // A soft, breathing halo, so the ring reads as alive.
  const pulse = 0.5 + 0.5 * Math.sin(t / 380);
  ctx.strokeStyle = rgba(255, 214, 140, 0.18 + 0.12 * pulse);
  ctx.lineWidth = Math.max(1, LLpx * 0.006);
  ctx.beginPath();
  ctx.arc(x, y, r * (1.25 + 0.05 * pulse), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The standing foot, while the other is held up: a warm, steady glow on its stone. */
function drawStandGlow(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, LLpx * 0.16);
  g.addColorStop(0, 'rgba(255, 214, 140, 0.42)');
  g.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, LLpx * 0.16, LLpx * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The wave's height over the wait, for the drawing: it rises, peaks half-way, and has gone by the end. */
function surgeFor(frac: number): number {
  return Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, frac))), 0.7);
}

// ---------------------------------------------------------------------------
// At the feet
// ---------------------------------------------------------------------------

/** A foot's light: a soft footprint when down, a glowing bead when lifted (gold over the bar). */
function drawFoot(ctx: CanvasRenderingContext2D, x: number, y: number, floorY: number, LLpx: number, up: boolean, above: boolean, t: number): void {
  ctx.save();
  if (!up) {
    const g = ctx.createRadialGradient(x, y + LLpx * 0.04, 0, x, y + LLpx * 0.04, LLpx * 0.09);
    g.addColorStop(0, 'rgba(240, 246, 255, 0.5)');
    g.addColorStop(1, 'rgba(240, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y + LLpx * 0.04, LLpx * 0.09, LLpx * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Its shadow on the ground below: smaller the higher it goes.
  const h = Math.max(0, floorY - y);
  const sh = Math.max(0.35, 1 - h / (LLpx * 0.5));
  ctx.fillStyle = `rgba(8, 14, 22, ${(0.35 * sh).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, floorY + LLpx * 0.04, LLpx * 0.07 * sh, LLpx * 0.022 * sh, 0, 0, Math.PI * 2);
  ctx.fill();
  // The bead.
  const r = LLpx * 0.04;
  const pulse = 0.5 + 0.5 * Math.sin(t / 160);
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * (2.6 + pulse * 0.5));
  if (above) {
    halo.addColorStop(0, 'rgba(255, 226, 150, 0.85)');
    halo.addColorStop(0.4, 'rgba(255, 190, 90, 0.35)');
    halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
  } else {
    halo.addColorStop(0, 'rgba(180, 216, 246, 0.75)');
    halo.addColorStop(0.45, 'rgba(120, 170, 220, 0.25)');
    halo.addColorStop(1, 'rgba(120, 170, 220, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = above ? DRY_GOLD : '#CFE6F8';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The path for a foot: a dotted arc up over the bar and down onto the far step, flowing forward. */
function drawGuide(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, peakY: number, LLpx: number, t: number): void {
  const cx = (x0 + x1) / 2;
  const cy = 2 * peakY - (y0 + y1) / 2;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.setLineDash([LLpx * 0.012, LLpx * 0.034]);
  ctx.lineDashOffset = -t / 22;
  ctx.strokeStyle = 'rgba(255, 236, 196, 0.85)';
  ctx.shadowColor = 'rgba(255, 200, 120, 0.8)';
  ctx.shadowBlur = LLpx * 0.03;
  ctx.lineWidth = Math.max(2.5, LLpx * 0.014);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  // An arrowhead at the landing.
  const a = Math.atan2(y1 - cy, x1 - cx);
  const k = LLpx * 0.045;
  ctx.fillStyle = 'rgba(255, 236, 196, 0.95)';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.45) * k, y1 - Math.sin(a - 0.45) * k);
  ctx.lineTo(x1 - Math.cos(a + 0.45) * k, y1 - Math.sin(a + 0.45) * k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A walking arrow on the ground toward the dry step (the move stage). */
function drawWalkArrow(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, LLpx: number, t: number): void {
  const dir = Math.sign(x1 - x0) || 1;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const ph = ((t / 900) + i / 3) % 1;
    const x = x0 + (x1 - x0) * ph;
    const a = Math.sin(ph * Math.PI);
    ctx.fillStyle = `rgba(255, 228, 176, ${(0.85 * a).toFixed(3)})`;
    const k = LLpx * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + dir * k, y);
    ctx.lineTo(x - dir * k * 0.3, y - k * 0.45);
    ctx.lineTo(x - dir * k * 0.05, y);
    ctx.lineTo(x - dir * k * 0.3, y + k * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The ring of stillness: a warm ring round both feet that fills over the two-second hold. */
function drawHoldRing(ctx: CanvasRenderingContext2D, x: number, y: number, LLpx: number, frac: number): void {
  const rx = LLpx * 0.42;
  const ry = LLpx * 0.11;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(226, 238, 250, 0.35)';
  ctx.lineWidth = Math.max(3, LLpx * 0.02);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (frac > 0) {
    ctx.shadowColor = 'rgba(255, 196, 100, 0.9)';
    ctx.shadowBlur = LLpx * 0.06;
    ctx.strokeStyle = SODIUM;
    ctx.lineWidth = Math.max(4, LLpx * 0.028);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The play frame
// ---------------------------------------------------------------------------

export interface MonsoonDrawInput {
  lm: readonly Lm[] | null;
  /** Leg length in canvas pixels. */
  LLpx: number;
  ds: MonsoonDrawState;
  debugPose: boolean;
}

/** Canvas x of a lane position. */
export function laneXpx(ds: Pick<MonsoonDrawState, 'centerX' | 'sign'>, u: number, w: number, LLpx: number): number {
  return ds.centerX * w + u * LLpx * ds.sign;
}

export function drawMonsoonFrame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: MonsoonFx, s: MonsoonDrawInput): void {
  const { ds, LLpx, lm } = s;
  const X = (u: number) => laneXpx(ds, u, w, LLpx);
  const sole = ds.floorY * h + LLpx * 0.05;
  const barY = ds.floorY * h - ds.barLL * LLpx;

  // The dry steps either side (stepping stones in the flood, at Level 2).
  const stepW = LLpx * 0.5;
  const crossing = ds.stage === 'wait' || ds.stage === 'cross' || ds.stage === 'settle';
  const flood = ds.look === 'flood';
  const tide = ds.look === 'tide';
  if (flood || tide) {
    if (tide) drawTideSheet(ctx, X(0), sole, LLpx, t);
    else drawFloodSheet(ctx, X(0), sole, LLpx, t);
    drawLapping(ctx, X(-LANE.SPOT_U - 0.02), sole, stepW, LLpx, t, 0);
    drawLapping(ctx, X(LANE.SPOT_U + 0.02), sole, stepW, LLpx, t, 0.5);
  }
  drawStep(ctx, X(-LANE.SPOT_U - 0.02), sole, stepW, LLpx, ds.stage === 'move' ? 1 : 0, t);
  drawStep(ctx, X(LANE.SPOT_U + 0.02), sole, stepW, LLpx, crossing ? 0.8 : 0, t);

  // The puddle and its bar (the hidden pothole and its barrier, at Level 2).
  if (ds.puddle > 0) {
    const anyAbove = !!ds.feet && (ds.feet.left.above || ds.feet.right.above);
    // The bar's posts stand in the water's edge, clear of the inner foot on each dry step.
    const bx0 = X(-LANE.BAR_HALF);
    const bx1 = X(LANE.BAR_HALF);
    const alpha = Math.min(1, ds.puddle * 1.5);
    if (ds.stage === 'cross' || ds.stage === 'wait') drawWaterGlow(ctx, X(0), sole, LLpx, t, alpha);
    if (tide) {
      // The wave eases up and down, so a foot put down mid-wait washes it back rather than cutting it off.
      const w = ds.wait;
      const target = w ? (w.holding ? surgeFor(w.frac) : 0.07 + 0.04 * Math.sin(t / 480)) : 0;
      const dt = fx.surgeT < 0 ? 0 : Math.max(0, Math.min(250, t - fx.surgeT));
      fx.surgeT = t;
      fx.surge += (target - fx.surge) * (1 - Math.exp(-dt / 140));
      drawSurge(ctx, X, sole, LLpx, t, fx.surge, w?.frac ?? 1);
      drawManhole(ctx, X(0), sole, LLpx, ds.puddle, t, fx, fx.surge);
      drawTidePole(ctx, bx0, bx1, barY, sole, LLpx, t, fx, anyAbove, alpha);
    } else if (flood) {
      drawPothole(ctx, X(0), sole, LLpx, ds.puddle, ds.crossing, t, fx);
      drawBarricade(ctx, bx0, bx1, barY, sole, LLpx, t, fx, anyAbove, alpha);
    } else {
      drawPuddle(ctx, X(0), sole, LLpx, ds.puddle, ds.crossing, t, fx);
      drawBar(ctx, bx0, bx1, barY, sole, LLpx, t, fx, anyAbove, alpha);
    }
  }

  if (ds.stage === 'move' && lm) {
    const hx = ((lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2) * w;
    drawWalkArrow(ctx, hx, X(ds.targetU ?? -LANE.SPOT_U), sole - LLpx * 0.02, LLpx, t);
  }

  // The path each foot should take, before it lifts.
  if (lm && ds.feet && ds.stage === 'cross') {
    const lead = ds.leadFoot;
    const trail: Side = lead === 'left' ? 'right' : 'left';
    const leadIdx = lead === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
    const trailIdx = trail === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
    const peak = barY - LLpx * 0.14;
    const leadAcross = ds.feet[lead].across;
    // At Level 3 the near foot is already up from the wait when the step begins.
    if (!leadAcross && (!ds.feet[lead].up || tide) && !ds.feet[trail].up) {
      drawGuide(ctx, lm[leadIdx].x * w, lm[leadIdx].y * h, X(LANE.SPOT_U - 0.12), ds.floorY * h, peak, LLpx, t);
    } else if (leadAcross && !ds.feet[trail].across && !ds.feet[trail].up) {
      drawGuide(ctx, lm[trailIdx].x * w, lm[trailIdx].y * h, X(LANE.SPOT_U + 0.12), ds.floorY * h, peak, LLpx, t);
    }
  }

  // Level 3's wait: lift the near foot; then the ring of the wait round it, and the standing foot's glow.
  if (lm && ds.wait) {
    const wt = ds.wait;
    const ankle = (side: Side) => lm[side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
    if (wt.holding && wt.foot) {
      const up = ankle(wt.foot);
      drawStandGlow(ctx, ankle(wt.foot === 'left' ? 'right' : 'left').x * w, sole, LLpx);
      drawWaitRing(ctx, up.x * w, up.y * h, LLpx, wt.frac, t);
    } else {
      const a = ankle(ds.leadFoot);
      drawLiftCue(ctx, a.x * w, a.y * h, LLpx, t);
    }
  }

  // The ring of stillness.
  if (lm && ds.holdFrac !== null) {
    const ax = ((lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2) * w;
    drawHoldRing(ctx, ax, sole, LLpx, ds.holdFrac);
  }

  // A light at each ankle.
  if (lm) {
    for (const side of ['left', 'right'] as const) {
      const i = side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
      const f = ds.feet?.[side];
      drawFoot(ctx, lm[i].x * w, lm[i].y * h, ds.floorY * h, LLpx, !!f?.up, !!f?.above, t);
    }
  }

  // A warm wash at the feet after a dry crossing.
  const dryAge = t - fx.dryAt;
  if (lm && dryAge >= 0 && dryAge < 1400) {
    const ax = ((lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2) * w;
    const a = 1 - dryAge / 1400;
    const g = ctx.createRadialGradient(ax, sole, 0, ax, sole, LLpx * 0.6);
    g.addColorStop(0, rgba(255, 210, 130, 0.45 * a));
    g.addColorStop(1, rgba(255, 210, 130, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(ax, sole, LLpx * 0.6, LLpx * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, fx, t);
  if (lm && s.debugPose) drawDebugPose(ctx, lm, w, h);
}

function drawDebugPose(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_HIP], [IDX.R_SHOULDER, IDX.R_HIP],
    [IDX.L_SHOULDER, IDX.L_WRIST], [IDX.R_SHOULDER, IDX.R_WRIST],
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

/** A soft cool outline of the body while the camera measures it, lamplight at the feet. */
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
  ctx.shadowColor = 'rgba(150, 200, 250, 0.85)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(200, 228, 255, 0.72)';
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
  for (const i of [IDX.L_ANKLE, IDX.R_ANKLE]) {
    if (vis(lm[i]) < 0.4) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, Math.max(4, h * 0.008), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A jalebi: a coil of golden-orange batter, glossy with syrup. */
export function drawJalebi(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const coil = () => {
    ctx.beginPath();
    const turns = 2.6;
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const rr = r * (0.12 + 0.86 * u) * (1 + 0.05 * Math.sin(a * 3));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(120, 50, 0, 0.5)';
  ctx.shadowBlur = r * 0.15;
  ctx.strokeStyle = JALEBI_SYRUP;
  ctx.lineWidth = r * 0.26;
  coil();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = JALEBI;
  ctx.lineWidth = r * 0.19;
  coil();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 236, 170, 0.75)';
  ctx.lineWidth = r * 0.05;
  ctx.save();
  ctx.translate(-r * 0.03, -r * 0.04);
  coil();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** The 3-2-1, counter-mirrored so it reads correctly, with a warm jalebi behind the numeral. */
export function drawMonsoonCountdown(
  ctx: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, cx: number, cy: number, t: number,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 24, 0.45)';
  ctx.fillRect(0, 0, w, h);
  const r = h * 0.12;
  const beat = (t % 1000) / 1000;
  const scale = 1 + 0.12 * Math.max(0, 1 - beat * 3);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  halo.addColorStop(0, 'rgba(255, 190, 100, 0.35)');
  halo.addColorStop(1, 'rgba(255, 190, 100, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  drawJalebi(ctx, cx, cy, r * scale, t / 1600);
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(h * 0.12 * scale)}px ${displayFont}`;
  ctx.lineWidth = Math.max(4, h * 0.008);
  ctx.strokeStyle = 'rgba(70, 30, 6, 0.85)';
  ctx.strokeText(String(n), 0, h * 0.008);
  ctx.fillStyle = '#FFF8E6';
  ctx.fillText(String(n), 0, h * 0.008);
  ctx.font = `600 ${Math.round(h * 0.03)}px ${displayFont}`;
  ctx.fillStyle = '#F2F6FF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(line, 0, r * 1.75);
  ctx.restore();
}
