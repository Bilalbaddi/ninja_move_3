/**
 * robustness.test.ts — the detection robustness matrix for The Nagada Duel,
 * run against the CURRENT code (after the 3.1 fixes). This file's job is to
 * REPORT, not to gate: the assertions only guard against a crash, an
 * impossible result, a genuinely broken trick/genuine-movement profile, or a
 * decoy false trigger from jitter alone, and the numbers are printed as a
 * table so the same file gives the "before" and "after" columns of the
 * final report (re-run against a stashed pre-fix activity.ts for "before").
 *
 * REAL-WORLD JITTER CALIBRATION (the row the build prompt asks for): the
 * shared harness's sigmas (@/lib/testing/noise) are light 0.003, medium
 * 0.010 and heavy 0.025 of frame height. A phone on the floor ~2m away in a
 * dim living room typically shows MediaPipe pose-lite landmark noise of
 * roughly 0.005-0.012 of frame height on well-lit shoulder/elbow/wrist
 * joints, rising toward 0.02+ on a limb partly occluded (a side-on plank
 * often hides the far arm partly behind the torso) or badly backlit. So
 * `medium` is the column that matches a realistic home setup; `light` is a
 * bright room with a clean background, and `heavy` is a deliberate worst
 * case, not a typical session.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticPlankPose, halfPushUpPerformer,
  scriptedAnswersWronglyPerformer, scriptedMovesOnEveryDecoyPerformer, scriptedHipsSaggingPerformer,
  scriptedKneesDownPerformer, scriptedStopsAt,
  scriptedSlowPerformer, scriptedRealisticStormPerformer, scriptedSmallCompensationPerformer,
  LIVE_CUES, STORM_CUES, DECOYS,
} from './test-helpers';
import type { RawGameData } from './types';

type Profile = { name: string; poseAt: (t: number) => RawLandmark[] | null };

const PROFILES: Profile[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half push-up only (trick)', poseAt: () => halfPushUpPerformer() },
  { name: 'does nothing (held in-between)', poseAt: () => staticPlankPose() },
  { name: 'answers every cue wrongly', poseAt: scriptedAnswersWronglyPerformer() },
  { name: 'moves on every decoy', poseAt: scriptedMovesOnEveryDecoyPerformer() },
  { name: 'hips sagging, correct arms (report)', poseAt: scriptedHipsSaggingPerformer() },
  { name: 'knees-down plank (report)', poseAt: scriptedKneesDownPerformer() },
  { name: 'stops at 15s', poseAt: scriptedStopsAt(15000) },
  { name: 'slow performer (genuine)', poseAt: scriptedSlowPerformer() },
  { name: 'realistic storm performer (genuine)', poseAt: scriptedRealisticStormPerformer() },
  { name: 'natural small compensation (genuine)', poseAt: scriptedSmallCompensationPerformer() },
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
  live: number; storm: number; embers: number;
  decoysBad: number; decoysGood: number;
  doubleCountOrSkip: boolean;
  falseReps: number | 'n/a';
  missedReps: number | 'n/a';
}

const TRICK_PROFILES = new Set(['half push-up only (trick)', 'does nothing (held in-between)']);
const GENUINE_PROFILES = new Set([
  'perfect', 'hips sagging, correct arms (report)', 'knees-down plank (report)',
  'slow performer (genuine)', 'realistic storm performer (genuine)', 'natural small compensation (genuine)',
]);
// Profiles that are SUPPOSED to hold still through every decoy — the 3.1
// decoy-jitter fix (GAME.DECOY_CONFIRM_MS sustained hold) must keep
// decoysBad at 0 for these at every noise level up to heavy.
const HOLDS_STILL_ON_DECOY = new Set([
  'perfect', 'half push-up only (trick)', 'does nothing (held in-between)',
  'hips sagging, correct arms (report)', 'knees-down plank (report)',
  'slow performer (genuine)', 'realistic storm performer (genuine)', 'natural small compensation (genuine)',
]);

/**
 * BEFORE / AFTER the 3.1 detection fixes (half-push-up elbow-height gate and
 * the sustained decoy hold). BEFORE = the untouched `pre-fun-nagada` tag's
 * activity.ts, run in a one-off local harness (copied next to this file,
 * driven by the same fixtures and jitter seed 1234, then deleted); AFTER =
 * the asserted numbers below. Live/storm = cues credited.
 *
 *   profile        noise    BEFORE live/storm  AFTER live/storm (asserted)
 *   half push-up   none        19 / 10              0 / 0
 *   half push-up   light       20 / 11              0 / 0
 *   half push-up   medium      17 /  8              0 / 0
 *   half push-up   heavy       17 /  9              0 / 0
 *   does nothing   any          0 /  0              0 / 0
 *   perfect        none        28 / 14 *           30 / 14
 *
 * Decoy jitter (decoyBad, perfect performer, jitter light/medium/heavy,
 * seeds 1..10): BEFORE 0 in every run, AFTER 0 — the one-off run could NOT
 * reproduce a pre-fix false decoy trigger with these fixtures, so that fix
 * is guarded by the AFTER assertion only, not demonstrated as a regression.
 *
 * * The pre-fix schedule drew cue types with Math.random; the harness forced
 *   the draw to match the current deterministic schedule, and the pre-fix
 *   engine still under-credits the perfect trace by 0-2 live cues, so the
 *   `perfect` BEFORE column is indicative only.
 */
const AFTER_TRICK_EXPECTED = { live: 0, storm: 0, decoysBad: 0 };

describe('nagada-duel detection robustness matrix (reports current code, does not gate it)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('produces the full profile x noise matrix without crashing, and flags false/missed reps and decoy false triggers', () => {
    const rows: Row[] = [];
    for (const profile of PROFILES) {
      for (const noise of NOISE) {
        clock = installFakeClock(0);
        const h = makeActivityHarness();
        const poseAt = noise.wrap(profile.poseAt);
        expect(() => driveRound(clock, h, poseAt)).not.toThrow();
        expect(h.onComplete).toHaveBeenCalledTimes(1);
        const raw = h.onComplete.mock.calls[0][0] as RawGameData;
        const liveEntries = raw.repLog.filter((e) => e.mode === 'live');
        rows.push({
          profile: profile.name, noise: noise.name,
          live: raw.liveCuesAnswered, storm: raw.stormCuesAnswered, embers: raw.embersCollected,
          decoysBad: raw.decoysIncorrectlyActedOn, decoysGood: raw.decoysCorrectlyIgnored,
          doubleCountOrSkip: liveEntries.length !== LIVE_CUES,
          falseReps: TRICK_PROFILES.has(profile.name) ? raw.liveCuesAnswered + raw.stormCuesAnswered : 'n/a',
          missedReps: GENUINE_PROFILES.has(profile.name) ? LIVE_CUES - raw.liveCuesAnswered : 'n/a',
        });
        clock.restore();
        vi.restoreAllMocks();
      }
    }

    // Structural invariant: exactly one resolution per scheduled live cue,
    // under every profile and every noise level.
    expect(rows.filter((r) => r.doubleCountOrSkip)).toEqual([]);

    // A genuinely clean performer still reaches every ceiling with no noise.
    const perfectNoNoise = rows.find((r) => r.profile === 'perfect' && r.noise === 'none')!;
    expect(perfectNoNoise.live).toBe(LIVE_CUES);
    expect(perfectNoNoise.storm).toBe(STORM_CUES);
    expect(perfectNoNoise.decoysBad).toBe(0);
    expect(perfectNoNoise.decoysGood).toBe(DECOYS);

    // Every trick / "no real movement" profile must score ZERO live/storm
    // cues at EVERY noise level up to heavy.
    for (const name of Array.from(TRICK_PROFILES)) {
      const bad = rows.filter((r) => r.profile === name && (r.live > 0 || r.storm > 0));
      expect(bad).toEqual([]);
    }

    // Pinned AFTER numbers for the half push-up trick, at every noise level.
    for (const r of rows.filter((x) => x.profile === 'half push-up only (trick)')) {
      expect({ live: r.live, storm: r.storm, decoysBad: r.decoysBad }).toEqual(AFTER_TRICK_EXPECTED);
    }

    // Every genuine-movement profile loses ZERO live reps vs the noise-free
    // trace, at every noise level up to heavy.
    for (const name of Array.from(GENUINE_PROFILES)) {
      const noNoise = rows.find((r) => r.profile === name && r.noise === 'none')!;
      const degraded = rows.filter((r) => r.profile === name && r.noise !== 'none' && r.live < noNoise.live);
      expect(degraded).toEqual([]);
    }

    // The 3.1 decoy-jitter fix: jitter ALONE must never break the streak on
    // a decoy for a profile that is genuinely holding still through it, at
    // any noise level up to heavy (dropout is exempt — a dropped frame
    // reads as "no landmarks", never as a false decoy trigger).
    const decoyFalseTriggers = rows.filter(
      (r) => HOLDS_STILL_ON_DECOY.has(r.profile) && r.noise !== 'dropout-800ms' && r.decoysBad > 0,
    );
    expect(decoyFalseTriggers).toEqual([]);

    // A deliberate, sustained move on every decoy must still register as
    // such (the fix must not over-correct into never firing).
    const movesOnDecoy = rows.filter((r) => r.profile === 'moves on every decoy' && r.noise === 'none');
    expect(movesOnDecoy[0].decoysBad).toBe(DECOYS);

    // eslint-disable-next-line no-console
    console.log(`\n[robustness] Nagada Duel detection matrix (live /${LIVE_CUES}; storm /${STORM_CUES}; decoys /${DECOYS}):`);
    // eslint-disable-next-line no-console
    console.log(
      rows.map((r) =>
        `${r.profile.padEnd(34)} | ${r.noise.padEnd(14)} | live ${String(r.live).padStart(2)}/${LIVE_CUES} ` +
        `| storm ${String(r.storm).padStart(2)}/${STORM_CUES} | embers ${r.embers} | decoyBad ${r.decoysBad} ` +
        `| decoyGood ${r.decoysGood} | false ${r.falseReps} | missed ${r.missedReps}`,
      ).join('\n'),
    );
  }, 30_000);

  it("reports this game engine's own per-frame cost (a computational proxy, not a real-device number)", () => {
    // HONESTY NOTE: there is no camera and no browser here, so this measures
    // the JS cost of the engine's frame handler ONLY — detection, gates, the
    // per-rep log and the canvas draw calls, against the shared no-op canvas
    // stub. No real paint, no GPU, no MediaPipe inference. A real device will
    // be slower than this, never faster. See docs/qa/nagada-QA-checklist.md
    // for the numbers a human still has to take on a phone.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame({ shoulderWidth: 0, hipY: 0.6, timestamp: 0 });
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
      `[perf] nagada-duel activity engine frame handler: ${samples.length} frames, ` +
      `${total}ms total, ~${avg.toFixed(3)}ms/frame (no-op canvas, no pose inference — a lower bound)`,
    );
    expect(samples.length).toBeGreaterThan(100);
  });
});
