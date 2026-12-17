// activity.ts — Monsoon Lane · Level 3 (High Tide) round engine.
//
// Two minutes of marching on the spot over Level 2's water line (halfway from
// the kneecap to the hip); the one change is the waves. Four times a scooter
// goes by and sends a wave down the lane, and the player holds one knee up
// for three seconds while it passes before marching on: two waves on each
// leg. So this is Level 1's march engine, run with Level 3's script (whose
// `waves` add the holds to the shared march round), and its raw data
// relabelled as Level 3's. One engine for every level means a fix for a real
// camera reaches all of them at once.
//
// Level 3's own sound: the rain as hard as the flood's, and the sea booming
// on the wall at the end of the lane. Both are put back to Level 1's when the
// round ends or stops.

import {
  GAME as MARCH_GAME,
  createActivityEngine as createMarchEngine,
  type ActivityEngine as MarchEngine,
  type ActivityOptions as MarchOptions,
} from '@/games/monsoon-lane-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/monsoon-lane-l1/types';
import { MARCH_LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import type { VisibleFrame } from '@/lib/monsoon-lane/monsoon-geometry';
import { setRainLevel, setTide } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

/** The same clock rules and silent cap as Level 1: the march is the same two minutes, the waves inside it. */
export const GAME = { ...MARCH_GAME };

/** How hard it rains at high tide (Level 1's first showers are 0.45). */
export const TIDE_RAIN = 0.8;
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

function asLevel3(raw: Level1Raw): RawGameData {
  return { ...raw, gameId: 'monsoon-lane-l3', level: 3 };
}

function tideSounds(on: boolean): void {
  setRainLevel(on ? TIDE_RAIN : SHOWERS_RAIN);
  setTide(on);
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createMarchEngine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      tideSounds(false);
      callbacks.onComplete(asLevel3(raw));
    },
  }, { ...options, script: MARCH_LEVEL3_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      tideSounds(true);
      inner.startGame(cal);
    },
    stop() {
      tideSounds(false);
      inner.stop();
    },
    getRawData: () => asLevel3(inner.getRawData()),
    setVisibleFrame: vf => inner.setVisibleFrame(vf),
    pause: () => inner.pause(),
    resume: () => inner.resume(),
    isPaused: () => inner.isPaused(),
    framing: () => inner.framing?.() ?? 'unknown',
  };
}
