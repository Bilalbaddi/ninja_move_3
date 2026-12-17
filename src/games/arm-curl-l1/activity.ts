/**
 * activity.ts — Arm Curl · Level 1 (Learning the Pour).
 *
 * Code X p.130–131 (Build Spec B4 L1): sit tall, back against the chair, arm
 * hanging, no weight. Curl fully up and down for 30 s. Practice: the app
 * checks it can read the elbow angle; nothing is scored.
 *
 * Story (Build Spec B4, written for Kriya): before the first train arrives at
 * Kozhikode, practise Raman Chettan's pour with an empty hand. Every full lift
 * from knee to shoulder pours a glass; Chettan watches the elbow.
 *
 * The round itself (the count, the thirty seconds, reading each curl) is the
 * shared Arm Curl round in `src/lib/arm-curl/curl-round.ts`; this file is
 * Level 1's script and its raw data.
 */
import {
  createCurlRound, type CurlLevelScript, type CurlRoundCallbacks, type CurlRoundEngine, type CurlRoundOptions, type CurlRoundSummary,
} from '@/lib/arm-curl/curl-round';
import type { RawGameData } from './types';

export const GAME_ID = 'arm-curl-l1';

export const SCRIPT: CurlLevelScript = Object.freeze({
  level: 1,
  levelName: 'Learning the Pour',
  pourSec: 30,
  welcome: 'Good morning! The first train is not in yet. Let us practise my pour, with an empty hand.',
  show: 'Lift from your knee up to your shoulder, then all the way back down. Keep your elbow by your side: only the forearm moves.',
  doneLine: 'Well poured! Hear that horn? The first train is coming. Tomorrow you hold the real jug.',
});

export type ActivityCallbacks = CurlRoundCallbacks<RawGameData>;
export type ActivityEngine = CurlRoundEngine;

/** Who is sitting, as the player gave it before the activity. */
export interface CurlPlayer {
  age: number;
  gender?: string;
}

/** Level 1's raw data from the round's summary. Pure. */
export function buildRawL1(s: CurlRoundSummary): RawGameData {
  const raw: RawGameData = {
    gameId: 'arm-curl-l1',
    level: 1,
    practice: true,
    elapsedSec: s.elapsedSec,
    cameraCheckPassed: 1,
    setCompleted: s.completed ? 1 : 0,
    pourSec: s.pourSec,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    events: s.events,
  };
  if (s.endedEarly === 'notReady') raw.endedEarly = 'notReady';
  if (s.side) raw.armUsed = s.side;
  if (s.restAngle !== null) raw.restAngleDeg = s.restAngle;
  if (s.downDeg !== null) raw.straightDeg = s.downDeg;
  // The curls only when the thirty seconds ran (a round that never started reads nothing).
  if (s.elbowReadShare !== null) {
    raw.fullCurls = s.pours;
    raw.halfLifts = s.dribbles;
    raw.swungCurls = s.splashes;
    raw.lateCurlCounted = s.late ? 1 : 0;
    raw.shortBottoms = s.shortBottoms;
    raw.elbowReadPct = Math.round(s.elbowReadShare * 100);
    raw.armLostSec = s.lostSec;
    if (s.deepestDeg !== null) raw.deepestBendDeg = s.deepestDeg;
    if (s.straightestDeg !== null) raw.straightestDeg = s.straightestDeg;
  }
  return raw;
}

export function createActivityEngine(
  callbacks: ActivityCallbacks,
  options: CurlRoundOptions = {},
  player: CurlPlayer = { age: 70 },
): ActivityEngine {
  void player;
  return createCurlRound<RawGameData>(SCRIPT, callbacks, buildRawL1, options);
}
