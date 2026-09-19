import { describe, it, expect, beforeEach } from 'vitest';
import { FlashGuard, MAX_FLASHES_PER_SECOND, MAX_OSCILLATION_HZ, oscillate01 } from './flash-guard';
import { QualityGovernor, STEP_DOWN_FPS } from './quality';
import {
  BACKDROP_MAX_ALPHA, BOTTOM_BAND_START, CENTRE_CUE, MESSAGE_SLOT_TOP, TOP_BAND_END, buildBandCells, buildSafeCells,
  keepOutRects, rectWithinCells, rectsIntersect, assertRectSafe,
} from './safe-rect';
import { isSceneEnabled } from './scene-flag';
import { SCENE_HUD_EXTRA } from './safe-rect';
import { HUD_REF_HEIGHT, HUD_REF_WIDTH, PAUSE_REGION, HUD_TOP_CENTRE, HUD_ROW2_LEFT } from '@/lib/game/hud-regions';
import { arcFillFrom } from '@/lib/joint-focus/range-arc';

describe('FlashGuard — at most 3 luminance changes in any second', () => {
  it('grants 3 then refuses until the oldest is a second old', () => {
    const g = new FlashGuard();
    expect([0, 100, 200].map((t) => g.tryFlash(t))).toEqual([true, true, true]);
    expect(g.tryFlash(300)).toBe(false);
    expect(g.tryFlash(999)).toBe(false);
    expect(g.tryFlash(1000)).toBe(true);
  });
  it('holds under a 0.5 s cue cadence and a 0.1 s hammering, in every sliding window', () => {
    for (const step of [500, 250, 100, 33]) {
      const g = new FlashGuard();
      const granted: number[] = [];
      for (let t = 0; t <= 20000; t += step) if (g.tryFlash(t)) granted.push(t);
      for (let i = 0; i < granted.length; i++) {
        const inWindow = granted.filter((t) => t >= granted[i] && t < granted[i] + 1000).length;
        expect(inWindow).toBeLessThanOrEqual(MAX_FLASHES_PER_SECOND);
      }
    }
  });
  it('clamps ambient oscillation to 2 Hz', () => {
    expect(MAX_OSCILLATION_HZ).toBeLessThanOrEqual(3);
    // 20 Hz asked, 2 Hz delivered: a 2 Hz period is 500 ms, so its peak (125 ms) and trough (375 ms) are opposite.
    const a = oscillate01(125, 20); const b = oscillate01(375, 20);
    expect(Math.abs(a - b)).toBeGreaterThan(0.9);
    let crossings = 0; let prev = oscillate01(0, 20) > 0.5;
    for (let t = 1; t <= 1000; t++) { const cur = oscillate01(t, 20) > 0.5; if (cur !== prev) crossings++; prev = cur; }
    expect(crossings / 2).toBeLessThanOrEqual(MAX_OSCILLATION_HZ + 0.5);
  });
});

describe('QualityGovernor — automatic step-down under ~40 fps', () => {
  it('holds level 3 at 60 fps', () => {
    const q = new QualityGovernor();
    for (let i = 0; i < 600; i++) q.update(16.7);
    expect(q.level).toBe(3);
    expect(q.particleScale).toBe(1);
  });
  it('steps down when the rate stays under the threshold, never below 0, never back up', () => {
    const q = new QualityGovernor();
    const dt = 1000 / (STEP_DOWN_FPS - 10);
    for (let i = 0; i < 300; i++) q.update(dt);
    expect(q.level).toBeLessThan(3);
    const lowered = q.level;
    for (let i = 0; i < 2000; i++) q.update(dt);
    expect(q.level).toBe(0);
    for (let i = 0; i < 600; i++) q.update(16);
    expect(q.level).toBe(0);
    expect(lowered).toBeGreaterThanOrEqual(0);
    expect(q.particleScale).toBeLessThan(1);
  });
  it('ignores one hitch', () => {
    const q = new QualityGovernor();
    for (let i = 0; i < 100; i++) q.update(16.7);
    q.update(240);
    for (let i = 0; i < 100; i++) q.update(16.7);
    expect(q.level).toBe(3);
  });
});

describe('safe rect — where the world may draw', () => {
  it('the top band ends above the message slot', () => {
    expect(TOP_BAND_END).toBeLessThanOrEqual(MESSAGE_SLOT_TOP);
  });
  for (const mirrored of [true, false]) {
    it(`no safe cell touches a HUD region or the centre cue region (mirrored=${mirrored})`, () => {
      const cells = buildSafeCells(mirrored);
      const keep = keepOutRects(mirrored);
      expect(cells.length).toBeGreaterThan(0);
      for (const c of cells) for (const k of keep) expect(rectsIntersect(c, k)).toBe(false);
      for (const c of cells) expect(rectsIntersect(c, CENTRE_CUE)).toBe(false);
    });
  }
  it('the keep-outs really include the declared HUD regions (pause, timer, chips) and the body map', () => {
    const keep = keepOutRects(false);
    const norm = (r: { x: number; y: number; w: number; h: number }) => ({
      x: r.x / HUD_REF_WIDTH, y: r.y / HUD_REF_HEIGHT, w: r.w / HUD_REF_WIDTH, h: r.h / HUD_REF_HEIGHT,
    });
    for (const r of [PAUSE_REGION, HUD_TOP_CENTRE, HUD_ROW2_LEFT, ...SCENE_HUD_EXTRA]) {
      const n = norm(r);
      expect(keep.some((k) => Math.abs(k.x - n.x) < 1e-9 && Math.abs(k.y - n.y) < 1e-9)).toBe(true);
    }
  });
  it('a mirrored canvas flips x for the keep-outs', () => {
    const a = keepOutRects(false)[0]; const b = keepOutRects(true)[0];
    expect(a.x + a.w + b.x).toBeCloseTo(1, 6);
  });
  it('assertRectSafe throws inside a HUD region and passes in the free bottom strip', () => {
    expect(() => assertRectSafe({ x: 0.05, y: 0.05, w: 0.1, h: 0.05 }, false, 'in-pause')).toThrow();
    expect(() => assertRectSafe({ x: 0.3, y: 0.3, w: 0.1, h: 0.1 }, false, 'centre')).toThrow();
    expect(() => assertRectSafe({ x: 0.4, y: 0.72, w: 0.2, h: 0.08 }, false, 'strip')).not.toThrow();
  });
  it('the bottom strip and the edge strips are usable; the middle band belongs to the camera', () => {
    const cells = buildSafeCells(false);
    expect(rectWithinCells({ x: 0.4, y: 0.72, w: 0.2, h: 0.08 }, cells)).toBe(true);
    expect(rectWithinCells({ x: 0.02, y: 0.35, w: 0.08, h: 0.3 }, cells)).toBe(true);
    expect(rectWithinCells({ x: 0.4, y: 0.4, w: 0.2, h: 0.1 }, cells)).toBe(false);
    expect(BOTTOM_BAND_START).toBeGreaterThan(TOP_BAND_END);
  });
  it('atmosphere bands never enter the centre', () => {
    for (const b of buildBandCells()) expect(rectsIntersect(b, CENTRE_CUE)).toBe(false);
  });
  it('alpha ceiling for the backdrop is 0.55', () => { expect(BACKDROP_MAX_ALPHA).toBeLessThanOrEqual(0.55); });
});

describe('?scene=0', () => {
  beforeEach(() => { window.history.pushState({}, '', '/'); });
  it('is on by default and off only for scene=0, independent of fun=0', () => {
    expect(isSceneEnabled()).toBe(true);
    window.history.pushState({}, '', '/?scene=0');
    expect(isSceneEnabled()).toBe(false);
    window.history.pushState({}, '', '/?fun=0');
    expect(isSceneEnabled()).toBe(true);
  });
});

describe('range arc reads the engine value without computing one', () => {
  it('maps the engine fraction 1:1, clamped, null when absent', () => {
    expect(arcFillFrom(null)).toBeNull();
    expect(arcFillFrom(undefined)).toBeNull();
    expect(arcFillFrom(0.42)).toBeCloseTo(0.42, 9);
    expect(arcFillFrom(3)).toBe(1);
    expect(arcFillFrom(-1)).toBe(0);
    expect(arcFillFrom(Number.NaN)).toBeNull();
  });
});
