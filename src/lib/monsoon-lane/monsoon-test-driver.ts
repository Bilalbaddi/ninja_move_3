/**
 * monsoon-test-driver.ts — drives the REAL Monsoon Lane calibration gate and
 * engine with the scripted performer, end to end, for tests only (it installs
 * vitest's fake clock).
 *
 * Modelled on `driveMango`: the fake clock and the fake canvas, the frame
 * callback captured from start-detection-loop and stepped by hand. Each frame
 * is asked of the performer using the latest HUD state, because the engine
 * waits for the player and a fixed list of frames would drift out of step.
 */
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock } from '@/lib/testing/fake-clock';
import type { Lm } from './monsoon-geometry';
import { initialMonsoonHud, type MonsoonHudState } from './monsoon-hud';
import { createMonsoonCalibrationEngine } from './monsoon-calibration';
import type { MonsoonCalibration, MonsoonFrameCallback } from './monsoon-types';
import type { Performer } from './monsoon-test-body';

export const TEST_W = 720;
export const TEST_H = 1280;

export interface MonsoonDriverCallbacks<Raw> {
  startDetectionLoop: (cb: MonsoonFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: MonsoonHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (raw: Raw) => void;
}

export interface MonsoonDriverEngine {
  startGame: (cal: MonsoonCalibration) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

export interface MonsoonDriveHook {
  hud: MonsoonHudState;
  /** ms since the round started. */
  t: number;
  engine: MonsoonDriverEngine;
}

export interface MonsoonDriveOptions {
  maxMs?: number;
  frameMs?: number;
  hook?: (args: MonsoonDriveHook) => void;
  /** A frame for which this is true is never delivered (the phone stalled). */
  dropFrame?: (hud: MonsoonHudState, t: number) => boolean;
}

export interface MonsoonDriveResult<Raw> {
  raw: Raw | null;
  cal: MonsoonCalibration | null;
  huds: MonsoonHudState[];
  /** Every stage change as `stage:crossing`. */
  stages: string[];
  calibMessages: string[];
}

export function driveMonsoon<Raw>(
  createEngine: (cb: MonsoonDriverCallbacks<Raw>) => MonsoonDriverEngine,
  performer: Performer,
  opts: MonsoonDriveOptions = {},
): MonsoonDriveResult<Raw> {
  const startAt = 1000;
  const frameMs = opts.frameMs ?? 33;
  const maxMs = opts.maxMs ?? 600000;
  const clock = installFakeClock(startAt);
  const ctx = createFakeCanvasContext();
  const slot: { cb: MonsoonFrameCallback | null } = { cb: null };
  const out: { raw: Raw | null; cal: MonsoonCalibration | null } = { raw: null, cal: null };
  const huds: MonsoonHudState[] = [];
  const stages: string[] = [];
  const calibMessages: string[] = [];
  let latest: MonsoonHudState = initialMonsoonHud(12);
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
    const calib = createMonsoonCalibrationEngine({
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
    }, { now: () => clock.now() });
    calib.start();

    let key = '';
    for (let t = 0; t <= maxMs; t += frameMs) {
      if (out.raw !== null || !slot.cb) break;
      clock.set(startAt + t);
      if (phase === 'play') {
        const k = `${latest.stage}:${latest.crossing}`;
        if (k !== key) {
          key = k;
          stages.push(k);
        }
        if (opts.hook) opts.hook({ hud: latest, t: t - roundStart, engine });
      }
      if (phase === 'play' && opts.dropFrame?.(latest, t - roundStart)) continue;
      const frame: Lm[] | null = performer.frame({ phase, hud: latest, now: t });
      const cb = slot.cb;
      if (cb) cb(frame, ctx, TEST_W, TEST_H);
    }
  } finally {
    clock.restore();
  }
  return { raw: out.raw, cal: out.cal, huds, stages, calibMessages };
}
