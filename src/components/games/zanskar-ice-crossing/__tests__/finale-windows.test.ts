import { describe, expect, it } from 'vitest';
import { finaleWindows, isHeldBeat, isRush, shouldShowHold, HOLD_MIN_GAP_MS } from '@/lib/fun/narrative/finale';
import { GAME, _buildBaseSchedule, _buildFrozenSchedule } from '@/games/zanskar-ice-crossing/activity';
import { LAST_BASE_WINDOW_END_MS, PRE_CROSSING_GAP_MS, SHOW_HOLD_CARD } from '../game-layer';

describe('finale-windows — the Frozen Crossing in two beats', () => {
  const w = finaleWindows(GAME.DURATION_MS, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS);

  it("the rush window equals the engine's Frozen Crossing window exactly", () => {
    expect(w.rushStart).toBe(GAME.FROZEN_START_MS);
    expect(w.rushEnd).toBe(GAME.FROZEN_END_MS);
    expect(isRush(GAME.FROZEN_START_MS, w)).toBe(true);
    expect(isRush(GAME.FROZEN_START_MS - 1, w)).toBe(false);
    expect(isRush(GAME.FROZEN_END_MS, w)).toBe(false);
  });

  it("the real pre-crossing gap in the engine's own base schedule is measured and pinned", () => {
    const base = _buildBaseSchedule();
    const last = base[base.length - 1];
    // 20 base marches evenly from 500 ms to FROZEN_START_MS − 1500 ms; the last one's window is
    // its minimum (MARCH_HOLD_MS + BASE_WINDOW_MIN_BUFFER).
    expect(last.timeMs).toBe(18500);
    expect(last.windowMs).toBe(550);
    expect(LAST_BASE_WINDOW_END_MS).toBe(19050);
    expect(GAME.FROZEN_START_MS - last.timeMs).toBe(1500); // last cue → crossing
    expect(PRE_CROSSING_GAP_MS).toBe(950); // last window closed → crossing: the truly quiet gap
    expect(PRE_CROSSING_GAP_MS).toBeGreaterThanOrEqual(HOLD_MIN_GAP_MS);
    expect(SHOW_HOLD_CARD).toBe(true);
  });

  it('the hold sits inside that existing gap: after the last march window closes, ending exactly at the crossing', () => {
    expect(w.holdEnd).toBe(GAME.FROZEN_START_MS);
    expect(w.holdStart).toBeGreaterThanOrEqual(LAST_BASE_WINDOW_END_MS);
    for (const m of _buildBaseSchedule()) {
      const overlaps = w.holdStart < m.timeMs + m.windowMs && m.timeMs < w.holdEnd;
      expect(overlaps).toBe(false);
    }
    expect(isHeldBeat(w.holdStart, w)).toBe(true);
    expect(isHeldBeat(w.holdEnd, w)).toBe(false);
  });

  it('no march timestamp moves: the schedules are the engine formula, before and after the story layer is loaded', () => {
    const expectedBase = Array.from({ length: GAME.BASE_MARCH_COUNT }, (_, i) =>
      Math.round(500 + (GAME.FROZEN_START_MS - 1500 - 500) * (i / (GAME.BASE_MARCH_COUNT - 1))));
    expect(_buildBaseSchedule().map((m) => m.timeMs)).toEqual(expectedBase);
    const expectedFrozen = Array.from({ length: GAME.FROZEN_MARCH_COUNT }, (_, i) =>
      Math.round(GAME.FROZEN_START_MS + (GAME.FROZEN_END_MS - GAME.FROZEN_START_MS) * (i / (GAME.FROZEN_MARCH_COUNT - 1))));
    expect(_buildFrozenSchedule().map((m) => m.timeMs)).toEqual(expectedFrozen);
    // Computing the finale windows is pure: a second call changes nothing either.
    finaleWindows(GAME.DURATION_MS, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS);
    expect(_buildBaseSchedule().map((m) => m.timeMs)).toEqual(expectedBase);
    expect(GAME.BASE_MARCH_COUNT).toBe(20);
    expect(GAME.FROZEN_MARCH_COUNT).toBe(8);
    expect(GAME.STREAK_WINDOW).toBe(5);
    expect(GAME.MAX_CRYSTALS).toBe(4);
  });

  it('the hold is absent when the gap is under 900 ms', () => {
    expect(shouldShowHold(899)).toBe(false);
    expect(shouldShowHold(900)).toBe(true);
    expect(shouldShowHold(NaN)).toBe(false);
    // And the play screen only ever arms it behind SHOW_HOLD_CARD (see game-layer.tsx).
  });
});
