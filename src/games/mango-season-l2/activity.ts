// activity.ts — Mango Season · Level 2 (The Heavy Bough) round engine.
//
// The same movement, mango height and squat depth as Level 1; only the
// number of mangoes rises, three to five. So this is Level 1's engine, run
// with Level 2's script and a longer silent cap, and its raw data relabelled
// as Level 2's. One engine for every level means a fix for a real camera
// reaches all of them at once.
//
// Level 2's own touch: the troop of monkeys on the wall chatters, far off,
// while the round runs.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/mango-season-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/mango-season-l1/types';
import { LEVEL2_SCRIPT } from '@/lib/mango-season/mango-round';
import type { VisibleFrame } from '@/lib/mango-season/mango-geometry';
import { setMonkeyChatter } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** Five mangoes: a longer silent cap than Level 1's 240 s. */
  ROUND_CAP_MS: 360000,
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
  return { ...raw, gameId: 'mango-season-l2', level: 2 };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      setMonkeyChatter(false);
      callbacks.onComplete(asLevel2(raw));
    },
  }, { ...options, script: LEVEL2_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      setMonkeyChatter(true);
      inner.startGame(cal);
    },
    stop() {
      setMonkeyChatter(false);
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
