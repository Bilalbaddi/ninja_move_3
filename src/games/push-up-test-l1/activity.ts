/**
 * activity.ts — Push-up Test · Level 1 (Warm-Up at the Akhada Wall).
 *
 * Code X p.159–160 (Build Spec B5 L1): stand an arm's length from a wall,
 * hands on the wall at shoulder height and width. Keep the body straight;
 * bend the elbows to bring the chest toward the wall until they reach 90°,
 * then push back to straight arms. As many as you can. Scored on the wall
 * push-ups reaching 90° (Isotropy target 20) and the depth (push-ups reaching
 * 90° ÷ all push-ups): the 2D matrix, 70 / 30, conditioned by the Tissue age
 * factors (70+ = 1.81). Grade C: half weight in Tissue.
 *
 * Story (Build Spec B5, written for Kriya): before sunrise in Kolhapur, new
 * wrestlers start at the old mud wall of the akhada. Every push that bends
 * the elbows to a right angle beats the big dhol, and the wrestlers on the
 * wall count with you.
 *
 * The round itself is the shared Push-up round in
 * `src/lib/push-up/pu-round.ts`; this file is Level 1's script and its raw
 * data, with the score computed in (recorded, not shown, while Endurance is
 * coming soon).
 */
import {
  createPuRound, type PuLevelScript, type PuRoundCallbacks, type PuRoundEngine, type PuRoundOptions, type PuRoundSummary,
} from '@/lib/push-up/pu-round';
import { ENDURANCE_ISOTROPY_OPEN, PU_L1_TVT_WEIGHT, depthPct, scorePushUpL1 } from '@/lib/push-up/pu-scoring';
import type { RawGameData } from './types';

export const GAME_ID = 'push-up-test-l1';

export const SCRIPT: PuLevelScript = Object.freeze({
  level: 1,
  levelName: 'Warm-Up at the Akhada Wall',
  welcome: 'Ram Ram! Welcome to the akhada. Every champion starts here, at the old mud wall.',
  show: 'Body straight as a plank of teak. Bend your elbows until they make a right angle, bring your chest towards the wall, then push all the way back.',
  readyLine: 'Hands flat on the wall at shoulder height, arms straight, body straight.',
  doneLine: 'Shabaash! The dhol remembers every dand. Tomorrow, the mat.',
  notDoneLine: 'The wall will be here tomorrow. Stand side-on to the phone, hands on the wall, and try again.',
});

export type ActivityCallbacks = PuRoundCallbacks<RawGameData>;
export type ActivityEngine = PuRoundEngine;

/** Who is playing, as the player gave it before the activity. */
export interface PuPlayer {
  age: number;
  gender?: string;
}

/** Level 1's raw data from the round's summary, scored at the player's age. Pure. */
export function buildRawL1(s: PuRoundSummary, player: PuPlayer): RawGameData {
  const t = s.tally;
  const raw: RawGameData = {
    gameId: 'push-up-test-l1',
    level: 1,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    wallPushUps: t.dands,
    allPushUps: s.all,
    reached90: s.deep,
    shallowPushUps: t.shallow,
    bentPushUps: t.bent,
    formBreaks: t.shallow + t.bent,
    shortTops: t.shortTops,
    armLostSec: s.lostSec,
    ageAtTest: player.age,
    tvtWeight: PU_L1_TVT_WEIGHT,
    enduranceOpen: ENDURANCE_ISOTROPY_OPEN ? 1 : 0,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    events: s.events,
  };
  if (s.endedBy) raw.endedBy = s.endedBy;
  if (s.setSec !== null) raw.setSec = s.setSec;
  if (s.side) raw.armUsed = s.side;
  if (t.deepest !== null) raw.deepestBendDeg = t.deepest;
  if (t.straightest !== null) raw.straightestDeg = t.straightest;
  if (s.elbowReadShare !== null) raw.elbowReadPct = Math.round(s.elbowReadShare * 100);
  if (s.bodyReadShare !== null && s.via) raw.bodyReadPct = Math.round(s.bodyReadShare * 100);
  if (s.via) raw.bodyReadTo = s.via;
  if (s.restAngle !== null) raw.restAngleDeg = s.restAngle;
  if (s.topDeg !== null) raw.straightDeg = s.topDeg;
  // Scored only when the set ran and push-ups were made: with none, nothing was measured.
  const pct = depthPct(s.deep, s.all);
  if (s.completed && pct !== null) {
    raw.depthPct = pct;
    const sc = scorePushUpL1(t.dands, s.deep, s.all, player.age);
    if (sc) {
      raw.countBand = sc.countBand;
      raw.depthBand = sc.depthBand;
      raw.preConditioned = sc.preConditioned;
      raw.ageFactor = sc.ageFactor;
      raw.conditioned = sc.conditioned;
      raw.musculage = sc.musculage;
      raw.baseScore = sc.conditioned;
    }
  }
  return raw;
}

export function createActivityEngine(
  callbacks: ActivityCallbacks,
  options: PuRoundOptions = {},
  player: PuPlayer = { age: 75 },
): ActivityEngine {
  return createPuRound<RawGameData>(SCRIPT, callbacks, s => buildRawL1(s, player), options);
}
