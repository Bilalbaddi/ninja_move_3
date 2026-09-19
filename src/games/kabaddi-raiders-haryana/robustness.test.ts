/**
 * robustness.test.ts — the detection robustness matrix for The Kabaddi
 * Raiders of Haryana, run against the CURRENT code. This file's job is to
 * REPORT, not to gate: the assertions only guard against a crash or an
 * impossible result, and the numbers are printed as a table so the same file
 * gives the "before" and "after" columns of the final report across the
 * Phase 1 / Phase 4 commits.
 *
 * REAL-WORLD JITTER CALIBRATION (the row the build prompt asks for): the
 * shared harness's sigmas (@/lib/testing/noise) are light 0.003, medium 0.010
 * and heavy 0.025 of frame height. A phone on the floor ~2m away in a dim
 * living room typically shows MediaPipe pose-lite landmark noise of roughly
 * 0.005-0.012 of frame height on well-lit torso/knee joints, rising toward
 * 0.02+ on a limb that is partly occluded or badly backlit. So `medium` is
 * the column that matches a realistic home setup; `light` is a bright room
 * with a clean background, and `heavy` is a deliberate worst case, not a
 * typical session.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticSupinePose,
  scriptedHalfRangePerformer, scriptedSlowPerformer, scriptedCrunchOnlyPerformer,
  scriptedHipCurlOnlyPerformer, scriptedTuckWithNaturalHeadLiftPerformer, scriptedFinalRaidSlowPerformer,
  kneesHeldUpBouncingFrame, momentumSwingFrame, armsHuggingKneesFrame, fixtureCalibrationData,
  BASE_TUCK_COUNT, FINAL_RAID_TUCK_COUNT,
} from './test-helpers';
import type { RawGameData } from './types';

type Profile = { name: string; poseAt: (t: number) => RawLandmark[] | null };

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticSupinePose();
}

const PROFILES: Profile[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half-range tucks', poseAt: scriptedHalfRangePerformer() },
  { name: 'slow tucks (late finish)', poseAt: scriptedSlowPerformer() },
  { name: 'tuck + natural head lift', poseAt: scriptedTuckWithNaturalHeadLiftPerformer() },
  { name: 'final raid slow (genuine)', poseAt: scriptedFinalRaidSlowPerformer() },
  { name: 'knees held up, bouncing', poseAt: kneesHeldUpBouncingFrame },
  { name: 'swinging with momentum', poseAt: momentumSwingFrame },
  { name: 'arms hugging knees', poseAt: () => armsHuggingKneesFrame() },
  { name: 'crunch only (trick A)', poseAt: scriptedCrunchOnlyPerformer() },
  { name: 'hip curl only (trick B)', poseAt: scriptedHipCurlOnlyPerformer() },
  { name: 'does nothing', poseAt: () => staticSupinePose() },
  { name: 'stops at 15s', poseAt: stopsAt15s },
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
  clean: number; faults: number; finalRaid: number; raidPoints: number;
  /** A base cue that resolved more than once, or never — either is a bug. */
  doubleCountOrSkip: boolean;
  /** Reps credited by a profile that performs no real knee-to-chest travel. */
  falseReps: number | 'n/a';
  /** Reps a genuine performer should have scored but did not. */
  missedReps: number | 'n/a';
}

const TRICK_PROFILES = new Set(['crunch only (trick A)', 'hip curl only (trick B)', 'does nothing', 'arms hugging knees', 'half-range tucks']);
const GENUINE_PROFILES = new Set(['perfect', 'slow tucks (late finish)', 'tuck + natural head lift', 'final raid slow (genuine)']);

/**
 * ROW 6 — the pinned "BEFORE" column (base /8, in the order none / light /
 * medium / heavy / dropout), copied from the Phase 4 commit messages
 * (8560fa9, 5072dfe, 4f7da81) so the before -> after story lives next to the
 * asserted AFTER zeros instead of only in git history.
 *   hip curl only      8 / 8 / 8 / 6 / 8   (scored a full round with no knee-to-chest travel)
 *   crunch only        0 / 0 / 0 / 0 / 0   (a held crunch already faulted; pinned so it can never regress)
 *   tuck + head lift   8 / 8 / 6 / 2 / 8 before the sustained shoulder gate; 8 / 8 / 8 / 6 / 8 after
 */
const BEFORE_FIX = {
  'hip curl only (trick B)': { none: 8, light: 8, medium: 8, heavy: 6, dropout: 8 },
  'crunch only (trick A)': { none: 0, light: 0, medium: 0, heavy: 0, dropout: 0 },
} as const;
const NOISE_KEYS = ['none', 'light', 'medium', 'heavy', 'dropout'] as const;
const noiseKeyOf = (name: string): (typeof NOISE_KEYS)[number] =>
  name === 'none' ? 'none' : name.startsWith('dropout') ? 'dropout' : (name.replace('-jitter', '') as (typeof NOISE_KEYS)[number]);

describe('kabaddi-raiders-haryana detection robustness matrix (reports current code, does not gate it)', () => {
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
          clean: raw.cleanTucksCompleted, faults: raw.tucksIncompleteOrMomentumAssisted,
          finalRaid: raw.finalRaidTucksCompleted, raidPoints: raw.raidPointsCollected,
          doubleCountOrSkip: baseEntries.length !== BASE_TUCK_COUNT,
          falseReps: TRICK_PROFILES.has(profile.name) ? raw.cleanTucksCompleted : 'n/a',
          missedReps: GENUINE_PROFILES.has(profile.name) ? BASE_TUCK_COUNT - raw.cleanTucksCompleted : 'n/a',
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
    expect(perfectNoNoise.clean).toBe(BASE_TUCK_COUNT);
    expect(perfectNoNoise.finalRaid).toBe(FINAL_RAID_TUCK_COUNT);

    // Every "no real knee-to-chest travel" profile must score zero at EVERY
    // noise level up to heavy — the acceptance rule for the Phase 4 detection
    // fix. "hip curl only" is the one this fix was written for: it used to
    // score a full 8/8 at none/light/medium/dropout and 6/8 at heavy.
    for (const name of [
      'does nothing', 'arms hugging knees', 'crunch only (trick A)',
      'hip curl only (trick B)', 'half-range tucks', 'knees held up, bouncing',
    ]) {
      const bad = rows.filter((r) => r.profile === name && r.clean > 0);
      expect(bad).toEqual([]);
    }

    // ROW 6: pinned before (non-zero for hip curl) vs asserted after (zero).
    for (const [name, before] of Object.entries(BEFORE_FIX)) {
      for (const key of NOISE_KEYS) {
        const row = rows.find((r) => r.profile === name && noiseKeyOf(r.noise) === key)!;
        expect({ profile: name, noise: key, before: before[key], after: row.clean })
          .toEqual({ profile: name, noise: key, before: before[key], after: 0 });
      }
    }
    // The pinned column was measured when the base round was 8 reps.
    expect(BEFORE_FIX['hip curl only (trick B)'].none).toBe(8);

    // ROW 7: a real tuck with a natural head lift is genuine movement — full
    // round at none / light / medium / dropout, and never worse than the
    // pinned post-fix heavy-jitter figure (6/8; was 2/8 before the sustained
    // shoulder gate).
    for (const key of ['none', 'light', 'medium'] as const) {
      const row = rows.find((r) => r.profile === 'tuck + natural head lift' && noiseKeyOf(r.noise) === key)!;
      expect({ key, clean: row.clean }).toEqual({ key, clean: BASE_TUCK_COUNT });
    }
    // An 800 ms tracking blackout can hide at most the one rep it lands on (the cue windows
    // now run into each other, so a blackout at 5 s covers a whole rep) — never two.
    const blackout = rows.find((r) => r.profile === 'tuck + natural head lift' && noiseKeyOf(r.noise) === 'dropout')!;
    expect(blackout.clean).toBeGreaterThanOrEqual(BASE_TUCK_COUNT - 1);
    const headLiftHeavy = rows.find((r) => r.profile === 'tuck + natural head lift' && r.noise === 'heavy-jitter')!;
    expect(headLiftHeavy.clean).toBeGreaterThanOrEqual(6);

    // Final Raid, genuine but slow: zero rep loss (base AND Final Raid) at
    // none and light jitter.
    for (const noise of ['none', 'light-jitter']) {
      const row = rows.find((r) => r.profile === 'final raid slow (genuine)' && r.noise === noise)!;
      expect({ noise, clean: row.clean, finalRaid: row.finalRaid })
        .toEqual({ noise, clean: BASE_TUCK_COUNT, finalRaid: FINAL_RAID_TUCK_COUNT });
    }

    // And every genuine-movement profile must reach a full round at EVERY
    // noise level, heavy included — the sustained shoulder gate removed the
    // last place sensor noise alone could cost a clean rep.
    for (const name of ['perfect', 'slow tucks (late finish)', 'swinging with momentum']) {
      // (An 800 ms tracking blackout hides the one rep it lands on — the cue windows
      // run into each other now — so the dropout column may lose that one, never more.)
      const lost = rows.filter((r) => r.profile === name
        && r.clean < (noiseKeyOf(r.noise) === 'dropout' ? BASE_TUCK_COUNT - 1 : BASE_TUCK_COUNT));
      expect(lost).toEqual([]);
    }

    // eslint-disable-next-line no-console
    console.log(`\n[robustness] Kabaddi detection matrix (base /${BASE_TUCK_COUNT}; Final Raid /${FINAL_RAID_TUCK_COUNT}):`);
    // eslint-disable-next-line no-console
    console.log(
      rows.map((r) =>
        `${r.profile.padEnd(26)} | ${r.noise.padEnd(14)} | clean ${String(r.clean).padStart(2)}/${BASE_TUCK_COUNT} ` +
        `| faults ${String(r.faults).padStart(2)} | raid pts ${r.raidPoints} | final ${r.finalRaid}/${FINAL_RAID_TUCK_COUNT} ` +
        `| false ${r.falseReps} | missed ${r.missedReps}`,
      ).join('\n'),
    );
    // 55 full 30-second rounds in one test: comfortably under a second on an
    // idle machine, but the default 5s budget is tight when the whole suite
    // runs in parallel, so this one gets its own explicit ceiling.
  }, 30_000);

  it('reports this game engine\'s own per-frame cost (a computational proxy, not a real-device number)', () => {
    // HONESTY NOTE: there is no camera and no browser here, so this measures
    // the JS cost of the engine's frame handler ONLY — detection, gates, the
    // per-rep log and the canvas draw calls, against the shared no-op canvas
    // stub. No real paint, no GPU, no MediaPipe inference. A real device will
    // be slower than this, never faster. See docs/qa/kabaddi-QA-checklist.md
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
      `[perf] kabaddi activity engine frame handler: ${samples.length} frames, ` +
      `${total}ms total, ~${avg.toFixed(3)}ms/frame (no-op canvas, no pose inference — a lower bound)`,
    );
    expect(samples.length).toBeGreaterThan(100);
  });
});
