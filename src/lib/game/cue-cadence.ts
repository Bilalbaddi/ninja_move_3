/**
 * cue-cadence.ts — the base round's cue schedule.
 *
 * buildWalkedCues (used by Bhangra and Kabaddi since Prompt D-bis) places a fixed count
 * of cues at REAL gaps by walking the timeline. buildThreePhaseCues, below it, is the
 * earlier variant that scaled the spec's relative gaps to fill a span; it is kept for
 * the games that still use that shape and for its own tests.
 *
 * The count is the game's promise (20 base reps at 6 points = the Ten Worlds base
 * of 120), so it is never derived from how much time a rep needs. The build spec
 * describes the pace as three phases — 2.1 s, then 1.7 s, then 1.3 s between
 * cues. Those seconds cannot be taken literally at 20 cues (19 gaps of >= 1.3 s is
 * more than the 18 s before the 0:20 special moment), so they are used as the
 * RELATIVE size of each phase's gap, and the gaps are scaled to fill the span
 * exactly: warm up, then quicken.
 *
 * A cue's window is only the time to REACH the target — it ends when the next cue
 * appears. The lowering half of a rep is NOT charged to the cue spacing: a rep that
 * reached the top keeps its own lower window while the next cue is live.
 *
 * Pure: no DOM, no clock.
 */

export interface CueTime { timeMs: number; windowMs: number; }

export interface ThreePhaseOptions {
  count: number;
  startMs: number;
  /** Time of the LAST cue. */
  endMs: number;
  /** When the next event (the special moment) takes over; bounds the last cue's window. */
  handoverMs: number;
  /** Relative gap of each phase; the spec's 2.1 / 1.7 / 1.3 s. */
  phaseGapsMs: readonly [number, number, number];
  /** Longest a cue's window can be. */
  maxWindowMs: number;
}

export function buildThreePhaseCues(o: ThreePhaseOptions): CueTime[] {
  const n = Math.max(0, Math.floor(o.count));
  if (n === 0) return [];
  if (n === 1) return [{ timeMs: o.startMs, windowMs: Math.min(o.maxWindowMs, Math.max(1, o.handoverMs - o.startMs)) }];

  const gaps = n - 1;
  // Which phase each gap belongs to: the gaps are split as evenly as possible.
  const phaseOf = (i: number) => Math.min(2, Math.floor((i * 3) / gaps));
  const weightSum = Array.from({ length: gaps }, (_, i) => o.phaseGapsMs[phaseOf(i)]).reduce((a, b) => a + b, 0);
  const scale = (o.endMs - o.startMs) / weightSum;

  const times: number[] = [o.startMs];
  let acc = 0;
  for (let i = 0; i < gaps; i++) {
    acc += o.phaseGapsMs[phaseOf(i)] * scale;
    times.push(i === gaps - 1 ? o.endMs : Math.round(o.startMs + acc));
  }

  return times.map((timeMs, i) => {
    const next = i + 1 < n ? times[i + 1] : o.handoverMs;
    return { timeMs, windowMs: Math.max(1, Math.min(o.maxWindowMs, next - timeMs)) };
  });
}

export interface WalkedCueOptions {
  count: number;
  startMs: number;
  /** When the next event (the special moment) takes over; bounds the last cue's window. */
  handoverMs: number;
  /** The gap in force from each `fromMs` onward, ascending by `fromMs`; the first entry starts the walk. */
  phases: readonly { fromMs: number; gapMs: number }[];
  /** Longest a cue's window can be. */
  maxWindowMs: number;
}

/**
 * The base round's cues placed by WALKING the timeline: each cue is followed by the
 * gap of the phase its own time falls in, until `count` cues are placed. Unlike
 * buildThreePhaseCues the gaps are real seconds, never scaled, so the phases need not
 * divide the count evenly — the count is what stops the walk, and the caller asserts
 * the last cue's window closes by the handover.
 *
 * A cue's window is the gap to the next cue (capped); the last cue's runs to the
 * handover. The lowering half of a rep is not charged to the spacing.
 */
export function buildWalkedCues(o: WalkedCueOptions): CueTime[] {
  const n = Math.max(0, Math.floor(o.count));
  const gapAt = (t: number) => {
    let gap = o.phases[0].gapMs;
    for (const p of o.phases) if (t >= p.fromMs) gap = p.gapMs;
    return gap;
  };
  const times: number[] = [];
  let t = o.startMs;
  for (let i = 0; i < n; i++) {
    times.push(t);
    t += gapAt(t);
  }
  return times.map((timeMs, i) => {
    const next = i + 1 < n ? times[i + 1] : o.handoverMs;
    return { timeMs, windowMs: Math.max(1, Math.min(o.maxWindowMs, next - timeMs)) };
  });
}
