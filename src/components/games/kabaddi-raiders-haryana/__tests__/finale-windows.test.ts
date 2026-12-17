import { describe, expect, it } from 'vitest';
import { finaleWindows, isHeldBeat, isRush, shouldShowHold, HOLD_MIN_GAP_MS } from '@/lib/fun/narrative/finale';
import { GAME, _buildBaseSchedule } from '@/games/kabaddi-raiders-haryana/activity';

describe('finale-windows — The Kabaddi Raiders of Haryana', () => {
  const w = finaleWindows(GAME.DURATION_MS, GAME.FINAL_RAID_START_MS, GAME.FINAL_RAID_END_MS);

  it("the raid window equals the engine's Final Raid window exactly — no cue timestamp moves", () => {
    expect(w.rushStart).toBe(GAME.FINAL_RAID_START_MS);
    expect(w.rushEnd).toBe(GAME.FINAL_RAID_END_MS);
    expect(isRush(GAME.FINAL_RAID_START_MS, w)).toBe(true);
    expect(isRush(GAME.FINAL_RAID_END_MS, w)).toBe(false);
    expect(isRush(GAME.FINAL_RAID_START_MS - 1, w)).toBe(false);
  });

  it('the candidate hold window sits entirely inside [0, FINAL_RAID_START_MS] and ends exactly there', () => {
    expect(w.holdEnd).toBe(GAME.FINAL_RAID_START_MS);
    expect(w.holdStart).toBeGreaterThanOrEqual(0);
    expect(w.holdStart).toBeLessThan(w.holdEnd);
    expect(isHeldBeat(w.holdStart, w)).toBe(true);
    expect(isHeldBeat(w.holdEnd, w)).toBe(false);
  });

  it("the real pre-raid gap in this game's own base cue schedule is measured, and pinned", () => {
    // Base schedule (pinned by activity.test.ts/cadence.test.ts too):
    // 10 cues at 500/2900/5300/7700/10100/12100/13800/15500/17200/18900ms,
    // the last one's window closing exactly at FINAL_RAID_START_MS (20000).
    const schedule = _buildBaseSchedule();
    const lastCueMs = Math.max(...schedule.map((c) => c.timeMs));
    expect(lastCueMs).toBe(18900);
    const actualGapMs = GAME.FINAL_RAID_START_MS - lastCueMs;
    expect(actualGapMs).toBe(1100);
    // Unlike Nagada's storm (whose real gap is under 900ms), Kabaddi's real
    // gap clears the floor — the hold card DOES render for this game.
    expect(actualGapMs).toBeGreaterThanOrEqual(HOLD_MIN_GAP_MS);
    expect(shouldShowHold(actualGapMs)).toBe(true);
  });

  it('shouldShowHold is true only at/above the 900ms floor', () => {
    expect(shouldShowHold(899)).toBe(false);
    expect(shouldShowHold(900)).toBe(true);
    expect(shouldShowHold(NaN)).toBe(false);
  });
});
