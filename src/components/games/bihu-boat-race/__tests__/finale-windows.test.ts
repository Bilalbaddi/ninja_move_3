import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { finaleWindows, isHeldBeat, isRush, shouldShowHold, HOLD_MIN_GAP_MS } from '@/lib/fun/narrative/finale';
import { GAME, _buildSchedule } from '@/games/bihu-boat-race/activity';

describe('finale-windows — The Bihu Boat Race', () => {
  const w = finaleWindows(GAME.DURATION_MS, GAME.FINAL_STRETCH_START_MS, GAME.FINAL_STRETCH_END_MS);

  it("the rush window equals the engine's Final Stretch window exactly — no stroke timestamp moves", () => {
    expect(w.rushStart).toBe(GAME.FINAL_STRETCH_START_MS);
    expect(w.rushEnd).toBe(GAME.FINAL_STRETCH_END_MS);
    expect(isRush(GAME.FINAL_STRETCH_START_MS, w)).toBe(true);
    expect(isRush(GAME.FINAL_STRETCH_END_MS, w)).toBe(false);
    expect(isRush(GAME.FINAL_STRETCH_START_MS - 1, w)).toBe(false);
  });

  it('the candidate hold window sits entirely inside [0, FINAL_STRETCH_START_MS] and ends exactly there', () => {
    expect(w.holdEnd).toBe(GAME.FINAL_STRETCH_START_MS);
    expect(w.holdStart).toBeGreaterThanOrEqual(0);
    expect(w.holdStart).toBeLessThan(w.holdEnd);
    expect(isHeldBeat(w.holdStart, w)).toBe(true);
    expect(isHeldBeat(w.holdEnd, w)).toBe(false);
  });

  it("the real pre-Final-Stretch gap in this game's own base stroke schedule is under 900ms, so no hold card renders", () => {
    // 15 base strokes: 7 across [0,10s), 8 across [10,20s) — the last one
    // lands at 10 + 7.5*(10/8) = 19.375s, only 625ms before the Final
    // Stretch opens at 20s. See test-helpers.ts's own scriptedSlowPerformer
    // comment, which documents this same 625ms gap independently.
    const schedule = _buildSchedule();
    const beforeFinalStretch = schedule.filter((c) => c.timeMs < GAME.FINAL_STRETCH_START_MS);
    const lastStrokeMs = Math.max(...beforeFinalStretch.map((c) => c.timeMs));
    expect(lastStrokeMs).toBe(19375);
    const actualGapMs = GAME.FINAL_STRETCH_START_MS - lastStrokeMs;
    expect(actualGapMs).toBe(625);
    expect(actualGapMs).toBeLessThan(HOLD_MIN_GAP_MS);
    expect(shouldShowHold(actualGapMs)).toBe(false);
  });

  it('shouldShowHold is true only at/above the 900ms floor', () => {
    expect(shouldShowHold(899)).toBe(false);
    expect(shouldShowHold(900)).toBe(true);
    expect(shouldShowHold(NaN)).toBe(false);
  });

  it('game-layer.tsx does not wire a hold card — the real gap never clears the floor, so it would never render', () => {
    // Mirrors nagada-duel/game-layer.tsx, whose own gap is also under
    // 900ms: no finaleWindows/isHeldBeat/shouldShowHold import, no hold-card
    // branch, rather than building a structurally dead code path.
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    expect(src).not.toMatch(/finaleWindows|isHeldBeat|shouldShowHold/);
  });
});
