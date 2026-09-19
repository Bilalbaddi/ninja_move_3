/**
 * audit-cases.ts — The Kabaddi Raiders of Haryana: the scripted performances
 * behind the rep-count audit (Step 2). NOT shipped game logic — imported only
 * by tests. See bhangra-kickback/audit-cases.ts for the shared conventions.
 */
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { levelAt, planReps, buildFrames, type RepShape, type ScenarioNoise } from '@/lib/testing/rep-scenarios';
import { runFrames, type ReplayCallbacks, type ReplayResult } from '@/lib/testing/session-replay';
import {
  createActivityEngine, GAME, _buildBaseSchedule, _buildFinalRaidSchedule, type ActivityCallbacks,
} from './activity';
import {
  fixtureCalibrationData, restSupinePose, supinePose, TEST_REST_THIGH_DEG, TEST_FULL_TUCK_DEG,
  kneesHeldUpBouncingFrame, momentumSwingFrame,
} from './test-helpers';
import { TUCK_REACH_K } from './calibration';
import type { RawGameData } from './types';

export const CUE_TIMES: number[] = [
  ..._buildBaseSchedule().map((s) => s.timeMs),
  ..._buildFinalRaidSchedule().map((s) => s.timeMs),
];
export const BASE_N = GAME.BASE_TUCK_COUNT;
export const TOTAL_CUES = CUE_TIMES.length;
const isSpecial = (k: number) => k >= BASE_N;

/** tuckFrac (0..1 of rest->full-tuck) that lands exactly on the marker: the
 *  gate asks the thigh to sweep asin(TUCK_REACH_K) above its resting angle. */
export const TARGET_TUCK_FRAC =
  (Math.asin(TUCK_REACH_K) * 180 / Math.PI) / (TEST_FULL_TUCK_DEG - TEST_REST_THIGH_DEG);

export function normalShape(k: number, amp = 1.5): RepShape {
  if (isSpecial(k)) return { offsetMs: 100, riseMs: 300, holdMs: 100, lowerMs: 300, amp };
  // The base cues come every ~0.7-1.2 s (the spec's three phases), so a normal rep is
  // sized to its own cue gap: it finishes before the next cue, like a patient keeping pace.
  const gap = _buildBaseSchedule()[k].windowMs;
  return {
    offsetMs: Math.round(0.03 * gap), riseMs: Math.round(0.27 * gap),
    holdMs: Math.round(0.2 * gap), lowerMs: Math.round(0.4 * gap), amp,
  };
}

export function lateShape(k: number, slackMs = 100): RepShape {
  const base = normalShape(k);
  const sched = isSpecial(k) ? _buildFinalRaidSchedule()[k - BASE_N] : _buildBaseSchedule()[k];
  return { ...base, offsetMs: Math.max(0, sched.windowMs - slackMs - base.riseMs) };
}

export interface AuditCase {
  name: string;
  performed: number;
  poseAt: (t: number) => RawLandmark[];
  noise?: ScenarioNoise;
}

function fromShapes(
  name: string,
  shapeFor: (k: number) => RepShape | null,
  opts: {
    noise?: ScenarioNoise; performed?: number;
    pose?: (level: number) => RawLandmark[];
  } = {},
): AuditCase {
  const plan = planReps(CUE_TIMES, shapeFor);
  const pose = opts.pose ?? ((level: number) => supinePose({ tuckFrac: level * TARGET_TUCK_FRAC }));
  return {
    name, performed: opts.performed ?? plan.length, noise: opts.noise,
    poseAt: (t) => pose(levelAt(plan, t).level),
  };
}

const restOnly = (name: string, noise?: ScenarioNoise): AuditCase => ({
  name, performed: 0, noise, poseAt: () => restSupinePose(),
});

export function auditCases(): AuditCase[] {
  const cases: AuditCase[] = [];

  for (const amp of [0.6, 0.8, 0.9, 0.95, 1.0, 1.05, 1.1, 1.3]) {
    cases.push(fromShapes(`range ${Math.round(amp * 100)}% of target`, (k) => normalShape(k, amp)));
  }
  cases.push(fromShapes('early in window', (k) => ({ ...normalShape(k), offsetMs: 0, riseMs: 250 })));
  cases.push(fromShapes('middle of window', (k) => normalShape(k)));
  // One rep that reaches 100 ms before its window closes. (A patient who did that on EVERY
  // cue could not keep pace — the windows now run into each other — so the next cue is sat out.)
  cases.push(fromShapes('late (reach 100ms before close)', (k) => (k === 5 ? lateShape(k, 100) : k === 6 ? null : normalShape(k))));
  cases.push(fromShapes('slower than window (rise 1600ms)', (k) => ({ ...normalShape(k), riseMs: 1600, offsetMs: 0 })));
  cases.push(fromShapes('lowering runs past next cue (lower 2500ms)', (k) => ({ ...normalShape(k), lowerMs: 2500 })));
  for (const fps of [8, 10, 12, 15, 24, 30]) {
    cases.push(fromShapes(`pose rate ${fps} fps`, (k) => normalShape(k), { noise: { fps } }));
  }
  cases.push(fromShapes('pose rate 12 fps, +-30% timing', (k) => normalShape(k), { noise: { fps: 12, timingJitter: 0.3 } }));
  cases.push(fromShapes('800ms dropout mid-rep (rep 5)', (k) => normalShape(k), {
    noise: { dropouts: [{ startMs: CUE_TIMES[4] + 450, durationMs: 800 }] },
  }));
  cases.push(fromShapes('800ms dropout mid-rep, Final Raid (rep 11)', (k) => normalShape(k), {
    noise: { dropouts: [{ startMs: CUE_TIMES[10] + 250, durationMs: 800 }] },
  }));
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push(fromShapes(`genuine + ${jitter} jitter`, (k) => normalShape(k), { noise: { jitter } }));
  }
  cases.push(restOnly('no movement, no noise'));
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push(restOnly(`no movement + ${jitter} jitter`, { jitter }));
  }

  // ── Kabaddi-specific ──
  // Ab crunch: head and shoulders lift, knees never move. Must be 0.
  cases.push(fromShapes('crunch, knees still', (k) => normalShape(k), {
    performed: 0, pose: (level) => supinePose({ shoulderLiftY: Math.min(1, level) * 0.08 }),
  }));
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push(fromShapes(`crunch, knees still + ${jitter} jitter`, (k) => normalShape(k), {
      performed: 0, noise: { jitter }, pose: (level) => supinePose({ shoulderLiftY: Math.min(1, level) * 0.08 }),
    }));
  }
  cases.push({ name: 'knees held up and bounced', performed: 0, poseAt: kneesHeldUpBouncingFrame });
  cases.push({ name: 'legs swung with momentum', performed: 0, poseAt: momentumSwingFrame });
  cases.push(fromShapes('arms hugging knees (knees hidden)', (k) => normalShape(k), {
    performed: 0, pose: (level) => supinePose({ tuckFrac: level * TARGET_TUCK_FRAC, kneeVisibility: 0.1 }),
  }));
  cases.push(fromShapes('only one knee tucked', (k) => normalShape(k), {
    pose: (level) => {
      const lm = supinePose({ tuckFrac: level * TARGET_TUCK_FRAC });
      const rest = restSupinePose();
      lm[26] = rest[26]; lm[28] = rest[28]; // right knee stays down
      return lm;
    },
  }));
  cases.push(fromShapes('hip curl / bridge, thighs still', (k) => normalShape(k), {
    performed: 0, pose: (level) => supinePose({ hipLiftY: Math.min(1, level) * 0.09 }),
  }));
  cases.push(fromShapes('real tuck + shoulder rock', (k) => normalShape(k), {
    performed: 0, pose: (level) => supinePose({ tuckFrac: level * TARGET_TUCK_FRAC, shoulderLiftY: Math.min(1, level) * 0.05 }),
  }));
  cases.push(fromShapes('real tuck + natural head lift', (k) => normalShape(k), {
    pose: (level) => supinePose({ tuckFrac: level * TARGET_TUCK_FRAC, shoulderLiftY: Math.min(1, level) * 0.015 }),
  }));
  // Knees held up through cues 3-4 (the patient performs no rep for those).
  cases.push(fromShapes(
    'knees held up across two cues',
    (k) => (k === 2 ? { ...normalShape(k), holdMs: 3300 } : k === 3 || k === 4 ? null : normalShape(k)),
    { performed: TOTAL_CUES - 3 },
  ));
  // Tracking drops while the knees are coming DOWN (peak seen, rest seen
  // after): a genuine rep whose two halves were both observed.
  cases.push(fromShapes('dropout while lowering (rep 5)', (k) => normalShape(k), {
    noise: { dropouts: [{
      startMs: CUE_TIMES[4] + normalShape(4).offsetMs + normalShape(4).riseMs + normalShape(4).holdMs + 0.25 * normalShape(4).lowerMs,
      durationMs: 0.5 * normalShape(4).lowerMs,
    }] },
  }));
  // The last base rep lowers slowly, straddling the 0:20 Final Raid start; the
  // patient then does nothing more. One physical rep: credit at most once.
  cases.push(fromShapes(
    'last base rep lowers across 0:20, nothing after',
    (k) => (k === BASE_N - 1 ? { ...lateShape(k, 300), lowerMs: 900 } : null),
    { performed: 1 },
  ));
  // The last base rep reaches the marker and the knees then STAY UP well into
  // the Final Raid (a slow, 2.2 s lowering); nothing else is performed. One
  // physical movement: credit it once at most (twice = one rep counted twice).
  cases.push(fromShapes(
    'knees stay up across 0:20 (slow 4s lowering), nothing else',
    (k) => (k === BASE_N - 1 ? { ...lateShape(k, 300), lowerMs: 4000 } : null),
    { performed: 1 },
  ));
  // One physical rep that straddles a cue boundary, and nothing else. Credited
  // at most once.
  cases.push(fromShapes(
    'one rep straddling a cue boundary, nothing else',
    (k) => (k === 3 ? { ...lateShape(k, 40), lowerMs: 1400 } : null),
    { performed: 1 },
  ));
  return cases;
}

export function createEngineFor(cb: ReplayCallbacks<RawGameData>) {
  return createActivityEngine(cb as unknown as ActivityCallbacks);
}

export interface AuditRow {
  name: string; performed: number; credited: number;
  baseCredited: number; specialCredited: number; faults: string;
  hudTally: number; logClean: number; outcomes: string;
}

export function runCase(c: AuditCase, seed = 1234): { row: AuditRow; result: ReplayResult<RawGameData> } {
  const frames = buildFrames(c.poseAt, { ...c.noise, seed });
  const result = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(
    createEngineFor, fixtureCalibrationData(), frames,
  );
  const raw = result.raw;
  const faultCounts: Record<string, number> = {};
  for (const r of raw?.repLog ?? []) if (r.result === 'fault') faultCounts[r.faultReason ?? '?'] = (faultCounts[r.faultReason ?? '?'] ?? 0) + 1;
  const lastHud = result.huds[result.huds.length - 1] as { countValue?: number } | undefined;
  const outcomes = Array.from({ length: TOTAL_CUES }, () => '.');
  for (const r of raw?.repLog ?? []) outcomes[(r.mode === 'base' ? 0 : BASE_N) + r.idx] = r.result === 'clean' ? 'C' : 'x';
  return {
    result,
    row: {
      name: c.name, performed: c.performed,
      credited: (raw?.cleanTucksCompleted ?? 0) + (raw?.finalRaidTucksCompleted ?? 0),
      baseCredited: raw?.cleanTucksCompleted ?? -1,
      specialCredited: raw?.finalRaidTucksCompleted ?? -1,
      faults: Object.entries(faultCounts).map(([k, v]) => `${k}x${v}`).join(' '),
      hudTally: lastHud?.countValue ?? -1,
      logClean: (raw?.repLog ?? []).filter((r) => r.result === 'clean').length,
      outcomes: outcomes.join(''),
    },
  };
}

export function runCaseSeeds(c: AuditCase, seeds: number, firstSeed = 1): { min: number; max: number; mean: number; rows: AuditRow[] } {
  const rows = Array.from({ length: seeds }, (_, i) => runCase(c, firstSeed + i).row);
  const cs = rows.map((r) => r.credited);
  return { min: Math.min(...cs), max: Math.max(...cs), mean: cs.reduce((a, b) => a + b, 0) / cs.length, rows };
}
