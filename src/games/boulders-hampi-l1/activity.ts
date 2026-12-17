// activity.ts — Boulders of Hampi · Level 1 (The River Bank) round engine.
//
// Flat rocks close together at the water's edge. Standing on one leg on the
// glowing boulder, hands on hips, the player takes a wide sideways step onto
// the next rock, landing on the other foot only (one foot always on the
// ground), and holds the landing still for three seconds with the free foot
// off the rock; then back the other way. Ten crossings, five landings on each
// leg, with a breather halfway. The rock turns gold once the hips and
// shoulders are still: the time that takes is the headline number.
//
// The round itself is the shared Boulders of Hampi engine (hampi-round.ts),
// run with Level 1's script; its raw data is labelled as Level 1's. One
// engine for every level means a fix for a real camera reaches all of them.

import {
  LEVEL1_SCRIPT, createHampiEngine, type HampiEngine, type HampiOptions, type HampiRoundResult,
} from '@/lib/hampi/hampi-round';
import type { VisibleFrame } from '@/lib/hampi/hampi-geometry';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const SCRIPT = LEVEL1_SCRIPT;

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends Omit<HampiEngine, 'getRawData' | 'startGame'> {
  startGame: (cal: CalibrationData) => void;
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export type ActivityOptions = HampiOptions;

function asLevel1(raw: HampiRoundResult): RawGameData {
  return { gameId: 'boulders-hampi-l1', level: 1, mode: 'step', ...raw };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createHampiEngine(SCRIPT, {
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => callbacks.onComplete(asLevel1(raw)),
  }, options);

  return {
    startGame: cal => inner.startGame(cal),
    stop: () => inner.stop(),
    getRawData: () => asLevel1(inner.getRawData()),
    setVisibleFrame: vf => inner.setVisibleFrame(vf),
    pause: () => inner.pause(),
    resume: () => inner.resume(),
    isPaused: () => inner.isPaused(),
    framing: () => inner.framing?.() ?? 'unknown',
  };
}
