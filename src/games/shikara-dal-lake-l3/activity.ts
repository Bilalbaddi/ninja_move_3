// activity.ts — Shikara on Dal Lake · Level 3 (Floating Market) round engine.
//
// The same three stretches of six strokes as Levels 1 and 2, with the one
// change the source makes: no chair. The player holds a sitting position in
// the air, hips back and knees bent, and keeps paddling; standing up or
// resting the hands on the thighs is a rock. The sit rule lives in the shared
// round (support 'none'), so this is Level 1's engine, run with Level 3's
// script and a longer silent cap, and its raw data relabelled as Level 3's.
// One engine for every level means a fix for a real camera reaches all of
// them at once. The camera check before it is taken standing (see
// calibration.ts).
//
// Level 3's own sound: the floating market before sunrise, sellers calling
// far off, boat bells, hulls knocking. It is turned off again when the round
// ends or stops.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/shikara-dal-lake-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/shikara-dal-lake-l1/types';
import { LEVEL3_SCRIPT } from '@/lib/shikara/shikara-round';
import type { VisibleFrame } from '@/lib/shikara/shikara-geometry';
import { setMarket } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** The ready stage waits longer for the player to sink into the sit: a longer silent cap than Level 1's 480 s. */
  ROUND_CAP_MS: 540000,
};

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends Omit<Level1Engine, 'getRawData'> {
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export type ActivityOptions = Omit<Level1Options, 'script' | 'roundCapMs'>;

function asLevel3(raw: Level1Raw): RawGameData {
  return { ...raw, gameId: 'shikara-dal-lake-l3', level: 3, support: 'none' };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      setMarket(false);
      callbacks.onComplete(asLevel3(raw));
    },
  }, { ...options, script: LEVEL3_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      // Wanted before the lake starts, so it rises with it.
      setMarket(true);
      inner.startGame(cal);
    },
    stop() {
      setMarket(false);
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
