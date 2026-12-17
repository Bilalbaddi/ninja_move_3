/**
 * activity.ts — Push-up Test · Level 3 (Full Dands).
 *
 * Code X p.159–160 (Build Spec B5 L3): on the mat, hands under the
 * shoulders, on the toes (the CSEP standard for men), the body straight from
 * head to heels. Lower until the elbows reach 90°, then push up to straight
 * arms; keep going without stopping, as many as you can. The test ends at the
 * first push-up with a broken body line or a rest ("As Level 2"). Scored on
 * the full push-ups (N · CSEP: ≥29 / 20–28 / 12–19 / 6–11 / ≤5) and the depth
 * (push-ups reaching 90° ÷ all push-ups): the 2D matrix, 70 / 30, conditioned
 * by 1.00 / 1.21 / 1.54* / 1.54 / 1.88† (Charter Table 3.3). Grade A: full
 * weight in Tissue.
 *
 * Story (Build Spec B5, written for Kriya): on the mat, the full dand starts
 * in a plank on your toes. Every clean dand beats the big dhol; a sagging or
 * piked body, the knees coming down, or a rest, ends the set, and Ustad calls
 * "Bas!".
 *
 * The round is the shared Push-up round (`src/lib/push-up/pu-round.ts`) on
 * the mat, on the toes; this file is Level 3's script and its raw data, with
 * the score computed in (recorded, not shown, while Endurance is coming soon).
 */
import {
  createPuRound, type PuLevelScript, type PuRoundCallbacks, type PuRoundEngine, type PuRoundOptions, type PuRoundSummary,
} from '@/lib/push-up/pu-round';
import { ENDURANCE_ISOTROPY_OPEN, PU_L3_TVT_WEIGHT, depthPct, normSexOf, scorePushUpL3 } from '@/lib/push-up/pu-scoring';
import type { RawGameData } from './types';

export { normSexOf };

export const GAME_ID = 'push-up-test-l3';

export const SCRIPT: PuLevelScript = Object.freeze({
  level: 3,
  levelName: 'Full Dands',
  welcome: 'Ram Ram, pehelwan! The sun is coming up. Today you do the full dand, like the champions of this akhada.',
  show: 'Up on your toes, one straight line from head to heels. Lower to a right angle, then push all the way up.',
  readyLine: 'Hands under your shoulders, arms straight, up on your toes, one straight line from head to heels.',
  doneLine: 'Shabaash, pehelwan! The full dand is yours. Come back to the mat and the dhol will count more.',
  notDoneLine: 'The mat will be here tomorrow. Get into a plank side-on to the phone, hands under your shoulders, and try again.',
  posture: 'floor',
  support: 'toes',
});

export type ActivityCallbacks = PuRoundCallbacks<RawGameData>;
export type ActivityEngine = PuRoundEngine;

/** Who is playing, as the player gave it before the activity. */
export interface PuPlayer {
  age: number;
  gender?: string;
}

/** Level 3's raw data from the round's summary, scored at the player's age. Pure. */
export function buildRawL3(s: PuRoundSummary, player: PuPlayer): RawGameData {
  const t = s.tally;
  const raw: RawGameData = {
    gameId: 'push-up-test-l3',
    level: 3,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    fullPushUps: t.dands,
    allPushUps: s.all,
    reached90: s.deep,
    shallowPushUps: t.shallow,
    // Every push-up that stopped short, and the body line that broke (on the mat it ends the set).
    formBreaks: t.shallow + (s.endedBy === 'bodyLine' ? 1 : 0),
    shortTops: t.shortTops,
    armLostSec: s.lostSec,
    ageAtTest: player.age,
    normSex: normSexOf(player.gender),
    tvtWeight: PU_L3_TVT_WEIGHT,
    enduranceOpen: ENDURANCE_ISOTROPY_OPEN ? 1 : 0,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    events: s.events,
  };
  if (s.endedBy) raw.endedBy = s.endedBy;
  if (s.endedBy === 'bodyLine' && s.breakKind) raw.breakKind = s.breakKind;
  if (s.endedBy === 'rest' && s.satBack) raw.satBack = 1;
  if (s.setSec !== null) raw.setSec = s.setSec;
  if (s.side) raw.armUsed = s.side;
  if (t.deepest !== null) raw.deepestBendDeg = t.deepest;
  if (t.straightest !== null) raw.straightestDeg = t.straightest;
  if (s.elbowReadShare !== null) raw.elbowReadPct = Math.round(s.elbowReadShare * 100);
  if (s.bodyReadShare !== null && s.via) raw.bodyReadPct = Math.round(s.bodyReadShare * 100);
  if (s.via) raw.bodyReadTo = s.via;
  if (s.restAngle !== null) raw.restAngleDeg = s.restAngle;
  if (s.topDeg !== null) raw.straightDeg = s.topDeg;
  if (s.restBody !== null) raw.restBodyDeg = s.restBody;
  // Scored only when the set ran and push-ups were made: with none, nothing was measured.
  const pct = depthPct(s.deep, s.all);
  if (s.completed && pct !== null) {
    raw.depthPct = pct;
    const sc = scorePushUpL3(t.dands, s.deep, s.all, player.age);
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
  player: PuPlayer = { age: 35, gender: 'male' },
): ActivityEngine {
  return createPuRound<RawGameData>(SCRIPT, callbacks, s => buildRawL3(s, player), options);
}
