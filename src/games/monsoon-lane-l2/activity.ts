// activity.ts — Monsoon Lane · Level 2 (Flooded Lane) round engine.
//
// Two minutes of marching on the spot, exactly as at Level 1; the one change
// is the water line, halfway from the kneecap to the hip (the clinic
// step-test height) instead of a quarter of the way. So this is Level 1's
// march engine, run with Level 2's script, and its raw data relabelled as
// Level 2's. One engine for both levels means a fix for a real camera
// reaches both at once.
//
// Level 2's own sound: the rain comes down harder, and an open drain gurgles
// under it. Both are put back to Level 1's when the round ends or stops.

import {
  GAME as MARCH_GAME,
  createActivityEngine as createMarchEngine,
  type ActivityEngine as MarchEngine,
  type ActivityOptions as MarchOptions,
} from '@/games/monsoon-lane-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/monsoon-lane-l1/types';
import { MARCH_LEVEL2_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import type { VisibleFrame } from '@/lib/monsoon-lane/monsoon-geometry';
import { setFlood, setRainLevel } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

/** The same clock rules and silent cap as Level 1: the march is the same two minutes. */
export const GAME = { ...MARCH_GAME };

/** How hard it rains in the flood (Level 1's first showers are 0.45). */
export const FLOOD_RAIN = 0.85;
const SHOWERS_RAIN = 0.45;

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends Omit<MarchEngine, 'getRawData'> {
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export type ActivityOptions = Omit<MarchOptions, 'script' | 'roundCapMs'>;

function asLevel2(raw: Level1Raw): RawGameData {
  return { ...raw, gameId: 'monsoon-lane-l2', level: 2 };
}

function floodSounds(on: boolean): void {
  setRainLevel(on ? FLOOD_RAIN : SHOWERS_RAIN);
  setFlood(on);
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createMarchEngine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      floodSounds(false);
      callbacks.onComplete(asLevel2(raw));
    },
  }, { ...options, script: MARCH_LEVEL2_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      floodSounds(true);
      inner.startGame(cal);
    },
    stop() {
      floodSounds(false);
      inner.stop();
    },
    getRawData: () => asLevel2(inner.getRawData()),
    setVisibleFrame: vf => inner.setVisibleFrame(vf),
    pause: () => inner.pause(),
    resume: () => inner.resume(),
    isPaused: () => inner.isPaused(),
    framing: () => inner.framing?.() ?? 'unknown',
  };
}
