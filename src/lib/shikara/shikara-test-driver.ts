/**
 * shikara-test-driver.ts — drives the REAL Shikara calibration gate and
 * engine with the scripted performer, end to end, for tests only (it installs
 * vitest's fake clock).
 *
 * Modelled on `driveMonsoon`: the fake clock and the fake canvas, the frame
 * callback captured from start-detection-loop and stepped by hand. Each frame
 * is asked of the performer using the latest HUD state, because the engine
 * waits for the player and a fixed list of frames would drift out of step.
 */
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock } from '@/lib/testing/fake-clock';
import type { Lm } from './shikara-geometry';
import { initialShikaraHud, type ShikaraHudState } from './shikara-hud';
import { createShikaraCalibrationEngine, type ShikaraCalibPosture } from './shikara-calibration';
import type { ShikaraCalibration, ShikaraFrameCallback } from './shikara-types';
import type { Performer } from './shikara-test-body';

export const TEST_W = 720;
export const TEST_H = 1280;

export interface ShikaraDriverCallbacks<Raw> {
  startDetectionLoop: (cb: ShikaraFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: ShikaraHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface ShikaraDriverEngine {
  startGame: (cal: ShikaraCalibration) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

export interface ShikaraDriveHook {
  hud: ShikaraHudState;
  /** ms since the round started. */
  t: number;
  engine: ShikaraDriverEngine;
}

export interface ShikaraDriveOptions {
  maxMs?: number;
  frameMs?: number;
  hook?: (args: ShikaraDriveHook) => void;
  /** How the camera check is taken (Level 3 stands). */
  posture?: ShikaraCalibPosture;
}

export interface ShikaraDriveResult<Raw> {
  raw: Raw | null;
  cal: ShikaraCalibration | null;
  huds: ShikaraHudState[];
  /** Every stage change as `stage:stretch`. */
  stages: string[];
  calibMessages: string[];
}

export function driveShikara<Raw>(
  createEngine: (cb: ShikaraDriverCallbacks<Raw>) => ShikaraDriverEngine,
  performer: Performer,
  opts: ShikaraDriveOptions = {},
): ShikaraDriveResult<Raw> {
  const startAt = 1000;
  const frameMs = opts.frameMs ?? 33;
  const maxMs = opts.maxMs ?? 600000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const slot: { cb: ShikaraFrameCallback | null } = { cb: null };
  const out: { raw: Raw | null; cal: ShikaraCalibration | null } = { raw: null, cal: null };
  const huds: ShikaraHudState[] = [];
  const stages: string[] = [];
  const calibMessages: string[] = [];
  let latest: ShikaraHudState = initialShikaraHud(3, 6, 9);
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
    const calib = createShikaraCalibrationEngine({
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
    }, { now: () => clock.now(), posture: opts.posture ?? 'seated' });
    calib.start();

    let key = '';
    for (let t = 0; t <= maxMs; t += frameMs) {
      if (out.raw !== null || !slot.cb) break;
      clock.set(startAt + t);
      if (phase === 'play') {
        const k = `${latest.stage}:${latest.stretch}`;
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
