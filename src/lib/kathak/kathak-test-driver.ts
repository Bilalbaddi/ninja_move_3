/**
 * kathak-test-driver.ts — drives a REAL Kathak engine with the scripted
 * performer, for tests only (it installs vitest's fake clock).
 *
 * Modelled on `runFrames` in `@/lib/testing/session-replay`: it installs the
 * fake clock and the fake canvas, captures the frame callback and steps it.
 * Because the engine waits for the player before each call, a fixed list of
 * frames would drift out of step; so each frame is asked of the performer
 * using the latest HUD state the engine reported.
 */
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock } from '@/lib/testing/fake-clock';
import type { Lm } from './kathak-geometry';
import type { KathakHudState } from './kathak-hud';
import { TEST_H, TEST_W, type Performer } from './kathak-test-body';

type FrameCb = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export interface DriverCallbacks<Raw> {
  startDetectionLoop: (cb: FrameCb) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: KathakHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface DriverEngine<Cal> {
  startGame: (cal: Cal) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

export interface DriveHookArgs<Cal> {
  hud: KathakHudState;
  /** ms since the HUD stage (or turn) last changed, on the driver's clock. */
  ms: number;
  /** ms since the round started, on the driver's clock. */
  t: number;
  engine: DriverEngine<Cal>;
}

export interface DriveOptions<Cal> {
  /** Give up after this long. Default 600 s. */
  maxMs?: number;
  frameMs?: number;
  /** Called before each frame, so a test can pause, resume or record. */
  hook?: (args: DriveHookArgs<Cal>) => void;
}

export interface DriveResult<Raw> {
  raw: Raw | null;
  huds: KathakHudState[];
  /** Every stage change as `stage:turn`, in order. */
  stages: string[];
}

export function driveKathak<Cal, Raw>(
  createEngine: (cb: DriverCallbacks<Raw>) => DriverEngine<Cal>,
  cal: Cal,
  performer: Performer,
  opts: DriveOptions<Cal> = {},
): DriveResult<Raw> {
  const startAt = 1000;
  const frameMs = opts.frameMs ?? 33;
  const maxMs = opts.maxMs ?? 600000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const slot: { cb: FrameCb | null } = { cb: null };
  let looping = false;
  const out: { raw: Raw | null } = { raw: null };
  const huds: KathakHudState[] = [];
  const stages: string[] = [];
  let latest: KathakHudState | null = null;

  try {
    const engine = createEngine({
      startDetectionLoop: cb => { slot.cb = cb; looping = true; },
      stopDetectionLoop: () => { looping = false; },
      onHUDUpdate: hud => {
        huds.push(hud);
        latest = hud;
      },
      onPoseLost: () => {},
      onComplete: r => { out.raw = r; },
    });
    engine.startGame(cal);

    let key = '';
    let since = 0;
    for (let t = 0; t <= maxMs; t += frameMs) {
      if (out.raw !== null || !looping || !slot.cb) break;
      clock.set(startAt + t);
      const hud: KathakHudState | null = latest;
      const cue = hud ?? { stage: 'calibrating' as const, turn: 1, direction: 'left' as const };
      const k = `${cue.stage}:${cue.turn}`;
      if (k !== key) {
        key = k;
        since = t;
        stages.push(k);
      }
      if (hud && opts.hook) opts.hook({ hud, ms: t - since, t, engine });
      slot.cb(performer.frame(cue, t - since), ctx, TEST_W, TEST_H);
    }
  } finally {
    clock.restore();
  }
  return { raw: out.raw, huds, stages };
}
