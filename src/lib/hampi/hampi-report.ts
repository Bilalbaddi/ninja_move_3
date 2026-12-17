/**
 * hampi-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Boulders of Hampi level. Pure. Every leg is named by the leg the
 * player LANDED on. A value the run did not produce reads "Not measured this
 * run"; a real count of zero reads 0.
 *
 * The source's report: settling time on each leg (the headline), left
 * against right, the knee on landing (drifting inward is the warning sign),
 * trunk lean on landing, and slides by type with the gap they first came at.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';

export type HampiLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Landings per leg and in total, per level. */
const LEVEL_LANDINGS: Record<HampiLevel, { perLeg: number; total: number }> = {
  1: { perLeg: 5, total: 10 },
  2: { perLeg: 5, total: 10 },
  // Level 3 sets its own counts when it is built.
  3: { perLeg: 5, total: 10 },
};

/** How each level crosses, for the gap row. */
const LEVEL_CROSSING: Record<HampiLevel, string> = {
  1: 'a wide step',
  2: 'a small leap',
  3: 'a long leap',
};

/** Legs further apart than this in time to steady read as different, seconds. */
export const SETTLE_GAP_S = 0.3;
/** A slower leg past this, seconds, is worth watching. */
export const SETTLE_WATCH_S = 1.5;
/** A knee drifting inward past this on landing, % of leg length, is the warning sign worth a note. */
export const KNEE_IN_WATCH_PCT = 8;

/** A number from rawData, or null when the run did not produce it. */
function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function countText(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

type SlideKey = 'slideFootDown' | 'slideHop' | 'slideStumble' | 'slideHandsOff';

const SLIDE_ORDER: readonly SlideKey[] = ['slideFootDown', 'slideHop', 'slideStumble', 'slideHandsOff'];

const SLIDE_NOTE: Record<SlideKey, string> = {
  slideFootDown: 'Free foot touched down',
  slideHop: 'An extra hop',
  slideStumble: 'A stumble off the spot',
  slideHandsOff: 'Hands left hips',
};

/** The most frequent slide type, ties broken in table order; null with none. */
export function mostFrequentSlide(raw: Record<string, unknown>): SlideKey | null {
  let best: SlideKey | null = null;
  let bestN = 0;
  for (const k of SLIDE_ORDER) {
    const v = opt(raw, k) ?? 0;
    if (v > bestN) {
      best = k;
      bestN = v;
    }
  }
  return best;
}

/** The two legs' times to steady and their gap (one decimal); null fields when not measured. */
function settlePair(raw: Record<string, unknown>): { left: number | null; right: number | null; gap: number | null; slower: 'left' | 'right' | null } {
  const left = opt(raw, 'leftSettleSec');
  const right = opt(raw, 'rightSettleSec');
  if (left === null || right === null) return { left, right, gap: null, slower: null };
  return { left, right, gap: Math.round(Math.abs(left - right) * 10) / 10, slower: left > right ? 'left' : right > left ? 'right' : null };
}

export function hampiTakeaway(level: HampiLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  const { total } = LEVEL_LANDINGS[level];
  const still = opt(raw, 'stillLandings') ?? 0;
  const slides = opt(raw, 'slides') ?? 0;
  const s = settlePair(raw);

  let stat: ScoreCardTakeaway['stat'] = null;
  const slowest = s.left === null ? s.right : s.right === null ? s.left : Math.max(s.left, s.right);
  if (slowest !== null) {
    let note: string;
    if (s.gap === null) note = 'One leg measured';
    else if (s.gap > SETTLE_GAP_S && s.slower) note = `Slower on your ${s.slower} leg`;
    else note = 'Both legs alike';
    const apart = s.gap !== null && s.gap > SETTLE_GAP_S;
    stat = { value: `${slowest.toFixed(1)} s`, label: 'Time to steady', note, tone: apart || slowest > SETTLE_WATCH_S ? 'watch' : 'good' };
  }

  const top = slides > 0 ? mostFrequentSlide(raw) : null;
  // No landing went still: the slides are the reading instead.
  if (stat === null && slides > 0) stat = { value: String(slides), label: 'Slides', note: top ? SLIDE_NOTE[top] : null, tone: 'watch' };

  let tip: string;
  const kneeL = opt(raw, 'leftKneeInPct');
  const kneeR = opt(raw, 'rightKneeInPct');
  const kneeWatch = Math.max(kneeL ?? 0, kneeR ?? 0) >= KNEE_IN_WATCH_PCT;
  const stepped = level >= 2 ? opt(raw, 'steppedLandings') ?? 0 : 0;
  if (top === 'slideFootDown') tip = 'Keep the free foot up until the rock turns gold.';
  else if (top === 'slideHop') tip = 'Land once. Then hold still.';
  else if (top === 'slideStumble') tip = 'Plant the landing foot and keep it there.';
  else if (top === 'slideHandsOff') tip = 'Keep your hands on your hips.';
  else if (kneeWatch) tip = 'Land with the knee over your toes, not inward.';
  else if ((opt(raw, 'unsettledLandings') ?? 0) > 0) tip = level >= 2 ? 'Land soft: let the knee give, breathe out, and go quiet.' : 'Land soft, breathe out, and let the body go quiet.';
  else if (stepped > 0) tip = 'Make each crossing a small leap: both feet off the rock.';
  else if (still < total) tip = level >= 2 ? 'Leap right onto the middle of the rock.' : 'Step right onto the middle of the rock.';
  else tip = level === 1 ? 'Level 2 opens the boulder field.' : level === 2 ? 'The temple climb is next: the widest gaps.' : 'That is temple-steps standard.';

  return { kind: 'reading', headline: `${still} of ${total} still landings`, stat, tip };
}

/** "Left and right": the gap between the legs' still landings. */
export function legGapText(left: number | null, right: number | null): string {
  if (left === null || right === null) return NOT_MEASURED;
  const larger = Math.max(left, right);
  if (larger === 0) return NOT_MEASURED;
  const gap = Math.round((Math.abs(left - right) / larger) * 100);
  if (gap > 10) return `${gap}% fewer on the ${left < right ? 'left' : 'right'} leg`;
  return `Within 10% of each other (${gap}%)`;
}

function settleText(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : `${v.toFixed(1)} s`;
}

/** "Steadying": which leg took longer to become still, when both were measured. */
export function steadyingText(raw: Record<string, unknown>): string {
  const s = settlePair(raw);
  if (s.gap === null) return NOT_MEASURED;
  if (s.gap > SETTLE_GAP_S && s.slower) return `${s.gap.toFixed(1)} s slower on the ${s.slower} leg`;
  return 'Both legs alike';
}

/** First half against second half of the round: a rise in time to steady shows tiring. */
export function tiringText(raw: Record<string, unknown>): string {
  const a = opt(raw, 'firstHalfSettleSec');
  const b = opt(raw, 'secondHalfSettleSec');
  if (a === null || b === null) return NOT_MEASURED;
  const d = Math.round((b - a) * 10) / 10;
  if (d > SETTLE_GAP_S) return `${a.toFixed(1)} s, then ${b.toFixed(1)} s: slower to steady later on`;
  return `${a.toFixed(1)} s, then ${b.toFixed(1)} s: steady to the end`;
}

/** A "(left · right)" row; `–` for one missing leg. */
function pairText(raw: Record<string, unknown>, leftKey: string, rightKey: string, unit: (v: number) => string, suffix = ''): string {
  const l = opt(raw, leftKey);
  const r = opt(raw, rightKey);
  if (l === null && r === null) return NOT_MEASURED;
  const show = (v: number | null) => (v === null ? '–' : unit(v));
  return `${show(l)} · ${show(r)}${suffix}`;
}

function firstSlideText(raw: Record<string, unknown>): string {
  const n = opt(raw, 'firstSlideCrossing');
  if (n === null) return (opt(raw, 'crossings') ?? 0) > 0 ? 'No slides' : NOT_MEASURED;
  const gap = opt(raw, 'firstSlideGapPct');
  return gap === null ? `Landing ${n}` : `Landing ${n}, at a gap of ${gap}% of leg length`;
}

/** "4 of 5 · 5 of 5": each leg's leaps over its landings. */
function leapsText(raw: Record<string, unknown>, perLeg: number): string {
  const l = opt(raw, 'leftLeaps');
  const r = opt(raw, 'rightLeaps');
  if (l === null && r === null) return NOT_MEASURED;
  const show = (v: number | null) => (v === null ? '–' : `${v} of ${perLeg}`);
  return `${show(l)} · ${show(r)}`;
}

function rowsFor(level: HampiLevel, raw: Record<string, unknown>): MeasuredRow[] {
  const { perLeg } = LEVEL_LANDINGS[level];
  const left = opt(raw, 'leftStill');
  const right = opt(raw, 'rightStill');
  const gap = opt(raw, 'gapPct');
  const leapRows: MeasuredRow[] = level >= 2
    ? [
      { label: 'Leaps, both feet in the air (left · right)', value: leapsText(raw, perLeg) },
      { label: 'Landed from a step instead', value: countText(raw, 'steppedLandings') },
    ]
    : [];
  return [
    { label: 'Still landings · left leg', value: left === null ? NOT_MEASURED : `${left} of ${perLeg}` },
    { label: 'Still landings · right leg', value: right === null ? NOT_MEASURED : `${right} of ${perLeg}` },
    { label: 'Left and right', value: legGapText(left, right) },
    { label: 'Time to steady · left leg', value: settleText(raw, 'leftSettleSec') },
    { label: 'Time to steady · right leg', value: settleText(raw, 'rightSettleSec') },
    { label: 'Steadying', value: steadyingText(raw) },
    { label: 'First half, then second half', value: tiringText(raw) },
    { label: 'Knee drift inward on landing (left · right)', value: pairText(raw, 'leftKneeInPct', 'rightKneeInPct', v => `${v}%`, ' of leg length') },
    { label: 'Trunk lean on landing (left · right)', value: pairText(raw, 'leftTrunkLeanDeg', 'rightTrunkLeanDeg', v => `${v}°`) },
    ...leapRows,
    { label: 'Not steady in time', value: countText(raw, 'unsettledLandings') },
    { label: 'Landings missed', value: countText(raw, 'missed') },
    { label: 'Free foot touched down', value: countText(raw, 'slideFootDown') },
    { label: 'Extra hop', value: countText(raw, 'slideHop') },
    { label: 'Stumbled off the spot', value: countText(raw, 'slideStumble') },
    { label: 'Hands left hips', value: countText(raw, 'slideHandsOff') },
    { label: 'Reached for support', value: countText(raw, 'supportTouches') },
    { label: 'Gap between the rocks', value: gap === null ? NOT_MEASURED : `${gap}% of leg length · ${LEVEL_CROSSING[level]}` },
    { label: 'First slide', value: firstSlideText(raw) },
  ];
}

/** Level 1's rows; Level 2 adds the leaps (both feet in the air, each leg) and the landings made from a step instead. */
export function hampiMeasuredRows(level: HampiLevel, raw: Record<string, unknown>): MeasuredRow[] {
  return rowsFor(level, raw);
}
