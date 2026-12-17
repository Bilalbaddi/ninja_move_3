/**
 * stake-resolution.test.ts — warmth against cold resolves inside the run: on the final march the
 * frost settles where it ended and holds; the stake draws no numeral; and it appears in no
 * scoring path.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { createFrost, frostTarget, settleFrost, stepFrost, warmFrost } from '../frost';
import { createGorgePainter } from '../gorge-painter';
import { FINAL_MARCH_CUE_ID } from '../game-layer';
import { ZANSKAR_FROST, ZANSKAR_LIGHT } from '@/config/games/zanskar-ice-crossing.scene';
import { REACHABLE_FROZEN_MARCHES, _buildFrozenSchedule, GAME } from '@/games/zanskar-ice-crossing/activity';
import { installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import { EDGE_STRIP } from '@/lib/fun/scene/safe-rect';
import type { WorldPaintFrame } from '@/lib/fun/scene/world-runtime';

const CFG = ZANSKAR_FROST.model;
const UP = { hipLineDown: false, liveLiftFrac: null };
const DOWN = { hipLineDown: true, liveLiftFrac: null };

function run(m: ReturnType<typeof createFrost>, sig: typeof UP, fromMs: number, forMs: number): number {
  let t = fromMs;
  for (; t < fromMs + forMs; t += 16) stepFrost(m, sig, t, 16, CFG);
  return t;
}

describe('stake-resolution — the frost', () => {
  it('creeps in while the hips are down, and warmth from a clean march pushes it back over ~900 ms, never a snap', () => {
    const m = createFrost(CFG);
    let t = run(m, DOWN, 0, 4000);
    expect(m.level).toBeGreaterThan(0.9);
    // Creeping, not snapping: after one frame of hips-down from rest it has barely moved.
    const fresh = createFrost(CFG);
    stepFrost(fresh, DOWN, 0, 16, CFG);
    expect(fresh.level).toBeLessThan(CFG.baseCold + 0.05);

    warmFrost(m, t);
    const before = m.level;
    stepFrost(m, UP, t + 16, 16, CFG);
    expect(m.level).toBeLessThan(before);
    expect(m.level).toBeGreaterThan(before * 0.8); // eased, not snapped
    t = run(m, UP, t + 32, CFG.warmthPushMs);
    expect(m.level).toBeLessThan(0.05);
  });

  it('the live lift signal answers the body between scored events: lifting toward the mark eases the cold', () => {
    expect(frostTarget({ hipLineDown: false, liveLiftFrac: 1 }, CFG)).toBeLessThan(frostTarget({ hipLineDown: false, liveLiftFrac: 0 }, CFG));
    expect(frostTarget({ hipLineDown: false, liveLiftFrac: 0.5 }, CFG)).toBeLessThan(CFG.baseCold);
    expect(frostTarget(DOWN, CFG)).toBe(1);
  });

  it('settles on the final march and holds: nothing moves it afterwards, not the hips, not warmth', () => {
    const m = createFrost(CFG);
    run(m, DOWN, 0, 1500);
    settleFrost(m);
    const held = m.level;
    run(m, DOWN, 1500, 3000);
    expect(m.level).toBe(held);
    warmFrost(m, 5000);
    run(m, UP, 5000, 3000);
    expect(m.level).toBe(held);
    settleFrost(m); // idempotent
    expect(m.level).toBe(held);
  });

  it("the final march is the engine's own last REACHABLE Frozen Crossing march — derived, not typed", () => {
    expect(FINAL_MARCH_CUE_ID).toBe(`frozen-${REACHABLE_FROZEN_MARCHES - 1}`);
    const reachable = _buildFrozenSchedule().filter((s) => s.timeMs < GAME.FROZEN_END_MS);
    expect(reachable).toHaveLength(REACHABLE_FROZEN_MARCHES);
  });

  it('is never red, never a cross — its one colour is the frost white', () => {
    expect(ZANSKAR_FROST.color).toBe('#DCE9F2');
    expect(ZANSKAR_FROST.maxAlpha).toBeLessThanOrEqual(0.35);
  });
});

describe('stake-resolution — the painter', () => {
  beforeEach(() => { installFakePath2D(); });
  const frame = (nowMs: number, over: Partial<WorldPaintFrame> = {}): WorldPaintFrame => ({
    nowMs, dtMs: 16, progress: 0.9, finale: 1, reduced: false, quality: 3, sceneOn: true,
    bandClip: new Path2D(), safeClip: new Path2D(), ...over,
  });

  it('no numeral is rendered: a full run of frames at maximum frost, a glint and the hold draws no text at all', () => {
    const g = createGorgePainter({ light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST, hipLineDown: () => true, liveLiftFrac: () => 0.4 });
    const { ctx, calls } = makeFakeCtx();
    g.setHold(1);
    for (let t = 0; t < 3000; t += 16) {
      if (t === 1000) g.glint({ x: 0.5, y: 0.5 }, t);
      g.under!(ctx, 375, 812, frame(t, { progress: t / 3000 }));
      g.over!(ctx, 375, 812, frame(t));
    }
    expect(g.frost.level).toBeGreaterThan(0.9);
    expect(calls.filter((c) => c.name === 'fillText' || c.name === 'strokeText')).toHaveLength(0);
  });

  it('at maximum frost the vignette never reaches the centre third: every frost fill is within the side strip', () => {
    const g = createGorgePainter({ light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST, hipLineDown: () => true, liveLiftFrac: () => null });
    const { ctx, calls } = makeFakeCtx();
    for (let t = 0; t < 4000; t += 16) g.over!(ctx, 375, 812, frame(t));
    const rects = calls.filter((c) => c.name === 'fillRect').map((c) => c.args as number[]);
    expect(rects.length).toBeGreaterThan(0);
    for (const [x, , w] of rects) {
      expect(x).toBe(0);
      expect(w).toBeLessThanOrEqual(EDGE_STRIP * 375 + 1e-9); // pre-transform strip width; scaled by reach ≤ 1
    }
    expect(EDGE_STRIP).toBeLessThan(1 / 3);
  });

  it('frost, warmth and the light ramp appear in no scoring path', () => {
    const root = path.resolve(__dirname, '../../../../');
    const scoringDirs = [path.join(root, 'games/zanskar-ice-crossing'), path.join(root, 'lib/scoring')];
    const files = scoringDirs.flatMap((d) => fs.readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => path.join(d, f)));
    expect(files.length).toBeGreaterThan(3);
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      // Nothing on the scoring side imports the stake, the ramp, the story or the scene.
      expect(src, f).not.toMatch(/from ['"][^'"]*(\/frost|gorge-painter|light-ramp|\/narrative\/|\.narrative|\.scene|\.theme|components\/games)['"]/);
    }
    const layer = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    const finish = layer.slice(layer.indexOf('function finishGame('), layer.indexOf('engines.calib = createCalibrationEngine'));
    expect(finish).not.toMatch(/gorge|frost|ZANSKAR_LIGHT|runProgress/);
    expect(finish).toMatch(/rawData: rawData as unknown as Record<string, unknown>/);
  });
});
