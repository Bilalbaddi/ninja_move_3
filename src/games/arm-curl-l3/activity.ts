/**
 * activity.ts — Arm Curl · Level 3 (The Onam Rush).
 *
 * Code X p.130–131 (Build Spec B4 L3): 1.5 × the standard load, 3.4 kg for
 * women or 5.4 kg for men. Rules as Level 2: each curl goes from straight to
 * fully bent, the upper arm still; a curl more than halfway up at 30 s
 * counts; 30 s with one arm, then the other. Scored on the mean of both arms
 * (curls with the heavier load, against the Isotropy target of 20), partial
 * curls and the limb symmetry index: the 3D matrix, 60 / 25 / 15, conditioned
 * by the Tissue age table (70+ = 1.81).
 *
 * Story (Build Spec B4, written for Kriya): it is Onam, and the whole state
 * is travelling home for the festival. Chettan brings out the big festival
 * kettle, half as heavy again as the usual jug. Pour as many glasses as you
 * can in thirty seconds with each arm.
 *
 * The round (the count, the thirty seconds, reading each curl, the switch
 * between arms) is the shared Arm Curl round in `src/lib/arm-curl/curl-round.ts`;
 * this file is Level 3's script and its raw data, with the score computed in
 * (recorded, not shown, while Strength is coming soon).
 */
import {
  createCurlRound, type CurlLevelScript, type CurlRoundCallbacks, type CurlRoundEngine, type CurlRoundOptions, type CurlRoundSummary,
} from '@/lib/arm-curl/curl-round';
import {
  HEAVY_LOAD_KG, STRENGTH_ISOTROPY_OPEN, curlSexOf, meanCurls, normSexOf, partialPerSet, scoreCurlL3, symmetryIndex,
} from '@/lib/arm-curl/curl-scoring';
import { curlArmData } from '@/games/arm-curl-l2/activity';
import type { RawGameData } from './types';

export const GAME_ID = 'arm-curl-l3';

export const SCRIPT: CurlLevelScript = Object.freeze({
  level: 3,
  levelName: 'The Onam Rush',
  pourSec: 30,
  arms: 2 as const,
  welcome: 'It is Onam, and all of Kerala is travelling home! Chettan has brought out the big festival kettle. Pour for the travellers on this side of the platform.',
  show: 'Start with your palm facing your thigh. Lift the kettle from your knee to your shoulder, turning your palm up, then all the way back down. Elbow by your side.',
  switchLine: 'Time! This side is served. Put the kettle down and move your phone to your other side, the same distance away. Then sit tall with the kettle in your other hand, arm hanging.',
  secondArmLine: 'The Onam special on the other line is full of thirsty travellers. Let your arm hang straight down by your side.',
  doneLine: 'Both sides served for Onam! Chettan says even Maveli would stop for your chai.',
  endEyebrow: { done: 'Both sides served', notDone: 'Not finished' },
  notDoneLine: 'The Onam rush goes on all week. Sit side-on to the phone with the kettle in the hand nearer it, and try again.',
});

export type ActivityCallbacks = CurlRoundCallbacks<RawGameData>;
export type ActivityEngine = CurlRoundEngine;

/** Who is sitting, as the player gave it before the activity. */
export interface CurlPlayer {
  age: number;
  gender?: string;
}

/** Level 3's raw data from the round's summary, scored at the player's age. Pure. */
export function buildRawL3(s: CurlRoundSummary, player: CurlPlayer): RawGameData {
  const sex = curlSexOf(player.gender);
  const arms = s.armResults.slice(0, 2).map((a, i) => curlArmData(a, (i + 1) as 1 | 2));
  const raw: RawGameData = {
    gameId: 'arm-curl-l3',
    level: 3,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    armsRead: arms.length as 0 | 1 | 2,
    pourSec: s.pourSec,
    armData: arms,
    normSex: sex,
    sexGiven: normSexOf(player.gender) ? 1 : 0,
    curlWeightKg: HEAVY_LOAD_KG[sex],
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
    const sc = scoreCurlL3(a.fullCurls, b.fullCurls, a.partialCurls, b.partialCurls, player.age);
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
  player: CurlPlayer = { age: 50 },
): ActivityEngine {
  return createCurlRound<RawGameData>(SCRIPT, callbacks, s => buildRawL3(s, player), options);
}
