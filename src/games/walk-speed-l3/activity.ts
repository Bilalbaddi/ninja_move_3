// activity.ts — Walk Speed · Level 3 (Before the Bells Ring).
//
// One walk at the usual pace, then the path walked as fast as is safe (no
// running), twice; the better fast walk is scored with the gait speed reserve
// (Code X p.100–101, Build Spec B1 L3): the shared round with Level 3's
// script, and the round's result turned into Level 3's raw data and score.

import {
  LEVEL3_SCRIPT, createWalkRound,
  type WalkHudState, type WalkRecord, type WalkRoundOptions, type WalkRoundResult, type WalkerView,
} from '@/lib/walk-speed/walk-round';
import type { WalkCalibration, WalkFrameCallback } from '@/lib/walk-speed/walk-calibration';
import type { VisibleFrame } from '@/lib/walk-speed/walk-geometry';
import { cohortOf, normSexOf, scoreWalkL3 } from '@/lib/walk-speed/walk-scoring';
import type { RawGameData, WalkL3Walk } from './types';

export const SCRIPT = LEVEL3_SCRIPT;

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

/** The faster of the walks given (ties: the earlier), as an index, or -1. */
export function fastestIndex(walks: readonly Pick<WalkRecord, 'speedMps'>[]): number {
  let best = -1;
  for (let i = 0; i < walks.length; i++) {
    if (best < 0 || walks[i].speedMps > walks[best].speedMps + 1e-9) best = i;
  }
  return best;
}

/** Level 3's raw data from the round's result. Pure. */
export function buildRawData(result: WalkRoundResult, cal: WalkCalibration, player: WalkPlayer): RawGameData {
  const age = Math.max(1, Math.round(player.age));
  const sex = normSexOf(player.gender);
  const walks: WalkL3Walk[] = result.walks.map(w => ({
    pace: w.pace,
    timeSec: round(w.timeSec, 2),
    speedMps: round(w.speedMps, 2),
    stops: w.stops,
    line1Seen: bit(w.line1Seen),
    line2Seen: bit(w.line2Seen),
    trackedThrough: bit(w.trackedThrough),
    feetInView: bit(w.feetInView),
  }));
  const usual = result.walks.find(w => w.pace === 'usual') ?? null;
  const fast = result.walks.filter(w => w.pace === 'fast');
  const bi = fastestIndex(fast);
  const best = bi >= 0 ? fast[bi] : null;
  const raw: RawGameData = {
    gameId: 'walk-speed-l3',
    level: 3,
    practice: false,
    attempts: result.attempts,
    walksRead: walks.length,
    fastWalksRead: fast.length,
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
  if (usual) {
    raw.usualSpeedMps = round(usual.speedMps, 2);
    raw.usualTimeSec = round(usual.timeSec, 2);
  }
  if (best) {
    raw.bestFastWalk = (bi + 1) as 1 | 2;
    raw.fastSpeedMps = round(best.speedMps, 2);
    raw.fastTimeSec = round(best.timeSec, 2);
    raw.stops = best.stops;
  }
  // The score needs both: the fast speed (how much) and the reserve over the usual (how steady).
  if (best && usual) {
    const sc = scoreWalkL3(round(best.speedMps, 2), round(usual.speedMps, 2), age);
    raw.reserveMps = sc.reserveMps;
    raw.speedBand = sc.speedBand;
    raw.reserveBand = sc.reserveBand;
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
  player: WalkPlayer = { age: 45, gender: 'other' },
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
