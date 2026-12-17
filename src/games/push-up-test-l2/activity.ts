/**
 * activity.ts — Push-up Test · Level 2 (Kneeling Dands).
 *
 * Code X p.159–160 (Build Spec B5 L2): on the mat, hands under the
 * shoulders, knees on the mat, ankles crossed (the CSEP standard for women),
 * the body straight from head to knees. Lower until the elbows reach 90°,
 * then push up to straight arms; keep going without stopping, as many as you
 * can. The test ends at the first push-up with a broken body line (hip sag or
 * pike) or a rest. Scored on the knee push-ups (N · CSEP: ≥21 / 15–20 / 9–14 /
 * 5–8 / ≤4) and the depth (push-ups reaching 90° ÷ all push-ups): the 2D
 * matrix, 70 / 30, conditioned by 1.00 / 1.21 / 1.54* / 1.54 / 1.88†
 * (Charter Table 3.3). Grade A: full weight in Tissue.
 *
 * Story (Build Spec B5, written for Kriya): on the mat, Ustad teaches the
 * kneeling dand. Every clean dand beats the big dhol; a sagging or piked
 * body, or a rest, ends the set, and Ustad calls "Bas!".
 *
 * The round is the shared Push-up round (`src/lib/push-up/pu-round.ts`) on
 * the mat; this file is Level 2's script and its raw data, with the score
 * computed in (recorded, not shown, while Endurance is coming soon).
 */
import {
  createPuRound, type PuLevelScript, type PuRoundCallbacks, type PuRoundEngine, type PuRoundOptions, type PuRoundSummary,
} from '@/lib/push-up/pu-round';
import { ENDURANCE_ISOTROPY_OPEN, PU_L2_TVT_WEIGHT, depthPct, normSexOf, scorePushUpL2 } from '@/lib/push-up/pu-scoring';
import type { RawGameData } from './types';

export const GAME_ID = 'push-up-test-l2';

export const SCRIPT: PuLevelScript = Object.freeze({
  level: 2,
  levelName: 'Kneeling Dands',
  welcome: 'Ram Ram! Today we leave the wall. On the mat, I will teach you the kneeling dand.',
  show: 'Knees down, ankles crossed, one straight line from head to knees. Lower to a right angle, then push all the way up.',
  readyLine: 'Hands under your shoulders, arms straight, one straight line from head to knees.',
  doneLine: 'Shabaash! The kneeling dand is yours. Come back to the mat and the dhol will count more.',
  notDoneLine: 'The mat will be here tomorrow. Kneel side-on to the phone, hands under your shoulders, and try again.',
  posture: 'floor',
});

export type ActivityCallbacks = PuRoundCallbacks<RawGameData>;
export type ActivityEngine = PuRoundEngine;

/** Who is playing, as the player gave it before the activity. */
export interface PuPlayer {
  age: number;
  gender?: string;
}

/** The norm row a gender reads (shared): CSEP publishes knee push-ups for women. */
export { normSexOf };

/** Level 2's raw data from the round's summary, scored at the player's age. Pure. */
export function buildRawL2(s: PuRoundSummary, player: PuPlayer): RawGameData {
  const t = s.tally;
  const raw: RawGameData = {
    gameId: 'push-up-test-l2',
    level: 2,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    kneePushUps: t.dands,
    allPushUps: s.all,
    reached90: s.deep,
    shallowPushUps: t.shallow,
    // Every push-up that stopped short, and the body line that broke (on the mat it ends the set).
    formBreaks: t.shallow + (s.endedBy === 'bodyLine' ? 1 : 0),
    shortTops: t.shortTops,
    armLostSec: s.lostSec,
    ageAtTest: player.age,
    normSex: normSexOf(player.gender),
    tvtWeight: PU_L2_TVT_WEIGHT,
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
    const sc = scorePushUpL2(t.dands, s.deep, s.all, player.age);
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
  player: PuPlayer = { age: 45, gender: 'female' },
): ActivityEngine {
  return createPuRound<RawGameData>(SCRIPT, callbacks, s => buildRawL2(s, player), options);
}
