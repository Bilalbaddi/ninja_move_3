import { describe, expect, it } from 'vitest';
import {
  createMangoFx, drawBodyLight, drawHangingMango, drawMango, drawMangoCountdown, drawMangoFrame, fxDust, fxGolden, fxPluck,
  fxShower, hexRgb, mixRgb, rgba,
} from './mango-fx';
import { bodyFrame } from './mango-test-body';

/**
 * A canvas context that throws, like a real browser does for gradients, on a
 * colour it cannot parse; and records every colour it was given.
 */
function strictContext(): { ctx: CanvasRenderingContext2D; colours: string[] } {
  const colours: string[] = [];
  const valid = (c: unknown) => {
    if (typeof c !== 'string') return true; // a gradient object
    const ok = /^#[0-9a-f]{3,8}$/i.test(c)
      || /^rgba?\(\s*\d{1,3}(\.\d+)?\s*,\s*\d{1,3}(\.\d+)?\s*,\s*\d{1,3}(\.\d+)?\s*(,\s*(0|1|0?\.\d+|1\.0+)\s*)?\)$/.test(c)
      || /^[a-z]+$/i.test(c);
    if (!ok) throw new Error(`invalid colour: ${c}`);
    colours.push(c);
    return true;
  };
  const gradient = () => ({ addColorStop: (o: number, c: string) => { if (!(o >= 0 && o <= 1)) throw new Error(`bad stop ${o}`); valid(c); } });
  const noop = () => {};
  const target: Record<string, unknown> = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop, ellipse: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, fill: noop, stroke: noop, clearRect: noop, fillRect: noop, fillText: noop,
    strokeText: noop, clip: noop, scale: noop, translate: noop, rotate: noop, setLineDash: noop,
    createLinearGradient: gradient, createRadialGradient: (...a: number[]) => {
      if (a.some(v => !Number.isFinite(v)) || a[2] < 0 || a[5] < 0) throw new Error(`bad radial gradient ${a.join(',')}`);
      return gradient();
    },
  };
  const ctx = new Proxy(target, {
    set(t, k, v) {
      if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') valid(v);
      t[k as string] = v;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, colours };
}

describe('mango-fx colours', () => {
  it('mixes channels into a valid colour, whatever the inputs', () => {
    expect(rgba(mixRgb(hexRgb('#000000'), hexRgb('#FFFFFF'), 0.5), 1)).toBe('rgba(128, 128, 128, 1.000)');
    expect(rgba(mixRgb(hexRgb('#102030'), hexRgb('#FFFFFF'), Number.NaN), 0.5)).toBe('rgba(16, 32, 48, 0.500)');
    expect(rgba([300, -5, 12.6], 2)).toBe('rgba(255, 0, 13, 1.000)');
  });

  it('draws a mango at every ripeness and every shade of gold with valid colours', () => {
    const { ctx } = strictContext();
    for (const ripe of [0, 0.5, 1]) for (const gold of [0, 0.3, 1]) drawMango(ctx, 100, 100, 20, 0.2, ripe, gold);
  });

  it('draws the hanging mango, the countdown and the calibration light', () => {
    const { ctx } = strictContext();
    drawHangingMango(ctx, 360, 200, 24, 0, 1234, true);
    drawHangingMango(ctx, 360, 200, 24, 0, 1234, false);
    drawMangoCountdown(ctx, 720, 1280, 3, 'Jump for the glowing mango', 360, 640, 400);
    drawBodyLight(ctx, bodyFrame(), 720, 1280);
  });

  it('draws a whole play frame in every state, with every particle kind alive', () => {
    const { ctx } = strictContext();
    const fx = createMangoFx();
    fxPluck(fx, 360, 200, 300, 0);
    fxDust(fx, 360, 1100, 300, 0);
    fxGolden(fx, 360, 600, 300, 0);
    fxShower(fx, 720, 1280, 0);
    const lm = bodyFrame({ arms: 'chest', depth: 0.7 });
    for (const t of [10, 300, 900, 2500]) {
      for (const held of ['none', 'held', 'golden'] as const) {
        drawMangoFrame(ctx, 720, 1280, t, fx, {
          lm, LLpx: 340, target: { x: 0.5, y: 0.17, r: 0.023, glow: true }, held, holdFrac: 0.6, depth: 0.7,
          standHipY: 0.61, standKneeY: 0.745, leftDir: 1, floorY: 0.88, topY: 0, debugPose: true,
        });
      }
    }
  });
});
