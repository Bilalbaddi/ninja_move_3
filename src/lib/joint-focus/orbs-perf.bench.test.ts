/**
 * orbs-perf.bench.test.ts — per-frame JS cost of the Joint Focus layer BEFORE
 * (spotlight + particles) and AFTER (the same + the orb layer: ingest, render,
 * draw), over 2000 frames at 60 fps with a live cue/burst/red cycle.
 *
 * Same honesty note as lib/fun/perf-budget.bench.test.ts: jsdom has no 2D
 * backend, so drawing calls are no-ops. These numbers are the JS-logic cost
 * only, a lower bound; real paint cost needs a device pass. The one hard
 * assertion is the layer's ~3 ms/frame budget on the JS side.
 */
import { describe, it, expect } from 'vitest';
import { SpotlightRenderer } from './spotlight';
import { ParticlePool } from '@/lib/fun/particles';
import { GameEventBus } from '@/lib/fun/event-bus';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { createOrbRuntime } from './orb-runtime';
import type { OrbRules } from './orbs';

const rules: OrbRules = {
  gameId: 'bench', landmarks: [23, 24, 25, 26], initialStage: 'a', sounds: {}, dimGreenWhileRed: true,
  plan(_stage, ctx) {
    const hip = ctx.lm(24);
    if (!hip) return null;
    return {
      anchors: [24, 26],
      orbs: [{ id: 'o', kind: 'target', x: hip.x - 0.1, y: hip.y + 0.15, radius: 0.07, label: 'Right leg back' }],
      red: { shape: 'zone', x: hip.x + 0.1, y: hip.y, w: 0.08, h: 0.13, label: 'Hips steady' },
    };
  },
};

function lm(i: number) {
  const a = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  a[23] = { x: 0.45 + 0.02 * Math.sin(i / 9), y: 0.55, visibility: 1 };
  a[24] = { x: 0.55 + 0.02 * Math.sin(i / 9), y: 0.55, visibility: 1 };
  a[25] = { x: 0.45, y: 0.7, visibility: 1 };
  a[26] = { x: 0.55, y: 0.7, visibility: 1 };
  return a;
}

function run(withOrbs: boolean): { avg: number; p95: number; max: number } {
  const spotlight = new SpotlightRenderer();
  const particles = new ParticlePool(48);
  const bus = new GameEventBus();
  const ctx = createFakeCanvasContext();
  const rt = withOrbs
    ? createOrbRuntime({ bus, rules, scale: { unit: 0.15, thighLen: 0.15, armLen: 0.25, shoulderWidth: 0.2 }, reducedMotion: () => false, isMuted: () => true, particles, playTone: () => {} })
    : null;
  const W = 1280, H = 720;
  const times: number[] = [];
  let now = 0;
  for (let i = 0; i < 2000; i++) {
    now += 16.67;
    if (i % 90 === 0) bus.emit('cue', { cueId: `c${i}`, calledSide: 'RIGHT', windowMs: 1500 });
    if (i % 90 === 60) bus.emit('repScored', { cueId: `c${i - 60}` });
    if (i % 90 === 30) bus.emit('compensation', { kind: 'lean', active: true });
    if (i % 90 === 45) bus.emit('compensation', { kind: 'lean', active: false });
    const sample = { lm: lm(i), atMs: now };
    const start = performance.now();
    ctx.clearRect(0, 0, W, H);
    const s = sample.lm;
    const rendered = spotlight.update(now, ['a', 'b'], [
      { jointId: 'a', x: s[24].x, y: s[24].y, visibility: 1 },
      { jointId: 'b', x: s[26].x, y: s[26].y, visibility: 1 },
    ]);
    for (const r of rendered) { ctx.beginPath(); ctx.arc(r.x * W, r.y * H, 20, 0, 6.28); ctx.stroke(); }
    if (rt) rt.frame(ctx, W, H, now, sample);
    particles.update(16.67);
    particles.forEachActive((p) => { ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 3, 0, 6.28); ctx.fill(); });
    times.push(performance.now() - start);
  }
  const sorted = [...times].sort((a, b) => a - b);
  return { avg: times.reduce((a, b) => a + b, 0) / times.length, p95: sorted[Math.floor(times.length * 0.95)], max: sorted[sorted.length - 1] };
}

describe('Joint Focus per-frame cost, before vs after the orb layer (JS-only lower bound)', () => {
  it('stays within the ~3 ms/frame budget and reports the numbers', () => {
    run(false); run(true); // warm the JIT
    const before = run(false);
    const after = run(true);
    // eslint-disable-next-line no-console
    console.log(`[perf-orbs] BEFORE spotlight+particles: avg ${before.avg.toFixed(4)} ms, p95 ${before.p95.toFixed(4)} ms, max ${before.max.toFixed(3)} ms`);
    // eslint-disable-next-line no-console
    console.log(`[perf-orbs] AFTER  + orb layer:        avg ${after.avg.toFixed(4)} ms, p95 ${after.p95.toFixed(4)} ms, max ${after.max.toFixed(3)} ms`);
    expect(after.avg).toBeLessThan(3);
    expect(after.p95).toBeLessThan(3);
  });
});
