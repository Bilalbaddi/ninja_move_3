/**
 * monsoon-summary.ts — the raw-data fields every Monsoon Lane level reports,
 * from the round's crossing records. Pure.
 *
 * A measure the run did not produce is left out (an optional field absent),
 * never written as zero. A real count of zero is zero.
 *
 * Left and right: a crossing to the player's LEFT is led by the left foot
 * (the near leg) and stands first on the right leg; a crossing to the RIGHT
 * the other way round.
 *
 * Level 3 adds the wait on one leg while the wave passes (`withHold`): how
 * many waits were held through, on each standing leg, the sway while holding,
 * and the feet put down too soon. The other levels' raw data is unchanged.
 */
import { median, round1, type Side } from './monsoon-geometry';
import type { CrossDir, CrossingRecord, SplashEntry, SplashType } from './monsoon-types';

export interface MonsoonSummary {
  crossingsPlanned: number;
  /** Crossings the round got to (filed). */
  crossingsFiled: number;
  crossed: number;
  notCrossed: number;
  voidCrossings: number;
  dryCrossings: number;
  splashes: number;
  clipLead: number;
  clipTrail: number;
  puddleSteps: number;
  stumbles: number;
  /** Clipped bars (either foot), each way. */
  clippedLeft: number;
  clippedRight: number;
  steadyLandings: number;
  settledLate: number;
  notSteady: number;
  /** Clearance over the bar, median, % of leg length (negative: under it). */
  leadClearPct?: number;
  trailClearPct?: number;
  leadClearLeftPct?: number;
  leadClearRightPct?: number;
  trailClearLeftPct?: number;
  trailClearRightPct?: number;
  /** Peak lift, median, % of leg length. */
  leadLiftPct?: number;
  trailLiftPct?: number;
  /** Seconds standing on each leg alone, median per crossing. */
  oneLegLeftSec?: number;
  oneLegRightSec?: number;
  /** Borrowed movement, median of each crossing's peak, degrees. */
  trunkLeanDeg?: number;
  trunkLeanLeftDeg?: number;
  trunkLeanRightDeg?: number;
  hipHitchDeg?: number;
  hipHitchLeftDeg?: number;
  hipHitchRightDeg?: number;
  /** Settling time after landing, median, seconds. */
  settleSec?: number;
  settleLeftSec?: number;
  settleRightSec?: number;
  firstSettleSec?: number;
  lastSettleSec?: number;
  /*
   * Level 3 only: the wait on one leg while the wave passes.
   */
  /** Waits held through to the end, with the foot never put down. */
  holdsOk?: number;
  /** Feet put down before the wave had passed (splashes). */
  footDowns?: number;
  /** Waits held through, and waits asked for, standing on each leg. */
  holdsOkLeftLeg?: number;
  holdsOkRightLeg?: number;
  holdsLeftLeg?: number;
  holdsRightLeg?: number;
  /** The longest unbroken hold per crossing, median, seconds. */
  holdSec?: number;
  /** Hip sway while holding, median, % of leg length: overall and standing on each leg. */
  holdSwayPct?: number;
  holdSwayLeftPct?: number;
  holdSwayRightPct?: number;
  /** The jalebi box's dry meter at the end, 0..100. */
  dryMeter: number;
  cleanRun: 0 | 1;
  baseScore: number;
  crossingLog: CrossingRecord[];
  splashLog: SplashEntry[];
}

function med1(values: readonly number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : round1(m);
}

function pick(records: readonly CrossingRecord[], key: keyof CrossingRecord, dir?: CrossDir): number[] {
  const out: number[] = [];
  for (const r of records) {
    if (r.outcome !== 'crossed') continue;
    if (dir && r.dir !== dir) continue;
    const v = r[key];
    if (typeof v === 'number' && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export function summarizeMonsoon(
  planned: number, records: readonly CrossingRecord[], splashLog: readonly SplashEntry[], voidCrossings: number,
  dryMeter: number, ceiling: number, withHold = false,
): MonsoonSummary {
  const crossed = records.filter(r => r.outcome === 'crossed');
  const counts: Record<SplashType, number> = { clipLead: 0, clipTrail: 0, puddle: 0, stumble: 0, footDown: 0, lowKnee: 0, offSpot: 0 };
  for (const s of splashLog) counts[s.type]++;
  const clipsBy = (dir: CrossDir) => splashLog.filter(s => s.dir === dir && (s.type === 'clipLead' || s.type === 'clipTrail')).length;
  const baseScore = Math.min(ceiling, Math.round(records.reduce((a, r) => a + r.points, 0)));

  const out: MonsoonSummary = {
    crossingsPlanned: planned,
    crossingsFiled: records.length,
    crossed: crossed.length,
    notCrossed: records.filter(r => r.outcome === 'notCrossed').length,
    voidCrossings,
    dryCrossings: records.filter(r => r.outcome === 'crossed' && r.dry).length,
    splashes: splashLog.length,
    clipLead: counts.clipLead,
    clipTrail: counts.clipTrail,
    puddleSteps: counts.puddle,
    stumbles: counts.stumble,
    clippedLeft: clipsBy('left'),
    clippedRight: clipsBy('right'),
    steadyLandings: crossed.filter(r => r.settle === 'steady').length,
    settledLate: crossed.filter(r => r.settle === 'late').length,
    notSteady: crossed.filter(r => r.settle === 'notSteady').length,
    dryMeter: Math.max(0, Math.min(100, Math.round(dryMeter))),
    cleanRun: records.length === planned && splashLog.length === 0 && voidCrossings === 0
      && records.every(r => r.outcome === 'crossed' && r.dry) ? 1 : 0,
    baseScore,
    crossingLog: records.map(r => ({ ...r })),
    splashLog: splashLog.map(s => ({ ...s })),
  };

  const set = (key: keyof MonsoonSummary, v: number | undefined) => {
    if (v !== undefined) (out as unknown as Record<string, number>)[key] = v;
  };
  set('leadClearPct', med1(pick(records, 'leadClearPct')));
  set('trailClearPct', med1(pick(records, 'trailClearPct')));
  set('leadClearLeftPct', med1(pick(records, 'leadClearPct', 'left')));
  set('leadClearRightPct', med1(pick(records, 'leadClearPct', 'right')));
  set('trailClearLeftPct', med1(pick(records, 'trailClearPct', 'left')));
  set('trailClearRightPct', med1(pick(records, 'trailClearPct', 'right')));
  set('leadLiftPct', med1(pick(records, 'leadLiftPct')));
  set('trailLiftPct', med1(pick(records, 'trailLiftPct')));
  // Time on one leg counts only crossings in which that leg actually stood alone.
  set('oneLegLeftSec', med1(pick(records, 'oneLegLeftSec').filter(v => v > 0)));
  set('oneLegRightSec', med1(pick(records, 'oneLegRightSec').filter(v => v > 0)));
  set('trunkLeanDeg', med1(pick(records, 'trunkLeanDeg')));
  set('trunkLeanLeftDeg', med1(pick(records, 'trunkLeanDeg', 'left')));
  set('trunkLeanRightDeg', med1(pick(records, 'trunkLeanDeg', 'right')));
  set('hipHitchDeg', med1(pick(records, 'hipHitchDeg')));
  set('hipHitchLeftDeg', med1(pick(records, 'hipHitchDeg', 'left')));
  set('hipHitchRightDeg', med1(pick(records, 'hipHitchDeg', 'right')));
  set('settleSec', med1(pick(records, 'settleSec')));
  set('settleLeftSec', med1(pick(records, 'settleSec', 'left')));
  set('settleRightSec', med1(pick(records, 'settleSec', 'right')));
  const settled = crossed.filter(r => r.settleSec !== undefined);
  if (settled.length >= 2) {
    out.firstSettleSec = settled[0].settleSec as number;
    out.lastSettleSec = settled[settled.length - 1].settleSec as number;
  }
  if (withHold) addHold(out, records, counts.footDown);
  return out;
}

/** Level 3's wait on one leg. Crossings the camera lost are left out; a crossing never tried still counts as asked. */
function addHold(out: MonsoonSummary, records: readonly CrossingRecord[], footDowns: number): void {
  const asked = records.filter(r => r.outcome !== 'void' && r.holdLeg !== undefined);
  const on = (leg: Side) => asked.filter(r => r.holdLeg === leg);
  const ok = (rs: readonly CrossingRecord[]) => rs.filter(r => r.holdOk === true).length;
  const sway = (rs: readonly CrossingRecord[]) => med1(rs.flatMap(r => (typeof r.holdSwayPct === 'number' ? [r.holdSwayPct] : [])));
  out.holdsOk = ok(asked);
  out.footDowns = footDowns;
  out.holdsOkLeftLeg = ok(on('left'));
  out.holdsOkRightLeg = ok(on('right'));
  out.holdsLeftLeg = on('left').length;
  out.holdsRightLeg = on('right').length;
  const holdSec = med1(asked.flatMap(r => (typeof r.holdSec === 'number' ? [r.holdSec] : [])));
  if (holdSec !== undefined) out.holdSec = holdSec;
  const all = sway(asked);
  const left = sway(on('left'));
  const right = sway(on('right'));
  if (all !== undefined) out.holdSwayPct = all;
  if (left !== undefined) out.holdSwayLeftPct = left;
  if (right !== undefined) out.holdSwayRightPct = right;
}
