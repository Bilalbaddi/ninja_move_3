/**
 * robustness.test.ts — Section 8.2's detection robustness report, run
 * against the CURRENT (unmodified) code. This file's job is to REPORT, not
 * to gate — the assertions only guard against a crash or an impossible
 * result (e.g. more reps resolved than exist); the actual numbers are
 * printed as a table for the Phase 1 report.
 *
 * `wrong-side credits` cannot be measured from RawGameData alone — the
 * engine exposes only aggregate counters (cleanKicksCompleted etc.), not a
 * per-rep, per-leg log — so that column is left as a documented gap rather
 * than guessed at.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import { standingPose, type RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, halfRangePose, sidewaysLiftPose,
  staticPose, scriptedTorsoLeanPerformer, scriptedOppositeLegPerformer,
  scriptedSlowKickerPerformer, scriptedRealisticSpecialMomentPerformer, scriptedSmallCompensationPerformer,
  BASE_KICK_COUNT, BAISAKHI_KICK_COUNT, BAISAKHI_BEAT_START_MS, CLEAN_KICK_PERIOD_MS,
} from './test-helpers';
import type { RawGameData } from './types';

type Profile = { name: string; poseAt: (t: number) => RawLandmark[] | null };

function singleLeftLegOnly(t: number): RawLandmark[] {
  if (t >= BAISAKHI_BEAT_START_MS) return staticPose();
  const half = CLEAN_KICK_PERIOD_MS / 2;
  const extended = Math.floor(t / half) % 2 === 0;
  const back = extended ? 0.35 * 0.15 * 1.6 : 0;
  return standingPose({ hipX: 0.5, hipY: 0.55, thighLen: 0.15, leftKneeBack: back, rightKneeBack: 0 });
}

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticPose();
}

const PROFILES: Profile[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half-range', poseAt: (t) => (t < BAISAKHI_BEAT_START_MS ? halfRangePose() : staticPose()) },
  { name: 'sideways-lift/march', poseAt: (t) => (t < BAISAKHI_BEAT_START_MS ? sidewaysLiftPose(Math.abs(Math.sin(t / 90))) : staticPose()) },
  { name: 'torso-lean (compensation)', poseAt: scriptedTorsoLeanPerformer() },
  { name: 'does-nothing', poseAt: () => staticPose() },
  { name: 'always-left-leg-only', poseAt: singleLeftLegOnly },
  { name: 'stops-at-15s', poseAt: stopsAt15s },
  // Every rep moves the leg the cue did NOT call — by construction, ANY
  // clean credit here is a wrong-side credit (addition 1).
  { name: 'opposite-leg-every-time', poseAt: scriptedOppositeLegPerformer() },
  // G10: genuine profiles — must lose zero reps at none + light noise.
  { name: 'slow-kicker', poseAt: scriptedSlowKickerPerformer() },
  { name: 'realistic-special-moment', poseAt: scriptedRealisticSpecialMomentPerformer(800) },
  { name: 'natural-small-compensation', poseAt: scriptedSmallCompensationPerformer() },
];

// Expected [base clean, Baisakhi clean] for the genuine profiles at none + light
// noise — identical to the pre-B1 engine's numbers (verified by running the
// pre-fix activity.ts on the same traces: zero rep loss). The slow kicker only
// performs the base round and is scripted to just barely make each window; its last rep
// straddles the 0:20 Baisakhi start and is now credited on its own lower window (it was
// 9/10 when that rep was force-faulted), so 10/10 base and 0 Baisakhi (it rests from 0:20).
const GENUINE_EXPECTED: Record<string, [number, number]> = {
  'perfect': [BASE_KICK_COUNT, BAISAKHI_KICK_COUNT],
  'slow-kicker': [BASE_KICK_COUNT, 0],
  'realistic-special-moment': [BASE_KICK_COUNT, BAISAKHI_KICK_COUNT],
  'natural-small-compensation': [BASE_KICK_COUNT, BAISAKHI_KICK_COUNT],
};

type NoiseSpec = { name: string; wrap: (poseAt: (t: number) => RawLandmark[] | null) => (t: number) => RawLandmark[] | null };

function jitterNoise(level: JitterLevel): NoiseSpec {
  return {
    name: `${level}-jitter`,
    wrap: (poseAt) => {
      const rand = seededRandom(1234);
      return (t) => {
        const lm = poseAt(t);
        return lm ? applyJitter(lm, level, rand) : lm;
      };
    },
  };
}

function dropoutNoise(durationMs: number, startMs = 5000): NoiseSpec {
  return {
    name: `dropout-${durationMs}ms`,
    wrap: (poseAt) => {
      const gate = createDropoutSchedule([{ startMs, durationMs }]);
      return (t) => gate(t, poseAt(t));
    },
  };
}

const NOISE: NoiseSpec[] = [
  { name: 'none', wrap: (p) => p },
  jitterNoise('light'),
  jitterNoise('medium'),
  jitterNoise('heavy'),
  dropoutNoise(200),
  dropoutNoise(800),
  dropoutNoise(2000),
];

// Measured wrong-side credits for 'opposite-leg-every-time': none at ANY noise level, heavy
// included — the sustained-crossing rule (GAME.KICK_CONFIRM_MS) rejects the single-sample noise
// excursions that used to push 2 reps over the threshold at heavy jitter.
const HEAVY_WRONG_SIDE_EXPECTED: string[] = [];

interface Row {
  profile: string; noise: string;
  cleanKicksCompleted: number; kicksIncomplete: number;
  baisakhiBeatKicksCompleted: number; dholBeatsCollected: number;
  doubleCountOrSkip: boolean;
  /** Only meaningful for the 'opposite-leg-every-time' profile, where ANY
   *  clean credit is by construction a wrong-side credit. 'n/a' elsewhere. */
  wrongSideCredits: number | 'n/a';
}

describe('bhangra-kickback detection robustness report (Section 8.2 — reports current code, does not gate it)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('produces the full profile x noise matrix without crashing, and flags any double-count/skip', () => {
    const rows: Row[] = [];
    for (const profile of PROFILES) {
      for (const noise of NOISE) {
        clock = installFakeClock(0);
        const h = makeActivityHarness();
        const poseAt = noise.wrap(profile.poseAt);
        expect(() => driveRound(clock, h, poseAt)).not.toThrow();
        expect(h.onComplete).toHaveBeenCalledTimes(1);
        const raw = h.onComplete.mock.calls[0][0] as RawGameData;
        rows.push({
          profile: profile.name, noise: noise.name,
          cleanKicksCompleted: raw.cleanKicksCompleted, kicksIncomplete: raw.kicksIncomplete,
          baisakhiBeatKicksCompleted: raw.baisakhiBeatKicksCompleted, dholBeatsCollected: raw.dholBeatsCollected,
          doubleCountOrSkip: raw.cleanKicksCompleted + raw.kicksIncomplete !== BASE_KICK_COUNT,
          wrongSideCredits: profile.name === 'opposite-leg-every-time' ? raw.cleanKicksCompleted : 'n/a',
        });
        clock.restore();
        vi.restoreAllMocks();
      }
    }

    // Never a double-count or a skipped rep, under ANY profile/noise combo.
    const badRows = rows.filter((r) => r.doubleCountOrSkip);
    expect(badRows).toEqual([]);

    // Never a wrong-side credit under ANY noise level, heavy included (B7):
    // assert the measured value for every noise column. Only heavy jitter
    // credits anything, and only via noise alone on the (resting) called leg
    // — the already-documented heavy-jitter noise floor, not a left/right swap.
    const wrongSideRows = rows.filter((r) => typeof r.wrongSideCredits === 'number' && r.wrongSideCredits > 0);
    expect(wrongSideRows.map((r) => `${r.noise}:${r.wrongSideCredits}`)).toEqual(HEAVY_WRONG_SIDE_EXPECTED);

    // B1: the lean cheat scores 0 at none/light/medium (was 10/10 at every
    // level). Heavy jitter (sigma = 17% of the thigh) is measured against the
    // no-movement floor: activity.test.ts asserts exactly 0 for the lean at
    // heavy for its seed; here (seed 1234) noise alone on a RESTING leg — the
    // same effect that gives does-nothing 2/10 at heavy — gives the lean one
    // rep, so it must never exceed that floor.
    for (const r of rows.filter((x) => x.profile === 'torso-lean (compensation)' && /^(none|light|medium)/.test(x.noise))) {
      expect(r.cleanKicksCompleted).toBe(0);
      expect(r.baisakhiBeatKicksCompleted).toBe(0);
    }
    const heavyOf = (name: string) => rows.find((x) => x.profile === name && x.noise === 'heavy-jitter')!;
    expect(heavyOf('torso-lean (compensation)').cleanKicksCompleted).toBe(0);
    expect(heavyOf('does-nothing').cleanKicksCompleted).toBe(0);
    expect(heavyOf('torso-lean (compensation)').cleanKicksCompleted)
      .toBeLessThanOrEqual(heavyOf('does-nothing').cleanKicksCompleted);
    for (const r of rows.filter((x) => x.profile === 'torso-lean (compensation)' && x.noise.startsWith('dropout'))) {
      expect(r.cleanKicksCompleted).toBe(0);
    }
    for (const r of rows.filter((x) => x.profile === 'does-nothing' && /^(none|light|medium)/.test(x.noise))) {
      expect(r.cleanKicksCompleted).toBe(0);
    }

    // G10: genuine profiles lose zero reps at none + light noise.
    for (const r of rows.filter((x) => x.profile in GENUINE_EXPECTED && (x.noise === 'none' || x.noise === 'light-jitter'))) {
      expect([r.profile, r.noise, r.cleanKicksCompleted, r.baisakhiBeatKicksCompleted])
        .toEqual([r.profile, r.noise, ...GENUINE_EXPECTED[r.profile]]);
    }

    // eslint-disable-next-line no-console
    console.log('\n[8.2] Detection robustness matrix (base round, /' + BASE_KICK_COUNT + '; Baisakhi /' + BAISAKHI_KICK_COUNT + '):');
    // eslint-disable-next-line no-console
    console.log(
      rows.map((r) =>
        `${r.profile.padEnd(26)} | ${r.noise.padEnd(14)} | clean ${String(r.cleanKicksCompleted).padStart(2)}/${BASE_KICK_COUNT} ` +
        `| miss ${String(r.kicksIncomplete).padStart(2)} | dhol ${r.dholBeatsCollected} | baisakhi ${r.baisakhiBeatKicksCompleted}/${BAISAKHI_KICK_COUNT} ` +
        `| wrong-side ${r.wrongSideCredits}`,
      ).join('\n'),
    );
  }, 30_000);
});
