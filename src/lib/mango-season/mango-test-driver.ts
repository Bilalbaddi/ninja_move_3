/**
 * mango-test-driver.ts — drives the REAL Mango Season calibration gate and
 * engine with the scripted performer, end to end, for tests only (it installs
 * vitest's fake clock).
 *
 * Modelled on `driveKathak`: the fake clock and the fake canvas, the frame
 * callback captured from start-detection-loop and stepped by hand. Each frame
 * is asked of the performer using the latest calibration line and HUD state,
 * because the engine waits for the player and a fixed list of frames would
 * drift out of step.
 */
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock } from '@/lib/testing/fake-clock';
import type { Lm } from './mango-geometry';
import { initialMangoHud, type MangoHudState } from './mango-hud';
import { createMangoCalibrationEngine } from './mango-calibration';
import type { MangoCalibration, MangoFrameCallback } from './mango-types';
import type { Performer } from './mango-test-body';

export const TEST_W = 720;
export const TEST_H = 1280;

export interface MangoDriverCallbacks<Raw> {
  startDetectionLoop: (cb: MangoFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: MangoHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface MangoDriverEngine {
  startGame: (cal: MangoCalibration) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

export interface MangoDriveHook {
  hud: MangoHudState;
  /** ms since the round started. */
  t: number;
  engine: MangoDriverEngine;
}

export interface MangoDriveOptions {
  maxMs?: number;
  frameMs?: number;
  hook?: (args: MangoDriveHook) => void;
}

export interface MangoDriveResult<Raw> {
  raw: Raw | null;
  cal: MangoCalibration | null;
  huds: MangoHudState[];
  /** Every stage change as `stage:mango`. */
  stages: string[];
  calibMessages: string[];
}

export function driveMango<Raw>(
  createEngine: (cb: MangoDriverCallbacks<Raw>) => MangoDriverEngine,
  performer: Performer,
  opts: MangoDriveOptions = {},
): MangoDriveResult<Raw> {
  const startAt = 1000;
  const frameMs = opts.frameMs ?? 33;
  const maxMs = opts.maxMs ?? 400000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const slot: { cb: MangoFrameCallback | null } = { cb: null };
  const out: { raw: Raw | null; cal: MangoCalibration | null } = { raw: null, cal: null };
  const huds: MangoHudState[] = [];
  const stages: string[] = [];
  const calibMessages: string[] = [];
  let latest: MangoHudState = initialMangoHud(3);
  let phase = 'calib' as 'calib' | 'play';
  let calibMessage = '';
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
    const calib = createMangoCalibrationEngine({
      startDetectionLoop: cb => { slot.cb = cb; },
      stopDetectionLoop: () => { slot.cb = null; },
      onMessageUpdate: m => { calibMessage = m; calibMessages.push(m); },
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
    }, { now: () => clock.now() });
    calib.start();

    let key = '';
    for (let t = 0; t <= maxMs; t += frameMs) {
      if (out.raw !== null || !slot.cb) break;
      clock.set(startAt + t);
      if (phase === 'play') {
        const k = `${latest.stage}:${latest.mango}`;
        if (k !== key) {
          key = k;
          stages.push(k);
        }
        if (opts.hook) opts.hook({ hud: latest, t: t - roundStart, engine });
      }
      const frame: Lm[] | null = performer.frame({ phase, calibMessage, hud: latest, now: t });
      const cb = slot.cb;
      if (cb) cb(frame, ctx, TEST_W, TEST_H);
    }
  } finally {
    clock.restore();
  }
  return { raw: out.raw, cal: out.cal, huds, stages, calibMessages };
}
