// activity.ts — Walk Speed · Level 2 (The Lamp Lighter's Walk).
//
// The usual-pace walk (2 m timed, shortened from the spec 4 m), twice, the faster one scored (Code X p.100–101,
// Build Spec B1 L2): the shared round with Level 2's script, and the round's
// result turned into Level 2's raw data and score.

import {
  LEVEL2_SCRIPT, createWalkRound,
  type WalkHudState, type WalkRecord, type WalkRoundOptions, type WalkRoundResult, type WalkerView,
} from '@/lib/walk-speed/walk-round';
import type { WalkCalibration, WalkFrameCallback } from '@/lib/walk-speed/walk-calibration';
import type { VisibleFrame } from '@/lib/walk-speed/walk-geometry';
import { cohortOf, normSexOf, scoreWalkL2 } from '@/lib/walk-speed/walk-scoring';
import type { RawGameData, WalkL2Walk } from './types';

export const SCRIPT = LEVEL2_SCRIPT;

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

/** Who is walking: the age and gender the player gave before the activity. */
export interface WalkPlayer {
  age: number;
  gender: string;
}

const bit = (v: boolean): 0 | 1 => (v ? 1 : 0);
const round = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp;

/** The faster of the walks read (ties: the earlier), as an index, or -1. */
export function bestWalkIndex(walks: readonly Pick<WalkRecord, 'speedMps'>[]): number {
  let best = -1;
  for (let i = 0; i < walks.length; i++) {
    if (best < 0 || walks[i].speedMps > walks[best].speedMps + 1e-9) best = i;
  }
  return best;
}

/** Level 2's raw data from the round's result. Pure. */
export function buildRawData(result: WalkRoundResult, cal: WalkCalibration, player: WalkPlayer): RawGameData {
  const age = Math.max(1, Math.round(player.age));
  const sex = normSexOf(player.gender);
  const walks: WalkL2Walk[] = result.walks.map(w => ({
    timeSec: round(w.timeSec, 2),
    speedMps: round(w.speedMps, 2),
    stops: w.stops,
    line1Seen: bit(w.line1Seen),
    line2Seen: bit(w.line2Seen),
    trackedThrough: bit(w.trackedThrough),
    feetInView: bit(w.feetInView),
  }));
  const bi = bestWalkIndex(result.walks);
  const best = bi >= 0 ? result.walks[bi] : null;
  const raw: RawGameData = {
    gameId: 'walk-speed-l2',
    level: 2,
    practice: false,
    attempts: result.attempts,
    walksRead: walks.length,
    walkCompleted: bit(!!best),
    walks,
    cameraCheckPassed: bit(!!best && best.line1Seen && best.line2Seen && best.trackedThrough && best.feetInView),
    ageAtPlay: age,
    cohort: cohortOf(age),
    sex,
    heightRatio: round(cal.heightRatio, 2),
    floorTilt: round(cal.floorTilt, 3),
    failReasons: result.failReasons.slice(),
    elapsedSec: result.elapsedSec,
    pauseCount: result.pauseCount,
    pausedTotalMs: result.pausedTotalMs,
    baseScore: 0,
    bonusScore: 0,
  };
  if (best) {
    const speed = round(best.speedMps, 2);
    const sc = scoreWalkL2(speed, best.stops, age, sex);
    raw.bestWalk = (bi + 1) as 1 | 2;
    raw.usualSpeedMps = speed;
    raw.usualTimeSec = round(best.timeSec, 2);
    raw.stops = best.stops;
    raw.speedBand = sc.speedBand;
    raw.steadyBand = sc.steadyBand;
    raw.preConditionedScore = sc.preConditioned;
    raw.ageFactor = sc.ageFactor;
    raw.conditionedScore = sc.conditioned;
    raw.baseScore = sc.preConditioned;
  }
  return raw;
}

export function createActivityEngine(
  callbacks: ActivityCallbacks,
  options: WalkRoundOptions = {},
  player: WalkPlayer = { age: 65, gender: 'other' },
): ActivityEngine {
  let cal: WalkCalibration | null = null;
  const inner = createWalkRound(SCRIPT, {
    startDetectionLoop: callbacks.startDetectionLoop,
    stopDetectionLoop: callbacks.stopDetectionLoop,
    onHUDUpdate: callbacks.onHUDUpdate,
    onWalker: callbacks.onWalker,
    onComplete: result => {
      if (cal) callbacks.onComplete(buildRawData(result, cal, player));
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
