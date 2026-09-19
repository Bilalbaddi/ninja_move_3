/**
 * count-fixes.test.ts — Zanskar: the pelvis-rock / lift-hold gate, re-examined
 * as a suspect for under-counting (audit addition 2).
 *
 * Finding: the compensation gate itself (marching thigh vs planted thigh) was
 * not what lost genuine reps — the HOLD was: it reset on any single frame under
 * the lift threshold, so a noisy camera rarely got 150 unbroken ms. A hold now
 * also passes on a DENSE window (>= GAME.LIFT_DENSITY of the last MARCH_HOLD_MS
 * across the threshold, and across now). Threshold and hold length untouched.
 *
 * Measured, 25 seeds, base-round clean marches out of 500:
 *   light  500 -> 500   medium  439 -> 494   heavy  51 -> 157
 * and every cheat / no-movement profile stays at EXACTLY 0 at none, light,
 * medium and heavy (also 0 across 150 seeds at medium and heavy).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedPelvisRockPerformer, staticBridgePose,
  bothKneesLiftedPose, scriptedOppositeSidePerformer, restBridgePose, bridgePose, mirroredBaseSchedule,
  BASE_MARCH_COUNT,
} from './test-helpers';
import type { RawGameData } from './types';

const SEEDS_25 = Array.from({ length: 25 }, (_, i) => i + 1);
type Level = JitterLevel | 'none';

describe('zanskar: lift-hold density', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  function run(perf: (t: number) => RawLandmark[], level: Level, seed: number): RawGameData {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const rand = seededRandom(seed);
    driveRound(clock, h, (t) => (level === 'none' ? perf(t) : applyJitter(perf(t), level, rand)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();
    return raw;
  }
  const total = (raw: RawGameData) => raw.cleanMarchesCompleted + raw.frozenCrossingMarchesCompleted;

  describe.each([
    ['pelvis rock, no knee lift', () => scriptedPelvisRockPerformer()],
    ['no movement', () => () => staticBridgePose()],
    ['both knees lifted together', () => () => bothKneesLiftedPose(1)],
    ['marching the wrong side', () => scriptedOppositeSidePerformer()],
  ] as [string, () => (t: number) => RawLandmark[]][])('cheat: %s', (_name, make) => {
    it.each(['none', 'light', 'medium', 'heavy'] as Level[])('scores EXACTLY 0 at %s noise across 25 seeds', (level) => {
      const sum = SEEDS_25.map((seed) => total(run(make(), level, seed))).reduce((a, b) => a + b, 0);
      expect(sum).toBe(0);
    }, 60_000);
  });

  it('genuine marching loses ZERO reps at none and light noise (every seed, every march)', () => {
    for (const level of ['none', 'light'] as Level[]) {
      for (const seed of SEEDS_25) expect(run(cleanPerformerFrame, level, seed).cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    }
  }, 60_000);

  it('medium noise: 494 of 500 genuine base marches (was 439)', () => {
    const sum = SEEDS_25.map((seed) => run(cleanPerformerFrame, 'medium', seed).cleanMarchesCompleted).reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThanOrEqual(490);
  }, 60_000);

  it('heavy noise: genuine marching recovers well past the pre-Z3 86 and the Z3 51 (now ~157 of 500), cheats still 0', () => {
    const sum = SEEDS_25.map((seed) => run(cleanPerformerFrame, 'heavy', seed).cleanMarchesCompleted).reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThan(120);
  }, 60_000);

  describe('the density rule itself', () => {
    const first = mirroredBaseSchedule()[0];
    const start = first.timeMs;
    const lifted = () => bridgePose({ leftLiftFrac: 1 });

    it('one dropped frame inside a genuine hold does not cost the march', () => {
      const raw = run((t) => {
        if (t < start + 100) return restBridgePose();
        if (t >= start + 300 && t < start + 320) return restBridgePose(); // a single 20 ms dip mid-hold
        return t < start + 700 ? lifted() : restBridgePose();
      }, 'none', 1);
      expect(raw.repLog[0]).toMatchObject({ mode: 'base', idx: 0, result: 'clean' });
    });

    it('a signal that only flickers across the threshold is not a march', () => {
      const raw = run((t) => {
        if (t < start + 100 || t > start + 1500) return restBridgePose();
        return Math.floor((t - start) / 20) % 2 === 0 ? lifted() : restBridgePose(); // across on 50% of samples
      }, 'none', 1);
      expect(raw.repLog[0].result).toBe('fault');
    });

    it('a lift that is across for only ~60% of the window is not a march', () => {
      const raw = run((t) => {
        if (t < start + 100 || t > start + 1500) return restBridgePose();
        return Math.floor((t - start) / 20) % 5 < 3 ? lifted() : restBridgePose();
      }, 'none', 1);
      expect(raw.repLog[0].result).toBe('fault');
    });
  });
});
