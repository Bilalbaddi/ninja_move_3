// activity.ts — Mango Season · Level 3 (Before the Rain) round engine.
//
// The same movement, mango height and squat depth as Levels 1 and 2; only the
// number of mangoes rises, five to eight. So this is Level 1's engine, run
// with Level 3's script and a longer silent cap, and its raw data relabelled
// as Level 3's. One engine for every level means a fix for a real camera
// reaches all of them at once.
//
// Level 3's own touch: the monsoon. The wind rises and far-off thunder rolls
// in as the tree is cleared (the storm follows the harvest, never the clock),
// and the rain begins with the ending. The troop on the wall still chatters.

import {
  GAME as LEVEL1_GAME,
  createActivityEngine as createLevel1Engine,
  type ActivityEngine as Level1Engine,
  type ActivityOptions as Level1Options,
} from '@/games/mango-season-l1/activity';
import type { RawGameData as Level1Raw } from '@/games/mango-season-l1/types';
import { LEVEL3_SCRIPT } from '@/lib/mango-season/mango-round';
import { stormProgress } from '@/lib/mango-season/mango-storm';
import type { VisibleFrame } from '@/lib/mango-season/mango-geometry';
import { setMonkeyChatter, setStorm, startRain, stopRain } from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ...LEVEL1_GAME,
  /** Eight mangoes: a longer silent cap than Level 2's 360 s. */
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
  return { ...raw, gameId: 'mango-season-l3', level: 3 };
}

/** Silence every Level 3 sound layer. */
function calmSky(): void {
  setMonkeyChatter(false);
  setStorm(0);
  stopRain();
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  let raining = false;
  let lastStorm = -1;

  const inner = createLevel1Engine({
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: hud => {
      const s = stormProgress(hud.stage, hud.mango, hud.total);
      if (s !== lastStorm) {
        lastStorm = s;
        setStorm(s);
      }
      if (hud.stage === 'ending' && !raining) {
        raining = true;
        startRain();
      }
      callbacks.onHUDUpdate(hud);
    },
    onPoseLost: callbacks.onPoseLost,
    onComplete: raw => {
      calmSky();
      callbacks.onComplete(asLevel3(raw));
    },
  }, { ...options, script: LEVEL3_SCRIPT, roundCapMs: GAME.ROUND_CAP_MS });

  return {
    startGame(cal: CalibrationData) {
      setStorm(0);
      stopRain();
      raining = false;
      lastStorm = -1;
      setMonkeyChatter(true);
      inner.startGame(cal);
    },
    stop() {
      calmSky();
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
