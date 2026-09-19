/**
 * robustness.test.ts — the detection robustness matrix (profile x noise),
 * run against the CURRENT code and ASSERTED (no console tables): every cheat
 * / no-movement profile must score exactly 0 at noise none/light/medium/heavy
 * (and through a dropout), and every genuine profile must keep every rep at
 * none/light noise. Numbers that used to be console.log'd are committed below.
 *
 * Committed matrix (clean marches /20 ; Frozen Crossing /REACHABLE_FROZEN):
 *   profile                     none    light   medium(seed 1234)  heavy
 *   perfect                     20 / 7  20 / 7  see medium note    noise-dominated
 *   slow-marcher                20 / 0  20 / 0
 *   natural-tilt                20 / 0  20 / 0
 *   realistic-frozen-crossing   20 / 7  20 / 7
 *   pelvis-rock (compensation)   0       0        0                 0   (Z3: was 1 at seeds 6,7,10)
 *   foot-slide / small-knee-lifts / cannot-bridge / does-nothing /
 *   opposite-side-every-time / both-knees-lifted:  0 at every noise level
 * (medium/heavy jitter on GENUINE marching loses reps because sigma 0.010 /
 * 0.025 is ~7% / ~17% of a thigh length — reported, not gated.)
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
  scriptedSlowMarcherPerformer, naturalTiltPerformer, realisticFrozenCrossingPerformer,
  BASE_MARCH_COUNT, REACHABLE_FROZEN, FROZEN_START_MS,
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
function cannotBridge(): RawLandmark[] {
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
  // Genuine profiles added for G10.
  { name: 'slow-marcher', poseAt: scriptedSlowMarcherPerformer() },
  { name: 'natural-tilt', poseAt: naturalTiltPerformer() },
  { name: 'realistic-frozen-crossing', poseAt: realisticFrozenCrossingPerformer() },
];

/** Profiles that must NEVER be credited a clean march, at any noise level. */
const CHEAT_PROFILES = [
  'both-knees-lifted', 'foot-slide', 'small-knee-lifts', 'cannot-bridge', 'does-nothing',
  'pelvis-rock (compensation)', 'opposite-side-every-time',
];
/** Genuine profiles that must keep every base march at none/light noise. */
const GENUINE_PROFILES = ['perfect', 'slow-marcher', 'natural-tilt', 'realistic-frozen-crossing'];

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

    // Every cheat / no-movement profile scores EXACTLY 0 at EVERY noise level
    // (none/light/medium/heavy jitter and a dropout) — Z3 closed the heavy-
    // jitter pelvis-rock false positive (see activity.test.ts's before/after).
    const cheatFailures = rows.filter((r) => CHEAT_PROFILES.includes(r.profile) && r.cleanMarchesCompleted !== 0);
    expect(cheatFailures).toEqual([]);

    // Every genuine profile keeps every base march at none and light noise.
    const genuineLoss = rows.filter((r) =>
      GENUINE_PROFILES.includes(r.profile) && (r.noise === 'none' || r.noise === 'light-jitter')
      && r.cleanMarchesCompleted !== BASE_MARCH_COUNT);
    expect(genuineLoss).toEqual([]);

    // The perfect run also reaches the REACHABLE Frozen ceiling (scoring.ts).
    const perfectNoNoise = rows.find((r) => r.profile === 'perfect' && r.noise === 'none')!;
    expect(perfectNoNoise.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    expect(perfectNoNoise.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN);
    const realistic = rows.find((r) => r.profile === 'realistic-frozen-crossing' && r.noise === 'none')!;
    expect(realistic.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN);
  });
});
