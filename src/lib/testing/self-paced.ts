/**
 * self-paced.ts — a patient who performs a CONTINUOUS, SELF-PACED movement for
 * the whole round, ignoring the cue schedule.
 *
 * The earlier rep-count audit only ever fed the engine traces that followed the
 * schedule (one rep per cue), so "the patient performed twenty reps and the game
 * offered eight cues" was invisible to it. This planner is the opposite: reps
 * arrive at the patient's own rate; a rep cannot start before the previous one
 * has ended, so a slow lowering pushes the next rep later, exactly as it does in
 * a real body.
 *
 * Test-only. A game supplies the pose builder; this file only decides WHEN the
 * body is where.
 */

export interface SelfPacedParams {
  /** Reps per minute the patient tries to keep up. */
  rpm: number;
  /** Time from rest to the top of the movement. */
  riseMs: number;
  /** Time spent at the top. */
  holdMs: number;
  /** Time from the top back to rest ("lowering with control"). */
  lowerMs: number;
  /** Trace length. */
  untilMs: number;
  /** When the first rep starts. */
  firstStartMs?: number;
}

export interface SelfPacedRep {
  k: number;
  startMs: number;
  riseMs: number;
  holdMs: number;
  lowerMs: number;
  endMs: number;
}

export function planSelfPaced(p: SelfPacedParams): SelfPacedRep[] {
  const cycle = 60000 / p.rpm;
  const first = p.firstStartMs ?? 500;
  const out: SelfPacedRep[] = [];
  let prevEnd = -Infinity;
  for (let k = 0; ; k++) {
    const startMs = Math.max(first + k * cycle, prevEnd);
    const endMs = startMs + p.riseMs + p.holdMs + p.lowerMs;
    // A rep only counts as performed if its top is reached inside the trace.
    if (startMs + p.riseMs > p.untilMs) break;
    out.push({ k, startMs, riseMs: p.riseMs, holdMs: p.holdMs, lowerMs: p.lowerMs, endMs });
    prevEnd = endMs;
  }
  return out;
}

/** Position within the current rep's excursion, 0 (rest) .. 1 (top), and which
 *  rep is moving (-1 = none: the body is at rest). */
export function selfPacedAt(plan: readonly SelfPacedRep[], t: number): { level: number; rep: number } {
  for (const r of plan) {
    if (t < r.startMs || t >= r.endMs) continue;
    const rel = t - r.startMs;
    if (rel < r.riseMs) return { level: rel / r.riseMs, rep: r.k };
    if (rel < r.riseMs + r.holdMs) return { level: 1, rep: r.k };
    return { level: 1 - (rel - r.riseMs - r.holdMs) / r.lowerMs, rep: r.k };
  }
  return { level: 0, rep: -1 };
}

/** Index of the cue open at `t` (the last cue whose time has passed), or 0
 *  before the first one — the cue the patient is looking at when they start. */
export function cueOpenAt(cueTimesMs: readonly number[], t: number): number {
  let idx = 0;
  for (let i = 0; i < cueTimesMs.length; i++) if (t >= cueTimesMs[i]) idx = i;
  return idx;
}

export const SELF_PACED_GRID = {
  rpm: [20, 30, 40],
  range: [0.6, 0.8, 1.0, 1.2],
  lowerMs: [400, 700, 1100, 1600],
} as const;

/** Rest-position offsets as fractions of the game's own target signal. Bhangra's
 *  0.08 / 0.18 / 0.30 thigh-lengths are 23% / 51% / 86% of its 0.35 target; the
 *  same fractions are used for Kabaddi's frac signal. */
export const REST_OFFSET_TARGET_FRACS = [0, 0.08 / 0.35, 0.18 / 0.35, 0.30 / 0.35] as const;
