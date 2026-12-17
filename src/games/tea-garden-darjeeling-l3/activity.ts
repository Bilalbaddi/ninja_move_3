// activity.ts — Tea Garden of Darjeeling · Level 3 (The Ridge) round engine.
//
// The same ten plucks as Levels 1 and 2, five each side, with the one change
// the source makes: "One foot stays lifted through the pluck, the turn and
// the basket." Before each reach the foot farther from the leaves lifts, and
// it stays up while the player plucks, turns to look over the same shoulder
// and drops the leaves in; only then does it come down ("I return to face
// the front with both feet down"). The lifted foot coming down before the
// leaves are in the basket is a slip. The one-leg rules live in the shared
// round (stance 'oneLeg'), so this is Level 1's engine, run with Level 3's
// script and a longer silent cap, and its raw data relabelled as Level 3's.
// One engine for every level means a fix for a real camera reaches all of
// them at once.
//
// Level 3's own sound: the high wind over the ridge, prayer flags snapping in
// it, a monastery bell far across the valley. It is turned off again when the
// round ends or stops.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/tea-garden-darjeeling-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/tea-garden-darjeeling-l1/types';
import { LEVEL3_SCRIPT } from '@/lib/tea-garden/tea-round';
import type { VisibleFrame } from '@/lib/tea-garden/tea-geometry';
import { setRidge } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** Each pluck waits for the foot to lift, and holds it through the turn: a longer silent cap than Level 2's 540 s. */
  ROUND_CAP_MS: 600000,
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
  return { ...raw, gameId: 'tea-garden-darjeeling-l3', level: 3, stance: 'oneLeg' };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      setRidge(false);
      callbacks.onComplete(asLevel3(raw));
    },
  }, { ...options, script: LEVEL3_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      // Wanted before the garden starts, so the wind rises with it.
      setRidge(true);
      inner.startGame(cal);
    },
    stop() {
      setRidge(false);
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
