/**
 * activity.ts — Four-Stage Balance · Level 2 (Up on the Low Rope).
 *
 * Code X p.13 (Build Spec B2 L2): barefoot beside a wall, arms free, all four
 * stages of the 4-Stage Balance Test, 10 s each:
 *   1 feet side by side;   2 one foot half forward (instep to big toe);
 *   3 heel to toe;         4 one leg.
 * Each stage is tried only if the one before it was held the full 10 s; the
 * seconds held at each are recorded and their total (most 40) is scored with
 * sway excursions per 10 s. The activity screen comes first (the one-leg
 * stage; Constitution p.13) and is shown by the game layer.
 *
 * The round itself (placing the feet, the ten drum beats, what ends a hold,
 * sway, reading one leg) is the shared Four-Stage round in
 * `src/lib/four-stage/fsb-round.ts`; this file is Level 2's script and its
 * raw data.
 */
import {
  createFsbRound, type FsbLevelScript, type FsbRoundCallbacks, type FsbRoundEngine, type FsbRoundOptions, type FsbRoundSummary,
} from '@/lib/four-stage/fsb-round';
import { cohortOf, fsbL2AgeFactor, preConditioned2D, round1, secondsBandL2, sppbPoints, swayBand } from '@/lib/four-stage/fsb-scoring';
import type { StanceId } from '@/lib/four-stage/fsb-stances';
import type { RawGameData, StanceEnd } from './types';

export const GAME_ID = 'four-stage-balance-l2';

export const SCRIPT: FsbLevelScript = Object.freeze({
  level: 2,
  levelName: 'Up on the Low Rope',
  stances: Object.freeze(['sideBySide', 'halfForward', 'heelToToe', 'oneLeg'] as const),
  welcome: 'A crowd is gathering to watch the new apprentice. We start on the sand, then step up to the low rope. Hold each stance still while the drum counts to ten.',
  doneAll: 'All four stances held! The crowd garlands the new rope walker.',
  restLine: 'Rest now, apprentice. The rope will be here tomorrow.',
  lines: Object.freeze({
    sideBySide: {
      teach: 'First, on the sand as before: feet side by side, touching. Arms free. Hold still for ten beats of the drum.',
    },
    halfForward: {
      teach: 'Now slide one foot half forward, so its instep touches the big toe of the other foot. Ten beats.',
    },
    heelToToe: {
      teach: 'Up to the low rope! Put one foot right in front of the other, the heel touching the toes of the back foot, as if on a line. Ten beats.',
      place: 'Heel to toe on the rope, as if on a line.',
    },
    oneLeg: {
      teach: 'Now, like the master: lift one foot and stand on the other. Hold for ten beats.',
      place: 'Lift one foot off the rope and stand on the other.',
    },
  }),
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

const ORDER: readonly StanceId[] = ['sideBySide', 'halfForward', 'heelToToe', 'oneLeg'];

/** Level 2's raw data from the round's summary. Pure. */
export function buildRawL2(s: FsbRoundSummary, player: FsbPlayer): RawGameData {
  const res = (id: StanceId) => s.results.find(r => r.stance === id);
  const read = s.totalHeldSec >= MIN_READ_SEC && s.swayPer10s !== null;
  const age = Math.max(1, Math.round(player.age || 0));
  // Stage reached: the last stance held 10 s in the run of stances held from the first.
  let stageReached = 0;
  for (const id of ORDER) {
    if (res(id)?.held) stageReached++;
    else break;
  }
  const side = res('sideBySide');
  const half = res('halfForward');
  const heel = res('heelToToe');
  const raw: RawGameData = {
    gameId: 'four-stage-balance-l2',
    level: 2,
    elapsedSec: s.elapsedSec,
    stancesAttempted: s.stancesAttempted,
    stancesHeld: s.stancesHeld,
    stageReached,
    totalHeldSec: round1(s.totalHeldSec),
    swayExcursions: s.excursions,
    sppbPoints: sppbPoints(side ? side.sec : null, half ? half.sec : null, heel ? heel.sec : null),
    ageAtPlay: age,
    cohort: cohortOf(age),
    ageFactor: fsbL2AgeFactor(age),
    completed: s.completed ? 1 : 0,
    settleResets: s.settleResets,
    lostResets: s.lostResets,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    results: s.results,
  };
  const put = (id: StanceId) => {
    const r = res(id);
    if (!r) return;
    const end: StanceEnd = r.held ? 'held' : r.reason ?? 'foot';
    switch (id) {
      case 'sideBySide': raw.sideBySideSec = r.sec; raw.sideBySideEnd = end; break;
      case 'halfForward': raw.halfForwardSec = r.sec; raw.halfForwardEnd = end; break;
      case 'heelToToe': raw.heelToToeSec = r.sec; raw.heelToToeEnd = end; break;
      case 'oneLeg': raw.oneLegSec = r.sec; raw.oneLegEnd = end; break;
    }
  };
  ORDER.forEach(put);
  if (read) {
    const xb = secondsBandL2(raw.totalHeldSec);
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
  return createFsbRound<RawGameData>(SCRIPT, callbacks, s => buildRawL2(s, player), options);
}
