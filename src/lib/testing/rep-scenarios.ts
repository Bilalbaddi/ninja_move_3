/**
 * rep-scenarios.ts — scripted "patient performances" for the rep-count audit.
 *
 * A performance is a list of PLANNED REPS, each timed relative to the cue it
 * answers. Reps are sequential (a patient cannot start the next rep before
 * finishing the current one), so a slow rep pushes the next one later — which
 * is exactly how a real rep that overruns its cue behaves.
 *
 * A game supplies only the pose builder (level -> landmarks); the timing,
 * frame-rate, noise and dropout machinery is shared, so both games are audited
 * with identical inputs.
 */
import { applyJitter, createDropoutSchedule, seededRandom, type JitterLevel } from './noise';
import type { RawLandmark } from './pose-landmarks';
import type { TimedFrame } from './session-replay';

export interface RepShape {
  /** Delay from the cue's scheduled time to the start of the movement. */
  offsetMs: number;
  riseMs: number;
  holdMs: number;
  lowerMs: number;
  /** Peak level, in units of the game's target (1 = exactly at the marker). */
  amp: number;
}

export interface PlannedRep extends RepShape {
  /** Index into the cue list this rep answers. */
  cue: number;
  startMs: number;
  endMs: number;
}

/** Plans one rep per cue (a `null` shape skips that cue). Sequential: a rep
 *  starts at its cue + offset, or when the previous rep ends, whichever is later. */
export function planReps(cueTimesMs: readonly number[], shapeFor: (cue: number) => RepShape | null): PlannedRep[] {
  const out: PlannedRep[] = [];
  let prevEnd = -Infinity;
  cueTimesMs.forEach((cueMs, cue) => {
    const s = shapeFor(cue);
    if (!s) return;
    const startMs = Math.max(cueMs + s.offsetMs, prevEnd);
    const endMs = startMs + s.riseMs + s.holdMs + s.lowerMs;
    out.push({ ...s, cue, startMs, endMs });
    prevEnd = endMs;
  });
  return out;
}

/** The movement level (0..amp) at time `t`, and which cue's rep is moving. */
export function levelAt(plan: readonly PlannedRep[], t: number): { level: number; cue: number } {
  for (const r of plan) {
    if (t < r.startMs || t >= r.endMs) continue;
    const rel = t - r.startMs;
    if (rel < r.riseMs) return { level: r.amp * (rel / r.riseMs), cue: r.cue };
    if (rel < r.riseMs + r.holdMs) return { level: r.amp, cue: r.cue };
    return { level: r.amp * (1 - (rel - r.riseMs - r.holdMs) / r.lowerMs), cue: r.cue };
  }
  return { level: 0, cue: -1 };
}

export interface ScenarioNoise {
  /** Pose-sample rate in Hz (default 50 — one sample per 20 ms). */
  fps?: number;
  jitter?: JitterLevel | null;
  seed?: number;
  /** Tracking dropouts: no landmarks between startMs and startMs+durationMs. */
  dropouts?: { startMs: number; durationMs: number }[];
  /** Vary the gap between samples by up to ±this fraction (0 = steady). */
  timingJitter?: number;
}

/** Turns a pose function into the timed frame list the engine is fed, with
 *  the requested sample rate, jitter and dropouts applied. */
export function buildFrames(
  poseAt: (t: number) => RawLandmark[],
  noise: ScenarioNoise = {},
  untilMs = 35000,
): TimedFrame[] {
  const fps = noise.fps ?? 50;
  const rand = seededRandom(noise.seed ?? 1234);
  const timing = seededRandom((noise.seed ?? 1234) + 7919);
  const gate = noise.dropouts ? createDropoutSchedule(noise.dropouts) : null;
  const frames: TimedFrame[] = [];
  const period = 1000 / fps;
  for (let t = 0; t <= untilMs; t += period * (1 + (noise.timingJitter ? (timing() * 2 - 1) * noise.timingJitter : 0))) {
    let lm: RawLandmark[] | null = poseAt(t);
    if (lm && noise.jitter) lm = applyJitter(lm, noise.jitter, rand);
    if (gate) lm = gate(t, lm);
    frames.push({ t, lm });
  }
  return frames;
}

/**
 * Inserts a pause of `forMs` at round time `atMs`: frames from `atMs` on are
 * pushed later by `forMs` (the camera keeps delivering while paused — those
 * frames are dropped from the stream the engine sees after the pause, but the
 * engine's own paused-clock ignores time spent frozen either way), and the
 * matching pause/resume events are returned for the replay driver.
 */
export function withPause(
  frames: readonly TimedFrame[], atMs: number, forMs: number,
): { frames: TimedFrame[]; events: { t: number; type: 'pause' | 'resume' }[] } {
  const out: TimedFrame[] = [];
  for (const f of frames) out.push(f.t >= atMs ? { ...f, t: f.t + forMs } : f);
  // Frames the camera kept sending during the pause: identical to the last one.
  const last = [...frames].reverse().find((f) => f.t < atMs);
  const held: TimedFrame[] = [];
  if (last) for (let t = atMs; t < atMs + forMs; t += 100) held.push({ ...last, t });
  return {
    frames: [...out.filter((f) => f.t < atMs), ...held, ...out.filter((f) => f.t >= atMs + forMs)],
    events: [{ t: atMs, type: 'pause' }, { t: atMs + forMs, type: 'resume' }],
  };
}
