// activity.ts — Shikara on Dal Lake · Level 2 (Open Lake) round engine.
//
// The same three stretches of six strokes as Level 1, with the one change
// the source makes: both feet are lifted a hand's width off the floor and
// kept there, so only the seat holds the player up, and a foot put down is a
// rock. The feet rule lives in the shared round (support 'seat'), so this is
// Level 1's engine, run with Level 2's script and a longer silent cap, and
// its raw data relabelled as Level 2's. One engine for every level means a
// fix for a real camera reaches all of them at once.
//
// Level 2's own sound: the wind over the open lake, waves slapping the hull.
// It is turned off again when the round ends or stops.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/shikara-dal-lake-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/shikara-dal-lake-l1/types';
import { LEVEL2_SCRIPT } from '@/lib/shikara/shikara-round';
import type { VisibleFrame } from '@/lib/shikara/shikara-geometry';
import { setWind } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** The ready stage waits longer for the feet to come up: a longer silent cap than Level 1's 480 s. */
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

function asLevel2(raw: Level1Raw): RawGameData {
  return { ...raw, gameId: 'shikara-dal-lake-l2', level: 2, support: 'seat' };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      setWind(false);
      callbacks.onComplete(asLevel2(raw));
    },
  }, { ...options, script: LEVEL2_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      // Wanted before the lake starts, so it rises with it.
      setWind(true);
      inner.startGame(cal);
    },
    stop() {
      setWind(false);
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
