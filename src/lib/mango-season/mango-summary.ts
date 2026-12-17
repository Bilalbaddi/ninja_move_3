/**
 * mango-summary.ts — the raw-data fields every Mango Season level reports,
 * from the round's mango records. Pure.
 *
 * A measure the run did not produce is left out (an optional field absent),
 * never written as zero. A real count of zero is zero.
 */
import { median, round1 } from './mango-geometry';
import type { MangoRecord, MangoStumbleEntry, MangoStumbleType } from './mango-types';

/** A knee that came inside its line by more than this, % of leg length, drifted inward. */
export const KNEE_DRIFT_PCT = 6;

export interface MangoSummary {
  mangoesPlanned: number;
  /** Mangoes the round got to (filed). */
  mangoesFiled: number;
  jumps: number;
  noJumps: number;
  voidJumps: number;
  /** Jumps in which both hands reached the mango. */
  plucked: number;
  /** Jumps in which the hands could be seen at all. */
  pluckMeasured: number;
  goldenLandings: number;
  settledLate: number;
  notSteady: number;
  mangoesInBasket: number;
  mangoesSnatched: number;
  squatsReached: number;
  squatsClean: number;
  stumbles: number;
  stumbleStepOnLanding: number;
  stumbleOneFootFirst: number;
  stumbleThighPush: number;
  stumbleSquatNotFinished: number;
  landingSettleSec?: number;
  firstLandingSettleSec?: number;
  lastLandingSettleSec?: number;
  kneeInLeftPct?: number;
  kneeInRightPct?: number;
  kneeDriftLandings: number;
  jumpHeightPct?: number;
  squatDepthPct?: number;
  firstSquatDepthPct?: number;
  lastSquatDepthPct?: number;
  squatShiftPct?: number;
  cleanRun: 0 | 1;
  baseScore: number;
  mangoLog: MangoRecord[];
  stumbleLog: MangoStumbleEntry[];
}

function med1(values: number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : round1(m);
}

function medInt(values: number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : Math.round(m);
}

export function summarizeMango(
  planned: number, records: readonly MangoRecord[], stumbleLog: readonly MangoStumbleEntry[], voidJumps: number, ceiling: number,
): MangoSummary {
  const landed = records.filter(r => r.jump === 'made');
  const settles = records.filter(r => r.settleSec !== undefined).map(r => r.settleSec as number);
  const counts: Record<MangoStumbleType, number> = { stepOnLanding: 0, oneFootFirst: 0, thighPush: 0, squatNotFinished: 0 };
  for (const s of stumbleLog) counts[s.type]++;

  const kneeL = landed.filter(r => r.kneeInLeftPct !== undefined).map(r => r.kneeInLeftPct as number);
  const kneeR = landed.filter(r => r.kneeInRightPct !== undefined).map(r => r.kneeInRightPct as number);
  const depths = records.filter(r => r.squatDepthPct !== undefined);
  const first = records[0];
  const last = records.length >= 2 ? records[records.length - 1] : undefined;
  const baseScore = Math.min(ceiling, Math.round(records.reduce((a, r) => a + r.points, 0)));

  const out: MangoSummary = {
    mangoesPlanned: planned,
    mangoesFiled: records.length,
    jumps: landed.length,
    noJumps: records.filter(r => r.jump === 'none').length,
    voidJumps,
    plucked: records.filter(r => r.plucked === true).length,
    pluckMeasured: records.filter(r => r.plucked !== null).length,
    goldenLandings: records.filter(r => r.landing === 'steady').length,
    settledLate: records.filter(r => r.landing === 'late').length,
    notSteady: records.filter(r => r.landing === 'notSteady').length,
    mangoesInBasket: records.filter(r => r.inBasket).length,
    mangoesSnatched: records.filter(r => r.snatched).length,
    squatsReached: records.filter(r => r.squat === 'clean' || r.squat === 'thighPush').length,
    squatsClean: records.filter(r => r.squat === 'clean').length,
    stumbles: stumbleLog.length,
    stumbleStepOnLanding: counts.stepOnLanding,
    stumbleOneFootFirst: counts.oneFootFirst,
    stumbleThighPush: counts.thighPush,
    stumbleSquatNotFinished: counts.squatNotFinished,
    kneeDriftLandings: landed.filter(r => (r.kneeInLeftPct ?? 0) > KNEE_DRIFT_PCT || (r.kneeInRightPct ?? 0) > KNEE_DRIFT_PCT).length,
    cleanRun: records.length === planned && stumbleLog.length === 0 && voidJumps === 0
      && records.every(r => r.landing === 'steady' && r.squat === 'clean' && r.inBasket) ? 1 : 0,
    baseScore,
    mangoLog: records.map(r => ({ ...r })),
    stumbleLog: stumbleLog.map(s => ({ ...s })),
  };

  const ls = med1(settles);
  if (ls !== undefined) out.landingSettleSec = ls;
  if (first?.settleSec !== undefined && last?.settleSec !== undefined) {
    out.firstLandingSettleSec = first.settleSec;
    out.lastLandingSettleSec = last.settleSec;
  }
  const kl = med1(kneeL);
  const kr = med1(kneeR);
  if (kl !== undefined) out.kneeInLeftPct = kl;
  if (kr !== undefined) out.kneeInRightPct = kr;
  const jh = med1(landed.filter(r => r.jumpHeightPct !== undefined).map(r => r.jumpHeightPct as number));
  if (jh !== undefined) out.jumpHeightPct = jh;
  const sd = medInt(depths.map(r => r.squatDepthPct as number));
  if (sd !== undefined) out.squatDepthPct = sd;
  if (first?.squatDepthPct !== undefined && last?.squatDepthPct !== undefined) {
    out.firstSquatDepthPct = first.squatDepthPct;
    out.lastSquatDepthPct = last.squatDepthPct;
  }
  const sh = medInt(depths.filter(r => r.squatShiftPct !== undefined).map(r => r.squatShiftPct as number));
  if (sh !== undefined) out.squatShiftPct = sh;
  return out;
}
