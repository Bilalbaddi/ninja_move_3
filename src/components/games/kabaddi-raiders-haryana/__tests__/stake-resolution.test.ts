import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { fixtureScene, installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';

beforeEach(() => { installFakePath2D(); });

const frameIn = (nowMs: number, dtMs = 16) => ({
  nowMs, dtMs, intensity: 0.3, finale: 0, reduced: false, quality: 3, sceneOn: true,
});

describe('stake-resolution — the defender line settles and holds', () => {
  it('freezeGoal() stops onClean/onMiss/pushGoal from moving the value any further', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    r.onClean(100);
    const before = r.goalValue;
    r.freezeGoal();
    r.onClean(200);
    r.onMiss(300);
    r.pushGoal(0.5);
    expect(r.goalValue).toBe(before);
  });

  it('freezeGoal() stops the drift-to-neutral too, and the shown value settles at the frozen value and holds', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    r.onClean(100);
    r.frame(ctx, frameIn(116));
    r.freezeGoal();
    const frozen = r.goalValue;
    let t = 116;
    for (let i = 0; i < 200; i++) { t += 16; r.frame(ctx, frameIn(t, 16)); }
    expect(r.goalValue).toBe(frozen);
    expect(r.goalShown).toBeCloseTo(frozen, 5);
    const shownAfterSettle = r.goalShown;
    for (let i = 0; i < 100; i++) { t += 20; r.frame(ctx, frameIn(t, 20)); }
    expect(r.goalValue).toBe(frozen);
    expect(r.goalShown).toBeCloseTo(shownAfterSettle, 6);
  });

  it('freezeGoal() is idempotent', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    r.onClean(0);
    r.freezeGoal();
    const v = r.goalValue;
    r.freezeGoal();
    r.freezeGoal();
    r.onClean(10);
    expect(r.goalValue).toBe(v);
  });

  it('the resolution draws no text — the mid-line is a picture, never a numeral', () => {
    const r = new SceneRenderer(fixtureScene(), false);
    const { ctx, calls } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    r.onClean(0);
    r.freezeGoal();
    calls.length = 0;
    r.frame(ctx, frameIn(16));
    const textCalls = calls.filter((c) => c.name === 'fillText' || c.name === 'strokeText');
    expect(textCalls).toHaveLength(0);
  });

  it("the goal value never reaches game-layer's rawData/GameResult, and no unbounded chip counter remains — a source check", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../game-layer.tsx'), 'utf8',
    );
    expect(src).not.toMatch(/goalValue|goalShown/);
    // The old, separately-tracked "defendersSlipped" React counter (and its
    // "Defender slipped" HUD chip) are gone entirely — the raid's stake is
    // drawn only by the shared scene renderer's own foe-line goal now, and
    // resolved on gameEnd via freezeGoal().
    expect(src).not.toMatch(/defendersSlipped/);
    expect(src).not.toMatch(/Defender slipped/);
    expect(src).toContain('world?.renderer.freezeGoal()');
  });
});
