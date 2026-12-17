/**
 * tea-report.ts — the score-card takeaway and the "What we measured" rows for
 * every Tea Garden of Darjeeling level. Pure. A value the run did not produce
 * reads "Not measured this run"; a real count of zero reads 0.
 *
 * What the doctor sees, from the source: time on one leg for each side, and
 * how much of it was steady; sway on one leg during the reach and during the
 * turn; left against right; the sideways reach managed, as a share of arm
 * length; slips by type, and the level at which they first appear.
 *
 * Level 1 keeps both feet on the ground, feet together: it is the baseline
 * the one-leg levels are read against, so time on one leg reads "both feet
 * down at this level" and the sway is the hips over both feet. From Level 2
 * each pluck is made on the leg nearest the leaves, so "left leg" is the
 * plucks to the left, and the sway is the hips over the standing foot
 * through the reach. At Level 3 (the Ridge) the foot stays up through the
 * turn as well, so the sway on one leg is read through the reach and through
 * the turn, and each early touch down is placed in one or the other.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import { SWAY } from './tea-pluck';

export type TeaLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Plucks per level, from the source ("ten plucks, five on each side"). */
export const PLUCKS_PER_LEVEL: Record<TeaLevel, number> = { 1: 10, 2: 10, 3: 10 };

/** The stance per level, from the source document. */
export const STANCE_PER_LEVEL: Record<TeaLevel, string> = {
  1: 'Both feet on the ground, feet together',
  2: 'One foot lifted for the pluck only',
  3: 'One foot stays lifted through the pluck, the turn and the basket',
};

/** A left-right gap in reach bigger than this is worth naming, % of arm length. */
const REACH_GAP_PCT = 12;
/** A left-right gap in sway bigger than this is worth naming, % of hip width. */
const SWAY_GAP_PCT = 20;
/** A left-right gap in how steady each leg was bigger than this is worth naming, percentage points. */
const STEADY_GAP_PCT = 20;
/** Steady on one leg at least this much of the time reads as steady. */
const STEADY_ONE_LEG_PCT = 70;

function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function count(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

function pairText(a: string, b: string): string {
  return a === NOT_MEASURED && b === NOT_MEASURED ? NOT_MEASURED : `${a === NOT_MEASURED ? '–' : a}, then ${b === NOT_MEASURED ? '–' : b}`;
}

function ofText(made: number | null, planned: number | null): string {
  return made === null || planned === null ? NOT_MEASURED : `${made} of ${planned}`;
}

function armText(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}% of arm length`;
}

/** Sway in words: steady, swayed or wobbled, with the number. */
export function swayText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  const n = Math.round(v);
  const hw = v / 100;
  const word = hw <= SWAY.STEADY_HW ? 'Steady' : hw <= SWAY.SWAY_HW ? 'Swayed' : 'Wobbled';
  return `${word} (${n}% of hip width)`;
}

function leanText(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}°`;
}

function secText(v: number | null): string {
  return v === null ? NOT_MEASURED : `${v.toFixed(1)} s`;
}

/** Time on one leg, with how much of it was steady when known. */
function legText(sec: number | null, pct: number | null, long: boolean): string {
  if (sec === null) return NOT_MEASURED;
  if (pct === null) return `${sec.toFixed(1)} s`;
  return `${sec.toFixed(1)} s (${Math.round(pct)}% ${long ? 'of it ' : ''}steady)`;
}

const NEXT_TIP: Record<TeaLevel, string> = {
  1: 'Level 2 is the Steep Terrace: the same plucks, standing on one leg to reach.',
  2: 'Level 3 is the Ridge: one foot stays lifted through the pluck, the turn and the basket.',
  3: 'The whole garden is picked: steady on one leg all the way along the ridge. Come back to keep it that way.',
};

export function teaTakeaway(level: TeaLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const planned = opt(raw, 'plucksPlanned') ?? PLUCKS_PER_LEVEL[level];
  const clean = opt(raw, 'cleanPlucks') ?? 0;
  const slips = opt(raw, 'slips') ?? 0;
  const missed = opt(raw, 'outOfReach') ?? 0;
  const turns = opt(raw, 'turnsSeen');
  const made = opt(raw, 'plucksMade') ?? 0;
  const sway = opt(raw, 'swayPct');
  const sl = opt(raw, 'swayLeftPct');
  const sr = opt(raw, 'swayRightPct');

  const touchDowns = opt(raw, 'slipsTouchDown') ?? 0;
  const onOneLeg = opt(raw, 'plucksOnOneLeg');
  const stL = opt(raw, 'oneLegSteadyLeftPct');
  const stR = opt(raw, 'oneLegSteadyRightPct');
  const steadyPct = opt(raw, 'oneLegSteadyPct');

  const touchDownsTurn = opt(raw, 'touchDownsTurn') ?? 0;

  let tip: string;
  if (level === 3 && touchDownsTurn > 0) tip = 'Keep the lifted foot up through the turn, until the leaves are in the basket. Put it down only to face the front.';
  else if (level === 3 && touchDowns > 0) tip = 'Keep the lifted foot up from the bush all the way to the basket: stand tall on the other leg, and let your arm do the reaching.';
  else if (level >= 2 && touchDowns > 0) tip = 'Keep the lifted foot up until the leaves are in your hand, then put it down to turn to the basket.';
  else if (level >= 2 && slips > 0) tip = 'Keep your standing foot planted on the slope: let your arm and your hips do the reaching.';
  else if (slips > 0) tip = 'Keep both feet together and still through the reach and the turn: let the arm and the shoulders do the moving.';
  else if (level >= 2 && onOneLeg !== null && onOneLeg < made) {
    tip = 'Lift the foot farther from the leaves before you reach: bend that knee a little and stand tall on the other leg.';
  } else if (missed > 0) tip = 'Reach your arm right out to the side, at waist height. Lean a little if you need to; the feet stay put.';
  else if (turns !== null && turns < made) tip = 'After each pluck, turn your head and shoulders to look over that shoulder.';
  else if (level >= 2 && stL !== null && stR !== null && Math.abs(stL - stR) > STEADY_GAP_PCT) {
    tip = `Your ${stL < stR ? 'left' : 'right'} leg was less steady: on that leg, stand tall and let the hips settle before you reach.`;
  } else if (sl !== null && sr !== null && Math.abs(sl - sr) > SWAY_GAP_PCT) {
    tip = `Your hips moved more reaching ${sl > sr ? 'left' : 'right'}: keep them quiet over your ${level >= 2 ? 'standing foot' : 'feet'} on that side.`;
  } else if (sway !== null && sway / 100 > SWAY.STEADY_HW) tip = 'Keep your hips quiet over your feet while you reach and turn.';
  else if (opt(raw, 'cleanRun') === 1) tip = NEXT_TIP[level];
  else tip = 'Reach out, pluck, then look over the same shoulder to drop them in.';

  const steadyNow = sway !== null && sway / 100 <= SWAY.STEADY_HW;
  if (level >= 2 && steadyPct !== null) {
    const good = steadyPct >= STEADY_ONE_LEG_PCT;
    return {
      kind: 'reading',
      headline: `${clean} of ${planned} clean plucks`,
      stat: { value: `${Math.round(steadyPct)}%`, label: 'Steady on one leg', note: good ? 'Steady on one leg' : 'Hips moved on one leg', tone: good && slips === 0 && missed === 0 ? 'good' : 'watch' },
      tip,
    };
  }
  return {
    kind: 'reading',
    headline: `${clean} of ${planned} clean plucks`,
    stat: sway === null
      ? null
      : {
        value: `${Math.round(sway)}%`,
        label: 'Hip sway',
        note: steadyNow ? 'Steady hips' : 'Hips moved',
        tone: steadyNow && slips === 0 && missed === 0 ? 'good' : 'watch',
      },
    tip,
  };
}

export function teaMeasuredRows(level: TeaLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const planned = opt(raw, 'plucksPlanned') ?? PLUCKS_PER_LEVEL[level];
  const made = opt(raw, 'plucksMade') ?? 0;
  const reachL = opt(raw, 'reachLeftPct');
  const reachR = opt(raw, 'reachRightPct');
  const reachGap = reachL !== null && reachR !== null && Math.abs(reachL - reachR) > REACH_GAP_PCT;
  const swayL = opt(raw, 'swayLeftPct');
  const swayR = opt(raw, 'swayRightPct');
  const swayGap = swayL !== null && swayR !== null && Math.abs(swayL - swayR) > SWAY_GAP_PCT;

  const common: MeasuredRow[] = [
    { label: 'Clean plucks', value: ofText(opt(raw, 'cleanPlucks'), planned) },
    { label: 'Leaves plucked', value: `${made} of ${planned}` },
    {
      label: 'Leaves plucked · left, then right',
      value: pairText(ofText(opt(raw, 'plucksLeftMade'), opt(raw, 'plucksLeftPlanned')), ofText(opt(raw, 'plucksRightMade'), opt(raw, 'plucksRightPlanned'))),
    },
    { label: 'Sideways reach managed', value: armText(opt(raw, 'reachPct')) },
    {
      label: 'Sideways reach · left, then right',
      value: pairText(armText(reachL), armText(reachR)) + (reachGap ? ' (a clear gap)' : ''),
    },
  ];
  const tail: MeasuredRow[] = [
    { label: 'Steady plucks', value: `${opt(raw, 'steadyPlucks') ?? 0} of ${made}` },
    { label: 'Trunk lean toward the leaves', value: pairText(leanText(opt(raw, 'leanLeftDeg')), leanText(opt(raw, 'leanRightDeg'))) },
    { label: 'Turns to the basket seen', value: ofText(opt(raw, 'turnsSeen'), made) },
    { label: 'Turn time · left, then right', value: pairText(secText(opt(raw, 'turnLeftSec')), secText(opt(raw, 'turnRightSec'))) },
    { label: 'Slips · all', value: count(raw, 'slips') },
    { label: 'Slips · a foot shifted', value: count(raw, 'slipsFootShift') },
    { label: 'Slips · a hop', value: count(raw, 'slipsHop') },
    {
      label: 'Slips · during the reach, the turn, coming back',
      value: opt(raw, 'slipsReach') === null ? NOT_MEASURED : `${opt(raw, 'slipsReach')}, ${opt(raw, 'slipsTurn') ?? 0}, ${opt(raw, 'slipsBack') ?? 0}`,
    },
    {
      label: 'Slips · leaves on the left, then right',
      value: opt(raw, 'slipsLeft') === null ? NOT_MEASURED : `${opt(raw, 'slipsLeft')}, then ${opt(raw, 'slipsRight') ?? 0}`,
    },
    { label: 'Leaves out of reach', value: count(raw, 'outOfReach') },
    { label: 'Leaves in the basket', value: ofText(opt(raw, 'basket'), planned) },
  ];

  if (level === 1) {
    return [
      { label: 'Stance', value: STANCE_PER_LEVEL[level] },
      { label: 'Time on one leg', value: 'Both feet down at this level' },
      ...common,
      { label: 'Hip sway over both feet', value: swayText(opt(raw, 'swayPct')) },
      { label: 'Sway during the reach', value: swayText(opt(raw, 'swayReachPct')) },
      { label: 'Sway during the turn', value: swayText(opt(raw, 'swayTurnPct')) },
      {
        label: 'Sway · reaching left, then right',
        value: pairText(swayText(swayL), swayText(swayR)) + (swayGap ? ' (a clear gap)' : ''),
      },
      ...tail,
    ];
  }

  // On one leg: the standing leg is the one nearest the leaves.
  const stL = opt(raw, 'oneLegSteadyLeftPct');
  const stR = opt(raw, 'oneLegSteadyRightPct');
  const steadyGap = stL !== null && stR !== null && Math.abs(stL - stR) > STEADY_GAP_PCT;
  const liftPct = opt(raw, 'liftPct');
  return [
    { label: 'Stance', value: STANCE_PER_LEVEL[level] },
    { label: 'Time on one leg', value: legText(opt(raw, 'oneLegSec'), opt(raw, 'oneLegSteadyPct'), true) },
    {
      label: 'Time on one leg · left leg, then right',
      value: pairText(legText(opt(raw, 'oneLegLeftSec'), stL, false), legText(opt(raw, 'oneLegRightSec'), stR, false)) + (steadyGap ? ' (a clear gap)' : ''),
    },
    { label: 'Plucks made on one leg', value: ofText(opt(raw, 'plucksOnOneLeg'), made) },
    ...(level === 3 ? [{ label: 'Turns made on one leg', value: opt(raw, 'turnsOnOneLeg') === null ? NOT_MEASURED : ofText(opt(raw, 'turnsOnOneLeg'), made) }] : []),
    ...common,
    { label: 'Sway on one leg', value: swayText(opt(raw, 'swayPct')) },
    {
      label: 'Sway on one leg · left leg, then right',
      value: pairText(swayText(swayL), swayText(swayR)) + (swayGap ? ' (a clear gap)' : ''),
    },
    ...(level === 3
      ? [
        { label: 'Sway on one leg during the reach', value: swayText(opt(raw, 'swayReachPct')) },
        { label: 'Sway on one leg during the turn', value: swayText(opt(raw, 'swayTurnPct')) },
      ]
      : [{ label: 'Sway during the turn, both feet down', value: swayText(opt(raw, 'swayTurnPct')) }]),
    { label: 'How high the foot was lifted', value: liftPct === null ? NOT_MEASURED : `${Math.round(liftPct)}% of leg length` },
    { label: 'Time to lift the foot', value: secText(opt(raw, 'liftSec')) },
    ...tail,
    { label: 'Slips · the lifted foot touched down early', value: count(raw, 'slipsTouchDown') },
    {
      label: 'Early touch downs · standing on the left leg, then right',
      value: opt(raw, 'touchDownsLeft') === null ? NOT_MEASURED : `${opt(raw, 'touchDownsLeft')}, then ${opt(raw, 'touchDownsRight') ?? 0}`,
    },
    ...(level === 3
      ? [{
        label: 'Early touch downs · during the reach, then the turn',
        value: opt(raw, 'touchDownsReach') === null ? NOT_MEASURED : `${opt(raw, 'touchDownsReach')}, then ${opt(raw, 'touchDownsTurn') ?? 0}`,
      }]
      : []),
  ];
}
