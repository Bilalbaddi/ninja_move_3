/**
 * session-replay.ts — drives a REAL, unmodified activity engine through a
 * recorded session exactly as the camera would (see
 * `@/lib/game/session-recorder`), and returns what it produced.
 *
 * Determinism: the engine's only inputs are the frames, their timestamps (read
 * through `performance.now()`, which this installs a controllable stand-in
 * for) and pause/resume calls. Replaying feeds precisely those, in recorded
 * order, so the same file always yields the same per-rep log and score.
 *
 * Also exposes `runFrames`, the same driver for frames generated in code — the
 * synthetic-scenario audits use it so a scripted performance and a recorded
 * one go through one code path.
 */
import { createFakeCanvasContext } from './fake-canvas';
import { installFakeClock } from './fake-clock';
import { unpackLandmarks, type RecordedSession } from '@/lib/game/session-recorder';
import type { RawLandmark } from './pose-landmarks';

/** The callbacks every activity engine in this repo takes (structurally). */
export interface ReplayCallbacks<Raw> {
  startDetectionLoop: (cb: (lm: never, ctx: never, w: number, h: number) => void) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: never) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface ReplayEngine<Cal> {
  startGame: (cal: Cal) => void;
  pause: () => void;
  resume: () => void;
  getRawData: () => unknown;
}

export interface ReplayResult<Raw, Hud = Record<string, unknown>> {
  /** What the engine passed to onComplete, or null if the frames ran out first. */
  raw: Raw | null;
  /** Every HUD state the engine emitted, in order (the on-screen tally). */
  huds: Hud[];
  completed: boolean;
}

type FrameCb = (lm: RawLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export interface TimedFrame {
  /** ms since the round's start. */
  t: number;
  lm: RawLandmark[] | null;
  w?: number;
  h?: number;
}

interface DriveOptions {
  canvas?: { w: number; h: number };
  /** Called for each pause/resume the driver should perform, keyed by t. */
  events?: { t: number; type: 'pause' | 'resume' }[];
  /** performance.now() value at which startGame runs. */
  startAt?: number;
}

/**
 * Core driver: installs the fake clock, starts the engine at `startAt`, then
 * feeds `frames` (times relative to the round start) and any pause/resume
 * events in time order until the engine completes or the frames run out.
 */
export function runFrames<Cal, Raw>(
  createEngine: (cb: ReplayCallbacks<Raw>) => ReplayEngine<Cal>,
  cal: Cal,
  frames: readonly TimedFrame[],
  opts: DriveOptions = {},
): ReplayResult<Raw> {
  const startAt = opts.startAt ?? 1000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const canvas = opts.canvas ?? { w: 100, h: 100 };
  const slot: { cb: FrameCb | null } = { cb: null };
  let looping = false;
  const out: { raw: Raw | null } = { raw: null };
  const huds: Record<string, unknown>[] = [];

  try {
    const engine = createEngine({
      startDetectionLoop: (cb) => { slot.cb = cb as unknown as FrameCb; looping = true; },
      stopDetectionLoop: () => { looping = false; },
      onHUDUpdate: (hud) => { huds.push(hud as unknown as Record<string, unknown>); },
      onPoseLost: () => {},
      onComplete: (r) => { out.raw = r; },
    });
    engine.startGame(cal);

    const events = [...(opts.events ?? [])].sort((a, b) => a.t - b.t);
    let ei = 0;
    for (const f of frames) {
      while (ei < events.length && events[ei].t <= f.t) {
        clock.set(startAt + events[ei].t);
        if (events[ei].type === 'pause') engine.pause(); else engine.resume();
        ei++;
      }
      if (out.raw !== null || !looping || !slot.cb) break;
      clock.set(startAt + f.t);
      slot.cb(f.lm, ctx, f.w ?? canvas.w, f.h ?? canvas.h);
    }
  } finally {
    clock.restore();
  }
  return { raw: out.raw, huds, completed: out.raw !== null };
}

/** Replays a recorded session file through the real engine. */
export function replaySession<Cal, Raw>(
  session: RecordedSession<Cal, Raw, unknown>,
  createEngine: (cb: ReplayCallbacks<Raw>) => ReplayEngine<Cal>,
): ReplayResult<Raw> {
  const frames: TimedFrame[] = session.frames.map((f) => ({
    t: f.t - session.startAt,
    w: f.w,
    h: f.h,
    lm: f.lm ? (unpackLandmarks(f.lm) as RawLandmark[]) : null,
  }));
  const events = session.events.map((e) => ({ t: e.t - session.startAt, type: e.type }));
  return runFrames(createEngine, session.calibration, frames, { events, startAt: 1000 });
}
