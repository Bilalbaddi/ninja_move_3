// activity.ts — Walk Speed · Level 1 (First Look at the Ghat).
//
// One walk along the whole path at the usual pace (Code X p.100, Build Spec
// B1 L1): the shared round with Level 1's script, and the round's result
// turned into Level 1's raw data. Practice: nothing is scored.

import {
  LEVEL1_SCRIPT, createWalkRound,
  type WalkHudState, type WalkRoundOptions, type WalkRoundResult, type WalkerView,
} from '@/lib/walk-speed/walk-round';
import type { WalkCalibration, WalkFrameCallback } from '@/lib/walk-speed/walk-calibration';
import type { VisibleFrame } from '@/lib/walk-speed/walk-geometry';
import type { RawGameData } from './types';

export const SCRIPT = LEVEL1_SCRIPT;

export interface ActivityCallbacks {
  startDetectionLoop: (cb: WalkFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: WalkHudState) => void;
  onWalker?: (view: WalkerView | null) => void;
  onComplete: (raw: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (cal: WalkCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

const bit = (v: boolean): 0 | 1 => (v ? 1 : 0);
const round = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp;

/** Level 1's raw data from the round's result. Pure. */
export function buildRawData(result: WalkRoundResult, cal: WalkCalibration): RawGameData {
  const walk = result.walks[0];
  const raw: RawGameData = {
    gameId: 'walk-speed-l1',
    level: 1,
    practice: true,
    attempts: result.attempts,
    walkCompleted: bit(!!walk),
    cameraCheckPassed: bit(!!walk && walk.line1Seen && walk.line2Seen && walk.trackedThrough && walk.feetInView),
    heightRatio: round(cal.heightRatio, 2),
    floorTilt: round(cal.floorTilt, 3),
    failReasons: result.failReasons.slice(),
    elapsedSec: result.elapsedSec,
    pauseCount: result.pauseCount,
    pausedTotalMs: result.pausedTotalMs,
    baseScore: 0,
    bonusScore: 0,
  };
  if (walk) {
    raw.line1Seen = bit(walk.line1Seen);
    raw.line2Seen = bit(walk.line2Seen);
    raw.trackedThrough = bit(walk.trackedThrough);
    raw.feetInView = bit(walk.feetInView);
    raw.maxGapMs = walk.maxGapMs;
    raw.practiceTimeSec = round(walk.timeSec, 1);
    raw.practiceSpeedMps = round(walk.speedMps, 2);
    raw.stops = walk.stops;
  }
  return raw;
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: WalkRoundOptions = {}): ActivityEngine {
  let cal: WalkCalibration | null = null;
  const inner = createWalkRound(SCRIPT, {
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onWalker: callbacks.onWalker,
    onComplete: result => {
      if (cal) callbacks.onComplete(buildRawData(result, cal));
    },
  }, options);
  return {
    startGame(next: WalkCalibration) {
      cal = next;
      inner.startGame(next);
    },
    stop: () => inner.stop(),
    setVisibleFrame: vf => inner.setVisibleFrame(vf),
  };
}
