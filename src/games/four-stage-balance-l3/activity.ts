/**
 * activity.ts — Four-Stage Balance · Level 3 (The Night Show, the long
 * tandem stand).
 *
 * Code X p.13 (Build Spec B2 L3): beside the wall, arms crossed on the chest,
 * a heel-to-toe stance held for up to 30 s with one foot in front, then with
 * the other. Time stops if a foot moves, the arms uncross or the wall is
 * touched. Best of 2. The score uses the mean of both feet in front, the sway
 * and the symmetry between the two (shorter hold ÷ longer hold × 100).
 *
 * How the round plays it [the order and the second-try rule are my reading;
 * the source says only "then swap the front foot" and "best of 2"]:
 *   left foot in front → right foot in front → a second try of each foot
 *   that was not held the full 30 s (a foot already held is not asked again).
 * The camera sees the player from the front and cannot tell which foot is in
 * front, so the foot is asked for by name and trusted, as half forward is at
 * Levels 1 and 2; the feet are seen to change between the two.
 *
 * The round itself (placing the feet, the drum, what ends a hold, sway, the
 * arms-crossed reading) is the shared Four-Stage round in
 * `src/lib/four-stage/fsb-round.ts`; this file is Level 3's script and its
 * raw data.
 */
import {
  betterTurn, createFsbRound, type FsbLevelScript, type FsbRoundCallbacks, type FsbRoundEngine, type FsbRoundOptions, type FsbRoundSummary,
  type StanceResult,
} from '@/lib/four-stage/fsb-round';
import {
  L3_HOLD_SEC, cohortOf, fsbL3AgeFactor, holdBandL3, preConditioned3D, round1, swayBand, symmetryBand, symmetryIndex,
} from '@/lib/four-stage/fsb-scoring';
import type { HoldEnd, RawGameData } from './types';

export const GAME_ID = 'four-stage-balance-l3';

export const SCRIPT: FsbLevelScript = Object.freeze({
  level: 3,
  levelName: 'The Night Show',
  stances: Object.freeze(['heelToToe', 'heelToToe'] as const),
  fronts: Object.freeze(['left', 'right'] as const),
  slotNames: Object.freeze(['Left foot in front', 'Right foot in front']),
  holdSec: L3_HOLD_SEC,
  armsCrossed: true,
  tries: 2,
  continueAfterBreak: true,
  // Up to four holds of thirty beats with the teaching and rests between them.
  capMs: 480000,
  welcome: 'The lanterns are lit for the night show, and you are on the high rope. Heel to toe, arms crossed, while the drummer plays a long roll of thirty beats. Then we swap feet and do it again.',
  doneAll: 'Thirty beats with each foot in front! The whole fair sends up its lanterns for you.',
  restLine: 'The show is over for tonight. Rest now, rope walker.',
  holdLine: 'Hold still. Arms crossed.',
  heldLine: 'Thirty! Steady as the master.',
  slotLines: Object.freeze([
    {
      teach: 'Left foot in front: put your left heel against the toes of your right foot, as if on the rope. Cross your arms on your chest. Thirty beats.',
      place: 'Left foot in front, heel to toe.',
      retryTeach: 'Once more with your left foot in front. Heel to toe, arms crossed. Your better try counts.',
    },
    {
      teach: 'Now swap feet: your right foot in front, its heel against the toes of your left foot. Arms crossed. Thirty beats.',
      place: 'Right foot in front, heel to toe.',
      retryTeach: 'Once more with your right foot in front. Heel to toe, arms crossed. Your better try counts.',
    },
  ]),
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

const endOf = (r: StanceResult): HoldEnd => (r.held ? 'held' : r.reason ?? 'foot');

/** Each slot's best turn, from the summary or, for a summary built by hand, from its turns. */
function bestOf(s: FsbRoundSummary): (StanceResult | null)[] {
  if (s.best && s.best.length === 2) return s.best;
  const out: (StanceResult | null)[] = [null, null];
  s.results.forEach((r, i) => {
    const slot = r.slot ?? (r.front === 'right' ? 1 : r.front === 'left' ? 0 : i % 2);
    if (slot === 0 || slot === 1) out[slot] = betterTurn(out[slot], r);
  });
  return out;
}

/** Level 3's raw data from the round's summary. Pure. */
export function buildRawL3(s: FsbRoundSummary, player: FsbPlayer): RawGameData {
  const age = Math.max(1, Math.round(player.age || 0));
  const [left, right] = bestOf(s);
  const raw: RawGameData = {
    gameId: 'four-stage-balance-l3',
    level: 3,
    elapsedSec: s.elapsedSec,
    holdsPlayed: s.results.length,
    holdsHeld: s.stancesHeld,
    totalHeldSec: round1(s.totalHeldSec),
    swayExcursions: s.excursions,
    ageAtPlay: age,
    cohort: cohortOf(age),
    ageFactor: fsbL3AgeFactor(age),
    completed: left?.held && right?.held ? 1 : 0,
    settleResets: s.settleResets,
    lostResets: s.lostResets,
    pauseCount: s.pauseCount,
    baseScore: 0,
    bonusScore: 0,
    results: s.results,
  };
  if (left) { raw.leftFrontSec = left.sec; raw.leftFrontEnd = endOf(left); }
  if (right) { raw.rightFrontSec = right.sec; raw.rightFrontEnd = endOf(right); }
  for (const r of s.results) {
    const side = r.slot === 1 || r.front === 'right' ? 'right' : 'left';
    const n = r.tryNo === 2 ? 2 : 1;
    if (side === 'left' && n === 1) { raw.leftFrontTry1Sec = r.sec; raw.leftFrontTry1End = endOf(r); }
    if (side === 'left' && n === 2) { raw.leftFrontTry2Sec = r.sec; raw.leftFrontTry2End = endOf(r); }
    if (side === 'right' && n === 1) { raw.rightFrontTry1Sec = r.sec; raw.rightFrontTry1End = endOf(r); }
    if (side === 'right' && n === 2) { raw.rightFrontTry2Sec = r.sec; raw.rightFrontTry2End = endOf(r); }
  }
  // A foot never tried (the round stopped first) counts as not held at all.
  const l = left?.sec ?? 0;
  const r = right?.sec ?? 0;
  const lsi = symmetryIndex(l, r);
  const read = s.totalHeldSec >= MIN_READ_SEC && s.swayPer10s !== null && lsi !== null;
  if (read) {
    const mean = round1((l + r) / 2);
    const xb = holdBandL3(mean);
    const yb = swayBand(s.swayPer10s as number);
    const zb = symmetryBand(lsi as number);
    raw.meanHoldSec = mean;
    raw.symmetryPct = lsi as number;
    if (l !== r) raw.shorterFront = l < r ? 'left' : 'right';
    raw.swayPer10s = s.swayPer10s as number;
    raw.holdBand = xb;
    raw.swayBand = yb;
    raw.symmetryBand = zb;
    raw.preConditionedScore = preConditioned3D(xb, yb, zb);
    raw.baseScore = raw.preConditionedScore;
  }
  return raw;
}

export function createActivityEngine(
  callbacks: ActivityCallbacks,
  options: FsbRoundOptions = {},
  player: FsbPlayer = { age: 66 },
): ActivityEngine {
  return createFsbRound<RawGameData>(SCRIPT, callbacks, s => buildRawL3(s, player), options);
}
