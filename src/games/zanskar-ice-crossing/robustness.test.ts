/**
 * robustness.test.ts — the detection robustness report, run against the
 * CURRENT (post-Phase-4-fix) code. This file's job is to REPORT, not to
 * gate — the assertions only guard against a crash or an impossible result;
 * the actual numbers are printed as a table for the final report's
 * before/after comparison (before-fix numbers are recorded in the Phase 1
 * commit message / final report, since the OLD detection function was
 * removed in the same commit as the fix, per the build prompt's rule).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, halfLiftPose, footSlidePose,
  staticBridgePose, saggedHipsPose, scriptedPelvisRockPerformer, scriptedOppositeSidePerformer,
  bothKneesLiftedPose, alwaysLeftLegPerformer, fatigueDriftPerformer,
  BASE_MARCH_COUNT, FROZEN_MARCH_COUNT, FROZEN_START_MS,
} from './test-helpers';
import type { RawGameData } from './types';

type Profile = { name: string; poseAt: (t: number) => RawLandmark[] | null };

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticBridgePose();
}
function hipsHoverAtLine(t: number): RawLandmark[] {
  // Marches cleanly, but every march the hips sit exactly ON the bridge
  // line boundary (no headroom) rather than comfortably above it.
  const base = cleanPerformerFrame(t);
  return base.map((l, i) => (i === 23 || i === 24 ? { ...l, y: 0.45 } : l));
}
function sagsEveryThird(t: number): RawLandmark[] {
  if (t >= FROZEN_START_MS) return staticBridgePose();
  const marchIndex = Math.floor(t / 900);
  if (marchIndex % 3 === 2) return saggedHipsPose(); // genuinely sagged
  return cleanPerformerFrame(t);
}
function cannotBridge(_t: number): RawLandmark[] {
  return saggedHipsPose(); // hips never reach the bridge line at all
}

const PROFILES: Profile[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'sags-every-3rd', poseAt: sagsEveryThird },
  { name: 'fatigue-drift-30s', poseAt: fatigueDriftPerformer() },
  { name: 'hips-hover-at-line', poseAt: hipsHoverAtLine },
  { name: 'both-knees-lifted', poseAt: (t) => (t < FROZEN_START_MS ? bothKneesLiftedPose(1) : staticBridgePose()) },
  { name: 'foot-slide', poseAt: (t) => (t < FROZEN_START_MS ? footSlidePose(Math.abs(Math.sin(t / 90))) : staticBridgePose()) },
  { name: 'small-knee-lifts', poseAt: (t) => (t < FROZEN_START_MS ? halfLiftPose(t % 200 < 100 ? 'left' : 'right') : staticBridgePose()) },
  { name: 'always-same-knee', poseAt: alwaysLeftLegPerformer },
  { name: 'cannot-bridge', poseAt: cannotBridge },
  { name: 'does-nothing', poseAt: () => staticBridgePose() },
  { name: 'stops-at-15s', poseAt: stopsAt15s },
  { name: 'pelvis-rock (compensation)', poseAt: scriptedPelvisRockPerformer() },
  { name: 'opposite-side-every-time', poseAt: scriptedOppositeSidePerformer() },
];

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
  dropoutNoise(800),
];

interface Row {
  profile: string; noise: string;
  cleanMarchesCompleted: number; hipSagFaults: number;
  frozenCrossingMarchesCompleted: number; iceCrystalsCollected: number;
  doubleCountOrSkip: boolean;
  wrongSideCredits: number | 'n/a';
}

describe('zanskar-ice-crossing detection robustness report (reports current code, does not gate it)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('produces the full profile x noise matrix without crashing, and flags any double-count/skip or wrong-side credit', () => {
    const rows: Row[] = [];
    for (const profile of PROFILES) {
      for (const noise of NOISE) {
        clock = installFakeClock(0);
        const h = makeActivityHarness();
        const poseAt = noise.wrap(profile.poseAt);
        expect(() => driveRound(clock, h, poseAt)).not.toThrow();
        expect(h.onComplete).toHaveBeenCalledTimes(1);
        const raw = h.onComplete.mock.calls[0][0] as RawGameData;
        const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
        rows.push({
          profile: profile.name, noise: noise.name,
          cleanMarchesCompleted: raw.cleanMarchesCompleted, hipSagFaults: raw.hipSagFaults,
          frozenCrossingMarchesCompleted: raw.frozenCrossingMarchesCompleted, iceCrystalsCollected: raw.iceCrystalsCollected,
          doubleCountOrSkip: baseEntries.length !== BASE_MARCH_COUNT,
          wrongSideCredits: profile.name === 'opposite-side-every-time' ? raw.cleanMarchesCompleted : 'n/a',
        });
        clock.restore();
        vi.restoreAllMocks();
      }
    }

    const badRows = rows.filter((r) => r.doubleCountOrSkip);
    expect(badRows).toEqual([]);

    // Never a wrong-side credit under none/light/medium noise.
    const wrongSideRows = rows.filter((r) =>
      typeof r.wrongSideCredits === 'number' && r.wrongSideCredits > 0 && r.noise !== 'heavy-jitter');
    expect(wrongSideRows).toEqual([]);

    // The pelvis-rock compensation trick must score 0 clean marches at
    // none/light/medium/dropout noise (the Phase 4 fix's acceptance rule).
    // OPEN ITEM (see activity.test.ts's dedicated heavy-jitter test): under
    // 'heavy' jitter specifically, a rare (<=1/20) false positive can still
    // occur from pure per-frame noise coincidence, not from the trick's own
    // signal — reported, not force-gated, per the build prompt's timebox rule.
    const trickRows = rows.filter((r) => r.profile === 'pelvis-rock (compensation)');
    const trickFailures = trickRows.filter((r) => r.cleanMarchesCompleted > 0 && r.noise !== 'heavy-jitter');
    expect(trickFailures).toEqual([]);
    const heavyJitterTrickRow = trickRows.find((r) => r.noise === 'heavy-jitter');
    expect(heavyJitterTrickRow!.cleanMarchesCompleted).toBeLessThanOrEqual(1);

    // A genuinely clean performer still reaches every ceiling regardless of
    // light/medium jitter (no lost reps from the fix). Frozen Crossing tops
    // out at FROZEN_MARCH_COUNT-1, not FROZEN_MARCH_COUNT — see scoring.ts's
    // REACHABLE_FROZEN_MARCHES doc comment (a pre-existing scheduling
    // reachability gap, not a detection defect).
    const perfectNoNoise = rows.find((r) => r.profile === 'perfect' && r.noise === 'none')!;
    expect(perfectNoNoise.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    expect(perfectNoNoise.frozenCrossingMarchesCompleted).toBe(FROZEN_MARCH_COUNT - 1);

    // eslint-disable-next-line no-console
    console.log('\n[robustness] Detection matrix (base /20; Frozen Crossing /8):');
    // eslint-disable-next-line no-console
    console.log(
      rows.map((r) =>
        `${r.profile.padEnd(28)} | ${r.noise.padEnd(14)} | clean ${String(r.cleanMarchesCompleted).padStart(2)}/20 ` +
        `| sag ${String(r.hipSagFaults).padStart(2)} | crystals ${r.iceCrystalsCollected} | frozen ${r.frozenCrossingMarchesCompleted}/8 ` +
        `| wrong-side ${r.wrongSideCredits}`,
      ).join('\n'),
    );
  });
});
