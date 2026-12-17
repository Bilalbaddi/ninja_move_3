/**
 * tea-fx.ts — everything Tea Garden of Darjeeling draws on the canvas, at the
 * player's own hands: a thread of light from the reaching hand to the
 * glowing leaves, the sprig of two leaves and a bud held between the fingers
 * once it is plucked, its flight up over the shoulder into the basket on the
 * back (or its flutter down to the slope when a foot has moved), sparkles,
 * a puff of dust at the feet when a foot slips, and the 3-2-1. On one leg:
 * a ring of light under the foot to lift, filling as it rises; once it is
 * up, a soft lantern-glow under it and a quiet ring round the standing foot,
 * calm gold while the hips are still.
 *
 * The canvas is the video's size and is mirrored by CSS like the video, so
 * everything is drawn at raw frame positions (`x * w`, `y * h`). Text is the
 * only thing that must be counter-mirrored (the countdown).
 */
import { IDX, clamp, sideSign, vis, type Lm, type Side } from './tea-geometry';
import type { TeaDrawState } from './tea-round';
import { leafOf, type RigPoints } from './tea-rig';

let displayFont = 'Georgia, serif';

/** The layer hands the canvas its display face once the web font is known. */
export function setTeaDisplayFont(family: string): void {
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
  kind: 'spark' | 'bit' | 'dust' | 'flight' | 'fall' | 'mote';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  born: number;
  life: number;
  spin: number;
  rot: number;
  /** A flight's path: from (x, y) over the control point to the end. */
  cx?: number;
  cy?: number;
  ex?: number;
  ey?: number;
  floor?: number;
}

export interface TeaFx {
  parts: Particle[];
  lastT: number;
}

export function createTeaFx(): TeaFx {
  return { parts: [], lastT: 0 };
}

const MAX_PARTS = 140;

function rnd(): number {
  return Math.random();
}

function push(fx: TeaFx, p: Particle): void {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push(p);
}

/** The leaves snap off: a burst of gold sparks and two or three bits of leaf. */
export function fxPluck(fx: TeaFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const s = scale * (0.4 + rnd() * 0.9);
    push(fx, { kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - scale * 0.3, size: scale * (0.012 + rnd() * 0.014), born: t, life: 520 + rnd() * 380, spin: 0, rot: 0 });
  }
  for (let i = 0; i < 3; i++) {
    push(fx, {
      kind: 'bit', x, y, vx: (rnd() - 0.5) * scale * 0.6, vy: -scale * (0.2 + rnd() * 0.3), size: scale * (0.03 + rnd() * 0.02),
      born: t, life: 1100, spin: (rnd() - 0.5) * 9, rot: rnd() * 6, floor: y + scale * 0.9,
    });
  }
}

/** The sprig flies up over the shoulder and into the basket on the back. */
export function fxDrop(fx: TeaFx, x: number, y: number, cx: number, cy: number, ex: number, ey: number, scale: number, t: number): void {
  push(fx, { kind: 'flight', x, y, vx: 0, vy: 0, cx, cy, ex, ey, size: scale * 0.13, born: t, life: 760, spin: 7, rot: 0 });
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2;
    const s = scale * (0.2 + rnd() * 0.5);
    push(fx, { kind: 'spark', x: ex, y: ey, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: scale * (0.01 + rnd() * 0.012), born: t + 700, life: 600, spin: 0, rot: 0 });
  }
}

/** The sprig slips from the fingers and flutters down to the slope. */
export function fxFall(fx: TeaFx, x: number, y: number, floor: number, scale: number, t: number): void {
  push(fx, { kind: 'fall', x, y, vx: scale * 0.08 * (rnd() < 0.5 ? -1 : 1), vy: scale * 0.05, size: scale * 0.12, born: t, life: 1600, spin: 2.4, rot: 0, floor });
}

/** The foot leaves the slope: motes of light lift from under it. */
export function fxLift(fx: TeaFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 10; i++) {
    push(fx, {
      kind: 'mote', x: x + (rnd() - 0.5) * scale * 0.3, y: y + scale * 0.04, vx: (rnd() - 0.5) * scale * 0.12, vy: -scale * (0.25 + rnd() * 0.35),
      size: scale * (0.01 + rnd() * 0.012), born: t + rnd() * 120, life: 700 + rnd() * 400, spin: 0, rot: 0,
    });
  }
}

/** A foot moved: a puff of dust and grit at the feet. */
export function fxDust(fx: TeaFx, x: number, y: number, scale: number, t: number): void {
  for (let i = 0; i < 10; i++) {
    const dir = rnd() < 0.5 ? -1 : 1;
    push(fx, {
      kind: 'dust', x: x + (rnd() - 0.5) * scale * 0.3, y, vx: dir * scale * (0.1 + rnd() * 0.35), vy: -scale * (0.05 + rnd() * 0.15),
      size: scale * (0.03 + rnd() * 0.05), born: t, life: 900 + rnd() * 400, spin: 0, rot: 0,
    });
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, fx: TeaFx, t: number): void {
  const dtS = fx.lastT ? Math.min(0.05, Math.max(0, (t - fx.lastT) / 1000)) : 0;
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
    ctx.save();
    if (p.kind === 'spark') {
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.vy += 40 * dtS;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = rgba(255, 226, 140, 1);
      ctx.shadowColor = 'rgba(255, 220, 120, 0.9)';
      ctx.shadowBlur = p.size * 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * (1 - k * 0.5)), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'bit') {
      p.x += p.vx * dtS;
      p.y = Math.min(p.floor ?? Infinity, p.y + p.vy * dtS);
      p.vy += 260 * dtS;
      p.rot += p.spin * dtS;
      ctx.globalAlpha = 1 - k * 0.8;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      leafShape(ctx, p.size, '#7BBF4E', '#3E7F35');
    } else if (p.kind === 'dust') {
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.vx *= 1 - 1.6 * dtS;
      p.vy += 30 * dtS;
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.fillStyle = 'rgba(176, 146, 108, 1)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + k * 1.4), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flight') {
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const u = 1 - e;
      const x = u * u * p.x + 2 * u * e * (p.cx ?? p.x) + e * e * (p.ex ?? p.x);
      const y = u * u * p.y + 2 * u * e * (p.cy ?? p.y) + e * e * (p.ey ?? p.y);
      ctx.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
      ctx.translate(x, y);
      ctx.rotate(e * p.spin);
      drawSprig(ctx, p.size * (1 - 0.45 * e), 0.8);
    } else if (p.kind === 'mote') {
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.vy *= 1 - 0.8 * dtS;
      ctx.globalAlpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      ctx.fillStyle = rgba(255, 240, 180, 1);
      ctx.shadowColor = 'rgba(255, 226, 140, 0.9)';
      ctx.shadowBlur = p.size * 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'fall') {
      p.rot += p.spin * dtS;
      p.x += p.vx * dtS + Math.sin(age / 180) * p.size * 0.8 * dtS * 6;
      p.y = Math.min(p.floor ?? Infinity, p.y + p.vy * dtS + 60 * dtS * (p.size / 20));
      p.vy += 18 * dtS;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.rot) * 0.9);
      drawSprig(ctx, p.size, 0, true);
    }
    ctx.restore();
    keep.push(p);
  }
  fx.parts = keep;
}

// ---------------------------------------------------------------------------
// The sprig: two leaves and a bud
// ---------------------------------------------------------------------------

function leafShape(ctx: CanvasRenderingContext2D, len: number, light: string, dark: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, -len);
  g.addColorStop(0, dark);
  g.addColorStop(1, light);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.42, -len * 0.25, len * 0.36, -len * 0.75, 0, -len);
  ctx.bezierCurveTo(-len * 0.36, -len * 0.75, -len * 0.42, -len * 0.25, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 70, 30, 0.45)';
  ctx.lineWidth = Math.max(0.6, len * 0.04);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len * 0.92);
  ctx.stroke();
}

/**
 * Two leaves and a bud on a short stem, the stem's foot at (0, 0) and the bud
 * pointing up. `glow` 0..1 lays a gold light round it; `wilted` dulls it.
 */
export function drawSprig(ctx: CanvasRenderingContext2D, size: number, glow: number, wilted = false): void {
  const s = Math.max(2, size);
  if (glow > 0) {
    const halo = ctx.createRadialGradient(0, -s * 0.55, 0, 0, -s * 0.55, s * 1.2);
    halo.addColorStop(0, rgba(255, 236, 150, 0.55 * glow));
    halo.addColorStop(1, rgba(255, 236, 150, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const light = wilted ? '#A9A060' : '#9FD957';
  const dark = wilted ? '#6E6A38' : '#3F8A35';
  // The stem.
  ctx.strokeStyle = wilted ? '#6B6440' : '#4F7E34';
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(s * 0.04, -s * 0.4, 0, -s * 0.72);
  ctx.stroke();
  // The lower leaf, then the upper, opening either side.
  ctx.save();
  ctx.translate(0, -s * 0.28);
  ctx.rotate(-1.0);
  leafShape(ctx, s * 0.62, light, dark);
  ctx.restore();
  ctx.save();
  ctx.translate(s * 0.01, -s * 0.5);
  ctx.rotate(0.85);
  leafShape(ctx, s * 0.52, light, dark);
  ctx.restore();
  // The bud: furled, silvery at the tip.
  ctx.save();
  ctx.translate(0, -s * 0.7);
  const bud = ctx.createLinearGradient(0, 0, 0, -s * 0.36);
  bud.addColorStop(0, wilted ? '#8C8650' : '#7FBF4A');
  bud.addColorStop(1, wilted ? '#C9C39A' : '#E8F5C8');
  ctx.fillStyle = bud;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(s * 0.11, -s * 0.1, s * 0.07, -s * 0.28, 0, -s * 0.36);
  ctx.bezierCurveTo(-s * 0.07, -s * 0.28, -s * 0.11, -s * 0.1, 0, 0);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The frame
// ---------------------------------------------------------------------------

export interface TeaDrawInput {
  lm: readonly Lm[] | null;
  rig: RigPoints;
  ds: TeaDrawState;
  debugPose: boolean;
}

function wristOf(lm: readonly Lm[], hand: Side): Lm {
  return lm[hand === 'left' ? IDX.L_WRIST : IDX.R_WRIST];
}

/** The nearer wrist toward a side (either label: a swapped pair still finds the reaching hand). */
function reachingWrist(lm: readonly Lm[], side: Side, leftDir: 1 | -1): Lm {
  const k = sideSign(side) * leftDir;
  const L = lm[IDX.L_WRIST];
  const R = lm[IDX.R_WRIST];
  return (L.x - R.x) * k >= 0 ? L : R;
}

/** The thread of light from the reaching hand to the leaves, brighter as the hand nears them. */
function drawReachThread(ctx: CanvasRenderingContext2D, lm: readonly Lm[], rig: RigPoints, side: Side, frac: number, w: number, h: number, t: number): void {
  const wr = reachingWrist(lm, side, rig.frame.leftDir);
  const leaf = leafOf(rig, side);
  const ax = wr.x * w;
  const ay = wr.y * h;
  const bx = leaf.x * w;
  const by = leaf.y * h;
  const scale = rig.trY * h;
  const near = clamp(frac, 0, 1);
  ctx.save();
  // A soft arc, bowing upward a little, dotted with motes drifting toward the leaves.
  const mx = (ax + bx) / 2;
  const my = Math.min(ay, by) - scale * 0.12;
  ctx.setLineDash([scale * 0.02, scale * 0.05]);
  ctx.lineDashOffset = -(t / 30) % (scale * 0.07);
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(255, 236, 160, 0.25 + 0.55 * near);
  ctx.lineWidth = Math.max(1.5, scale * (0.01 + 0.008 * near));
  ctx.shadowColor = 'rgba(255, 220, 120, 0.8)';
  ctx.shadowBlur = scale * 0.05;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  // The hand's own glow, swelling as it nears.
  const r = scale * (0.08 + 0.06 * near + 0.015 * Math.sin(t / 160));
  const g = ctx.createRadialGradient(ax, ay, 0, ax, ay, r);
  g.addColorStop(0, rgba(255, 244, 196, 0.75));
  g.addColorStop(0.5, rgba(255, 226, 140, 0.3 + 0.25 * near));
  g.addColorStop(1, rgba(255, 226, 140, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(ax, ay, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The sprig held in the hand, and a curved hint over the same shoulder toward the basket. */
function drawHeldSprig(ctx: CanvasRenderingContext2D, lm: readonly Lm[], rig: RigPoints, hand: Side, side: Side, w: number, h: number, t: number): void {
  const wr = wristOf(lm, hand);
  const scale = rig.trY * h;
  ctx.save();
  ctx.translate(wr.x * w, wr.y * h);
  ctx.rotate(Math.sin(t / 300) * 0.12 - sideSign(side) * rig.frame.leftDir * 0.3);
  drawSprig(ctx, scale * 0.26, 0.9);
  ctx.restore();
  // Over the shoulder: an arc from above the shoulder on that side, curling back behind the head.
  const sh = lm[side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER];
  const sx = sh.x * w;
  const sy = sh.y * h;
  const dir = sideSign(side) * rig.frame.leftDir;
  const pulse = 0.5 + 0.5 * Math.sin(t / 220);
  ctx.save();
  ctx.strokeStyle = rgba(255, 240, 190, 0.35 + 0.35 * pulse);
  ctx.lineWidth = Math.max(2, scale * 0.018);
  ctx.lineCap = 'round';
  ctx.setLineDash([scale * 0.03, scale * 0.04]);
  ctx.beginPath();
  const ox = sx + dir * scale * 0.18;
  ctx.moveTo(ox, sy - scale * 0.05);
  ctx.quadraticCurveTo(ox + dir * scale * 0.12, sy - scale * 0.5, sx - dir * scale * 0.05, sy - scale * 0.42);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function ankleOf(lm: readonly Lm[], side: Side): Lm {
  return lm[side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
}

/**
 * On one leg. Before the lift: a ring of light on the slope under the foot to
 * lift, its arc filling as the foot rises, and a small chevron pointing up.
 * Once it is up: a soft glow under the lifted foot, and a quiet ring round
 * the standing foot (calm gold while the hips are still, paler as they move).
 */
function drawOneLeg(ctx: CanvasRenderingContext2D, lm: readonly Lm[], rig: RigPoints, ds: TeaDrawState, w: number, h: number, t: number): void {
  const foot = ds.liftFoot;
  if (!foot) return;
  const scale = rig.trY * h;
  const groundY = rig.ankleY * h;
  const up = ankleOf(lm, foot);
  const stand = ankleOf(lm, foot === 'left' ? 'right' : 'left');
  if (vis(up) < 0.3 || vis(stand) < 0.3) return;
  const ux = up.x * w;
  const uy = up.y * h;
  const sx = stand.x * w;
  const rx = scale * 0.2;
  const ry = scale * 0.06;
  ctx.save();
  if (!ds.footUp) {
    const f = clamp(ds.liftFrac, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(t / 240);
    // The ring on the slope under the foot to lift.
    ctx.lineWidth = Math.max(1.5, scale * 0.016);
    ctx.strokeStyle = rgba(255, 240, 190, 0.3 + 0.2 * pulse);
    ctx.beginPath();
    ctx.ellipse(ux, groundY + ry * 0.4, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Its arc filling as the foot rises.
    if (f > 0.02) {
      ctx.strokeStyle = rgba(255, 220, 120, 0.9);
      ctx.shadowColor = 'rgba(255, 220, 120, 0.9)';
      ctx.shadowBlur = scale * 0.04;
      ctx.lineWidth = Math.max(2.5, scale * 0.024);
      ctx.beginPath();
      ctx.ellipse(ux, groundY + ry * 0.4, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // A chevron rising from the ring: lift.
    const cy = groundY - scale * (0.12 + 0.05 * pulse);
    ctx.strokeStyle = rgba(255, 236, 170, 0.55 + 0.35 * pulse);
    ctx.lineWidth = Math.max(2, scale * 0.02);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      const yy = cy - i * scale * 0.06;
      ctx.globalAlpha = 1 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(ux - scale * 0.06, yy + scale * 0.035);
      ctx.lineTo(ux, yy);
      ctx.lineTo(ux + scale * 0.06, yy + scale * 0.035);
      ctx.stroke();
    }
  } else {
    const calm = ds.steady === 'calm' ? 1 : ds.steady === 'sway' ? 0.6 : 0.3;
    // A soft lantern-glow under the lifted foot.
    const g = ctx.createRadialGradient(ux, uy + scale * 0.05, 0, ux, uy + scale * 0.05, scale * 0.22);
    g.addColorStop(0, rgba(255, 238, 180, 0.55));
    g.addColorStop(0.5, rgba(255, 220, 130, 0.22));
    g.addColorStop(1, rgba(255, 220, 130, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ux, uy + scale * 0.05, scale * 0.22, 0, Math.PI * 2);
    ctx.fill();
    // The standing foot, rooted: a quiet ring on the slope.
    ctx.strokeStyle = rgba(255, 222, 130, 0.35 + 0.5 * calm);
    ctx.shadowColor = rgba(255, 220, 120, 0.8 * calm);
    ctx.shadowBlur = scale * 0.05 * calm;
    ctx.lineWidth = Math.max(2, scale * 0.02);
    ctx.beginPath();
    ctx.ellipse(sx, groundY + ry * 0.4, rx * (0.95 + 0.04 * Math.sin(t / 500)), ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTeaFrame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, fx: TeaFx, s: TeaDrawInput): void {
  const { lm, rig, ds } = s;
  if (lm) {
    // On the Ridge the round keeps `liftFoot` through the turn too, while the foot is meant to stay up.
    if (ds.liftFoot && (ds.stage === 'lift' || ds.stage === 'reach' || ds.stage === 'turn')) drawOneLeg(ctx, lm, rig, ds, w, h, t);
    if (ds.stage === 'reach' && ds.side) drawReachThread(ctx, lm, rig, ds.side, ds.reachFrac, w, h, t);
    if (ds.stage === 'turn' && ds.hand && ds.side && ds.leafState === 'plucked') drawHeldSprig(ctx, lm, rig, ds.hand, ds.side, w, h, t);
    if (s.debugPose) drawDebugPose(ctx, lm, w, h);
  }
  drawParticles(ctx, fx, t);
}

function drawDebugPose(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 255, 180, 0.9)';
  for (let i = 0; i < Math.min(33, lm.length); i++) {
    if (vis(lm[i]) < 0.3) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A soft morning-gold outline of the body while the camera measures it, a fresh-green glow at the hands. */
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
  ctx.shadowColor = 'rgba(250, 226, 150, 0.85)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255, 246, 214, 0.72)';
  ctx.lineWidth = Math.max(3, h * 0.005);
  for (const [a, b] of pairs) {
    if (vis(lm[a]) < 0.4 || vis(lm[b]) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.shadowColor = 'rgba(190, 240, 140, 0.9)';
  ctx.fillStyle = 'rgba(222, 246, 180, 0.95)';
  for (const i of [IDX.L_WRIST, IDX.R_WRIST, IDX.L_ANKLE, IDX.R_ANKLE]) {
    if (vis(lm[i]) < 0.4) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, Math.max(4, h * 0.007), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The 3-2-1, counter-mirrored so it reads correctly, with a sprig of tea unfurling behind the numeral. */
export function drawTeaCountdown(
  ctx: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, cx: number, cy: number, t: number,
  /** The width the player can see (an object-cover crop shows less than the frame), px. */
  visibleW: number = w,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 30, 22, 0.45)';
  ctx.fillRect(0, 0, w, h);
  const r = h * 0.12;
  const beat = (t % 1000) / 1000;
  const scale = 1 + 0.12 * Math.max(0, 1 - beat * 3);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  halo.addColorStop(0, 'rgba(240, 230, 160, 0.32)');
  halo.addColorStop(1, 'rgba(240, 230, 160, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  // The sprig unfurls a little more with each count.
  ctx.save();
  ctx.translate(cx, cy + r * 1.05);
  const open = Math.min(1, (4 - n) / 3 + beat / 3);
  drawSprig(ctx, r * (1.1 + 0.35 * open) * scale, 0.5 + 0.5 * open);
  ctx.restore();
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Georgia's lining figures: a display serif's old-style 1 can read as an I.
  ctx.font = `700 ${Math.round(h * 0.11 * scale)}px Georgia, 'Times New Roman', serif`;
  ctx.lineWidth = Math.max(4, h * 0.008);
  ctx.strokeStyle = 'rgba(16, 59, 44, 0.9)';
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
  ctx.fillStyle = '#F6FBF2';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 8;
  lines.forEach((l, i) => ctx.fillText(l, 0, r * 1.75 + i * size * 1.2));
  ctx.restore();
}
