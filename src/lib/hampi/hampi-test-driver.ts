/**
 * hampi-test-driver.ts — drives the REAL Boulders of Hampi camera check and
 * engine with the scripted performer, end to end, for tests only (it installs
 * vitest's fake clock).
 *
 * The same shape as `driveTea`: the fake clock and the fake canvas, the frame
 * callback captured from start-detection-loop and stepped by hand. Each frame
 * is asked of the performer using the latest HUD state, because the engine
 * waits for the player and a fixed list of frames would drift out of step.
 */
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock } from '@/lib/testing/fake-clock';
import type { Lm } from './hampi-geometry';
import { initialHampiHud, type HampiHudState } from './hampi-hud';
import { createHampiCalibrationEngine } from './hampi-calibration';
import type { HampiCalibration, HampiFrameCallback } from './hampi-types';
import type { Performer } from './hampi-test-body';

export const TEST_W = 720;
export const TEST_H = 1280;

export interface HampiDriverCallbacks<Raw> {
  startDetectionLoop: (cb: HampiFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HampiHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface HampiDriverEngine {
  startGame: (cal: HampiCalibration) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

export interface HampiDriveHook {
  hud: HampiHudState;
  /** ms since the round started. */
  t: number;
  engine: HampiDriverEngine;
}

export interface HampiDriveOptions {
  maxMs?: number;
  frameMs?: number;
  hook?: (args: HampiDriveHook) => void;
  /** The calibration's gap (sets the room it checks for). */
  gapLL?: number;
}

export interface HampiDriveResult<Raw> {
  raw: Raw | null;
  cal: HampiCalibration | null;
  huds: HampiHudState[];
  /** Every stage change as `stage:n`. */
  stages: string[];
  calibMessages: string[];
}

export function driveHampi<Raw>(
  createEngine: (cb: HampiDriverCallbacks<Raw>) => HampiDriverEngine,
  performer: Performer,
  opts: HampiDriveOptions = {},
): HampiDriveResult<Raw> {
  const startAt = 1000;
  const frameMs = opts.frameMs ?? 33;
  const maxMs = opts.maxMs ?? 600000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const slot: { cb: HampiFrameCallback | null } = { cb: null };
  const out: { raw: Raw | null; cal: HampiCalibration | null } = { raw: null, cal: null };
  const huds: HampiHudState[] = [];
  const stages: string[] = [];
  const calibMessages: string[] = [];
  let latest: HampiHudState = initialHampiHud(10);
  let phase = 'calib' as 'calib' | 'play';
  let roundStart = 0;

  try {
    const engine = createEngine({
      startDetectionLoop: cb => { slot.cb = cb; },
      stopDetectionLoop: () => { slot.cb = null; },
      onHUDUpdate: hud => {
        huds.push(hud);
        latest = hud;
      },
      onPoseLost: () => {},
      onComplete: r => { out.raw = r; },
    });
    const calib = createHampiCalibrationEngine({
      startDetectionLoop: cb => { slot.cb = cb; },
      stopDetectionLoop: () => { slot.cb = null; },
      onMessageUpdate: m => { calibMessages.push(m); },
      onChecklistUpdate: () => {},
      onProgressUpdate: () => {},
      onTimerUpdate: () => {},
      onTimeout: () => {},
      onLocked: () => {},
      onComplete: c => {
        out.cal = c;
        phase = 'play';
        roundStart = clock.now() - startAt;
        engine.startGame(c);
      },
    }, { now: () => clock.now(), gapLL: opts.gapLL });
    calib.start();

    let key = '';
    for (let t = 0; t <= maxMs; t += frameMs) {
      if (out.raw !== null || !slot.cb) break;
      clock.set(startAt + t);
      if (phase === 'play') {
        const k = `${latest.stage}:${latest.n}`;
        if (k !== key) {
          key = k;
          stages.push(k);
        }
        if (opts.hook) opts.hook({ hud: latest, t: t - roundStart, engine });
      }
      const frame: Lm[] | null = performer.frame({ phase, hud: latest, now: t - (phase === 'play' ? roundStart : 0) });
      const cb = slot.cb;
      if (cb) cb(frame, ctx, TEST_W, TEST_H);
    }
  } finally {
    clock.restore();
  }
  return { raw: out.raw, cal: out.cal, huds, stages, calibMessages };
}
