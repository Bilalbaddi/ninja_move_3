/**
 * mango-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Mango Season level. Pure. A value the run did not produce reads
 * "Not measured this run"; a real count of zero reads 0.
 *
 * The three levels share one movement, one mango height and one squat depth;
 * only the number of mangoes rises (3, 5, 8). So the rows are the same for
 * every level, and the level only changes the totals and the last tip.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import { KNEE_DRIFT_PCT } from './mango-summary';

export type MangoLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Mangoes per level, from the source document. */
export const MANGOES_PER_LEVEL: Record<MangoLevel, number> = { 1: 3, 2: 5, 3: 8 };

/** A settling time at or under this reads as quick, seconds. */
const QUICK_SETTLE_S = 1.0;
/** ... at or under this as steady; over it, worth watching. */
const STEADY_SETTLE_S = 1.5;
/** A squat at or past this share of the way reads as "hips to knee level", %. */
const FULL_DEPTH_PCT = 95;
/** A hip shift under this share of hip width reads as centred, %. */
const CENTRED_PCT = 10;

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

type StumbleKey = 'stumbleStepOnLanding' | 'stumbleOneFootFirst' | 'stumbleThighPush' | 'stumbleSquatNotFinished';
const STUMBLE_ORDER: readonly StumbleKey[] = ['stumbleStepOnLanding', 'stumbleOneFootFirst', 'stumbleThighPush', 'stumbleSquatNotFinished'];

const STUMBLE_TIP: Record<StumbleKey, string> = {
  stumbleStepOnLanding: 'Land with soft knees, then freeze.',
  stumbleOneFootFirst: 'Take off and land on both feet together.',
  stumbleThighPush: 'Rise from the squat with your hands at your chest.',
  stumbleSquatNotFinished: 'Sit back a little lower, as onto a low stool.',
};

const CLEAN_TIP: Record<MangoLevel, string> = {
  1: 'Level 2 is the heavy bough: five mangoes.',
  2: 'Level 3: clear the tree before the rain.',
  3: 'Every mango gathered before the rain.',
};

/** The most frequent stumble type, ties broken in table order; null with none. */
export function mostFrequentStumble(raw: Record<string, unknown>): StumbleKey | null {
  let best: StumbleKey | null = null;
  let bestN = 0;
  for (const k of STUMBLE_ORDER) {
    const v = opt(raw, k) ?? 0;
    if (v > bestN) {
      best = k;
      bestN = v;
    }
  }
  return best;
}

export function mangoTakeaway(level: MangoLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const planned = opt(raw, 'mangoesPlanned') ?? MANGOES_PER_LEVEL[level];
  const golden = opt(raw, 'goldenLandings') ?? 0;
  const settle = opt(raw, 'landingSettleSec');
  const landingStumbles = (opt(raw, 'stumbleStepOnLanding') ?? 0) + (opt(raw, 'stumbleOneFootFirst') ?? 0);

  let tip: string;
  const top = mostFrequentStumble(raw);
  if (top) tip = STUMBLE_TIP[top];
  else if ((opt(raw, 'kneeDriftLandings') ?? 0) > 0) tip = 'On landing, keep your knees over your toes.';
  else if ((opt(raw, 'settledLate') ?? 0) + (opt(raw, 'notSteady') ?? 0) > 0) tip = 'Freeze the moment your feet touch down.';
  else if (opt(raw, 'cleanRun') === 1) tip = CLEAN_TIP[level];
  else tip = 'Land softly, then hold still for two seconds.';

  return {
    kind: 'reading',
    headline: `${golden} of ${planned} golden landings`,
    stat: settle === null
      ? null
      : {
        value: `${settle.toFixed(1)} s`,
        label: 'Settling time',
        note: settle <= QUICK_SETTLE_S ? 'Quick to go still' : settle <= STEADY_SETTLE_S ? 'Steady landings' : 'Slow to go still',
        tone: settle <= STEADY_SETTLE_S && landingStumbles === 0 ? 'good' : 'watch',
      },
    tip,
  };
}

function kneeText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  if (v <= KNEE_DRIFT_PCT) return 'In line';
  return `Drifted inward, ${Math.round(v)}% of leg length`;
}

function depthText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v >= FULL_DEPTH_PCT ? 'Hips to knee level' : `${Math.round(v)}% of the way to knee level`;
}

function shiftText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  if (Math.abs(v) < CENTRED_PCT) return 'Centred';
  return `Shifted to your ${v > 0 ? 'left' : 'right'}, ${Math.abs(Math.round(v))}% of hip width`;
}

export function mangoMeasuredRows(level: MangoLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const planned = opt(raw, 'mangoesPlanned') ?? MANGOES_PER_LEVEL[level];
  const firstSettle = opt(raw, 'firstLandingSettleSec');
  const lastSettle = opt(raw, 'lastLandingSettleSec');
  const firstDepth = opt(raw, 'firstSquatDepthPct');
  const lastDepth = opt(raw, 'lastSquatDepthPct');
  const pluckMeasured = opt(raw, 'pluckMeasured') ?? 0;
  const jump = opt(raw, 'jumpHeightPct');

  return [
    { label: 'Mangoes in the basket', value: `${opt(raw, 'mangoesInBasket') ?? 0} of ${planned}` },
    { label: 'Golden landings', value: `${opt(raw, 'goldenLandings') ?? 0} of ${planned}` },
    { label: 'Landing settling time', value: secs(opt(raw, 'landingSettleSec')) },
    {
      label: 'Settling · first mango, then last',
      value: firstSettle === null || lastSettle === null ? NOT_MEASURED : `${firstSettle.toFixed(1)} s, then ${lastSettle.toFixed(1)} s`,
    },
    { label: 'Knee line on landing · left', value: kneeText(opt(raw, 'kneeInLeftPct')) },
    { label: 'Knee line on landing · right', value: kneeText(opt(raw, 'kneeInRightPct')) },
    { label: 'Jump height', value: jump === null ? NOT_MEASURED : `${jump.toFixed(1)}% of your height` },
    { label: 'Hands reached the mango', value: pluckMeasured > 0 ? `${opt(raw, 'plucked') ?? 0} of ${pluckMeasured} jumps` : NOT_MEASURED },
    { label: 'Squat depth', value: depthText(opt(raw, 'squatDepthPct')) },
    {
      label: 'Squat depth · first mango, then last',
      value: firstDepth === null || lastDepth === null ? NOT_MEASURED : `${Math.round(firstDepth)}%, then ${Math.round(lastDepth)}%`,
    },
    { label: 'Squat balance', value: shiftText(opt(raw, 'squatShiftPct')) },
    { label: 'Stepped on landing', value: count(raw, 'stumbleStepOnLanding') },
    { label: 'Landed one foot first', value: count(raw, 'stumbleOneFootFirst') },
    { label: 'Pushed on thighs to stand', value: count(raw, 'stumbleThighPush') },
    { label: 'Squat not finished', value: count(raw, 'stumbleSquatNotFinished') },
  ];
}
