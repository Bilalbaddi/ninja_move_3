/**
 * monsoon-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Monsoon Lane level. Pure. A value the run did not produce reads
 * "Not measured this run"; a real count of zero reads 0.
 *
 * Left and right are shown side by side, the source's rule: a crossing to the
 * player's left is led by the left foot and stands first on the right leg.
 * Level 3 adds the wait on one leg while the wave passes, leg by leg.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';

export type MonsoonLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Crossings per level (six to each side), from the source document. */
export const CROSSINGS_PER_LEVEL: Record<MonsoonLevel, number> = { 1: 12, 2: 12, 3: 12 };

/** The bar per level, from the source document. */
export const BAR_PER_LEVEL: Record<MonsoonLevel, string> = { 1: 'Ankle-high', 2: 'Knee-high', 3: 'Knee-high, with a 3-second hold' };

/** A settling time at or under this reads as quick, seconds. */
const QUICK_SETTLE_S = 1.0;
/** ... at or under this as steady; over it, worth watching. */
const STEADY_SETTLE_S = 1.5;
/** Trunk lean under this reads as upright, degrees. */
const UPRIGHT_DEG = 5;
/** Hip hitch under this reads as none, degrees (a camera's own jitter alone can read up to four). */
const NO_HITCH_DEG = 5;
/** A left-right gap in settling bigger than this is worth naming, seconds. */
const SIDE_GAP_S = 0.5;
/** Hip sway on one leg under this reads as steady, % of leg length. */
const STEADY_SWAY_PCT = 6;

/** A number from rawData, or null when the run did not produce it. */
function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function count(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

function secs(v: number | null): string {
  return v === null ? NOT_MEASURED : `${v.toFixed(1)} s`;
}

/** Clearance over the bar, in words. */
export function clearanceText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  const n = Math.round(Math.abs(v));
  if (v >= 0) return n === 0 ? 'Just cleared the bar' : `Cleared the bar by ${n}% of leg length`;
  return `${n}% of leg length under the bar`;
}

function shortClear(v: number | null): string {
  if (v === null) return '–';
  const n = Math.round(v);
  return `${n >= 0 ? '+' : '−'}${Math.abs(n)}%`;
}

function leanText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < UPRIGHT_DEG ? 'Upright' : `Leaned ${Math.round(v)}°`;
}

function hitchText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < NO_HITCH_DEG ? 'None' : `Hip hitched ${Math.round(v)}°`;
}

function swayText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < STEADY_SWAY_PCT ? `Steady (${Math.round(v)}% of leg length)` : `Swayed ${Math.round(v)}% of leg length`;
}

function pairText(a: string, b: string): string {
  return a === NOT_MEASURED && b === NOT_MEASURED ? NOT_MEASURED : `${a === NOT_MEASURED ? '–' : a}, then ${b === NOT_MEASURED ? '–' : b}`;
}

type SplashKey = 'clipLead' | 'clipTrail' | 'puddleSteps' | 'stumbles' | 'footDowns';
const SPLASH_ORDER: readonly SplashKey[] = ['clipLead', 'clipTrail', 'puddleSteps', 'stumbles', 'footDowns'];

const SPLASH_TIP: Record<SplashKey, string> = {
  clipLead: 'Lift your leading knee higher over the bar.',
  clipTrail: 'Lift the second foot over too, not just the first.',
  puddleSteps: 'Step all the way past the puddle.',
  stumbles: 'Land, then keep both feet still.',
  footDowns: 'Keep your foot up until the wave has passed.',
};

const CLEAN_TIP: Record<MonsoonLevel, string> = {
  1: 'Level 2 is the Flooded Lane: a knee-high bar.',
  2: 'Level 3: wait on one leg while the wave passes.',
  3: 'Home dry through the high tide.',
};

/** The most frequent splash type, ties broken in table order; null with none. */
export function mostFrequentSplash(raw: Record<string, unknown>): SplashKey | null {
  let best: SplashKey | null = null;
  let bestN = 0;
  for (const k of SPLASH_ORDER) {
    const v = opt(raw, k) ?? 0;
    if (v > bestN) {
      best = k;
      bestN = v;
    }
  }
  return best;
}

export function monsoonTakeaway(level: MonsoonLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const planned = opt(raw, 'crossingsPlanned') ?? CROSSINGS_PER_LEVEL[level];
  const dry = opt(raw, 'dryCrossings') ?? 0;
  const settle = opt(raw, 'settleSec');
  const clips = (opt(raw, 'clipLead') ?? 0) + (opt(raw, 'clipTrail') ?? 0);
  const sl = opt(raw, 'settleLeftSec');
  const sr = opt(raw, 'settleRightSec');

  let tip: string;
  const top = mostFrequentSplash(raw);
  if (top) tip = SPLASH_TIP[top];
  else if (sl !== null && sr !== null && Math.abs(sl - sr) > SIDE_GAP_S) {
    tip = `Take the ${sl > sr ? 'left' : 'right'}-going steps a little slower.`;
  } else if ((opt(raw, 'settledLate') ?? 0) + (opt(raw, 'notSteady') ?? 0) > 0) tip = 'Freeze the moment both feet land.';
  else if (opt(raw, 'cleanRun') === 1) tip = CLEAN_TIP[level];
  else tip = 'Lift high over the bar, then stand still.';

  return {
    kind: 'reading',
    headline: `${dry} of ${planned} dry crossings`,
    stat: settle === null
      ? null
      : {
        value: `${settle.toFixed(1)} s`,
        label: 'Settling time',
        note: settle <= QUICK_SETTLE_S ? 'Quick to go still' : settle <= STEADY_SETTLE_S ? 'Steady landings' : 'Slow to go still',
        tone: settle <= STEADY_SETTLE_S && clips === 0 ? 'good' : 'watch',
      },
    tip,
  };
}

export function monsoonMeasuredRows(level: MonsoonLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const planned = opt(raw, 'crossingsPlanned') ?? CROSSINGS_PER_LEVEL[level];
  const crossed = opt(raw, 'crossed') ?? 0;
  const ll = opt(raw, 'leadClearLeftPct');
  const lr = opt(raw, 'leadClearRightPct');
  const tl = opt(raw, 'trailClearLeftPct');
  const tr = opt(raw, 'trailClearRightPct');
  const sideClear = (lead: number | null, trail: number | null) =>
    (lead === null && trail === null ? NOT_MEASURED : `Leading ${shortClear(lead)}, following ${shortClear(trail)} of leg length`);

  return [
    { label: 'Bar height', value: BAR_PER_LEVEL[level] },
    { label: 'Dry crossings', value: `${opt(raw, 'dryCrossings') ?? 0} of ${planned}` },
    { label: 'Crossings made', value: `${crossed} of ${planned}` },
    ...(level === 3 ? holdRows(raw, planned) : []),
    { label: 'Foot clearance · leading foot', value: clearanceText(opt(raw, 'leadClearPct')) },
    { label: 'Foot clearance · following foot', value: clearanceText(opt(raw, 'trailClearPct')) },
    { label: 'Clearance · stepping to your left', value: sideClear(ll, tl) },
    { label: 'Clearance · stepping to your right', value: sideClear(lr, tr) },
    { label: 'Time on one leg · left leg', value: secs(opt(raw, 'oneLegLeftSec')) },
    { label: 'Time on one leg · right leg', value: secs(opt(raw, 'oneLegRightSec')) },
    { label: 'Trunk lean while stepping', value: leanText(opt(raw, 'trunkLeanDeg')) },
    {
      label: 'Trunk lean · to your left, then right',
      value: pairText(leanText(opt(raw, 'trunkLeanLeftDeg')), leanText(opt(raw, 'trunkLeanRightDeg'))),
    },
    { label: 'Hip hitch while stepping', value: hitchText(opt(raw, 'hipHitchDeg')) },
    {
      label: 'Hip hitch · to your left, then right',
      value: pairText(hitchText(opt(raw, 'hipHitchLeftDeg')), hitchText(opt(raw, 'hipHitchRightDeg'))),
    },
    { label: 'Settling time after landing', value: secs(opt(raw, 'settleSec')) },
    { label: 'Settling · to your left, then right', value: pairText(secs(opt(raw, 'settleLeftSec')), secs(opt(raw, 'settleRightSec'))) },
    { label: 'Settling · first crossing, then last', value: pairText(secs(opt(raw, 'firstSettleSec')), secs(opt(raw, 'lastSettleSec'))) },
    { label: 'Steady landings', value: `${opt(raw, 'steadyLandings') ?? 0} of ${crossed}` },
    { label: 'Clipped bars · leading foot', value: count(raw, 'clipLead') },
    { label: 'Clipped bars · following foot', value: count(raw, 'clipTrail') },
    { label: 'Clipped bars · to your left, then right', value: `${opt(raw, 'clippedLeft') ?? 0}, then ${opt(raw, 'clippedRight') ?? 0}` },
    { label: 'Stepped into the puddle', value: count(raw, 'puddleSteps') },
    { label: 'Stumbled on landing', value: count(raw, 'stumbles') },
  ];
}

/** Level 3: the wait on one leg while the wave passes, leg by leg. */
function holdRows(raw: Record<string, unknown>, planned: number): MeasuredRow[] {
  const leg = (okKey: string, askedKey: string) => {
    const ok = opt(raw, okKey);
    const asked = opt(raw, askedKey);
    return ok === null || asked === null ? NOT_MEASURED : `${ok} of ${asked}`;
  };
  return [
    { label: 'Held one leg until the wave passed', value: `${opt(raw, 'holdsOk') ?? 0} of ${planned}` },
    { label: 'Held until the wave passed · standing on your left leg', value: leg('holdsOkLeftLeg', 'holdsLeftLeg') },
    { label: 'Held until the wave passed · standing on your right leg', value: leg('holdsOkRightLeg', 'holdsRightLeg') },
    { label: 'Longest hold on one leg, typical', value: secs(opt(raw, 'holdSec')) },
    { label: 'Sway while holding · left leg, then right', value: pairText(swayText(opt(raw, 'holdSwayLeftPct')), swayText(opt(raw, 'holdSwayRightPct'))) },
    { label: 'Foot down before the wave passed', value: count(raw, 'footDowns') },
  ];
}
