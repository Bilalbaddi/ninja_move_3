/**
 * activity.ts — Arm Curl · Level 2 (The Morning Train).
 *
 * Code X p.130–131 (Build Spec B4 L2): the curl weight, 2.3 kg for women or
 * 3.6 kg for men, in the dominant hand, palm facing the thigh at the start.
 * Each curl goes from straight to fully bent, turning the palm up; the upper
 * arm stays still. A curl more than halfway up at 30 s counts. Switch the
 * weight to the other hand and repeat the 30 s. Scored on the mean of both
 * arms (curls), partial curls and the limb symmetry index: the 3D matrix,
 * 60 / 25 / 15, conditioned by the Tissue age factors (70+ = 1.74).
 *
 * Story (Build Spec B4, written for Kriya): the seven o'clock train pulls in
 * at Kozhikode and the platform fills with thirsty travellers. Hold the full
 * jug and pour as many glasses as you can in thirty seconds, then switch
 * hands for the other side of the platform.
 *
 * The round itself (the count, the thirty seconds, reading each curl, the
 * switch between arms) is the shared Arm Curl round in
 * `src/lib/arm-curl/curl-round.ts`; this file is Level 2's script and its raw
 * data, with the score computed in (recorded, not shown, while Strength is
 * coming soon).
 */
import {
  createCurlRound, type CurlArmResult, type CurlLevelScript, type CurlRoundCallbacks, type CurlRoundEngine, type CurlRoundOptions,
  type CurlRoundSummary,
} from '@/lib/arm-curl/curl-round';
import {
  STANDARD_LOAD_KG, STRENGTH_ISOTROPY_OPEN, curlSexOf, meanCurls, normSexOf, partialPerSet, scoreCurlL2, symmetryIndex,
} from '@/lib/arm-curl/curl-scoring';
import type { CurlArmData, RawGameData } from './types';

export const GAME_ID = 'arm-curl-l2';

export const SCRIPT: CurlLevelScript = Object.freeze({
  level: 2,
  levelName: 'The Morning Train',
  pourSec: 30,
  arms: 2 as const,
  welcome: 'The seven o\'clock train is in! The jug is full today. Pour for the travellers on this side of the platform.',
  show: 'Start with your palm facing your thigh. Lift the jug from your knee to your shoulder, turning your palm up, then all the way back down. Elbow by your side.',
  switchLine: 'Time! This side is served. Put the jug down and move your phone to your other side, the same distance away. Then sit tall with the jug in your other hand, arm hanging.',
  secondArmLine: 'The travellers on the other side are waiting. Let your arm hang straight down by your side.',
  doneLine: 'Both sides of the platform served! Chettan says you pour like a master.',
  endEyebrow: { done: 'Both sides served', notDone: 'Not finished' },
  notDoneLine: 'The train will be back tomorrow. Sit side-on to the phone with the jug in the hand nearer it, and try again.',
});

export type ActivityCallbacks = CurlRoundCallbacks<RawGameData>;
export type ActivityEngine = CurlRoundEngine;

/** Who is sitting, as the player gave it before the activity. */
export interface CurlPlayer {
  age: number;
  gender?: string;
}

/** One arm's raw data from the round's result (Levels 2 and 3). */
export function curlArmData(a: CurlArmResult, order: 1 | 2): CurlArmData {
  const d: CurlArmData = {
    side: a.side,
    order,
    completed: a.completed ? 1 : 0,
    fullCurls: a.pours,
    partialCurls: a.dribbles + a.splashes,
    halfLifts: a.dribbles,
    swungCurls: a.splashes,
    lateCurlCounted: a.late ? 1 : 0,
    shortBottoms: a.shortBottoms,
    armLostSec: a.lostSec,
    restAngleDeg: a.restAngle,
    straightDeg: a.downDeg,
  };
  if (a.elbowReadShare !== null) d.elbowReadPct = Math.round(a.elbowReadShare * 100);
  if (a.deepestDeg !== null) d.deepestBendDeg = a.deepestDeg;
  if (a.straightestDeg !== null) d.straightestDeg = a.straightestDeg;
  return d;
}

/** Level 2's raw data from the round's summary, scored at the player's age and on their row. Pure. */
export function buildRawL2(s: CurlRoundSummary, player: CurlPlayer): RawGameData {
  const sex = curlSexOf(player.gender);
  const arms = s.armResults.slice(0, 2).map((a, i) => curlArmData(a, (i + 1) as 1 | 2));
  const raw: RawGameData = {
    gameId: 'arm-curl-l2',
    level: 2,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    armsRead: arms.length as 0 | 1 | 2,
    pourSec: s.pourSec,
    armData: arms,
    normSex: sex,
    sexGiven: normSexOf(player.gender) ? 1 : 0,
    curlWeightKg: STANDARD_LOAD_KG[sex],
    ageAtTest: player.age,
    strengthOpen: STRENGTH_ISOTROPY_OPEN ? 1 : 0,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    events: s.events,
  };
  if (s.endedEarly) raw.endedEarly = s.endedEarly;
  if (s.side) raw.firstArm = s.side;
  // Scored only with both arms' thirty seconds run: the score is their mean and their symmetry.
  const [a, b] = arms;
  if (a && b && a.completed && b.completed) {
    raw.meanCurls = meanCurls(a.fullCurls, b.fullCurls);
    raw.partialPerSet = partialPerSet(a.partialCurls, b.partialCurls);
    const lsi = symmetryIndex(a.fullCurls, b.fullCurls);
    if (lsi !== null) raw.symmetryPct = lsi;
    const sc = scoreCurlL2(a.fullCurls, b.fullCurls, a.partialCurls, b.partialCurls, player.age, sex);
    if (sc) {
      raw.curlBand = sc.curlBand;
      raw.partialBand = sc.partialBand;
      raw.symmetryBand = sc.symmetryBand;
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
  options: CurlRoundOptions = {},
  player: CurlPlayer = { age: 70 },
): ActivityEngine {
  return createCurlRound<RawGameData>(SCRIPT, callbacks, s => buildRawL2(s, player), options);
}
