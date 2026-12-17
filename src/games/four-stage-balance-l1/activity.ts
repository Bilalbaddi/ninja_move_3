/**
 * activity.ts — Four-Stage Balance · Level 1 (Lesson on the Sand).
 *
 * Code X p.13 (Build Spec B2 L1): barefoot beside a wall, arms free.
 *   Stage 1: feet side by side, touching, 10 s.
 *   Stage 2: the instep of one foot touching the big toe of the other, 10 s,
 *            tried only if stage 1 was held 10 s without moving the feet or
 *            touching the wall. If stage 1 was not held, the round ends.
 *   The seconds held in both stages are added (most 20) and sway excursions
 *   are counted per 10 s of holding.
 *
 * The round itself (placing the feet, the ten drum beats, what ends a hold,
 * sway) is the shared Four-Stage round in `src/lib/four-stage/fsb-round.ts`;
 * this file is Level 1's script and its raw data.
 */
import {
  createFsbRound, type FsbLevelScript, type FsbRoundCallbacks, type FsbRoundEngine, type FsbRoundOptions, type FsbRoundSummary,
} from '@/lib/four-stage/fsb-round';
import { cohortOf, fsbL1AgeFactor, preConditioned2D, round1, secondsBandL1, sppbPoints, swayBand } from '@/lib/four-stage/fsb-scoring';
import type { RawGameData } from './types';

export const GAME_ID = 'four-stage-balance-l1';

export const SCRIPT: FsbLevelScript = Object.freeze({
  level: 1,
  levelName: 'Lesson on the Sand',
  stances: Object.freeze(['sideBySide', 'halfForward'] as const),
  welcome: 'Welcome to the fair, apprentice. Your first lesson is on the sand. Hold each stance still while the drum counts to ten.',
  doneAll: 'Both stances held! Dadi Nat ties on your first red turban.',
}) as FsbLevelScript;

/** Less than this held in all: nothing was read (never a score of 0). */
export const MIN_READ_SEC = 1.0;

export type ActivityCallbacks = FsbRoundCallbacks<RawGameData>;
export type ActivityEngine = FsbRoundEngine;

/** Who is standing, as the player gave it before the activity. */
export interface FsbPlayer {
  age: number;
  gender?: string;
}

/** Level 1's raw data from the round's summary. Pure. */
export function buildRawL1(s: FsbRoundSummary, player: FsbPlayer): RawGameData {
  const side = s.results.find(r => r.stance === 'sideBySide');
  const half = s.results.find(r => r.stance === 'halfForward');
  const read = s.totalHeldSec >= MIN_READ_SEC && s.swayPer10s !== null;
  const age = Math.max(1, Math.round(player.age || 0));
  const raw: RawGameData = {
    gameId: 'four-stage-balance-l1',
    level: 1,
    elapsedSec: s.elapsedSec,
    stancesAttempted: s.stancesAttempted,
    stancesHeld: s.stancesHeld,
    stageReached: side?.held ? (half?.held ? 2 : 1) : 0,
    totalHeldSec: round1(s.totalHeldSec),
    swayExcursions: s.excursions,
    sppbPoints: sppbPoints(side ? side.sec : null, half ? half.sec : null),
    ageAtPlay: age,
    cohort: cohortOf(age),
    ageFactor: fsbL1AgeFactor(age),
    completed: s.completed ? 1 : 0,
    settleResets: s.settleResets,
    lostResets: s.lostResets,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    results: s.results,
  };
  if (side) {
    raw.sideBySideSec = side.sec;
    raw.sideBySideEnd = side.held ? 'held' : side.reason ?? 'foot';
  }
  if (half) {
    raw.halfForwardSec = half.sec;
    raw.halfForwardEnd = half.held ? 'held' : half.reason ?? 'foot';
  }
  if (read) {
    const xb = secondsBandL1(raw.totalHeldSec);
    const yb = swayBand(s.swayPer10s as number);
    raw.swayPer10s = s.swayPer10s as number;
    raw.secondsBand = xb;
    raw.swayBand = yb;
    raw.preConditionedScore = preConditioned2D(xb, yb);
    raw.baseScore = raw.preConditionedScore;
  }
  return raw;
}

export function createActivityEngine(
  callbacks: ActivityCallbacks,
  options: FsbRoundOptions = {},
  player: FsbPlayer = { age: 70 },
): ActivityEngine {
  return createFsbRound<RawGameData>(SCRIPT, callbacks, s => buildRawL1(s, player), options);
}
