/**
 * robustness.test.ts — the detection robustness matrix for The Bihu Boat
 * Race, run against the CURRENT code. This file's job is to REPORT, not to
 * gate: the assertions only guard against a crash, an impossible result, or
 * a genuinely broken trick/genuine-movement profile, and the numbers are
 * printed as a table so the same file gives the "before" and "after"
 * columns of the final report.
 *
 * REAL-WORLD JITTER CALIBRATION (the row the build prompt asks for): the
 * shared harness's sigmas (@/lib/testing/noise) are light 0.003, medium
 * 0.010 and heavy 0.025 of frame height. A phone on the floor ~2m away in a
 * dim living room typically shows MediaPipe pose-lite landmark noise of
 * roughly 0.005-0.012 of frame height on well-lit shoulder/elbow/wrist
 * joints, rising toward 0.02+ on a limb partly occluded by the body (prone,
 * side-on, the far arm can partly hide behind the near one) or badly
 * backlit. So `medium` is the column that matches a realistic home setup;
 * `light` is a bright room with a clean background, and `heavy` is a
 * deliberate worst case, not a typical session.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticPronePose,
  scriptedPartialReachPerformer, scriptedOffRhythmPerformer,
  scriptedChestLiftOnlyPerformer, scriptedStrokeWithNaturalChestLiftPerformer,
  scriptedOneArmOnlyPerformer, scriptedNinetyPercentReachPerformer,
  scriptedSlowPerformer, scriptedFinalStretchOnlyPerformer,
  fixtureCalibrationData, BASE_STROKES, FINAL_STRETCH_STROKES,
} from './test-helpers';
import type { RawGameData } from './types';

type Profile = { name: string; poseAt: (t: number) => RawLandmark[] | null };

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticPronePose();
}

const PROFILES: Profile[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'short reach (60% amplitude)', poseAt: scriptedPartialReachPerformer(0.6) },
  { name: '90% reach (steady)', poseAt: scriptedNinetyPercentReachPerformer() },
  { name: 'off-rhythm (late)', poseAt: scriptedOffRhythmPerformer() },
  { name: 'one arm only', poseAt: scriptedOneArmOnlyPerformer() },
  { name: 'chest lift only (trick)', poseAt: scriptedChestLiftOnlyPerformer() },
  { name: 'stroke + natural chest lift', poseAt: scriptedStrokeWithNaturalChestLiftPerformer() },
  { name: 'does nothing', poseAt: () => staticPronePose() },
  { name: 'stops at 15s', poseAt: stopsAt15s },
  { name: 'slow performer (genuine)', poseAt: scriptedSlowPerformer() },
  { name: 'final-stretch only (genuine)', poseAt: scriptedFinalStretchOnlyPerformer() },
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
  clean: number; faults: number; finalStretch: number; reeds: number;
  doubleCountOrSkip: boolean;
  falseReps: number | 'n/a';
  missedReps: number | 'n/a';
}

// "short reach (60% amplitude)" is deliberately NOT in this set — see the
// OPEN ITEM note below the matrix assertion for why heavy jitter alone can
// occasionally credit it, and why a fix was tried and reverted.
const TRICK_PROFILES = new Set(['chest lift only (trick)', 'does nothing']);
const GENUINE_PROFILES = new Set(['perfect', '90% reach (steady)', 'stroke + natural chest lift', 'slow performer (genuine)']);

describe('bihu-boat-race detection robustness matrix (reports current code, does not gate it)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('produces the full profile x noise matrix without crashing, and flags false/missed reps', () => {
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
          clean: raw.cleanStrokesCompleted, faults: raw.strokesEarlyOrLate,
          finalStretch: raw.finalStretchStrokesCompleted, reeds: raw.riverReedsCollected,
          doubleCountOrSkip: baseEntries.length !== BASE_STROKES,
          falseReps: TRICK_PROFILES.has(profile.name) ? raw.cleanStrokesCompleted : 'n/a',
          missedReps: GENUINE_PROFILES.has(profile.name) ? BASE_STROKES - raw.cleanStrokesCompleted : 'n/a',
        });
        clock.restore();
        vi.restoreAllMocks();
      }
    }

    // Structural invariant: exactly one resolution per scheduled base cue,
    // under every profile and every noise level.
    expect(rows.filter((r) => r.doubleCountOrSkip)).toEqual([]);

    // A genuinely clean performer still reaches every ceiling with no noise.
    const perfectNoNoise = rows.find((r) => r.profile === 'perfect' && r.noise === 'none')!;
    expect(perfectNoNoise.clean).toBe(BASE_STROKES);
    expect(perfectNoNoise.finalStretch).toBe(FINAL_STRETCH_STROKES);


    // Row 7 — genuine movement must lose ZERO reps when the room is clean
    // (none) or bright (light): a real performer is never penalised.
    for (const r of rows.filter((x) => GENUINE_PROFILES.has(x.profile) && (x.noise === 'none' || x.noise === 'light-jitter'))) {
      expect(`${r.profile} @ ${r.noise}: missed ${r.missedReps}`).toBe(`${r.profile} @ ${r.noise}: missed 0`);
    }
    // The special-moment (Final Stretch) genuine profile: all 6 Final Stretch
    // strokes credited at none and light.
    for (const r of rows.filter((x) => x.profile === 'final-stretch only (genuine)' && (x.noise === 'none' || x.noise === 'light-jitter'))) {
      expect(`${r.noise}: final ${r.finalStretch}`).toBe(`${r.noise}: final ${FINAL_STRETCH_STROKES}`);
    }

    // Row 6 — chest-lift-only trick, committed before/after.
    //   AFTER (asserted): 0 clean strokes at EVERY noise level, incl. dropout.
    //   BEFORE: no code fix was needed, so there is no "before" column to
    //   report. The detector reads the shoulder-elbow-wrist ANGLE, which is
    //   translation-invariant: lifting the chest moves all three landmarks
    //   together and the angle does not change, so the trick never registered.
    //   (Not stating a hypothetical "score if it used chest translation" —
    //   that detector does not exist and any number would be invented.)
    for (const r of rows.filter((x) => x.profile === 'chest lift only (trick)')) {
      expect(`${r.noise}: clean ${r.clean}`).toBe(`${r.noise}: clean 0`);
    }
    // Every "no real reach/pull travel" or trick profile must score zero at
    // EVERY noise level up to heavy.
    for (const name of ['does nothing', 'chest lift only (trick)']) {
      const bad = rows.filter((r) => r.profile === name && r.clean > 0);
      expect(bad).toEqual([]);
    }

    // OPEN ITEM (fix attempted and reverted — see activity.ts's git history
    // for this session): a sustained-crossing gate (require the reach/pull
    // threshold to hold for >=60ms of consecutive sighted frames, mirroring
    // kabaddi-raiders-haryana's RISE_CONFIRM_MS) was tried against the
    // "short reach (60% amplitude)" false-credit below. It did stop the
    // false credit at every noise level, but it also cost the PERFECT
    // performer real reps under heavy jitter (15/15 -> 7/15) — this game's
    // fixed REACH_ANGLE_MIN(150)/PULL_ANGLE_MAX(100) leave only a ~20 degree
    // margin at TEST_PEAK_ANGLE_DEG(170), the same order of magnitude as
    // heavy jitter's own excursion, so ANY confirm window long enough to
    // filter the trick also filters a genuine hold. Per the acceptance rule
    // ("every genuine-movement profile loses zero reps compared with
    // before"), the fix was reverted rather than shipped as a regression.
    // "short reach" is a borderline near-miss (20 degrees short of straight
    // arms), NOT the trick 3.1 asks for (chest lift, which is already safe
    // at every noise level with NO fix needed — see the assertion above) —
    // logged for Govind rather than forced.
    const shortReachBad = rows.filter((r) => r.profile === 'short reach (60% amplitude)' && r.clean > 0);
    if (shortReachBad.length > 0) {
      // eslint-disable-next-line no-console
      console.log(
        `\n[open item] short reach (60% amplitude) scored >0 clean strokes under: ` +
        shortReachBad.map((r) => `${r.noise} (${r.clean}/${BASE_STROKES})`).join(', '),
      );
    }

    // eslint-disable-next-line no-console
    console.log(`\n[robustness] Bihu Boat Race detection matrix (base /${BASE_STROKES}; Final Stretch /${FINAL_STRETCH_STROKES}):`);
    // eslint-disable-next-line no-console
    console.log(
      rows.map((r) =>
        `${r.profile.padEnd(30)} | ${r.noise.padEnd(14)} | clean ${String(r.clean).padStart(2)}/${BASE_STROKES} ` +
        `| faults ${String(r.faults).padStart(2)} | reeds ${r.reeds} | final ${r.finalStretch}/${FINAL_STRETCH_STROKES} ` +
        `| false ${r.falseReps} | missed ${r.missedReps}`,
      ).join('\n'),
    );
  }, 30_000);

  it("reports this game engine's own per-frame cost (a computational proxy, not a real-device number)", () => {
    // HONESTY NOTE: there is no camera and no browser here, so this measures
    // the JS cost of the engine's frame handler ONLY — detection, gates, the
    // per-rep log and the canvas draw calls, against the shared no-op canvas
    // stub. No real paint, no GPU, no MediaPipe inference. A real device will
    // be slower than this, never faster. See docs/qa/bihu-QA-checklist.md
    // for the numbers a human still has to take on a phone.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    const samples: number[] = [];
    for (let t = 0; t <= 30000; t += 20) {
      const pose = cleanPerformerFrame(t);
      clock.advance(20);
      const t0 = Date.now();
      h.feed(pose);
      samples.push(Date.now() - t0);
      if (h.onComplete.mock.calls.length > 0) break;
    }
    const total = samples.reduce((a, b) => a + b, 0);
    const avg = total / Math.max(1, samples.length);
    // eslint-disable-next-line no-console
    console.log(
      `[perf] bihu-boat-race activity engine frame handler: ${samples.length} frames, ` +
      `${total}ms total, ~${avg.toFixed(3)}ms/frame (no-op canvas, no pose inference — a lower bound)`,
    );
    expect(samples.length).toBeGreaterThan(100);
  });
});
