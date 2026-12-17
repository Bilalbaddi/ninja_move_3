// activity.ts — Boulders of Hampi · Level 2 (The Boulder Field) round engine.
//
// Gaps open up between the rocks. Standing on one leg on the glowing boulder,
// hands on hips, the player crosses to the next boulder as a small leap, both
// feet briefly in the air, and lands on the other foot only; then holds the
// landing still for three seconds with the free foot off the rock, and leaps
// back the other way. The same distance as the River Bank, the same ten
// landings, five on each leg, with a breather halfway: the one change is the
// leap. The rock turns gold once the hips and shoulders are still: the time
// that takes is the headline number.
//
// The round itself is the shared Boulders of Hampi engine (hampi-round.ts),
// run with Level 2's script; its raw data is labelled as Level 2's. One
// engine for every level means a fix for a real camera reaches all of them.

import {
  LEVEL2_SCRIPT, createHampiEngine, type HampiEngine, type HampiOptions, type HampiRoundResult,
} from '@/lib/hampi/hampi-round';
import type { VisibleFrame } from '@/lib/hampi/hampi-geometry';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const SCRIPT = LEVEL2_SCRIPT;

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

function asLevel2(raw: HampiRoundResult): RawGameData {
  return { gameId: 'boulders-hampi-l2', level: 2, mode: 'leap', ...raw };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createHampiEngine(SCRIPT, {
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => callbacks.onComplete(asLevel2(raw)),
  }, options);

  return {
    startGame: cal => inner.startGame(cal),
    stop: () => inner.stop(),
    getRawData: () => asLevel2(inner.getRawData()),
    setVisibleFrame: vf => inner.setVisibleFrame(vf),
    pause: () => inner.pause(),
    resume: () => inner.resume(),
    isPaused: () => inner.isPaused(),
    framing: () => inner.framing?.() ?? 'unknown',
  };
}
