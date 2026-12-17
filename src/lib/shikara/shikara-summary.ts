/**
 * shikara-summary.ts — the raw-data fields every Shikara on Dal Lake level
 * reports, from the round's stroke records. Pure.
 *
 * A measure the run did not produce is left out (an optional field absent),
 * never written as zero. A real count of zero is zero. Trunk readings come
 * from strokes that were made (a missed stroke has no sweep to read).
 *
 * Left and right are the side the player paddled on, their own left and
 * right.
 */
import { median, round1, type Side } from './shikara-geometry';
import type { ShikaraFeetStats, ShikaraSitStats } from './shikara-round';
import type { RockEntry, StretchRecord, StrokeRecord } from './shikara-types';

/**
 * Level 2 adds the feet (every field optional, and absent at Level 1): feet
 * put down by foot and by the side being paddled, strokes made with both feet
 * up, the share of each stretch the feet were held off the floor, and how
 * high the lower foot was held. Level 3 adds the held sit the same way:
 * stand-ups (and the side being paddled), hands rested on the thighs, strokes
 * made with the sit held, the share of each stretch the hips were held low,
 * and how low.
 */
export interface ShikaraSummary extends Partial<ShikaraFeetStats>, Partial<ShikaraSitStats> {
  strokesPlanned: number;
  /** Strokes the round got to (filed). */
  strokesFiled: number;
  strokesMade: number;
  missedStrokes: number;
  /** Every counted balance loss (Level 1: missed strokes; Level 2: and feet put down; Level 3: and stand-ups and hands on the thighs). */
  rocks: number;
  /** Strokes where the hands swept down on the other side first. */
  wrongSideFirst: number;
  strokesLeftPlanned: number;
  strokesLeftMade: number;
  strokesRightPlanned: number;
  strokesRightMade: number;
  missedLeft: number;
  missedRight: number;
  steadyStrokes: number;
  swayedStrokes: number;
  tippedStrokes: number;
  /** Peak trunk tip per stroke (shoulder line against hip line), median, degrees. */
  tipDeg?: number;
  tipLeftDeg?: number;
  tipRightDeg?: number;
  /** Peak trunk lean per stroke, median, degrees. */
  leanDeg?: number;
  leanLeftDeg?: number;
  leanRightDeg?: number;
  /** Strokes whose biggest tip leaned toward the paddling side. */
  tipTowardStroke?: number;
  /** How far the hands swept sideways, median, % of shoulder width from the hip mid-point. */
  reachLeftPct?: number;
  reachRightPct?: number;
  /** First stretch against the last. */
  firstStretchMade?: number;
  lastStretchMade?: number;
  firstStretchTipDeg?: number;
  lastStretchTipDeg?: number;
  stretchesPlanned: number;
  stretchesDone: number;
  baskets: number;
  basketsPlanned: number;
  /** Steady stretches (a kingfisher landed on the bow). */
  kingfishers: number;
  cleanRun: 0 | 1;
  baseScore: number;
  strokeLog: StrokeRecord[];
  rockLog: RockEntry[];
  stretchLog: StretchRecord[];
}

function med1(values: readonly number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : round1(m);
}

function pick(records: readonly StrokeRecord[], key: 'tipDeg' | 'leanDeg' | 'reachPct', side?: Side): number[] {
  const out: number[] = [];
  for (const r of records) {
    if (r.outcome !== 'made') continue;
    if (side && r.side !== side) continue;
    const v = r[key];
    if (typeof v === 'number' && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export function summarizeShikara(
  planned: number, plannedBySide: Record<Side, number>, stretchesPlanned: number, basketsPlanned: number,
  records: readonly StrokeRecord[], rockLog: readonly RockEntry[], stretchLog: readonly StretchRecord[], ceiling: number,
  feet?: ShikaraFeetStats,
  sit?: ShikaraSitStats,
): ShikaraSummary {
  const made = records.filter(r => r.outcome === 'made');
  const missed = records.filter(r => r.outcome === 'missed');
  const by = (rs: readonly StrokeRecord[], s: Side) => rs.filter(r => r.side === s).length;
  const baseScore = Math.min(ceiling, Math.round(records.reduce((a, r) => a + r.points, 0)));

  const out: ShikaraSummary = {
    strokesPlanned: planned,
    strokesFiled: records.length,
    strokesMade: made.length,
    missedStrokes: missed.length,
    rocks: rockLog.length,
    wrongSideFirst: records.filter(r => r.wrongSide).length,
    strokesLeftPlanned: plannedBySide.left,
    strokesLeftMade: by(made, 'left'),
    strokesRightPlanned: plannedBySide.right,
    strokesRightMade: by(made, 'right'),
    missedLeft: by(missed, 'left'),
    missedRight: by(missed, 'right'),
    steadyStrokes: made.filter(r => r.steadiness === 'steady').length,
    swayedStrokes: made.filter(r => r.steadiness === 'sway').length,
    tippedStrokes: made.filter(r => r.steadiness === 'tip').length,
    stretchesPlanned,
    stretchesDone: stretchLog.length,
    baskets: made.filter(r => r.kind === 'basket').length,
    basketsPlanned,
    kingfishers: stretchLog.filter(s => s.kingfisher).length,
    cleanRun: records.length === planned && rockLog.length === 0 && made.length === planned ? 1 : 0,
    baseScore,
    strokeLog: records.map(r => ({ ...r })),
    rockLog: rockLog.map(r => ({ ...r })),
    stretchLog: stretchLog.map(s => ({ ...s })),
  };

  const set = (key: keyof ShikaraSummary, v: number | undefined) => {
    if (v !== undefined) (out as unknown as Record<string, number>)[key] = v;
  };
  set('tipDeg', med1(pick(records, 'tipDeg')));
  set('tipLeftDeg', med1(pick(records, 'tipDeg', 'left')));
  set('tipRightDeg', med1(pick(records, 'tipDeg', 'right')));
  set('leanDeg', med1(pick(records, 'leanDeg')));
  set('leanLeftDeg', med1(pick(records, 'leanDeg', 'left')));
  set('leanRightDeg', med1(pick(records, 'leanDeg', 'right')));
  set('reachLeftPct', med1(pick(records, 'reachPct', 'left')));
  set('reachRightPct', med1(pick(records, 'reachPct', 'right')));
  const tipped = made.filter(r => typeof r.tipToStroke === 'boolean');
  if (tipped.length > 0) out.tipTowardStroke = tipped.filter(r => r.tipToStroke).length;
  if (stretchLog.length >= 2) {
    const first = stretchLog[0];
    const last = stretchLog[stretchLog.length - 1];
    out.firstStretchMade = first.made;
    out.lastStretchMade = last.made;
    if (first.tipDeg !== undefined) out.firstStretchTipDeg = first.tipDeg;
    if (last.tipDeg !== undefined) out.lastStretchTipDeg = last.tipDeg;
  }
  if (feet) Object.assign(out, feet);
  if (sit) Object.assign(out, sit);
  return out;
}
