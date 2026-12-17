/**
 * stapu-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Stapu level. Pure. Every leg is named by the leg the player was
 * standing on. A value the run did not produce reads "Not measured this run";
 * a real count of zero reads 0.
 */
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';

export type StapuLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** Taps per leg and in total, per level. */
const LEVEL_TAPS: Record<StapuLevel, { perLeg: number; total: number }> = {
  1: { perLeg: 10, total: 20 },
  // Levels 2 and 3 set their own counts when they are built.
  2: { perLeg: 10, total: 20 },
  3: { perLeg: 10, total: 20 },
};

/** A number from rawData, or null when the run did not produce it. */
function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function countText(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : String(v);
}

type SlipKey = 'slipFootDown' | 'slipHop' | 'slipStandMoved' | 'slipHandsOff';

const SLIP_ORDER: readonly SlipKey[] = ['slipFootDown', 'slipHop', 'slipStandMoved', 'slipHandsOff'];

const SLIP_NOTE: Record<SlipKey, string> = {
  slipFootDown: 'Foot put down',
  slipHop: 'A hop',
  slipStandMoved: 'Standing foot moved',
  slipHandsOff: 'Hands left hips',
};

/** The most frequent slip type, ties broken in table order; null with none. */
export function mostFrequentSlip(raw: Record<string, unknown>): SlipKey | null {
  let best: SlipKey | null = null;
  let bestN = 0;
  for (const k of SLIP_ORDER) {
    const v = opt(raw, k) ?? 0;
    if (v > bestN) {
      best = k;
      bestN = v;
    }
  }
  return best;
}

/** Level 1's slip tips, shared by every level: the tip for the most frequent slip, or null. */
function slipTip(raw: Record<string, unknown>): string | null {
  const slips = opt(raw, 'slips') ?? 0;
  if (slips <= 0) return null;
  const top = mostFrequentSlip(raw);
  if (top === 'slipFootDown') return 'Tap lightly. Keep your weight back.';
  if (top === 'slipHop' || top === 'slipStandMoved') return 'Keep your standing foot planted.';
  if (top === 'slipHandsOff') return 'Keep your hands on your hips.';
  return 'Keep your standing foot planted.';
}

/** The gap between two reaches as a whole % of the larger, and the leg that reached less; null when either is missing. */
function reachGap(left: number | null, right: number | null): { pct: number; lower: 'left' | 'right' } | null {
  if (left === null || right === null) return null;
  const larger = Math.max(left, right);
  if (larger <= 0) return null;
  return { pct: Math.round((Math.abs(left - right) / larger) * 100), lower: left < right ? 'left' : 'right' };
}

function level2Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const steps = opt(raw, 'reachSteps') ?? 0;
  const slips = opt(raw, 'slips') ?? 0;
  const left = opt(raw, 'standLeftSideReachPct');
  const right = opt(raw, 'standRightSideReachPct');
  const best = left === null ? right : right === null ? left : Math.max(left, right);
  const gap = reachGap(left, right);

  let tip = slipTip(raw);
  if (tip === null) {
    if ((opt(raw, 'supportTouches') ?? 0) > 0) tip = 'Next time, try it without the chair.';
    else if (gap && gap.pct > 10) tip = `Your ${gap.lower} leg reached less. Start on it next time.`;
    else if (opt(raw, 'cleanRun') === 1) tip = 'Level 3 is the real stapu: you hop.';
    else tip = 'Reach a little further each tap.';
  }

  return {
    kind: 'reading',
    headline: `${steps} boxes cleared`,
    stat: best === null
      ? null
      : { value: `${best}%`, label: 'Farthest reach', note: 'Of leg length, to the side', tone: slips === 0 ? 'good' : 'watch' },
    tip,
  };
}

/** Level 3: legs more than this far apart in time to steady read as different, seconds. */
const SETTLE_GAP_S = 0.3;
/** Level 3: a slower leg past this, seconds, is worth watching. */
const SETTLE_WATCH_S = 1.2;

/** The two legs' times to steady and their gap (one decimal); null fields when not measured. */
function settlePair(raw: Record<string, unknown>): { left: number | null; right: number | null; gap: number | null; slower: 'left' | 'right' | null } {
  const left = opt(raw, 'standLeftSettleSec');
  const right = opt(raw, 'standRightSettleSec');
  if (left === null || right === null) return { left, right, gap: null, slower: null };
  return { left, right, gap: Math.round(Math.abs(left - right) * 10) / 10, slower: left > right ? 'left' : right > left ? 'right' : null };
}

function level3Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const { total } = LEVEL_TAPS[3];
  const clean = opt(raw, 'cleanLandings') ?? 0;
  const slips = opt(raw, 'slips') ?? 0;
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

  let tip: string;
  const top = slips > 0 ? mostFrequentSlip(raw) : null;
  if (top === 'slipFootDown') tip = 'Keep your free foot up.';
  else if (top === 'slipHop') tip = 'One hop in. Then hold still.';
  else if (top === 'slipHandsOff') tip = 'Keep your hands on your hips.';
  else if ((opt(raw, 'unsettledLandings') ?? 0) > 0) tip = 'Land soft. Hold still.';
  else if (clean < total) tip = 'Aim for the middle of the box.';
  else tip = 'That is champion standard.';

  return { kind: 'reading', headline: `${clean} of ${total} clean landings`, stat, tip };
}

export function stapuTakeaway(level: StapuLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  if (level === 2) return level2Takeaway(raw);
  if (level === 3) return level3Takeaway(raw);
  const { total } = LEVEL_TAPS[level];
  const clean = opt(raw, 'cleanTaps') ?? 0;
  const slips = opt(raw, 'slips') ?? 0;
  const top = slips > 0 ? mostFrequentSlip(raw) : null;

  let tip: string;
  const fromSlip = slipTip(raw);
  if (fromSlip !== null) tip = fromSlip;
  else if (clean < total) tip = 'Reach a little further each tap.';
  else tip = level === 1 ? 'Level 2 draws a bigger court.' : 'Reach a little further each tap.';

  return {
    kind: 'reading',
    headline: `${clean} of ${total} clean taps`,
    stat: slips === 0
      ? { value: '0', label: 'Slips', note: 'Steady all through', tone: 'good' }
      : { value: String(slips), label: 'Slips', note: top ? SLIP_NOTE[top] : null, tone: 'watch' },
    tip,
  };
}

/** "Left and right": the gap between the legs' clean taps as a share of the larger. */
export function legGapText(left: number | null, right: number | null): string {
  if (left === null || right === null) return NOT_MEASURED;
  const larger = Math.max(left, right);
  if (larger === 0) return NOT_MEASURED;
  const gap = Math.round((Math.abs(left - right) / larger) * 100);
  if (gap > 10) return `${gap}% fewer on the ${left < right ? 'left' : 'right'} leg`;
  return `Within 10% of each other (${gap}%)`;
}

/** A "(left · right)" control row; `–` for one missing leg. */
function pairText(raw: Record<string, unknown>, leftKey: string, rightKey: string, unit: string): string {
  const l = opt(raw, leftKey);
  const r = opt(raw, rightKey);
  if (l === null && r === null) return NOT_MEASURED;
  const show = (v: number | null) => (v === null ? '–' : `${v}%`);
  return `${show(l)} · ${show(r)} of ${unit}`;
}

function level1Rows(raw: Record<string, unknown>): MeasuredRow[] {
  const { perLeg } = LEVEL_TAPS[1];
  const left = opt(raw, 'standLeftClean');
  const right = opt(raw, 'standRightClean');
  return [
    { label: 'Clean taps · left leg', value: left === null ? NOT_MEASURED : `${left} of ${perLeg}` },
    { label: 'Clean taps · right leg', value: right === null ? NOT_MEASURED : `${right} of ${perLeg}` },
    { label: 'Left and right', value: legGapText(left, right) },
    { label: 'Boxes missed', value: countText(raw, 'missed') },
    { label: 'Foot put down', value: countText(raw, 'slipFootDown') },
    { label: 'Hopped', value: countText(raw, 'slipHop') },
    { label: 'Standing foot moved', value: countText(raw, 'slipStandMoved') },
    { label: 'Hands left hips', value: countText(raw, 'slipHandsOff') },
    { label: 'Reached for support', value: countText(raw, 'supportTouches') },
    { label: 'Knee wobble (left · right)', value: pairText(raw, 'standLeftKneeWobblePct', 'standRightKneeWobblePct', 'leg length') },
    { label: 'Hip drop (left · right)', value: pairText(raw, 'standLeftHipDropPct', 'standRightHipDropPct', 'hip width') },
    { label: 'Trunk lean (left · right)', value: pairText(raw, 'standLeftTrunkLeanPct', 'standRightTrunkLeanPct', 'trunk length') },
  ];
}

function reachText(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : `${v}% of leg length`;
}

/** Level 2's "Left and right": the side gap, or the cross gap when only that is wide. */
export function reachGapText(raw: Record<string, unknown>): string {
  const side = reachGap(opt(raw, 'standLeftSideReachPct'), opt(raw, 'standRightSideReachPct'));
  if (side === null) return NOT_MEASURED;
  if (side.pct > 10) return `${side.pct}% less to the side on the ${side.lower} leg`;
  const cross = reachGap(opt(raw, 'standLeftCrossReachPct'), opt(raw, 'standRightCrossReachPct'));
  if (cross && cross.pct > 10) return `${cross.pct}% less across the front on the ${cross.lower} leg`;
  return `Within ${side.pct}% of each other`;
}

function courtText(raw: Record<string, unknown>): string {
  const capped = opt(raw, 'cappedByFrame');
  if (capped === null) return NOT_MEASURED;
  if (capped !== 1) return 'Full court';
  return opt(raw, 'clearedFrameCap') === 1 ? 'You cleared every box the camera could fit.' : 'Limited by the camera view';
}

function level2Rows(raw: Record<string, unknown>): MeasuredRow[] {
  return [
    { label: 'Side reach · left leg', value: reachText(raw, 'standLeftSideReachPct') },
    { label: 'Side reach · right leg', value: reachText(raw, 'standRightSideReachPct') },
    { label: 'Cross reach · left leg', value: reachText(raw, 'standLeftCrossReachPct') },
    { label: 'Cross reach · right leg', value: reachText(raw, 'standRightCrossReachPct') },
    { label: 'Left and right', value: reachGapText(raw) },
    { label: 'Boxes cleared', value: countText(raw, 'reachSteps') },
    { label: 'Court', value: courtText(raw) },
    { label: 'Foot put down', value: countText(raw, 'slipFootDown') },
    { label: 'Hopped', value: countText(raw, 'slipHop') },
    { label: 'Standing foot moved', value: countText(raw, 'slipStandMoved') },
    { label: 'Hands left hips', value: countText(raw, 'slipHandsOff') },
    { label: 'Reached for support', value: countText(raw, 'supportTouches') },
    { label: 'Knee wobble (left · right)', value: pairText(raw, 'standLeftKneeWobblePct', 'standRightKneeWobblePct', 'leg length') },
    { label: 'Hip drop (left · right)', value: pairText(raw, 'standLeftHipDropPct', 'standRightHipDropPct', 'hip width') },
    { label: 'Trunk lean (left · right)', value: pairText(raw, 'standLeftTrunkLeanPct', 'standRightTrunkLeanPct', 'trunk length') },
  ];
}

function settleText(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : `${v.toFixed(1)} s`;
}

/** Level 3's "Steadying": which leg took longer to become still, when both were measured. */
export function steadyingText(raw: Record<string, unknown>): string {
  const s = settlePair(raw);
  if (s.gap === null) return NOT_MEASURED;
  if (s.gap > SETTLE_GAP_S && s.slower) return `${s.gap.toFixed(1)} s slower on the ${s.slower} leg`;
  return 'Both legs alike';
}

function level3Rows(raw: Record<string, unknown>): MeasuredRow[] {
  const { perLeg } = LEVEL_TAPS[3];
  const left = opt(raw, 'standLeftClean');
  const right = opt(raw, 'standRightClean');
  return [
    { label: 'Clean landings · left leg', value: left === null ? NOT_MEASURED : `${left} of ${perLeg}` },
    { label: 'Clean landings · right leg', value: right === null ? NOT_MEASURED : `${right} of ${perLeg}` },
    { label: 'Left and right', value: legGapText(left, right) },
    { label: 'Time to steady · left leg', value: settleText(raw, 'standLeftSettleSec') },
    { label: 'Time to steady · right leg', value: settleText(raw, 'standRightSettleSec') },
    { label: 'Steadying', value: steadyingText(raw) },
    { label: 'Not steady in time', value: countText(raw, 'unsettledLandings') },
    { label: 'Hops missed', value: countText(raw, 'missed') },
    { label: 'Free foot touched down', value: countText(raw, 'slipFootDown') },
    { label: 'Extra hop', value: countText(raw, 'slipHop') },
    { label: 'Hands left hips', value: countText(raw, 'slipHandsOff') },
    { label: 'Reached for support', value: countText(raw, 'supportTouches') },
    { label: 'Knee wobble (left · right)', value: pairText(raw, 'standLeftKneeWobblePct', 'standRightKneeWobblePct', 'leg length') },
    { label: 'Hip drop (left · right)', value: pairText(raw, 'standLeftHipDropPct', 'standRightHipDropPct', 'hip width') },
    { label: 'Trunk lean (left · right)', value: pairText(raw, 'standLeftTrunkLeanPct', 'standRightTrunkLeanPct', 'trunk length') },
  ];
}

export function stapuMeasuredRows(level: StapuLevel, raw: Record<string, unknown>): MeasuredRow[] {
  switch (level) {
    case 1:
      return level1Rows(raw);
    case 2:
      return level2Rows(raw);
    case 3:
      return level3Rows(raw);
  }
}
