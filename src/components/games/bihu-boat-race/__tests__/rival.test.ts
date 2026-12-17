import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import { BIHU_SCENE } from '@/config/games/bihu-boat-race.scene';
import { rivalFinishLine, BIHU_RIVAL_FINISH_LINES } from '@/config/games/bihu-boat-race.narrative';

beforeEach(() => { installFakePath2D(); });

const frameIn = (nowMs: number, dtMs = 16) => ({
  nowMs, dtMs, intensity: 0.3, finale: 0, reduced: false, quality: 3, sceneOn: true,
});

describe('rival — The Bihu Boat Race scene carries no goal and no rival boat', () => {
  it('the scene has no goal — the boats read as unlabelled shapes to players, so this world carries no stake element', () => {
    expect(BIHU_SCENE.goal).toBeUndefined();
    expect(BIHU_SCENE.sprites.boat).toBeUndefined();
    expect(BIHU_SCENE.sprites.rival).toBeUndefined();
  });

  it('onClean/onMiss/pushGoal never move the (unused) goal value when the scene has no goal', () => {
    const r = new SceneRenderer(BIHU_SCENE, false);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    const start = r.goalValue;
    r.onClean(0);
    r.onMiss(16);
    r.pushGoal(0.5);
    expect(r.goalValue).toBe(start);
    let t = 16;
    for (let i = 0; i < 300; i++) { t += 16; r.frame(ctx, frameIn(t, 16)); }
    expect(r.goalValue).toBe(start);
  });

  it('rivalFinishLine derives one of exactly three lines from a value, never a number — dead narrative data, never wired into play', () => {
    expect(rivalFinishLine(0.9)).toBe(BIHU_RIVAL_FINISH_LINES.ahead);
    expect(rivalFinishLine(0.65)).toBe(BIHU_RIVAL_FINISH_LINES.ahead);
    expect(rivalFinishLine(0.5)).toBe(BIHU_RIVAL_FINISH_LINES.level);
    expect(rivalFinishLine(0.35)).toBe(BIHU_RIVAL_FINISH_LINES.behind);
    expect(rivalFinishLine(0.1)).toBe(BIHU_RIVAL_FINISH_LINES.behind);
    // Never throws or returns a numeral-shaped string for odd input.
    expect(rivalFinishLine(NaN)).toBe(BIHU_RIVAL_FINISH_LINES.level);
    expect(rivalFinishLine(-5)).toBe(BIHU_RIVAL_FINISH_LINES.behind);
    expect(rivalFinishLine(5)).toBe(BIHU_RIVAL_FINISH_LINES.ahead);
    for (const line of Object.values(BIHU_RIVAL_FINISH_LINES)) expect(line).not.toMatch(/\d/);
  });

  it('the rival value appears in no scoring path and is never rendered as a bare number during play — a source check', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    expect(src).not.toMatch(/rivalAheadBy/);
    expect(src).not.toMatch(/Rival ahead by/);
    expect(src).not.toMatch(/goalValue|goalShown/);
    // The stake resolves in the scene alone, on gameEnd.
    expect(src).toContain('world?.renderer.freezeGoal()');
  });
});
