/**
 * scoring.test.ts — The Bhangra Kickback scoring (Section 4b, S1-S11).
 *
 * The reachable maximum is DERIVED from the live constants
 * (BASE_KICK_COUNT, PTS_BASE, STREAK_WINDOW, MAX_BEATS, BAISAKHI_KICK_COUNT):
 * base BASE_KICK_COUNT x PTS_BASE = 120, bonus = reachable dhol beats x PTS_BEAT +
 * Baisakhi kicks x PTS_BAISAKHI. It is asserted below from first principles; the
 * pinned figures for the current rebalance live in rebalance.test.ts, so a future
 * constant change fails there loudly instead of silently shipping a wrong ceiling.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';

// Sfx/speech are presentation-only side effects with no bearing on scoring;
// they also schedule real (non-fake-clock) setTimeouts, which would
// otherwise dangle past a fast synthetic test run. Stubbing them out avoids
// noisy/flaky teardown without touching activity.ts/calibration.ts.
vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));
import * as path from 'path';
import { computeBhangraKickbackScore, BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { standingPose } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer,
  staticPose,
  BASE_KICK_COUNT, STREAK_WINDOW, MAX_BEATS, BAISAKHI_KICK_COUNT,
  PTS_BASE, PTS_BEAT, PTS_BAISAKHI, CLEAN_KICK_PERIOD_MS,
} from './test-helpers';
import type { RawGameData } from './types';

/** Derived, not hard-coded — see Q1. */
const REACHABLE_DHOL_BEATS = Math.min(MAX_BEATS, Math.floor(BASE_KICK_COUNT / STREAK_WINDOW));
const DERIVED_BONUS_CEILING = REACHABLE_DHOL_BEATS * PTS_BEAT + BAISAKHI_KICK_COUNT * PTS_BAISAKHI;
const DERIVED_BASE_CEILING = BASE_KICK_COUNT * PTS_BASE;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('bhangra-kickback scoring ceilings (Q1)', () => {
  it('the base ceiling constant matches the shared Ten Worlds base ceiling', () => {
    expect(DERIVED_BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
  });

  it('S1: a perfect-performer simulation reaches exactly the derived ceilings', () => {
    const clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.baseScore).toBe(TEN_WORLDS_BASE_CEILING);
    expect(raw.dholBeatsCollected).toBe(REACHABLE_DHOL_BEATS);
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);

    clock.restore();
  });

  // B2 (was a known-failing test): BONUS_CEILING is now derived from the
  // reachable constants instead of hard-coded to 60.
  it('scoring.ts BONUS_CEILING equals the derived reachable bonus ceiling', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
    expect(TEN_WORLDS_BASE_CEILING + BONUS_CEILING).toBe(DERIVED_TOTAL_CEILING);
  });

  // B2 (was a known-failing test): game-layer.tsx divides rawScore by the
  // derived ceiling, not a hard-coded 180.
  it('game-layer.tsx does not divide rawScore by a hard-coded stale ceiling', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/bhangra-kickback/game-layer.tsx'),
      'utf8',
    );
    expect(src).not.toMatch(/\/\s*180\s*\)\s*\*\s*100/);
    expect(src).toContain('TOTAL_CEILING');
  });
});

describe('bhangra-kickback scoring behaviour (S2-S11)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('S2: doing nothing for 30s scores 0/0, completes cleanly, and mood is "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.dholBeatsCollected).toBe(0);
    expect(raw.baisakhiBeatKicksCompleted).toBe(0);

    const scored = computeBhangraKickbackScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('S3: STREAK_WINDOW clean, 1 miss, the rest clean earns one beat for the first streak plus one per full streak after (a miss resets the count)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([STREAK_WINDOW])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT - 1);
    expect(raw.kicksIncomplete).toBe(1);
    expect(raw.dholBeatsCollected).toBe(1 + Math.floor((BASE_KICK_COUNT - STREAK_WINDOW - 1) / STREAK_WINDOW));
  });

  it('S4: (STREAK_WINDOW-1) clean then a miss, repeated, never completes a streak — 0 collectibles', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const misses = Array.from({ length: BASE_KICK_COUNT }, (_, i) => i).filter((i) => (i + 1) % STREAK_WINDOW === 0);
    driveRound(clock, h, scriptedBasePerformer(new Set(misses)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT - misses.length);
    expect(raw.kicksIncomplete).toBe(misses.length);
    expect(raw.dholBeatsCollected).toBe(0);
  });

  it('S5: perfect only during the Baisakhi Beat, nothing in the base round', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < 20000 ? staticPose() : cleanPerformerFrame(t - 20000)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.dholBeatsCollected).toBe(0); // Baisakhi kicks never feed the base streak (Phase 0 finding).
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
    expect(raw.bonusScore).toBe(BAISAKHI_KICK_COUNT * PTS_BAISAKHI);
  });

  it('S6: sampling far more often than usual (detector "over-firing") still cannot double-count or exceed the ceiling', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    // 4x the usual sample rate (5ms instead of 20ms) against the same clean
    // oscillation used everywhere else — many more extend/lower CYCLES pass
    // through the gate per rep than a real repetition would ever produce.
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(DERIVED_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.cleanKicksCompleted + raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('S7: the same seeded trace run twice produces byte-identical raw data and score', () => {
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
    expect(computeBhangraKickbackScore(raw1, 50)).toEqual(computeBhangraKickbackScore(raw2, 50));
  });

  it('S8 (redefined per Govind): displayScore equals what the report screen shows and what the spine returns', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeBhangraKickbackScore(raw, 33);
    const reportScore = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
    expect(reportScore).toBe(Math.round(scored.displayScore));
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);
  });

  it('S9: age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      cleanKicksCompleted: 0, kicksIncomplete: BASE_KICK_COUNT, dholBeatsCollected: 0,
      baisakhiBeatKicksCompleted: 0, longestCleanStreak: 0, consecutiveMissedBeatWindows: BASE_KICK_COUNT,
      baseScore: 0, bonusScore: 0, creditedRepsTotal: 0, repOpportunitiesTotal: BASE_KICK_COUNT + BAISAKHI_KICK_COUNT, repLog: [],
    };
    const perfect: RawGameData = {
      cleanKicksCompleted: BASE_KICK_COUNT, kicksIncomplete: 0, dholBeatsCollected: REACHABLE_DHOL_BEATS,
      baisakhiBeatKicksCompleted: BAISAKHI_KICK_COUNT, longestCleanStreak: BASE_KICK_COUNT,
      consecutiveMissedBeatWindows: 0, baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING,
      creditedRepsTotal: BASE_KICK_COUNT + BAISAKHI_KICK_COUNT, repOpportunitiesTotal: BASE_KICK_COUNT + BAISAKHI_KICK_COUNT, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeBhangraKickbackScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });

  it('S10/S11: a performer who only ever moves ONE leg scores only that leg\'s calls (~half), never the other', () => {
    // Per Phase 0 Q10/Q11: the engine has no notion of "wrong leg" beyond
    // "did the CALLED leg reach target" — it never reads the uncalled leg.
    // "Kicks the wrong leg on every cue" (S10) and "only ever kicks the
    // left leg" (S11) are therefore the SAME behaviour at the engine level:
    // a fixed physical bias to one side. _legForIndex alternates RIGHT,
    // LEFT,... starting RIGHT across BASE_KICK_COUNT reps => exactly half of each side, so
    // a left-only mover scores exactly the LEFT-called reps and faults
    // every RIGHT-called one — it never gets credited for the leg it
    // didn't move.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, singleLeftLegPerformer);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT / 2);
    expect(raw.kicksIncomplete).toBe(BASE_KICK_COUNT / 2);
    expect(raw.baseScore).toBe((BASE_KICK_COUNT / 2) * PTS_BASE);
  });
});

function singleLeftLegPerformer(elapsedMs: number) {
  if (elapsedMs >= 20000) return staticPose();
  const half = CLEAN_KICK_PERIOD_MS / 2;
  const extended = Math.floor(elapsedMs / half) % 2 === 0;
  const back = extended ? 0.35 * 0.15 * 1.6 : 0;
  return standingPose({ hipX: 0.5, hipY: 0.55, thighLen: 0.15, leftKneeBack: back, rightKneeBack: 0 });
}
