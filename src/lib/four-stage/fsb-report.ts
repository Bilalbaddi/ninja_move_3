/**
 * fsb-report.ts — the report rows and the score-card takeaway for the
 * Four-Stage Balance levels. Pure.
 *
 * What the player is shown (Build Spec A9): the result in plain units with its
 * bands; "Not measured this run" wherever nothing was measured, never 0; the
 * performance described, never a condition. Level 1's labelled example: "You
 * held both stages for 10 s. Next, try the heel-to-toe stage in Level 2."
 */
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import {
  HOLD_BAND_TEXT_L3, L3_HOLD_SEC, SECONDS_BAND_TEXT_L1, SECONDS_BAND_TEXT_L2, SWAY_BAND_TEXT, SYMMETRY_BAND_TEXT, type Band,
} from './fsb-scoring';

export const NOT_MEASURED = 'Not measured this run';

function num(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function str(raw: Record<string, unknown>, key: string): string | null {
  const v = raw[key];
  return typeof v === 'string' ? v : null;
}

const END_TEXT: Record<string, string> = {
  foot: 'a foot moved',
  down: 'the raised foot came down',
  support: 'a hand went to the wall',
  arms: 'your arms uncrossed',
  lost: 'the camera lost sight of you',
};

/** One stance's row value: "10.0 s · held", "6.2 s · a foot moved", "Not placed", or not reached. */
function stanceValue(sec: number | null, end: string | null, notReached: string): string {
  if (sec === null || end === null) return notReached;
  if (end === 'held') return `${sec.toFixed(1)} s · held the full 10 s`;
  if (end === 'notSet') return 'Feet not placed in time';
  return `${sec.toFixed(1)} s · ${END_TEXT[end] ?? 'ended'}`;
}

/** The "What we measured" rows for Level 1, Lesson on the Sand. */
export function fsbL1MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const side = num(raw, 'sideBySideSec');
  const half = num(raw, 'halfForwardSec');
  const total = num(raw, 'totalHeldSec');
  const xb = num(raw, 'secondsBand');
  const yb = num(raw, 'swayBand');
  const sway = num(raw, 'swayPer10s');
  const exc = num(raw, 'swayExcursions');
  const reached = num(raw, 'stageReached') ?? 0;
  const resets = (num(raw, 'settleResets') ?? 0) + (num(raw, 'lostResets') ?? 0);
  const factor = num(raw, 'ageFactor');
  const cohort = str(raw, 'cohort');
  const rows: MeasuredRow[] = [
    { label: 'Stance 1 · feet side by side', value: stanceValue(side, str(raw, 'sideBySideEnd'), NOT_MEASURED) },
    {
      label: 'Stance 2 · one foot half forward',
      value: stanceValue(half, str(raw, 'halfForwardEnd'), side === null ? NOT_MEASURED : 'Not tried: stance 1 was not held 10 s'),
    },
    {
      label: 'Seconds held across both stances',
      value: total === null || xb === null ? NOT_MEASURED : `${total.toFixed(1)} of 20 s · ${SECONDS_BAND_TEXT_L1[xb as Band]}`,
    },
    {
      label: 'Sway excursions (hips leaving a small circle)',
      value: sway === null || yb === null ? NOT_MEASURED : `${exc ?? 0} · ${sway.toFixed(1)} per 10 s (${SWAY_BAND_TEXT[yb as Band]})`,
    },
    {
      label: 'Stage reached',
      value: reached >= 2 ? 'Stage 2 · half forward, held 10 s' : reached === 1 ? 'Stage 1 · side by side, held 10 s' : side === null ? NOT_MEASURED : 'No stance held the full 10 s',
    },
    { label: 'SPPB balance points, first two positions', value: `${num(raw, 'sppbPoints') ?? 0} of 2 · reported, not scored` },
  ];
  if (resets > 0) rows.push({ label: 'Holds started again', value: `${resets} · a foot or hand moved in the first moment, or the camera lost you` });
  if (factor !== null && cohort) rows.push({ label: 'Age factor', value: `${factor.toFixed(2)} · ${cohort}` });
  return rows;
}

/** The score card's takeaway for Level 1. */
export function fsbL1Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const completed = num(raw, 'completed') === 1;
  const side = num(raw, 'sideBySideSec') ?? 0;
  const sideEnd = str(raw, 'sideBySideEnd');
  const halfEnd = str(raw, 'halfForwardEnd');
  const sway = num(raw, 'swayPer10s');
  const steady = sway !== null && sway <= 1.0;
  const headline = completed
    ? 'Both stances held 10 s'
    : sideEnd === 'held'
      ? 'Side by side held 10 s'
      : `${side.toFixed(1)} s side by side`;
  let tip: string;
  if (completed) tip = 'You held both stages for 10 s. Next, try the heel-to-toe stage in Level 2.';
  else if ((halfEnd ?? sideEnd) === 'support') tip = 'Keep the wall close, but only touch it if you need it. Try again when you feel ready.';
  else if ((halfEnd ?? sideEnd) === 'lost') tip = 'Stand where the camera sees you from head to feet, with light from in front.';
  else tip = 'Fix your eyes on one point ahead, and let your arms help you balance.';
  return {
    kind: 'reading',
    headline,
    stat: sway === null
      ? null
      : { value: sway.toFixed(1), label: 'Sway / 10 s', note: steady ? 'Stood steady' : 'Some sway', tone: steady ? 'good' : 'watch' },
    tip,
  };
}

// ── Level 2, Up on the Low Rope ────────────────────────────────────────────

const L2_STANCES = [
  { key: 'sideBySide', label: 'Stance 1 · feet side by side' },
  { key: 'halfForward', label: 'Stance 2 · one foot half forward' },
  { key: 'heelToToe', label: 'Stance 3 · heel to toe' },
  { key: 'oneLeg', label: 'Stance 4 · one leg' },
] as const;

const STAGE_NAME = ['', 'side by side', 'half forward', 'heel to toe', 'one leg'];

/** The "What we measured" rows for Level 2, Up on the Low Rope (Build Spec B2 L2). */
export function fsbL2MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const total = num(raw, 'totalHeldSec');
  const xb = num(raw, 'secondsBand');
  const yb = num(raw, 'swayBand');
  const sway = num(raw, 'swayPer10s');
  const exc = num(raw, 'swayExcursions');
  const reached = num(raw, 'stageReached') ?? 0;
  const resets = (num(raw, 'settleResets') ?? 0) + (num(raw, 'lostResets') ?? 0);
  const factor = num(raw, 'ageFactor');
  const cohort = str(raw, 'cohort');
  const first = num(raw, 'sideBySideSec');
  const rows: MeasuredRow[] = L2_STANCES.map((st, i) => {
    const sec = num(raw, `${st.key}Sec`);
    const end = str(raw, `${st.key}End`);
    const notReached = first === null ? NOT_MEASURED : `Not tried: stance ${i} was not held 10 s`;
    return { label: st.label, value: stanceValue(sec, end, notReached) };
  });
  rows.push(
    {
      label: 'Seconds held across all four stances',
      value: total === null || xb === null ? NOT_MEASURED : `${total.toFixed(1)} of 40 s · ${SECONDS_BAND_TEXT_L2[xb as Band]}`,
    },
    {
      label: 'Sway excursions (hips leaving a small circle)',
      value: sway === null || yb === null ? NOT_MEASURED : `${exc ?? 0} · ${sway.toFixed(1)} per 10 s (${SWAY_BAND_TEXT[yb as Band]})`,
    },
    {
      label: 'Stage reached',
      value: reached >= 1 && reached <= 4
        ? `Stage ${reached} · ${STAGE_NAME[reached]}, held 10 s`
        : first === null ? NOT_MEASURED : 'No stance held the full 10 s',
    },
    { label: 'SPPB balance points, first three positions', value: `${num(raw, 'sppbPoints') ?? 0} of 4 · reported, not scored` },
  );
  if (resets > 0) rows.push({ label: 'Holds started again', value: `${resets} · a foot or hand moved in the first moment, or the camera lost you` });
  if (factor !== null && cohort) rows.push({ label: 'Age factor', value: `${factor.toFixed(2)} · ${cohort}` });
  return rows;
}

/**
 * The score card's takeaway for Level 2. Its labelled example (Code X p.13)
 * is the line for stages 1–3 held but not the one-leg stage.
 */
export function fsbL2Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const completed = num(raw, 'completed') === 1;
  const reached = num(raw, 'stageReached') ?? 0;
  const side = num(raw, 'sideBySideSec') ?? 0;
  const sway = num(raw, 'swayPer10s');
  const steady = sway !== null && sway <= 1.0;
  const ends = L2_STANCES.map(st => str(raw, `${st.key}End`)).filter((e): e is string => e !== null);
  const lastEnd = ends[ends.length - 1] ?? null;
  let headline: string;
  let tip: string;
  if (completed) {
    headline = 'All four stances held 10 s';
    tip = 'You held all four stages for 10 s, up to one leg. Next, the long heel-to-toe hold with arms crossed in Level 3.';
  } else if (reached === 3) {
    headline = 'Stages 1–3 held 10 s';
    tip = 'You held stages 1–3 but not the one-leg stage. Holding heel to toe for 10 s means you are not in the higher fall-risk group on this test.';
  } else if (reached === 2) {
    headline = 'Stages 1–2 held 10 s';
    tip = 'You held side by side and half forward for 10 s. Heel to toe, held for 10 s, is the stance to work towards next.';
  } else if (reached === 1) {
    headline = 'Side by side held 10 s';
    tip = 'One foot half forward, held for 10 s, is the stance to work towards next.';
  } else {
    headline = `${side.toFixed(1)} s side by side`;
    tip = 'Fix your eyes on one point ahead, and let your arms help you balance.';
  }
  if (!completed && lastEnd === 'support') tip = 'Keep the wall close, but only touch it if you need it. Try again when you feel ready.';
  else if (!completed && lastEnd === 'lost') tip = 'Stand where the camera sees you from head to feet, with light from in front.';
  return {
    kind: 'reading',
    headline,
    stat: sway === null
      ? null
      : { value: sway.toFixed(1), label: 'Sway / 10 s', note: steady ? 'Stood steady' : 'Some sway', tone: steady ? 'good' : 'watch' },
    tip,
  };
}

// ── Level 3, The Night Show (long tandem) ──────────────────────────────────

/** Seconds as the player reads them: "30 s", "18.4 s". */
function secText(v: number): string {
  return Number.isInteger(v) ? `${v} s` : `${v.toFixed(1)} s`;
}

/** One try's value: "30.0 s · held the full 30 s", "12.2 s · your arms uncrossed", "Feet not placed in time". */
function holdValue(sec: number | null, end: string | null): string | null {
  if (sec === null || end === null) return null;
  if (end === 'held') return `${sec.toFixed(1)} s · held the full ${L3_HOLD_SEC} s`;
  if (end === 'notSet') return 'Feet not placed in time';
  return `${sec.toFixed(1)} s · ${END_TEXT[end] ?? 'ended'}`;
}

/** A foot's row: its better try, and both tries when there were two. */
function footRow(raw: Record<string, unknown>, side: 'left' | 'right'): MeasuredRow {
  const label = side === 'left' ? 'Left foot in front (better try)' : 'Right foot in front (better try)';
  const best = holdValue(num(raw, `${side}FrontSec`), str(raw, `${side}FrontEnd`));
  if (!best) return { label, value: NOT_MEASURED };
  const t1 = num(raw, `${side}FrontTry1Sec`);
  const t2 = num(raw, `${side}FrontTry2Sec`);
  if (t1 === null || t2 === null) return { label, value: best };
  return { label, value: `${best} (tries ${t1.toFixed(1)} s, ${t2.toFixed(1)} s)` };
}

/** The "What we measured" rows for Level 3, The Night Show (Build Spec B2 L3). */
export function fsbL3MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const mean = num(raw, 'meanHoldSec');
  const xb = num(raw, 'holdBand');
  const yb = num(raw, 'swayBand');
  const zb = num(raw, 'symmetryBand');
  const sway = num(raw, 'swayPer10s');
  const exc = num(raw, 'swayExcursions');
  const lsi = num(raw, 'symmetryPct');
  const shorter = str(raw, 'shorterFront');
  const resets = (num(raw, 'settleResets') ?? 0) + (num(raw, 'lostResets') ?? 0);
  const factor = num(raw, 'ageFactor');
  const cohort = str(raw, 'cohort');
  const rows: MeasuredRow[] = [
    footRow(raw, 'left'),
    footRow(raw, 'right'),
    {
      label: 'Heel to toe, arms crossed · mean of both feet',
      value: mean === null || xb === null ? NOT_MEASURED : `${mean.toFixed(1)} of ${L3_HOLD_SEC} s · ${HOLD_BAND_TEXT_L3[xb as Band]}`,
    },
    {
      label: 'Sway excursions (hips leaving a small circle)',
      value: sway === null || yb === null ? NOT_MEASURED : `${exc ?? 0} · ${sway.toFixed(1)} per 10 s (${SWAY_BAND_TEXT[yb as Band]})`,
    },
    {
      label: 'Left–right symmetry (shorter ÷ longer)',
      value: lsi === null || zb === null
        ? NOT_MEASURED
        : `${lsi}% · ${SYMMETRY_BAND_TEXT[zb as Band]}${shorter ? ` · the ${shorter} foot in front held ${100 - lsi}% less time` : ''}`,
    },
  ];
  if (resets > 0) rows.push({ label: 'Holds started again', value: `${resets} · a foot, an arm or a hand moved in the first moment, or the camera lost you` });
  if (factor !== null && cohort) rows.push({ label: 'Age factor', value: `${factor.toFixed(2)} · ${cohort}` });
  return rows;
}

/**
 * The score card's takeaway for Level 3. Its labelled example (Code X p.13)
 * is the tip: "30 s heel to toe with your left foot in front; 18 s with the
 * right in front."
 */
export function fsbL3Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const completed = num(raw, 'completed') === 1;
  const l = num(raw, 'leftFrontSec') ?? 0;
  const r = num(raw, 'rightFrontSec') ?? 0;
  const lsi = num(raw, 'symmetryPct');
  const even = lsi !== null && lsi >= 90;
  const headline = completed ? 'Thirty seconds, both feet' : `${secText(l)} left · ${secText(r)} right`;
  return {
    kind: 'reading',
    headline,
    stat: lsi === null
      ? null
      : { value: `${lsi}%`, label: 'Left–right', note: even ? 'Steady both ways' : 'One way steadier', tone: even ? 'good' : 'watch' },
    tip: `${secText(l)} heel to toe with your left foot in front; ${secText(r)} with the right in front.`,
  };
}
