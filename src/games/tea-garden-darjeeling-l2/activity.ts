// activity.ts — Tea Garden of Darjeeling · Level 2 (Steep Terrace) round engine.
//
// The same ten plucks as Level 1, five each side, with the one change the
// source makes: "One foot lifted for the pluck only. Both feet are down for
// the turn and the basket." Before each reach the foot farther from the
// leaves lifts, so the player stands on the leg nearest them; the lifted foot
// coming down before the pluck is a slip. The one-leg rules live in the
// shared round (stance 'pluckOnOneLeg'), so this is Level 1's engine, run
// with Level 2's script and a longer silent cap, and its raw data relabelled
// as Level 2's. One engine for every level means a fix for a real camera
// reaches all of them at once.
//
// Level 2's own sound: the wind coming up off the valley, kites crying below.
// It is turned off again when the round ends or stops.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/tea-garden-darjeeling-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/tea-garden-darjeeling-l1/types';
import { LEVEL2_SCRIPT } from '@/lib/tea-garden/tea-round';
import type { VisibleFrame } from '@/lib/tea-garden/tea-geometry';
import { setTerrace } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** Each pluck waits for the foot to lift first: a longer silent cap than Level 1's 420 s. */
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
  return { ...raw, gameId: 'tea-garden-darjeeling-l2', level: 2, stance: 'pluckOnOneLeg' };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      setTerrace(false);
      callbacks.onComplete(asLevel2(raw));
    },
  }, { ...options, script: LEVEL2_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      // Wanted before the garden starts, so the wind rises with it.
      setTerrace(true);
      inner.startGame(cal);
    },
    stop() {
      setTerrace(false);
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
