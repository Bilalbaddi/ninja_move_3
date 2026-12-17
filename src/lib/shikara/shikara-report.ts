/**
 * shikara-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Shikara on Dal Lake level. Pure. A value the run did not produce
 * reads "Not measured this run"; a real count of zero reads 0.
 *
 * What the doctor sees, from the source: trunk steadiness through each
 * stroke; left strokes against right; the position held (Levels 2 and 3);
 * rocks by type; the drop from level to level; the first stretch against the
 * third. Level 1 is the baseline the other two levels are read against.
 *
 * Level 2 adds the position held: how much of each stretch both feet stayed
 * off the floor, the feet put down (by foot, and by the side being paddled),
 * and how high the feet were held. A drop from Level 1 to Level 2 shows how
 * much the player leans on the feet for support.
 *
 * Level 3 adds the held sit: how much of each stretch the hips were held low,
 * how low, the stand-ups (and the side being paddled) and the hands rested on
 * the thighs. A drop from Level 2 to Level 3 shows the legs cannot hold the
 * body steady without the seat.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import { STEADY_TIP_DEG } from './shikara-stroke';

export type ShikaraLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Strokes per level (three stretches of six), from the level scripts. */
export const STROKES_PER_LEVEL: Record<ShikaraLevel, number> = { 1: 18, 2: 18, 3: 18 };

/** The support per level, from the source document. */
export const SUPPORT_PER_LEVEL: Record<ShikaraLevel, string> = {
  1: 'Chair, both feet flat on the floor',
  2: 'Chair only, feet lifted',
  3: 'No chair, held sitting position',
};

/** A left-right gap in trunk tip bigger than this is worth naming, degrees. */
const SIDE_GAP_DEG = 5;
/** A left-right gap in reach bigger than this is worth naming, % of shoulder width. */
const REACH_GAP_PCT = 15;
/** Trunk lean under this reads as upright, degrees. */
const UPRIGHT_DEG = 5;

function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function count(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

/** Trunk tip in words. */
export function tipText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  const n = Math.round(v);
  return v <= STEADY_TIP_DEG ? `Steady (${n}°)` : `Tipped ${n}°`;
}

function leanText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < UPRIGHT_DEG ? 'Upright' : `Leaned ${Math.round(v)}°`;
}

function pctText(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}% of shoulder width`;
}

function pairText(a: string, b: string): string {
  return a === NOT_MEASURED && b === NOT_MEASURED ? NOT_MEASURED : `${a === NOT_MEASURED ? '–' : a}, then ${b === NOT_MEASURED ? '–' : b}`;
}

function ofText(made: number | null, planned: number | null): string {
  return made === null || planned === null ? NOT_MEASURED : `${made} of ${planned}`;
}

const NEXT_TIP: Record<ShikaraLevel, string> = {
  1: 'Level 2 is the Open Lake: the same strokes with your feet lifted.',
  2: 'Level 3 is the Floating Market: paddling in a held sitting position.',
  3: 'Steady all the way to the floating market.',
};

export function shikaraTakeaway(level: ShikaraLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const planned = opt(raw, 'strokesPlanned') ?? STROKES_PER_LEVEL[level];
  const made = opt(raw, 'strokesMade') ?? 0;
  const tip = opt(raw, 'tipDeg');
  const tl = opt(raw, 'tipLeftDeg');
  const tr = opt(raw, 'tipRightDeg');
  const missed = opt(raw, 'missedStrokes') ?? 0;
  const tipped = opt(raw, 'tippedStrokes') ?? 0;
  const footDowns = level === 2 ? opt(raw, 'footDowns') ?? 0 : 0;
  const standUps = level === 3 ? opt(raw, 'standUps') ?? 0 : 0;
  const handsRests = level === 3 ? opt(raw, 'handsOnThighs') ?? 0 : 0;

  let tipLine: string;
  if (missed > 0) tipLine = 'Watch for the arrow, then sweep both hands down on that side.';
  else if (footDowns > 0) tipLine = 'Keep both feet off the floor for the whole stretch, and let the seat hold you.';
  else if (handsRests > 0) tipLine = 'Keep the paddle at your chest between strokes, and let your legs hold you, hands off your thighs.';
  else if (standUps > 0) tipLine = 'Hold the sit for the whole stretch, hips back and low. Shorter rests on your feet will come with practice.';
  else if (tl !== null && tr !== null && Math.abs(tl - tr) > SIDE_GAP_DEG) {
    tipLine = `Your trunk tipped more paddling ${tl > tr ? 'left' : 'right'}: sit tall on that side.`;
  } else if (tipped > 0) tipLine = 'Sit tall and let your arms do the work.';
  else if (opt(raw, 'cleanRun') === 1) tipLine = NEXT_TIP[level];
  else tipLine = 'Sweep down past the hip, then back to your chest.';

  return {
    kind: 'reading',
    headline: `${made} of ${planned} strokes`,
    stat: tip === null
      ? null
      : {
        value: `${Math.round(tip)}°`,
        label: 'Trunk tip',
        note: tip <= STEADY_TIP_DEG ? 'Steady trunk' : 'Trunk tipped',
        tone: tip <= STEADY_TIP_DEG && missed === 0 && footDowns === 0 && standUps === 0 && handsRests === 0 ? 'good' : 'watch',
      },
    tip: tipLine,
  };
}

function sharePct(v: number | null, of: string): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}% ${of}`;
}

function bare(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}%`;
}

/** Level 2's rows: the position held, and the feet put down. */
function feetRows(raw: Record<string, unknown>, made: number): MeasuredRow[] {
  const downs = opt(raw, 'footDowns');
  const lf = opt(raw, 'footDownLeftFoot');
  const rf = opt(raw, 'footDownRightFoot');
  const bf = opt(raw, 'footDownBothFeet');
  return [
    { label: 'Feet held off the floor', value: sharePct(opt(raw, 'feetUpPct'), 'of each stretch') },
    {
      label: 'Feet held off the floor · first stretch, then last',
      value: pairText(bare(opt(raw, 'firstStretchFeetUpPct')), bare(opt(raw, 'lastStretchFeetUpPct'))),
    },
    { label: 'Height the feet were held', value: sharePct(opt(raw, 'feetLiftPct'), 'of trunk height') },
    { label: 'Strokes made with both feet up', value: opt(raw, 'strokesFeetUp') === null ? NOT_MEASURED : `${opt(raw, 'strokesFeetUp')} of ${made}` },
    { label: 'Rocks · foot put down', value: downs === null ? NOT_MEASURED : String(downs) },
    {
      label: 'Foot put down · left foot, right foot, both',
      value: lf === null || rf === null || bf === null ? NOT_MEASURED : `${lf}, ${rf}, ${bf}`,
    },
    {
      label: 'Foot put down · paddling left, then right',
      value: opt(raw, 'footDownPaddlingLeft') === null ? NOT_MEASURED : `${opt(raw, 'footDownPaddlingLeft')}, then ${opt(raw, 'footDownPaddlingRight') ?? 0}`,
    },
  ];
}

/** Level 3's rows: the sit held, then the rocks it adds. */
function sitRows(raw: Record<string, unknown>, made: number): MeasuredRow[] {
  const ups = opt(raw, 'standUps');
  const held = opt(raw, 'strokesSitHeld');
  return [
    { label: 'Hips held low', value: sharePct(opt(raw, 'sitPct'), 'of each stretch') },
    {
      label: 'Hips held low · first stretch, then last',
      value: pairText(bare(opt(raw, 'firstStretchSitPct')), bare(opt(raw, 'lastStretchSitPct'))),
    },
    { label: 'Depth of the sit', value: sharePct(opt(raw, 'sitDepthPct'), 'of the way to knee height') },
    { label: 'Strokes made with the sit held', value: held === null ? NOT_MEASURED : `${held} of ${made}` },
    { label: 'Rocks · stood up', value: ups === null ? NOT_MEASURED : String(ups) },
    {
      label: 'Stood up · paddling left, then right',
      value: opt(raw, 'standUpPaddlingLeft') === null ? NOT_MEASURED : `${opt(raw, 'standUpPaddlingLeft')}, then ${opt(raw, 'standUpPaddlingRight') ?? 0}`,
    },
    { label: 'Rocks · hands on the thighs', value: count(raw, 'handsOnThighs') },
  ];
}

export function shikaraMeasuredRows(level: ShikaraLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const planned = opt(raw, 'strokesPlanned') ?? STROKES_PER_LEVEL[level];
  const made = opt(raw, 'strokesMade') ?? 0;
  const reachL = opt(raw, 'reachLeftPct');
  const reachR = opt(raw, 'reachRightPct');
  const reachGap = reachL !== null && reachR !== null && Math.abs(reachL - reachR) > REACH_GAP_PCT;

  const rows: MeasuredRow[] = [
    { label: 'Support', value: SUPPORT_PER_LEVEL[level] },
    { label: 'Strokes made', value: `${made} of ${planned}` },
    {
      label: 'Strokes made · left, then right',
      value: pairText(ofText(opt(raw, 'strokesLeftMade'), opt(raw, 'strokesLeftPlanned')), ofText(opt(raw, 'strokesRightMade'), opt(raw, 'strokesRightPlanned'))),
    },
    { label: 'Trunk tip during strokes', value: tipText(opt(raw, 'tipDeg')) },
    { label: 'Trunk tip · paddling left, then right', value: pairText(tipText(opt(raw, 'tipLeftDeg')), tipText(opt(raw, 'tipRightDeg'))) },
    { label: 'Steady strokes', value: `${opt(raw, 'steadyStrokes') ?? 0} of ${made}` },
    { label: 'Strokes with the trunk tipped', value: count(raw, 'tippedStrokes') },
    { label: 'Trunk lean during strokes', value: leanText(opt(raw, 'leanDeg')) },
    { label: 'Trunk lean · paddling left, then right', value: pairText(leanText(opt(raw, 'leanLeftDeg')), leanText(opt(raw, 'leanRightDeg'))) },
    {
      label: 'Reach of the stroke · left, then right',
      value: pairText(pctText(reachL), pctText(reachR)) + (reachGap ? ' (a clear gap)' : ''),
    },
    { label: 'Rocks · missed strokes', value: count(raw, 'missedStrokes') },
    { label: 'Missed strokes · left, then right', value: `${opt(raw, 'missedLeft') ?? 0}, then ${opt(raw, 'missedRight') ?? 0}` },
    { label: 'Swept to the wrong side first', value: count(raw, 'wrongSideFirst') },
    {
      label: 'First stretch, then last · strokes made',
      value: pairText(opt(raw, 'firstStretchMade') === null ? NOT_MEASURED : String(opt(raw, 'firstStretchMade')),
        opt(raw, 'lastStretchMade') === null ? NOT_MEASURED : String(opt(raw, 'lastStretchMade'))),
    },
    { label: 'First stretch, then last · trunk tip', value: pairText(tipText(opt(raw, 'firstStretchTipDeg')), tipText(opt(raw, 'lastStretchTipDeg'))) },
    { label: 'Flower baskets collected', value: ofText(opt(raw, 'baskets'), opt(raw, 'basketsPlanned')) },
    { label: 'Steady stretches (kingfisher on the bow)', value: ofText(opt(raw, 'kingfishers'), opt(raw, 'stretchesPlanned')) },
  ];
  if (level === 1) return rows;
  // The position held sits right after the support it measures, then the rocks it adds.
  const held = level === 2 ? feetRows(raw, made) : sitRows(raw, made);
  rows.splice(2, 0, ...held.slice(0, 4));
  const at = rows.findIndex(r => r.label === 'Rocks · missed strokes');
  rows.splice(at + 1, 0, ...held.slice(4), { label: 'Rocks · all', value: count(raw, 'rocks') });
  return rows;
}
