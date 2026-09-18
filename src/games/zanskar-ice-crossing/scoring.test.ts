/**
 * scoring.test.ts — The Zanskar Ice Crossing scoring (mirrors bhangra-
 * kickback's scoring.test.ts pattern).
 *
 * Base reaches the spec's literal 120 exactly (20 base marches x 6pts). The
 * bonus ceiling does NOT reach the spec's literal 84: a perfect-performer
 * simulation against the CURRENT code reaches only 7/8 Frozen Crossing
 * marches, because the schedule's last mark lands exactly on the crossing's
 * own end (see scoring.ts's REACHABLE_FROZEN_MARCHES doc comment) — a
 * scheduling quirk the build prompt's frozen-cue-timeline rule does not
 * permit fixing here. So the REAL reachable ceiling (76 bonus / 196 total)
 * is asserted below from first principles (derived, not hand-typed), so a
 * future constant change fails this test loudly instead of silently
 * drifting.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { computeZanskarIceCrossingScore, BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer, staticBridgePose,
  alwaysLeftLegPerformer,
  BASE_MARCH_COUNT, STREAK_WINDOW, MAX_CRYSTALS, FROZEN_MARCH_COUNT,
  PTS_BASE, PTS_CRYSTAL, PTS_FROZEN,
} from './test-helpers';
import type { RawGameData } from './types';

const REACHABLE_CRYSTALS = Math.min(MAX_CRYSTALS, Math.floor(BASE_MARCH_COUNT / STREAK_WINDOW));
const REACHABLE_FROZEN_MARCHES_EXPECTED = FROZEN_MARCH_COUNT - 1; // see scoring.ts doc comment
const DERIVED_BASE_CEILING = BASE_MARCH_COUNT * PTS_BASE;
const DERIVED_BONUS_CEILING = REACHABLE_CRYSTALS * PTS_CRYSTAL + REACHABLE_FROZEN_MARCHES_EXPECTED * PTS_FROZEN;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('zanskar-ice-crossing scoring ceilings', () => {
  it('the base ceiling constant matches the shared Ten Worlds base ceiling', () => {
    expect(DERIVED_BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
    expect(DERIVED_BASE_CEILING).toBe(120);
  });

  it('the derived bonus ceiling matches the constant shipped in scoring.ts (76, not the nominal 84 — see its doc comment)', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
    expect(BONUS_CEILING).toBe(76);
    expect(DERIVED_TOTAL_CEILING).toBe(196);
  });

  it('a perfect-performer simulation reaches exactly the derived ceilings (base 120, bonus 76, total 196)', () => {
    const clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.iceCrystalsCollected).toBe(REACHABLE_CRYSTALS);
    expect(raw.iceCrystalsCollected).toBe(4);
    expect(raw.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN_MARCHES_EXPECTED);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);
    clock.restore();
  });

  it('game-layer.tsx does not divide rawScore by a hard-coded ceiling literal — it derives it', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/zanskar-ice-crossing/game-layer.tsx'),
      'utf8',
    );
    expect(src).not.toMatch(/\/\s*204\s*\)\s*\*\s*100/);
    expect(src).not.toMatch(/\/\s*196\s*\)\s*\*\s*100/);
  });
});

describe('zanskar-ice-crossing scoring behaviour', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('doing nothing for 30s scores 0/0, completes cleanly, and mood is "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.cleanMarchesCompleted).toBe(0);
    expect(raw.iceCrystalsCollected).toBe(0);
    expect(raw.frozenCrossingMarchesCompleted).toBe(0);

    const scored = computeZanskarIceCrossingScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('5 clean, 1 miss, then a full clean run to 20 earns exactly 3 crystals, not 4', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([5])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(19);
    // hipSagFaults aggregates base AND Frozen Crossing faults — isolate the
    // base layer via the per-rep log for a precise assertion.
    expect(raw.repLog.filter((e) => e.mode === 'base' && e.result === 'fault')).toHaveLength(1);
    // Streak: 5 clean -> crystal 1; miss resets; 14 more clean -> crystals
    // at 5,10 (2 more) = 3 total, with 4 left over (not enough for a 4th).
    expect(raw.iceCrystalsCollected).toBe(3);
  });

  it('4 clean, 1 miss, repeated never reaches a 5-streak in that block — fewer collectibles than a clean run', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([4, 9, 14, 19])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(16);
    expect(raw.repLog.filter((e) => e.mode === 'base' && e.result === 'fault')).toHaveLength(4);
    expect(raw.iceCrystalsCollected).toBe(0);
  });

  it('perfect only during the Frozen Crossing, nothing in the base round', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < 20000 ? staticBridgePose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.iceCrystalsCollected).toBe(0); // Frozen Crossing marches never feed the base streak
    expect(raw.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN_MARCHES_EXPECTED);
    expect(raw.bonusScore).toBe(REACHABLE_FROZEN_MARCHES_EXPECTED * PTS_FROZEN);
    expect(raw.bonusScore).toBe(56);
  });

  it('sampling far more often than usual (detector "over-firing") still cannot double-count or exceed the ceiling', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(DERIVED_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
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
    expect(computeZanskarIceCrossingScore(raw1, 50)).toEqual(computeZanskarIceCrossingScore(raw2, 50));
  });

  it('displayScore equals what the report screen shows and what the spine returns; category is Balance', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeZanskarIceCrossingScore(raw, 33);
    const reportScore = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
    expect(reportScore).toBe(Math.round(scored.displayScore));
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);
  });

  it('age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      cleanMarchesCompleted: 0, hipSagFaults: BASE_MARCH_COUNT, iceCrystalsCollected: 0,
      frozenCrossingMarchesCompleted: 0, longestCleanStreak: 0, consecutiveMissedCrystalWindows: BASE_MARCH_COUNT,
      baseScore: 0, bonusScore: 0, earlyMarches: 0, lateMarches: 0, repLog: [],
    };
    const perfect: RawGameData = {
      cleanMarchesCompleted: BASE_MARCH_COUNT, hipSagFaults: 0, iceCrystalsCollected: REACHABLE_CRYSTALS,
      frozenCrossingMarchesCompleted: FROZEN_MARCH_COUNT, longestCleanStreak: BASE_MARCH_COUNT,
      consecutiveMissedCrystalWindows: 0, baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING,
      earlyMarches: 10, lateMarches: 10, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeZanskarIceCrossingScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });

  it('a performer who only ever marches ONE leg scores only that leg\'s calls (~half), never the other', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, alwaysLeftLegPerformer);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT / 2);
    expect(raw.repLog.filter((e) => e.mode === 'base' && e.result === 'fault')).toHaveLength(BASE_MARCH_COUNT / 2);
    expect(raw.baseScore).toBe((BASE_MARCH_COUNT / 2) * PTS_BASE);
  });
});
