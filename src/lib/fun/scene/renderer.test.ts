import { describe, it, expect, beforeEach } from 'vitest';
import { CROSSFADE_MS, SceneRenderer, hexToRgba, type SceneFrameInput } from './renderer';
import { ATMOSPHERE_MAX_ALPHA, BACKDROP_MAX_ALPHA } from './safe-rect';
import { fixtureScene, installFakePath2D, makeFakeCtx, FakePath2D } from './test-utils';

beforeEach(() => { installFakePath2D(); });

const frameIn = (nowMs: number, over: Partial<SceneFrameInput> = {}): SceneFrameInput => ({
  nowMs, dtMs: 16, intensity: 0.3, finale: 0, reduced: false, quality: 3, sceneOn: true, ...over,
});

describe('SceneRenderer', () => {
  it('clips atmosphere to the bands and elements to the safe cells, in that order, balanced by save/restore', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx, calls } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    calls.length = 0;
    r.frame(ctx, frameIn(100));
    const names = calls.map((c) => c.name);
    const clips = calls.filter((c) => c.name === 'clip');
    expect(clips).toHaveLength(2);
    expect(names.filter((n) => n === 'save').length).toBe(names.filter((n) => n === 'restore').length);
    // The element clip is built from the safe cells; the first clip from the two bands only.
    const bandOps = (clips[0].args[0] as FakePath2D).ops.filter((o) => o.startsWith('rect'));
    const safeOps = (clips[1].args[0] as FakePath2D).ops.filter((o) => o.startsWith('rect'));
    expect(bandOps).toHaveLength(2);
    expect(safeOps.length).toBe(r.safeCells.length);
    // Every element draw call happens after the second clip.
    const secondClip = names.indexOf('clip', names.indexOf('clip') + 1);
    const firstRidgeFill = names.findIndex((n, i) => n === 'fill' && i > secondClip);
    expect(firstRidgeFill).toBeGreaterThan(secondClip);
    expect(r.safeCells.length).toBeGreaterThan(0);
  });

  it('never draws a backdrop layer above the alpha caps', () => {
    const scene = fixtureScene({
      backdrop: [
        { kind: 'sky', band: 'top', alpha: 0.99 },
        { kind: 'ridge', band: 'bottom', profile: 'dunes', color: 'ground', alpha: 0.99, heightFrac: 0.05, baseFrac: 0.6, parallax: 0, seed: 1 },
      ],
      goal: { ...fixtureScene().goal!, kind: 'rows', you: undefined, foe: undefined, mid: undefined },
    });
    const r = new SceneRenderer(scene, false);
    const { ctx } = makeFakeCtx();
    const seen: number[] = [];
    const store = ctx as unknown as { globalAlpha: number };
    let a = 1;
    Object.defineProperty(store, 'globalAlpha', { get: () => a, set: (v: number) => { a = v; seen.push(v); } });
    r.resize(ctx, 375, 812);
    r.frame(ctx, frameIn(50));
    // The first alpha written is the sky's, the second the vignette's, then the ridge's.
    expect(seen[0]).toBeLessThanOrEqual(ATMOSPHERE_MAX_ALPHA + 1e-9);
    expect(seen.some((v) => Math.abs(v - BACKDROP_MAX_ALPHA) < 1e-9)).toBe(true);
    expect(seen.every((v) => v <= 1)).toBe(true);
  });

  it('cross-fades over 800 ms: two passes mid-fade, one pass after', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx, calls } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    r.setTarget(1, 1, 1000);
    calls.length = 0;
    r.frame(ctx, frameIn(1400));
    const midFills = calls.filter((c) => c.name === 'createLinearGradient').length; // none per frame: built at resize
    expect(midFills).toBe(0);
    const midSaves = calls.filter((c) => c.name === 'save').length;
    calls.length = 0;
    r.frame(ctx, frameIn(1000 + CROSSFADE_MS + 10));
    const doneSaves = calls.filter((c) => c.name === 'save').length;
    expect(midSaves).toBeGreaterThan(doneSaves);
  });

  it('builds all geometry at resize and allocates no gradients or paths per frame', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx, calls } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    expect(calls.some((c) => c.name === 'createLinearGradient')).toBe(true);
    calls.length = 0;
    const made: unknown[] = [];
    const Orig = globalThis.Path2D;
    (globalThis as unknown as { Path2D: unknown }).Path2D = class extends FakePath2D { constructor() { super(); made.push(1); } };
    for (let i = 0; i < 120; i++) r.frame(ctx, frameIn(i * 16));
    (globalThis as unknown as { Path2D: unknown }).Path2D = Orig;
    expect(made).toHaveLength(0);
    expect(calls.some((c) => c.name === 'createLinearGradient' || c.name === 'createRadialGradient')).toBe(false);
  });

  it('the goal model moves with events and drifts back (soft catch-up both ways)', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const v0 = r.goalValue;
    r.onClean(0); r.onClean(0);
    expect(r.goalValue).toBeGreaterThan(v0);
    r.onMiss(0);
    expect(r.goalValue).toBeLessThan(v0 + 0.1);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    for (let t = 0; t < 40000; t += 16) r.frame(ctx, frameIn(t));
    expect(Math.abs(r.goalValue - 0.5)).toBeLessThan(0.05);
    expect(r.cleanCount).toBe(2);
    expect(r.missCount).toBe(1);
  });

  it('stays quiet when the scene is off and survives every act/finale/reduced/quality combination', () => {
    const r = new SceneRenderer(fixtureScene(), true);
    const { ctx, calls } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    calls.length = 0;
    r.frame(ctx, frameIn(0, { sceneOn: false }));
    expect(calls).toHaveLength(0);
    r.ambientLevel = 1;
    r.startCosmetic('dot', 0);
    for (const reduced of [false, true]) for (const quality of [0, 1, 2, 3]) {
      for (let p = 0; p < 4; p++) {
        r.setTarget(p, p % 3, p * 1000);
        expect(() => r.frame(ctx, frameIn(p * 1000 + 100, { reduced, quality }))).not.toThrow();
      }
    }
  });

  it('every goal kind draws without throwing', () => {
    for (const kind of ['tug', 'lane-race', 'foe-line', 'rows', 'creep'] as const) {
      const base = fixtureScene();
      const r = new SceneRenderer({ ...base, goal: { ...base.goal!, kind, count: 4 } }, true);
      const { ctx } = makeFakeCtx();
      r.resize(ctx, 375, 812);
      r.onClean(0); r.onMiss(10); r.onFoeSurprise(); r.addRipple(0.5, 0.8, 0);
      expect(() => { for (let t = 0; t < 2000; t += 16) r.frame(ctx, frameIn(t)); }).not.toThrow();
    }
  });

  it('hexToRgba parses 6-digit hex', () => {
    expect(hexToRgba('#FF8000', 0.5)).toBe('rgba(255,128,0,0.5)');
  });
});
