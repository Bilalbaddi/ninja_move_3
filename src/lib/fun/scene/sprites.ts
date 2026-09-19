/**
 * sprites.ts — draws a theme's `VectorSprite` with canvas primitives. No bitmap,
 * no allocation per call: the ops arrays are the theme's own, read in place.
 */
import type { ActPalette, PoseChannel, VectorSprite } from './types';

/** Animated pose channels, each 0..1. One object per actor, mutated in place by the renderer. */
export type Pose = Record<PoseChannel, number>;

export function makePose(): Pose {
  return { strike: 0, lunge: 0, sway: 0, bob: 0, pulse: 0 };
}

const DEG = Math.PI / 180;

type RoundRectCtx = CanvasRenderingContext2D & {
  roundRect?: (x: number, y: number, w: number, h: number, r: number) => void;
};

/**
 * Draws `sp` with its origin (bottom-centre) at (x, y), scaled so its nominal
 * height (100 units) becomes `heightPx`. `alpha` multiplies every op's own alpha.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D, sp: VectorSprite, x: number, y: number, heightPx: number,
  pal: ActPalette, alpha: number, pose: Pose, flip = false,
): void {
  if (alpha <= 0.003) return;
  const s = heightPx / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  const ops = sp.ops;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    ctx.globalAlpha = alpha * (op.alpha ?? 1);
    const rot = op.rot;
    if (rot) {
      ctx.save();
      ctx.translate(rot.px, rot.py);
      ctx.rotate(rot.deg * DEG * pose[rot.ch]);
      ctx.translate(-rot.px, -rot.py);
    }
    if (op.t === 'poly') {
      ctx.fillStyle = pal[op.fill];
      ctx.beginPath();
      ctx.moveTo(op.pts[0], op.pts[1]);
      for (let k = 2; k < op.pts.length; k += 2) ctx.lineTo(op.pts[k], op.pts[k + 1]);
      ctx.closePath();
      ctx.fill();
    } else if (op.t === 'ell') {
      ctx.fillStyle = pal[op.fill];
      ctx.beginPath();
      ctx.ellipse(op.cx, op.cy, op.rx, op.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (op.t === 'rect') {
      ctx.fillStyle = pal[op.fill];
      const rr = ctx as RoundRectCtx;
      if (op.r && typeof rr.roundRect === 'function') {
        ctx.beginPath();
        rr.roundRect(op.x, op.y, op.w, op.h, op.r);
        ctx.fill();
      } else {
        ctx.fillRect(op.x, op.y, op.w, op.h);
      }
    } else {
      ctx.strokeStyle = pal[op.stroke];
      ctx.lineWidth = op.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(op.pts[0], op.pts[1]);
      for (let k = 2; k < op.pts.length; k += 2) ctx.lineTo(op.pts[k], op.pts[k + 1]);
      ctx.stroke();
    }
    if (rot) ctx.restore();
  }
  ctx.restore();
}
