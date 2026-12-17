/**
 * tea-summary.ts — the raw-data fields every Tea Garden of Darjeeling level
 * reports, from the round's pluck records. Pure.
 *
 * A measure the run did not produce is left out (an optional field absent),
 * never written as zero. A real count of zero is zero. Left and right are the
 * side the leaves were on: the player's own left and right.
 *
 * What the doctor sees, from the source: sway during the reach and during the
 * turn; left against right; the sideways reach managed, as a share of arm
 * length; slips by type. Time on one leg begins at Level 2 (Level 1 keeps
 * both feet down): the standing leg is the one nearest the leaves, so "left
 * leg" is the plucks to the left.
 */
import { median, round1, type Side } from './tea-geometry';
import type { PluckPhase, PluckRecord, SlipEntry, SlipType } from './tea-types';

export interface TeaSummary {
  plucksPlanned: number;
  /** Plucks the round got to (filed). */
  plucksFiled: number;
  /** Leaves reached and plucked. */
  plucksMade: number;
  /** Leaves that stayed out of reach. */
  outOfReach: number;
  /** Plucks whose turn to the basket was seen. */
  turnsSeen: number;
  /** Leaves dropped into the basket (clean plucks). */
  basket: number;
  /** Plucked, turned, dropped in, and no slip. */
  cleanPlucks: number;
  slips: number;
  slipsFootShift: number;
  slipsHop: number;
  slipsTouchDown: number;
  /** Slips during the reach, the turn, and coming back to the front. */
  slipsReach: number;
  slipsTurn: number;
  slipsBack: number;
  /** Slips while the leaves were on the left, and on the right. */
  slipsLeft: number;
  slipsRight: number;
  plucksLeftPlanned: number;
  plucksLeftMade: number;
  plucksRightPlanned: number;
  plucksRightMade: number;
  steadyPlucks: number;
  swayedPlucks: number;
  wobblyPlucks: number;
  /** Farthest reach toward the leaves, median, % of arm length from the body's mid-line. */
  reachPct?: number;
  reachLeftPct?: number;
  reachRightPct?: number;
  /** Hip travel over the feet through a pluck, median, % of hip width: overall, by side, during the reach and during the turn. */
  swayPct?: number;
  swayLeftPct?: number;
  swayRightPct?: number;
  swayReachPct?: number;
  swayTurnPct?: number;
  /** Peak trunk lean toward the leaves, median, degrees. */
  leanDeg?: number;
  leanLeftDeg?: number;
  leanRightDeg?: number;
  /** From the leaves glowing to the pluck, median, seconds (never scored). */
  reachSec?: number;
  /** From the pluck to the turn being seen, median, seconds: overall and by side (never scored). */
  turnSec?: number;
  turnLeftSec?: number;
  turnRightSec?: number;
  /**
   * The levels on one leg (absent at Level 1). Plucks made on one leg; time on
   * one leg in all, standing on the left leg and on the right, seconds; how
   * much of it the hips were quiet, %; from the leaves glowing to the foot
   * lifting, median, seconds (never scored); how high the foot was held,
   * median, % of leg length; early touch downs standing on each leg.
   */
  plucksOnOneLeg?: number;
  oneLegSec?: number;
  oneLegLeftSec?: number;
  oneLegRightSec?: number;
  oneLegSteadyPct?: number;
  oneLegSteadyLeftPct?: number;
  oneLegSteadyRightPct?: number;
  liftSec?: number;
  liftPct?: number;
  touchDownsLeft?: number;
  touchDownsRight?: number;
  /**
   * The Ridge only (the foot stays up through the turn): plucks whose turn
   * and drop were made on one leg, and early touch downs during the reach
   * and during the turn.
   */
  turnsOnOneLeg?: number;
  touchDownsReach?: number;
  touchDownsTurn?: number;
  cleanRun: 0 | 1;
  baseScore: number;
  pluckLog: PluckRecord[];
  slipLog: SlipEntry[];
}

function med1(values: readonly number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : round1(m);
}

type NumKey = 'reachPct' | 'swayPct' | 'swayReachPct' | 'swayTurnPct' | 'leanDeg' | 'reachMs' | 'turnMs' | 'liftMs' | 'liftPct';

function pick(records: readonly PluckRecord[], key: NumKey, side?: Side, pluckedOnly = true): number[] {
  const out: number[] = [];
  for (const r of records) {
    if (pluckedOnly && r.outcome !== 'plucked') continue;
    if (side && r.side !== side) continue;
    const v = r[key];
    if (typeof v === 'number' && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export interface TeaSummaryOptions {
  /** The level asks for a foot lifted (Level 2 and 3): the one-leg fields are filled in. */
  oneLeg?: boolean;
  /** The foot stays up through the turn and the basket (Level 3): the turn's one-leg fields too. */
  throughTurn?: boolean;
}

export function summarizeTea(
  planned: number, plannedBySide: Record<Side, number>, records: readonly PluckRecord[], slipLog: readonly SlipEntry[], ceiling: number,
  opts: TeaSummaryOptions = {},
): TeaSummary {
  const made = records.filter(r => r.outcome === 'plucked');
  const bySide = (rs: readonly PluckRecord[], s: Side) => rs.filter(r => r.side === s).length;
  const slipsOf = (type: SlipType) => slipLog.filter(e => e.type === type).length;
  const slipsIn = (phase: PluckPhase) => slipLog.filter(e => e.phase === phase).length;
  const clean = records.filter(r => r.outcome === 'plucked' && r.turned && r.inBasket && !r.slipped && r.oneLeg !== false);
  const baseScore = Math.min(ceiling, Math.round(records.reduce((a, r) => a + r.points, 0)));

  const out: TeaSummary = {
    plucksPlanned: planned,
    plucksFiled: records.length,
    plucksMade: made.length,
    outOfReach: records.length - made.length,
    turnsSeen: records.filter(r => r.turned).length,
    basket: records.filter(r => r.inBasket).length,
    cleanPlucks: clean.length,
    slips: slipLog.length,
    slipsFootShift: slipsOf('footShift'),
    slipsHop: slipsOf('hop'),
    slipsTouchDown: slipsOf('touchDown'),
    slipsReach: slipsIn('reach'),
    slipsTurn: slipsIn('turn'),
    slipsBack: slipsIn('back'),
    slipsLeft: slipLog.filter(e => e.side === 'left').length,
    slipsRight: slipLog.filter(e => e.side === 'right').length,
    plucksLeftPlanned: plannedBySide.left,
    plucksLeftMade: bySide(made, 'left'),
    plucksRightPlanned: plannedBySide.right,
    plucksRightMade: bySide(made, 'right'),
    steadyPlucks: made.filter(r => r.steadiness === 'steady').length,
    swayedPlucks: made.filter(r => r.steadiness === 'sway').length,
    wobblyPlucks: made.filter(r => r.steadiness === 'wobble').length,
    cleanRun: records.length === planned && clean.length === planned && slipLog.length === 0 ? 1 : 0,
    baseScore,
    pluckLog: records.map(r => ({ ...r })),
    slipLog: slipLog.map(s => ({ ...s })),
  };

  const set = (key: keyof TeaSummary, v: number | undefined) => {
    if (v !== undefined) (out as unknown as Record<string, number>)[key] = v;
  };
  // The reach managed counts every pluck, reached or not: a near miss is still how far the player got.
  set('reachPct', med1(pick(records, 'reachPct', undefined, false)));
  set('reachLeftPct', med1(pick(records, 'reachPct', 'left', false)));
  set('reachRightPct', med1(pick(records, 'reachPct', 'right', false)));
  set('swayPct', med1(pick(records, 'swayPct')));
  set('swayLeftPct', med1(pick(records, 'swayPct', 'left')));
  set('swayRightPct', med1(pick(records, 'swayPct', 'right')));
  set('swayReachPct', med1(pick(records, 'swayReachPct')));
  set('swayTurnPct', med1(pick(records, 'swayTurnPct')));
  set('leanDeg', med1(pick(records, 'leanDeg')));
  set('leanLeftDeg', med1(pick(records, 'leanDeg', 'left')));
  set('leanRightDeg', med1(pick(records, 'leanDeg', 'right')));
  const sec = (v: number | undefined) => (v === undefined ? undefined : round1(v / 1000));
  set('reachSec', sec(med1(pick(records, 'reachMs'))));
  set('turnSec', sec(med1(pick(records, 'turnMs'))));
  set('turnLeftSec', sec(med1(pick(records, 'turnMs', 'left'))));
  set('turnRightSec', sec(med1(pick(records, 'turnMs', 'right'))));

  if (opts.oneLeg) {
    out.plucksOnOneLeg = made.filter(r => r.oneLeg === true).length;
    out.touchDownsLeft = slipLog.filter(e => e.type === 'touchDown' && e.side === 'left').length;
    out.touchDownsRight = slipLog.filter(e => e.type === 'touchDown' && e.side === 'right').length;
    // Time on one leg, from every pluck the foot was lifted for (a near miss still stood on one leg).
    const lifted = records.filter(r => typeof r.oneLegMs === 'number');
    const total = (rs: readonly PluckRecord[], k: 'oneLegMs' | 'oneLegSteadyMs') => rs.reduce((a, r) => a + (r[k] ?? 0), 0);
    const onSide = (s?: Side) => (s ? lifted.filter(r => r.side === s) : lifted);
    for (const [secKey, pctKey, s] of [['oneLegSec', 'oneLegSteadyPct', undefined], ['oneLegLeftSec', 'oneLegSteadyLeftPct', 'left'], ['oneLegRightSec', 'oneLegSteadyRightPct', 'right']] as const) {
      const rs = onSide(s);
      if (rs.length === 0) continue;
      const ms = total(rs, 'oneLegMs');
      set(secKey, round1(ms / 1000));
      if (ms > 0) set(pctKey, Math.round((total(rs, 'oneLegSteadyMs') / ms) * 100));
    }
    set('liftSec', sec(med1(pick(records, 'liftMs', undefined, false))));
    set('liftPct', med1(pick(records, 'liftPct', undefined, false)));
    if (opts.throughTurn) {
      out.turnsOnOneLeg = made.filter(r => r.turnOnOneLeg === true).length;
      out.touchDownsReach = slipLog.filter(e => e.type === 'touchDown' && e.phase === 'reach').length;
      out.touchDownsTurn = slipLog.filter(e => e.type === 'touchDown' && e.phase === 'turn').length;
    }
  }
  return out;
}
