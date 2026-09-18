/**
 * perf-budget.bench.test.ts — a computational proxy for Section 7's ≤3ms/
 * frame budget, run against the ACTUAL production code (SpotlightRenderer,
 * ParticlePool) driving a real <canvas> 2D context via jsdom.
 *
 * HONESTY NOTE: this sandbox has no camera and no way to launch a real
 * browser tab, so this is NOT the "render fps, pose fps before/after, in a
 * browser run" measurement Phase 3 asked for — that still needs a real
 * device pass (Section 12). What this DOES measure: the actual JS cost of
 * every function call game-layer.tsx's funRenderLoop makes per frame,
 * timed with performance.now(), many times over. jsdom has no real <canvas>
 * 2D backend at all (no native `canvas` package installed), so this uses
 * the SAME no-op canvas stub the rest of this game's tests use — meaning
 * the numbers below are JS-logic cost ONLY, with ZERO real paint/GPU cost
 * included. Real-device numbers will be higher, not lower, than these.
 *
 * Not a correctness gate — no hard pass/fail threshold, since "how fast is
 * this machine" isn't something a test suite should assert. It reports
 * numbers for the Phase 3 report and flags the specific things Section 7
 * asked to verify: no allocation growth in the hot path, and a hard
 * particle cap.
 */
import { describe, it, expect } from 'vitest';
import { SpotlightRenderer } from '@/lib/joint-focus/spotlight';
import { ParticlePool } from '@/lib/fun/particles';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';

describe('fun + Joint Focus per-frame cost (computational proxy — see file header)', () => {
  it('reports average per-frame cost of the real spotlight + particle update/draw path over 1000 frames', () => {
    const spotlight = new SpotlightRenderer();
    const particles = new ParticlePool(48);
    const canvas = { width: 1280, height: 720 };
    const ctx = createFakeCanvasContext();

    const FRAME_COUNT = 1000;
    let now = 0;
    const times: number[] = [];

    for (let i = 0; i < FRAME_COUNT; i++) {
      now += 16.67; // simulated 60fps timestep
      const start = performance.now();

      const activeLeg = i % 2 === 0 ? 'LEFT' : 'RIGHT';
      const hipX = 0.4 + 0.05 * Math.sin(i / 10);
      const jointIds = activeLeg === 'LEFT' ? ['leftHip', 'leftKnee'] : ['rightHip', 'rightKnee'];
      const rendered = spotlight.update(now, jointIds, [
        { jointId: jointIds[0], x: hipX, y: 0.5, visibility: 1 },
        { jointId: jointIds[1], x: hipX - 0.05, y: 0.65, visibility: 1 },
      ]);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const r of rendered) {
        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.beginPath();
        ctx.arc(r.x * canvas.width, r.y * canvas.height, 20, 0, Math.PI * 2);
        ctx.strokeStyle = '#00E5CC';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      if (i % 50 === 0) {
        particles.spawn({ x: 0.5, y: 0.5, vx: 10, vy: -40, lifeMs: 600, kind: 'burst' });
      }
      particles.update(16.67);
      particles.forEachActive((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x * canvas.width, p.y * canvas.height, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      times.push(performance.now() - start);
    }

    const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
    const maxMs = Math.max(...times);
    const p95 = [...times].sort((a, b) => a - b)[Math.floor(times.length * 0.95)];

    // eslint-disable-next-line no-console
    console.log(`[perf] fun+joint-focus render step over ${FRAME_COUNT} frames — avg ${avgMs.toFixed(3)}ms, p95 ${p95.toFixed(3)}ms, max ${maxMs.toFixed(3)}ms (jsdom canvas stub — a lower bound, not a real-device number)`);

    // Sanity, not a device benchmark: this should be comfortably fast even
    // as a lower bound, and the particle pool must never exceed its cap.
    expect(particles.activeCount).toBeLessThanOrEqual(48);
    expect(Number.isFinite(avgMs)).toBe(true);
  });

  it('ParticlePool.spawn never grows the pool\'s own particle-object count beyond its capacity, even under sustained spawning', () => {
    const pool = new ParticlePool(32);
    const seen = new Set<object>();
    for (let i = 0; i < 5000; i++) {
      const p = pool.spawn({ x: 0, y: 0, vx: 0, vy: 0, lifeMs: 1, kind: 'x' });
      seen.add(p);
      pool.update(2); // outlives lifeMs=1 every time, so slots keep freeing up
    }
    expect(seen.size).toBeLessThanOrEqual(32);
  });
});
