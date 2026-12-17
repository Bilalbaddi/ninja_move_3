/**
 * kathak-report.ts — the score-card takeaway and the "What we measured" rows
 * for every Kathak level. Pure.
 *
 * Every number is read with a helper that tells "absent" apart from zero: a
 * value the run did not produce reads "Not measured this run", never 0. No
 * degree sign and no milliseconds anywhere.
 */
import type { ScoreCardTakeaway, TakeawayStat } from '@/lib/isotropy/score-card-takeaway';
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';

export type KathakLevel = 1 | 2 | 3;

export const NOT_MEASURED = 'Not measured this run';

/** A finite number at `key`, or null when the run did not produce one. */
function opt(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** A count that every run records; a missing one reads as zero. */
function count(raw: Record<string, unknown>, key: string): number {
  return opt(raw, key) ?? 0;
}

const secs = (v: number) => `${v.toFixed(1)} s`;

/** Settling time gap beyond which the sides are "uneven", seconds. */
export const SETTLE_GAP_S = 0.5;
/** A slower side settling beyond this is worth watching, seconds. */
export const SETTLE_WATCH_S = 2.0;
/** Turn times differing by more than this, or by more than a quarter of the faster one, name the slower side. */
export const TURN_GAP_S = 1.0;
export const TURN_GAP_SHARE = 0.25;

/** The stumble types in tie-break order, with their raw key and tip. */
const STUMBLE_TIPS: readonly { key: string; tip: string }[] = [
  { key: 'stumbleExtraSteps', tip: 'Feet together, then stay planted.' },
  { key: 'stumbleSideStep', tip: 'Keep your small steps inside the circle.' },
  { key: 'stumbleStoppedMidTurn', tip: 'Keep the small steps going until the tabla stops.' },
  { key: 'stumbleSupport', tip: 'Turn a little slower, with the chair close.' },
];

function settleStat(raw: Record<string, unknown>): TakeawayStat | null {
  const l = opt(raw, 'leftSettleSec');
  const r = opt(raw, 'rightSettleSec');
  if (l === null && r === null) return null;
  if (l !== null && r !== null) {
    const slower = Math.max(l, r);
    const apart = Math.abs(l - r) > SETTLE_GAP_S;
    return {
      value: secs(slower),
      label: 'Settling time',
      note: apart ? `Slower after ${l > r ? 'left' : 'right'} turns` : 'Even both ways',
      tone: apart || slower > SETTLE_WATCH_S ? 'watch' : 'good',
    };
  }
  const one = (l ?? r) as number;
  return { value: secs(one), label: 'Settling time', note: 'One side measured', tone: one > SETTLE_WATCH_S ? 'watch' : 'good' };
}

function level1Tip(raw: Record<string, unknown>): string | null {
  let best: { n: number; tip: string } | null = null;
  for (const s of STUMBLE_TIPS) {
    const n = count(raw, s.key);
    if (n > 0 && (best === null || n > best.n)) best = { n, tip: s.tip };
  }
  if (best) return best.tip;
  if (count(raw, 'settledLate') + count(raw, 'notSteady') > 0) return 'Join your hands, then let the body go quiet.';
  const planned = count(raw, 'turnsPlanned') || 6;
  if (count(raw, 'steadyFinishes') >= planned) return 'Level 2 is the full turn.';
  return null;
}

function level2Tip(raw: Record<string, unknown>): string | null {
  let best: { n: number; tip: string } | null = null;
  for (const s of STUMBLE_TIPS) {
    const n = count(raw, s.key);
    if (n > 0 && (best === null || n > best.n)) best = { n, tip: s.tip };
  }
  if (best) return best.tip;
  if (count(raw, 'settledLate') + count(raw, 'notSteady') > 0) return 'Join your hands, then let the body go quiet.';
  if (count(raw, 'handsNotJoined') > 0) return 'Join your hands at your chest as you stop.';
  const planned = count(raw, 'turnsPlanned') || 6;
  if (count(raw, 'steadyFinishes') >= planned) return 'Level 3 is the full chakkar, both ways.';
  return null;
}

function level3Tip(raw: Record<string, unknown>): string | null {
  let best: { n: number; tip: string } | null = null;
  for (const s of STUMBLE_TIPS) {
    const n = count(raw, s.key);
    if (n > 0 && (best === null || n > best.n)) best = { n, tip: s.tip };
  }
  if (best) return best.tip;
  if (count(raw, 'noChangeTurns') > 0) return 'At the front, change direction and turn back.';
  if (count(raw, 'settledLate') + count(raw, 'notSteady') > 0) return 'Join your hands, then let the body go quiet.';
  if (count(raw, 'handsNotJoined') > 0) return 'Join your hands at your chest as you stop.';
  const planned = count(raw, 'turnsPlanned') || 6;
  if (count(raw, 'steadyFinishes') >= planned) return 'That is stage standard.';
  return null;
}

function level1Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const planned = count(raw, 'turnsPlanned') || 6;
  return {
    kind: 'reading',
    headline: `${count(raw, 'steadyFinishes')} of ${planned} steady finishes`,
    stat: settleStat(raw),
    tip: level1Tip(raw),
  };
}

/** The score card's takeaway for a Kathak level. */
export function kathakTakeaway(level: KathakLevel, raw: Record<string, unknown>): ScoreCardTakeaway {
  switch (level) {
    case 1:
      return level1Takeaway(raw);
    case 2:
      return { ...level1Takeaway(raw), tip: level2Tip(raw) };
    case 3:
      return { ...level1Takeaway(raw), tip: level3Tip(raw) };
    default:
      return level1Takeaway(raw);
  }
}

// ---------------------------------------------------------------------------
// What we measured
// ---------------------------------------------------------------------------

function turnGapRow(raw: Record<string, unknown>): string {
  const l = opt(raw, 'leftTurnSec');
  const r = opt(raw, 'rightTurnSec');
  if (l === null || r === null) return NOT_MEASURED;
  const diff = Math.abs(l - r);
  const faster = Math.min(l, r);
  if (diff > TURN_GAP_S || diff > TURN_GAP_SHARE * faster) {
    return `Turning ${l > r ? 'left' : 'right'} took ${diff.toFixed(1)} s longer`;
  }
  return `Within ${diff.toFixed(1)} s of each other`;
}

function stepsRow(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  if (v === null) return NOT_MEASURED;
  const n = Math.round(v);
  return `${n} ${n === 1 ? 'step' : 'steps'}`;
}

function secRow(raw: Record<string, unknown>, key: string): string {
  const v = opt(raw, key);
  return v === null ? NOT_MEASURED : secs(v);
}

const TURN_SIZE_LABEL: Record<KathakLevel, string> = { 1: 'Half turn', 2: 'Full turn', 3: 'Full turn each way' };

const FIRST_STUMBLE_PLACE: Record<string, string> = {
  start: 'at the start',
  'quarter-1': 'a quarter of the way round',
  'quarter-2': 'at the end',
  'after-stop': 'after the stop',
};

/** A full turn has four quarters: the back to the camera is half way round. */
const FIRST_STUMBLE_PLACE_FULL: Record<string, string> = {
  start: 'at the start',
  'quarter-1': 'a quarter of the way round',
  'quarter-2': 'half way round',
  'quarter-3': 'three quarters of the way round',
  'quarter-4': 'at the end',
  'after-stop': 'after the stop',
};

/** A stage turn has eight quarters: four in the first full turn, then the change, then four on the turn back. */
const FIRST_STUMBLE_PLACE_STAGE: Record<string, string> = {
  start: 'at the start',
  'quarter-1': 'a quarter into the first turn',
  'quarter-2': 'half way through the first turn',
  'quarter-3': 'three quarters into the first turn',
  'quarter-4': 'at the end of the first turn',
  change: 'at the change of direction',
  'quarter-5': 'a quarter into the turn back',
  'quarter-6': 'half way through the turn back',
  'quarter-7': 'three quarters into the turn back',
  'quarter-8': 'at the end of the turn back',
  'after-stop': 'after the stop',
};

function firstStumbleRow(level: KathakLevel, raw: Record<string, unknown>): string {
  const places = level === 1 ? FIRST_STUMBLE_PLACE : level === 2 ? FIRST_STUMBLE_PLACE_FULL : FIRST_STUMBLE_PLACE_STAGE;
  const at = raw.firstStumbleAt;
  if (typeof at !== 'string' || !Object.prototype.hasOwnProperty.call(places, at)) return 'None';
  return `${TURN_SIZE_LABEL[level]}, ${places[at]}`;
}

/** Finishes whose hands were joined, out of those where the hands could be checked. */
function handsRow(raw: Record<string, unknown>): string {
  const joined = count(raw, 'handsJoined');
  const checked = joined + count(raw, 'handsNotJoined');
  return checked === 0 ? NOT_MEASURED : `${joined} of ${checked}`;
}

function level1Rows(raw: Record<string, unknown>): MeasuredRow[] {
  const planned = count(raw, 'turnsPlanned') || 6;
  const back = count(raw, 'returnSupportTouches');
  return [
    { label: 'Turn size', value: TURN_SIZE_LABEL[1] },
    { label: 'Steady finishes', value: `${count(raw, 'steadyFinishes')} of ${planned}` },
    { label: 'Turn time · to the left', value: secRow(raw, 'leftTurnSec') },
    { label: 'Turn time · to the right', value: secRow(raw, 'rightTurnSec') },
    { label: 'Left and right', value: turnGapRow(raw) },
    { label: 'Steps per turn · to the left', value: stepsRow(raw, 'leftSteps') },
    { label: 'Steps per turn · to the right', value: stepsRow(raw, 'rightSteps') },
    { label: 'Settling time · after left turns', value: secRow(raw, 'leftSettleSec') },
    { label: 'Settling time · after right turns', value: secRow(raw, 'rightSettleSec') },
    { label: 'Extra steps after stopping', value: String(count(raw, 'stumbleExtraSteps')) },
    { label: 'Stepped sideways', value: String(count(raw, 'stumbleSideStep')) },
    { label: 'Stopped mid-turn', value: String(count(raw, 'stumbleStoppedMidTurn')) },
    {
      label: 'Touched the support',
      value: `${count(raw, 'stumbleSupport')}${back > 0 ? `, and ${back} on the way back` : ''}`,
    },
    { label: 'First stumble', value: firstStumbleRow(1, raw) },
    { label: 'Paused for dizziness', value: String(count(raw, 'dizzinessPauses')) },
    { label: 'Safety pauses', value: String(count(raw, 'safetyPauses')) },
  ];
}

function level2Rows(raw: Record<string, unknown>): MeasuredRow[] {
  const planned = count(raw, 'turnsPlanned') || 6;
  return [
    { label: 'Turn size', value: TURN_SIZE_LABEL[2] },
    { label: 'Steady finishes', value: `${count(raw, 'steadyFinishes')} of ${planned}` },
    { label: 'Turn time · to the left', value: secRow(raw, 'leftTurnSec') },
    { label: 'Turn time · to the right', value: secRow(raw, 'rightTurnSec') },
    { label: 'Left and right', value: turnGapRow(raw) },
    { label: 'Steps per turn · to the left', value: stepsRow(raw, 'leftSteps') },
    { label: 'Steps per turn · to the right', value: stepsRow(raw, 'rightSteps') },
    { label: 'Settling time · after left turns', value: secRow(raw, 'leftSettleSec') },
    { label: 'Settling time · after right turns', value: secRow(raw, 'rightSettleSec') },
    { label: 'Hands joined at the finish', value: handsRow(raw) },
    { label: 'Extra steps after stopping', value: String(count(raw, 'stumbleExtraSteps')) },
    { label: 'Stepped sideways', value: String(count(raw, 'stumbleSideStep')) },
    { label: 'Stopped mid-turn', value: String(count(raw, 'stumbleStoppedMidTurn')) },
    { label: 'Touched the support', value: String(count(raw, 'stumbleSupport')) },
    { label: 'First stumble', value: firstStumbleRow(2, raw) },
    { label: 'Paused for dizziness', value: String(count(raw, 'dizzinessPauses')) },
    { label: 'Safety pauses', value: String(count(raw, 'safetyPauses')) },
  ];
}

/** Stage turns whose second segment went the other way, out of those that reached the turning point. */
function changedRow(raw: Record<string, unknown>): string {
  const reached = count(raw, 'turningPoints');
  return reached === 0 ? NOT_MEASURED : `${count(raw, 'changedTurns')} of ${reached}`;
}

/**
 * Level 2's rows, read from the segments: each stage turn gives one turn time
 * and one step count to each side, and settling goes by the last segment.
 */
function level3Rows(raw: Record<string, unknown>): MeasuredRow[] {
  const rows = level2Rows(raw).map(r => {
    if (r.label === 'Turn size') return { ...r, value: TURN_SIZE_LABEL[3] };
    if (r.label === 'First stumble') return { ...r, value: firstStumbleRow(3, raw) };
    return r;
  });
  const at = rows.findIndex(r => r.label === 'Left and right');
  rows.splice(at + 1, 0, { label: 'Changed direction', value: changedRow(raw) });
  return rows;
}

/** The "What we measured" rows for a Kathak level. */
export function kathakMeasuredRows(level: KathakLevel, raw: Record<string, unknown>): MeasuredRow[] {
  switch (level) {
    case 1:
      return level1Rows(raw);
    case 2:
      return level2Rows(raw);
    case 3:
      return level3Rows(raw);
    default:
      return level1Rows(raw);
  }
}
