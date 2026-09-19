/**
 * audit-cases.ts — The Bhangra Kickback: the scripted performances behind the
 * rep-count audit (Step 2). NOT shipped game logic — imported only by tests.
 *
 * Every case says how many reps the patient GENUINELY performed (`performed`)
 * so the audit can report performed-vs-credited. Cheats and no-movement cases
 * have `performed: 0`: any credit there is an over-count.
 */
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { standingPose } from '@/lib/testing/pose-landmarks';
import { levelAt, planReps, buildFrames, type RepShape, type ScenarioNoise } from '@/lib/testing/rep-scenarios';
import { runFrames, type ReplayCallbacks, type ReplayResult } from '@/lib/testing/session-replay';
import {
  createActivityEngine, GAME, _buildBaseSchedule, _buildBaisakhiSchedule, _legForIndex,
  type ActivityCallbacks,
} from './activity';
import {
  fixtureCalibrationData, restPose, torsoLeanPose, sidewaysLiftPose, scriptedSlowKickerPerformer,
  TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN,
} from './test-helpers';
import type { RawGameData } from './types';

export const CUE_TIMES: number[] = [
  ..._buildBaseSchedule().map((s) => s.timeMs),
  ..._buildBaisakhiSchedule().map((s) => s.timeMs),
];
export const BASE_N = GAME.BASE_KICK_COUNT;
export const TOTAL_CUES = CUE_TIMES.length;
const isSpecial = (k: number) => k >= BASE_N;

/** A normal, unhurried genuine rep — comfortably past the marker, comfortably
 *  inside every window. `amp` is in units of EXTENSION_TARGET_K. */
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

/** Reach the marker `slackMs` before the KICK window closes. */
export function lateShape(k: number, slackMs = 100): RepShape {
  const base = normalShape(k);
  const sched = isSpecial(k) ? _buildBaisakhiSchedule()[k - BASE_N] : _buildBaseSchedule()[k];
  return { ...base, offsetMs: Math.max(0, sched.windowMs - slackMs - base.riseMs) };
}

export type LegMode = 'called' | 'opposite' | 'both';

/** Landmarks for movement `level` (units of the target) on cue `k`. */
export function kickPose(level: number, k: number, legMode: LegMode = 'called'): RawLandmark[] {
  const back = level * GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN;
  const called = _legForIndex(k);
  const opposite = called === 'LEFT' ? 'RIGHT' : 'LEFT';
  const moved = (leg: 'LEFT' | 'RIGHT') =>
    legMode === 'both' || (legMode === 'called' ? leg === called : leg === opposite);
  return standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN,
    leftKneeBack: moved('LEFT') ? back : 0,
    rightKneeBack: moved('RIGHT') ? back : 0,
  });
}

export interface AuditCase {
  name: string;
  /** Reps the patient genuinely performed (0 for a cheat / no movement). */
  performed: number;
  poseAt: (t: number) => RawLandmark[];
  noise?: ScenarioNoise;
}

/** Builds a case from a per-cue shape function. `performed` = reps planned. */
function fromShapes(
  name: string,
  shapeFor: (k: number) => RepShape | null,
  opts: { legMode?: LegMode; noise?: ScenarioNoise; performed?: number } = {},
): AuditCase {
  const plan = planReps(CUE_TIMES, shapeFor);
  return {
    name,
    performed: opts.performed ?? plan.length,
    noise: opts.noise,
    poseAt: (t) => {
      const { level, cue } = levelAt(plan, t);
      return cue < 0 ? restPose() : kickPose(level, cue, opts.legMode ?? 'called');
    },
  };
}

const restOnly = (name: string, noise?: ScenarioNoise): AuditCase => ({
  name, performed: 0, noise, poseAt: () => restPose(),
});

/** The full Step 2 case list for this game. */
export function auditCases(): AuditCase[] {
  const cases: AuditCase[] = [];

  // ── Amplitude (does the count fall off a cliff at a threshold?) ──
  for (const amp of [0.6, 0.8, 0.9, 0.95, 1.0, 1.05, 1.1, 1.3]) {
    cases.push(fromShapes(`range ${Math.round(amp * 100)}% of target`, (k) => normalShape(k, amp)));
  }
  // ── Timing inside the window ──
  cases.push(fromShapes('early in window', (k) => ({ ...normalShape(k), offsetMs: 0, riseMs: 250 })));
  cases.push(fromShapes('middle of window', (k) => normalShape(k)));
  // One rep that reaches 100 ms before its window closes. (A patient who did that on EVERY
  // cue could not keep pace — the windows now run into each other — so the next cue is sat out.)
  cases.push(fromShapes('late (reach 100ms before close)', (k) => (k === 5 ? lateShape(k, 100) : k === 6 ? null : normalShape(k))));
  cases.push(fromShapes('slower than window (rise 1500ms)', (k) => ({ ...normalShape(k), riseMs: 1500, offsetMs: 0 })));
  cases.push(fromShapes('lowering runs past next cue (lower 2500ms)', (k) => ({ ...normalShape(k), lowerMs: 2500 })));
  // ── Pose rate ──
  for (const fps of [8, 10, 12, 15, 24, 30]) {
    cases.push(fromShapes(`pose rate ${fps} fps`, (k) => normalShape(k), { noise: { fps } }));
  }
  cases.push(fromShapes('pose rate 12 fps, +-30% timing', (k) => normalShape(k), { noise: { fps: 12, timingJitter: 0.3 } }));
  // ── Tracking dropout ──
  // Rep 5's whole crossing and peak are hidden (its rise begins at the first shape offset).
  // (Long enough to hide the whole crossing however slow the cue's own rep is: the rest of
  // the rise, the hold, and the part of the lowering that is still past the target.)
  cases.push(fromShapes('800ms dropout mid-rep (rep 5)', (k) => normalShape(k), {
    noise: { dropouts: [{
      startMs: CUE_TIMES[4] + normalShape(4).offsetMs + 0.4 * normalShape(4).riseMs,
      durationMs: Math.max(800, 0.6 * normalShape(4).riseMs + normalShape(4).holdMs + 0.5 * normalShape(4).lowerMs),
    }] },
  }));
  cases.push(fromShapes('800ms dropout mid-rep, Baisakhi (rep 12)', (k) => normalShape(k), {
    noise: { dropouts: [{ startMs: CUE_TIMES[11] + 250, durationMs: 800 }] },
  }));
  // ── Jitter on a genuine performance ──
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push(fromShapes(`genuine + ${jitter} jitter`, (k) => normalShape(k), { noise: { jitter } }));
  }
  // ── No movement at all, under jitter (must be 0) ──
  cases.push(restOnly('no movement, no noise'));
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push(restOnly(`no movement + ${jitter} jitter`, { jitter }));
  }
  // ── Bhangra-specific cheats / faults ──
  cases.push(fromShapes('wrong leg only', (k) => normalShape(k), { legMode: 'opposite', performed: 0 }));
  cases.push(fromShapes('both legs together', (k) => normalShape(k), { legMode: 'both' }));
  // Rep 2's kick is held up through cues 3 and 4 (the patient is still up, so
  // they perform no rep for those two); the other 12 cues get a normal rep.
  // Only those 12 could ever be credited — the held rep itself never lowers.
  cases.push(fromShapes(
    'kick held up across two cues',
    (k) => (k === 2 ? { ...normalShape(k), holdMs: 3300 } : k === 3 || k === 4 ? null : normalShape(k)),
    { performed: TOTAL_CUES - 3 },
  ));
  // One physical rep that starts late and lowers slowly enough to straddle the
  // next cue, and NOTHING else — the movement must be credited at most once.
  cases.push(fromShapes(
    'one rep straddling a cue boundary, nothing else',
    (k) => (k === 3 ? { ...lateShape(k, 40), lowerMs: 1400 } : null),
    { performed: 1 },
  ));
  // Tracking drops while the leg is coming DOWN (peak seen, rest seen after):
  // the rep was genuinely performed and both halves were observed.
  cases.push(fromShapes('dropout while lowering (rep 5)', (k) => normalShape(k), {
    noise: { dropouts: [{
      startMs: CUE_TIMES[4] + normalShape(4).offsetMs + normalShape(4).riseMs + normalShape(4).holdMs + 0.25 * normalShape(4).lowerMs,
      durationMs: 0.5 * normalShape(4).lowerMs,
    }] },
  }));
  // The last base rep lowers slowly, straddling the 0:20 Baisakhi start; the
  // patient then does nothing more. One physical rep: credit at most once.
  cases.push(fromShapes(
    'last base rep lowers across 0:20, nothing after',
    (k) => (k === BASE_N - 1 ? { ...lateShape(k, 300), lowerMs: 500 } : null),
    { performed: 1 },
  ));
  // The genuine slow kicker from the earlier audit (base round only).
  cases.push({ name: 'slow kicker (audit profile)', performed: BASE_N, poseAt: scriptedSlowKickerPerformer() });
  for (const jitter of ['light', 'medium', 'heavy'] as const) {
    cases.push({ name: `slow kicker + ${jitter} jitter`, performed: BASE_N, noise: { jitter }, poseAt: scriptedSlowKickerPerformer() });
  }
  // Hip-forward lean, no kick — the earlier compensation fix.
  {
    const plan = planReps(CUE_TIMES, (k) => normalShape(k));
    cases.push({
      name: 'hip-forward lean, no kick',
      performed: 0,
      poseAt: (t) => {
        const { level } = levelAt(plan, t);
        return level === 0 ? restPose() : torsoLeanPose(level * GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN);
      },
    });
    for (const jitter of ['light', 'medium', 'heavy'] as const) {
      cases.push({
        name: `hip-forward lean + ${jitter} jitter`, performed: 0, noise: { jitter },
        poseAt: (t) => {
          const { level } = levelAt(plan, t);
          return level === 0 ? restPose() : torsoLeanPose(level * GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN);
        },
      });
    }
    cases.push({
      name: 'sideways leg lift, not backwards',
      performed: 0,
      poseAt: (t) => {
        const { level } = levelAt(plan, t);
        return level === 0 ? restPose() : sidewaysLiftPose(Math.min(1, level / 1.3));
      },
    });
  }
  return cases;
}

// ── Running a case through the real engine ─────────────────────────────

export function createEngineFor(cb: ReplayCallbacks<RawGameData>) {
  return createActivityEngine(cb as unknown as ActivityCallbacks);
}

export interface AuditRow {
  name: string;
  performed: number;
  credited: number;
  baseCredited: number;
  specialCredited: number;
  faults: string;
  /** The last on-screen tally the HUD received (hud.countValue). */
  hudTally: number;
  /** Clean reps in the per-rep log. */
  logClean: number;
  /** One char per cue: C credited, x faulted, . never resolved. */
  outcomes: string;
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
      name: c.name,
      performed: c.performed,
      credited: (raw?.cleanKicksCompleted ?? 0) + (raw?.baisakhiBeatKicksCompleted ?? 0),
      baseCredited: raw?.cleanKicksCompleted ?? -1,
      specialCredited: raw?.baisakhiBeatKicksCompleted ?? -1,
      faults: Object.entries(faultCounts).map(([k, v]) => `${k}x${v}`).join(' '),
      hudTally: lastHud?.countValue ?? -1,
      logClean: (raw?.repLog ?? []).filter((r) => r.result === 'clean').length,
      outcomes: outcomes.join(''),
    },
  };
}

/** The same case over many seeds — for anything noise touches. */
export function runCaseSeeds(c: AuditCase, seeds: number, firstSeed = 1): { min: number; max: number; mean: number; rows: AuditRow[] } {
  const rows = Array.from({ length: seeds }, (_, i) => runCase(c, firstSeed + i).row);
  const cs = rows.map((r) => r.credited);
  return { min: Math.min(...cs), max: Math.max(...cs), mean: cs.reduce((a, b) => a + b, 0) / cs.length, rows };
}
