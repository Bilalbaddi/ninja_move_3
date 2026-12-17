import { describe, expect, it } from 'vitest';
import { finaleWindows, isHeldBeat, isRush, shouldShowHold, HOLD_MIN_GAP_MS } from '@/lib/fun/narrative/finale';
import { GAME, _buildSchedule } from '@/games/nagada-duel/activity';

describe('finale-windows — Nagada Duel', () => {
  const w = finaleWindows(GAME.DURATION_MS, GAME.STORM_START_MS, GAME.STORM_END_MS);

  it('the rush window equals the engine\'s storm window exactly — no cue timestamp moves', () => {
    expect(w.rushStart).toBe(GAME.STORM_START_MS);
    expect(w.rushEnd).toBe(GAME.STORM_END_MS);
    expect(isRush(GAME.STORM_START_MS, w)).toBe(true);
    expect(isRush(GAME.STORM_END_MS, w)).toBe(false);
    expect(isRush(GAME.STORM_START_MS - 1, w)).toBe(false);
  });

  it('the candidate hold window sits entirely inside [0, specialStartMs] and ends exactly at the storm', () => {
    expect(w.holdEnd).toBe(GAME.STORM_START_MS);
    expect(w.holdStart).toBeGreaterThanOrEqual(0);
    expect(w.holdStart).toBeLessThan(w.holdEnd);
    expect(isHeldBeat(w.holdStart, w)).toBe(true);
    expect(isHeldBeat(w.holdEnd, w)).toBe(false);
  });

  it('the real pre-storm gap in this game\'s own cue schedule is under 900ms, so no hold card renders', () => {
    const schedule = _buildSchedule();
    const beforeStorm = schedule.filter((c) => c.timeMs < GAME.STORM_START_MS);
    const lastCueMs = Math.max(...beforeStorm.map((c) => c.timeMs));
    const actualGapMs = GAME.STORM_START_MS - lastCueMs;
    expect(actualGapMs).toBeLessThan(HOLD_MIN_GAP_MS);
    expect(shouldShowHold(actualGapMs)).toBe(false);
  });

  it('shouldShowHold is true only at/above the 900ms floor', () => {
    expect(shouldShowHold(899)).toBe(false);
    expect(shouldShowHold(900)).toBe(true);
    expect(shouldShowHold(NaN)).toBe(false);
  });
});
