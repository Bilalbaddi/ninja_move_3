/**
 * monsoon-march-report.ts — the score-card takeaway and the "What we
 * measured" rows for the march on the spot (Level 1, First Showers; Level 2,
 * Flooded Lane; Level 3, High Tide: the same rows, only the water line
 * differs, and Level 3 adds its holds through the waves). Pure. A value the
 * run did not produce reads "Not measured this run"; a real count of zero
 * reads 0.
 *
 * From the source document, what the doctor sees: the step count in two
 * minutes; the knee lift of each leg and how many steps cleared the water
 * line on each side; the step rhythm; the borrowed movement (trunk lean, hip
 * hitch); the drift from the spot; the first 30 seconds against the last 30;
 * left against right throughout. Level 3: "time on one leg for each side,
 * and settling time when the foot comes down".
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import { NOT_MEASURED } from './monsoon-report';
import { MARCH_SCRIPTS, type MonsoonMarchScript } from './monsoon-march-round';

export type MarchLevel = MonsoonMarchScript['level'];

/** The water line per level, from the source document. */
export const MARCH_LINE_TEXT: Readonly<Record<MarchLevel, string>> = {
  1: MARCH_SCRIPTS[1].lineName,
  2: MARCH_SCRIPTS[2].lineName,
  3: MARCH_SCRIPTS[3].lineName,
};

/** What a clean run opens next (Level 3 is the last). */
const NEXT_LEVEL_TIP: Readonly<Record<MarchLevel, string>> = {
  1: 'Level 2 is the Flooded Lane.',
  2: 'Level 3 is the High Tide.',
  3: 'Home dry through the high tide. Keep it up next time.',
};

/** Stretches of the march (two minutes, a street light every ten seconds). */
const STRETCHES = 12;
/** A rhythm whose gaps vary less than this (their spread against their mean, %) reads as even. */
const EVEN_RHYTHM_PCT = 20;
/** Trunk lean under this reads as upright, degrees. */
const UPRIGHT_DEG = 5;
/** Hip hitch under this reads as none, degrees (a camera's own jitter alone can read up to four). */
const NO_HITCH_DEG = 5;
/** Drift under this reads as staying on the spot, % of leg length. */
const ON_SPOT_PCT = 15;
/** A drop in knee lift from the first 30 seconds to the last bigger than this is worth naming, points of %. */
const TIRING_KNEE_PCT = 8;
/** ... and a drop in steps bigger than this share. */
const TIRING_STEPS_SHARE = 0.2;
/** A left-right gap in knee lift bigger than this is worth naming, points of %. */
const SIDE_GAP_PCT = 8;

function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function count(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

function pct(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}%`;
}

function pairText(a: string, b: string): string {
  return a === NOT_MEASURED && b === NOT_MEASURED ? NOT_MEASURED : `${a === NOT_MEASURED ? '–' : a}, then ${b === NOT_MEASURED ? '–' : b}`;
}

function ofText(n: number | null, of: number | null): string {
  return n === null || of === null ? NOT_MEASURED : `${n} of ${of}`;
}

/** Knee lift in words: % of the way from kneecap to hip. */
export function kneeLiftText(v: number | null): string {
  return v === null ? NOT_MEASURED : `${Math.round(v)}% of the way to the hip`;
}

function rhythmText(cv: number | null): string {
  if (cv === null) return NOT_MEASURED;
  return cv < EVEN_RHYTHM_PCT ? `Even (varies ${Math.round(cv)}%)` : `Uneven (varies ${Math.round(cv)}%)`;
}

function leanText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < UPRIGHT_DEG ? 'Upright' : `Leaned ${Math.round(v)}°`;
}

function hitchText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < NO_HITCH_DEG ? 'None' : `Hip hitched ${Math.round(v)}°`;
}

/** Seconds, one decimal. */
function secText(v: number | null, of?: number | null): string {
  if (v === null) return NOT_MEASURED;
  return of ? `${v.toFixed(1)} s of ${of} s` : `${v.toFixed(1)} s`;
}

/** Level 3's rows: the holds through the waves, per standing leg. */
function waveRows(raw: Record<string, unknown>): MeasuredRow[] {
  const asked = opt(raw, 'holdAskedSec') ?? (MARCH_SCRIPTS[3].holdMs ?? 3000) / 1000;
  return [
    { label: 'Waves held through, knee up', value: ofText(opt(raw, 'holdsOk'), opt(raw, 'wavesPlanned')) },
    {
      label: 'Held through · standing on the left leg, then the right',
      value: pairText(ofText(opt(raw, 'holdsOkStandLeft'), opt(raw, 'wavesStandLeft')), ofText(opt(raw, 'holdsOkStandRight'), opt(raw, 'wavesStandRight'))),
    },
    {
      label: 'Time on one leg · standing on the left, then the right',
      value: pairText(secText(opt(raw, 'holdSecStandLeft'), asked), secText(opt(raw, 'holdSecStandRight'), asked)),
    },
    {
      label: 'Settling after the hold · standing on the left, then the right',
      value: pairText(secText(opt(raw, 'settleSecStandLeft')), secText(opt(raw, 'settleSecStandRight'))),
    },
    { label: 'Foot down before the wave passed', value: count(raw, 'footDowns') },
  ];
}

function driftText(v: number | null): string {
  if (v === null) return NOT_MEASURED;
  return v < ON_SPOT_PCT ? `Stayed on the spot (${Math.round(v)}% of leg length)` : `Wandered ${Math.round(v)}% of leg length`;
}

type SplashKey = 'lowKnee' | 'footDowns' | 'offSpot' | 'stumbles';
const SPLASH_ORDER: readonly SplashKey[] = ['lowKnee', 'footDowns', 'offSpot', 'stumbles'];
const SPLASH_TIP: Record<SplashKey, string> = {
  lowKnee: 'Lift each knee a little higher, over the water line.',
  footDowns: 'When a wave comes, keep your knee up until it has passed.',
  offSpot: 'Keep your feet on the spot as you march.',
  stumbles: 'Slow down a little, and keep steady on the spot.',
};

/** The most frequent splash, ties broken in table order; null with none. */
function topSplash(raw: Record<string, unknown>): SplashKey | null {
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

export function marchTakeaway(level: MarchLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const steps = opt(raw, 'steps') ?? 0;
  const cleared = opt(raw, 'stepsCleared') ?? 0;
  const knee = opt(raw, 'kneeLiftPct');
  const line = opt(raw, 'linePct') ?? Math.round(MARCH_SCRIPTS[level].lineFrac * 100);
  const kl = opt(raw, 'kneeLiftLeftPct');
  const kr = opt(raw, 'kneeLiftRightPct');
  const f30 = opt(raw, 'first30KneePct');
  const l30 = opt(raw, 'last30KneePct');
  const fs = opt(raw, 'first30Steps');
  const ls = opt(raw, 'last30Steps');
  const cv = opt(raw, 'rhythmCvPct');

  let tip: string;
  const top = topSplash(raw);
  if (top) tip = SPLASH_TIP[top];
  else if (kl !== null && kr !== null && Math.abs(kl - kr) > SIDE_GAP_PCT) tip = `Lift your ${kl < kr ? 'left' : 'right'} knee as high as the other.`;
  else if ((f30 !== null && l30 !== null && f30 - l30 > TIRING_KNEE_PCT) || (fs !== null && ls !== null && fs > 0 && (fs - ls) / fs > TIRING_STEPS_SHARE)) {
    tip = 'Pace yourself, so the last half minute looks like the first.';
  } else if (cv !== null && cv >= EVEN_RHYTHM_PCT) tip = 'Keep a steady, even beat as you march.';
  else if (opt(raw, 'cleanRun') === 1) tip = NEXT_LEVEL_TIP[level];
  else tip = 'March at your own pace, each knee above the water line.';

  return {
    kind: 'reading',
    headline: `${cleared} of ${steps} steps over the water line`,
    stat: knee === null
      ? null
      : {
        value: `${Math.round(knee)}%`,
        label: 'Knee lift',
        note: knee >= line ? 'Above the water line' : 'Under the water line',
        tone: knee >= line && (opt(raw, 'splashes') ?? 0) === 0 ? 'good' : 'watch',
      },
    tip,
  };
}

export function marchMeasuredRows(level: MarchLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const marchSec = opt(raw, 'marchSec');
  return [
    { label: 'Water line', value: MARCH_LINE_TEXT[level] },
    { label: 'Time marching', value: marchSec === null ? NOT_MEASURED : `${Math.round(marchSec)} s of ${opt(raw, 'marchTargetSec') ?? 120} s` },
    { label: 'Steps in two minutes', value: count(raw, 'steps') },
    { label: 'Steps a minute', value: count(raw, 'cadenceSpm') },
    { label: 'Steps over the water line', value: ofText(opt(raw, 'stepsCleared'), opt(raw, 'steps')) },
    {
      label: 'Over the line · left knee, then right',
      value: pairText(ofText(opt(raw, 'clearedLeft'), opt(raw, 'stepsLeft')), ofText(opt(raw, 'clearedRight'), opt(raw, 'stepsRight'))),
    },
    { label: 'Knee lift, typical', value: kneeLiftText(opt(raw, 'kneeLiftPct')) },
    { label: 'Knee lift · left, then right', value: pairText(pct(opt(raw, 'kneeLiftLeftPct')), pct(opt(raw, 'kneeLiftRightPct'))) },
    { label: 'Step rhythm', value: rhythmText(opt(raw, 'rhythmCvPct')) },
    {
      label: 'Time between steps, typical',
      value: opt(raw, 'stepIntervalSec') === null ? NOT_MEASURED : `${(opt(raw, 'stepIntervalSec') as number).toFixed(1)} s`,
    },
    { label: 'Steps · first 30 s, then last 30 s', value: pairText(count(raw, 'first30Steps'), count(raw, 'last30Steps')) },
    { label: 'Knee lift · first 30 s, then last 30 s', value: pairText(pct(opt(raw, 'first30KneePct')), pct(opt(raw, 'last30KneePct'))) },
    { label: 'Rhythm · first 30 s, then last 30 s', value: pairText(rhythmText(opt(raw, 'first30RhythmCvPct')), rhythmText(opt(raw, 'last30RhythmCvPct'))) },
    { label: 'Trunk lean while lifting', value: leanText(opt(raw, 'trunkLeanDeg')) },
    { label: 'Trunk lean · left knee, then right', value: pairText(leanText(opt(raw, 'trunkLeanLeftDeg')), leanText(opt(raw, 'trunkLeanRightDeg'))) },
    { label: 'Hip hitch while lifting', value: hitchText(opt(raw, 'hipHitchDeg')) },
    { label: 'Hip hitch · left knee, then right', value: pairText(hitchText(opt(raw, 'hipHitchLeftDeg')), hitchText(opt(raw, 'hipHitchRightDeg'))) },
    { label: 'Drift from the spot, largest', value: driftText(opt(raw, 'driftMaxPct')) },
    ...(level === 3 ? waveRows(raw) : []),
    { label: 'Dry stretches', value: `${opt(raw, 'dryStretches') ?? 0} of ${opt(raw, 'stretchesPlanned') ?? STRETCHES}` },
    { label: 'Knee under the water line', value: count(raw, 'lowKnee') },
    { label: 'Knee under the line · left, then right', value: pairText(count(raw, 'lowKneeLeft'), count(raw, 'lowKneeRight')) },
    { label: 'Wandered off the spot', value: count(raw, 'offSpot') },
    { label: 'Stumbles', value: count(raw, 'stumbles') },
  ];
}
