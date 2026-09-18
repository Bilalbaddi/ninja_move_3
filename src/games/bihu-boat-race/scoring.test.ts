/**
 * scoring.test.ts — The Bihu Boat Race scoring (mirrors kabaddi-raiders-
 * haryana's and bhangra-kickback's scoring.test.ts pattern).
 *
 * Every ceiling asserted here is DERIVED from activity.ts's own exported
 * constants (imported through test-helpers.ts, never mirrored), and then
 * cross-checked against a perfect-performer simulation of the real engine —
 * so a future constant change fails this file loudly instead of silently
 * drifting.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { computeBihuBoatRaceScore, BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer,
  staticPronePose, scriptedPartialReachPerformer,
  BASE_STROKES, FINAL_STRETCH_STROKES, MAX_REEDS,
  PTS_STROKE, PTS_REED, PTS_FINAL, FINAL_STRETCH_START_MS, REACHABLE_REEDS,
} from './test-helpers';
import type { RawGameData } from './types';

const DERIVED_BASE_CEILING = BASE_STROKES * PTS_STROKE;
const DERIVED_BONUS_CEILING = REACHABLE_REEDS * PTS_REED + FINAL_STRETCH_STROKES * PTS_FINAL;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('bihu-boat-race scoring ceilings', () => {
  it('the base ceiling reaches the shared Ten Worlds base ceiling exactly', () => {
    expect(DERIVED_BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
    expect(DERIVED_BASE_CEILING).toBe(120);
  });

  it('a perfect-performer simulation reaches exactly the derived ceilings', () => {
    const clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw.cleanStrokesCompleted).toBe(BASE_STROKES);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.riverReedsCollected).toBe(REACHABLE_REEDS);
    expect(raw.riverReedsCollected).toBe(MAX_REEDS);
    expect(raw.finalStretchStrokesCompleted).toBe(FINAL_STRETCH_STROKES);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);
    clock.restore();
  });

  it('scoring.ts BONUS_CEILING equals the derived reachable bonus ceiling — no stale hard-coded number', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
    expect(BONUS_CEILING).toBe(75);
    expect(DERIVED_TOTAL_CEILING).toBe(195);
    expect(DERIVED_TOTAL_CEILING).toBe(TEN_WORLDS_BASE_CEILING + BONUS_CEILING);
  });

  it('game-layer.tsx derives its rawScore divisor from the ceiling constants instead of a bare literal', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/bihu-boat-race/game-layer.tsx'),
      'utf8',
    );
    expect(src).toMatch(/TOTAL_CEILING/);
    expect(src).not.toMatch(/\/\s*195\s*\)\s*\*\s*100/);
  });

  it('report-adapter.ts imports the base/final-stretch/reed counts instead of hand-typed literals', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/bihu-boat-race/report-adapter.ts'),
      'utf8',
    );
    expect(src).toContain('GAME.BASE_STROKES');
    expect(src).toContain('GAME.FINAL_STRETCH_STROKES');
    expect(src).toContain('REACHABLE_REEDS');
  });
});

describe('bihu-boat-race scoring behaviour', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('doing nothing for 30s scores 0/0, still completes the round, and the mood reads "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.cleanStrokesCompleted).toBe(0);
    expect(raw.riverReedsCollected).toBe(0);
    expect(raw.finalStretchStrokesCompleted).toBe(0);

    const scored = computeBihuBoatRaceScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('a partial reach (never straightens past the reach threshold) scores nothing at all', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedPartialReachPerformer(0.6));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('the river-reed streak rule earns at the window and resets on a miss (largest scale this rep count allows)', () => {
    // A clean run: BASE_STROKES(15) / STREAK_TARGET(5) = exactly 3 reeds.
    clock = installFakeClock(0);
    const clean = makeActivityHarness();
    driveRound(clock, clean, scriptedBasePerformer());
    const rawClean = clean.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawClean.cleanStrokesCompleted).toBe(BASE_STROKES);
    expect(rawClean.riverReedsCollected).toBe(REACHABLE_REEDS);
    clock.restore();

    // One miss placed inside the FIRST streak window resets it, costing that
    // whole window's reed — the remaining strokes can still complete the
    // other two windows.
    clock = installFakeClock(0);
    const missed = makeActivityHarness();
    driveRound(clock, missed, scriptedBasePerformer(new Set([2])));
    const rawMissed = missed.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawMissed.cleanStrokesCompleted).toBe(BASE_STROKES - 1);
    expect(rawMissed.repLog.filter((e) => e.mode === 'base' && e.result === 'fault')).toHaveLength(1);
    expect(rawMissed.riverReedsCollected).toBeLessThan(REACHABLE_REEDS);
    expect(rawMissed.consecutiveMissedReedWindows).toBeGreaterThan(0);
  });

  it('a perfect Final Stretch alone never feeds the base streak or the base score', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FINAL_STRETCH_START_MS ? staticPronePose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.riverReedsCollected).toBe(0);
    expect(raw.finalStretchStrokesCompleted).toBe(FINAL_STRETCH_STROKES);
    expect(raw.bonusScore).toBe(FINAL_STRETCH_STROKES * PTS_FINAL);
  });

  it('sampling far more often than usual ("over-firing") cannot push base above 120 or credit a stroke without a cue', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(TEN_WORLDS_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    // Exactly one log entry per scheduled cue — never an extra, uncued stroke.
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_STROKES);
    expect(raw.cleanStrokesCompleted).toBeLessThanOrEqual(BASE_STROKES);
  });

  it('stroking hard before the first cue exists is never credited early or twice', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < 300 ? cleanPerformerFrame(400) : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_STROKES);
    expect(raw.cleanStrokesCompleted).toBeLessThanOrEqual(BASE_STROKES);
  });

  it('the same seeded trace run twice produces byte-identical raw data and score', () => {
    clock = installFakeClock(0);
    const h1 = makeActivityHarness();
    driveRound(clock, h1, (t) => cleanPerformerFrame(t));
    const raw1 = h1.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const h2 = makeActivityHarness();
    driveRound(clock, h2, (t) => cleanPerformerFrame(t));
    const raw2 = h2.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw1).toEqual(raw2);
    expect(computeBihuBoatRaceScore(raw1, 50)).toEqual(computeBihuBoatRaceScore(raw2, 50));
  });

  it('displayScore is what the report screen shows, and the report reads Mobility', async () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeBihuBoatRaceScore(raw, 33);
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);

    const { buildReportProps } = await import('@/components/games/bihu-boat-race/report-adapter');
    const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 33, gender: 'male' });
    expect(props.score).toBe(Math.max(0, Math.min(100, Math.round(scored.displayScore))));
    expect(props.musculage).toBe(Math.round(scored.musculage));
    expect(props.testLabel).toContain('Mobility');
  });

  it('age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      cleanStrokesCompleted: 0, strokesEarlyOrLate: BASE_STROKES,
      riverReedsCollected: 0, finalStretchStrokesCompleted: 0, longestCleanStreak: 0,
      consecutiveMissedReedWindows: BASE_STROKES, baseScore: 0, bonusScore: 0, repLog: [],
    };
    const perfect: RawGameData = {
      cleanStrokesCompleted: BASE_STROKES, strokesEarlyOrLate: 0,
      riverReedsCollected: REACHABLE_REEDS, finalStretchStrokesCompleted: FINAL_STRETCH_STROKES,
      longestCleanStreak: BASE_STROKES, consecutiveMissedReedWindows: 0,
      baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeBihuBoatRaceScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });
});
