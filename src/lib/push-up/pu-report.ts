/**
 * pu-report.ts — the report rows and the result verdict for the Push-up Test.
 * Pure.
 *
 * Endurance is "coming soon" (Build Spec A9, C2): no Endurance number is
 * shown until the panel opens the Isotropy. What the player is shown is the
 * result in plain units with its band (Code X p.159, "What the player sees":
 * "18 wall push-ups."). Code X publishes no age range for wall push-ups (its
 * ranges are for knee and full push-ups), so Level 1 shows the band against
 * the Isotropy target of 20, never a range. A value the run did not produce
 * reads "Not measured this run", never 0 (Build Spec A9). Describe
 * performance, not disease.
 */
import type { MeasuredRow, ResultVerdict } from '@/lib/isotropy/five-report-model';
import {
  DEPTH_BAND_TEXT, FULL_BAND_TEXT, KNEE_BAND_TEXT, WALL_BAND_TEXT, fullRangeFor, kneeRangeFor, kneeRangePlace, type Band, type KneeRangeRow,
} from './pu-scoring';

export const NOT_MEASURED = 'Not measured this run';

/** Below this share of the set read, the camera set-up needs a change. */
export const READ_SHARE_GOOD = 80;

function num(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** How the set ended, in words. */
export function setEndWords(endedBy: unknown): string | null {
  switch (endedBy) {
    case 'rest': return 'you rested';
    case 'stepBack': return 'you stepped back from the wall';
    case 'lost': return 'the camera lost sight of you';
    case 'time': return 'three minutes were up';
    case 'bodyLine': return 'your body line broke';
    case 'up': return 'you came up off the mat';
    default: return null;
  }
}

/**
 * The one most useful thing to keep or change, from the run: the depth, the
 * body line, or how well the camera read the arm. Null when all was well.
 */
export function wallAdvice(raw: Record<string, unknown>): string | null {
  const all = num(raw, 'allPushUps') ?? 0;
  const shallow = num(raw, 'shallowPushUps') ?? 0;
  const bent = num(raw, 'bentPushUps') ?? 0;
  const read = num(raw, 'elbowReadPct');
  if (read !== null && read < READ_SHARE_GOOD) {
    return `The camera read your elbow for ${read}% of the set. Stand fully side-on to the phone, with light from the front and a sleeve that shows the elbow.`;
  }
  if (all > 0 && shallow * 3 >= all) {
    return `${plural(shallow, 'push-up', 'push-ups')} stopped short. Bring your chest closer to the wall, until your elbows make a right angle.`;
  }
  if (all > 0 && bent > 0) {
    return `In ${plural(bent, 'push-up', 'push-ups')} your hips bent. Keep your body straight from head to heels, like a plank of teak.`;
  }
  return null;
}

/** The verdict Level 1 shows while Endurance is coming soon: the result in plain units. */
export function wallResultVerdict(raw: Record<string, unknown>): ResultVerdict {
  const band = 'Endurance score · coming soon';
  const completed = num(raw, 'setCompleted') === 1;
  const all = num(raw, 'allPushUps') ?? 0;
  const count = num(raw, 'wallPushUps') ?? 0;
  const depth = num(raw, 'depthPct');
  if (!completed || all === 0 || depth === null) {
    const line = raw.endedBy === 'notReady'
      ? 'The camera could not see you ready at the wall. Stand side-on to the phone, hands flat on the wall at shoulder height, arms straight, and light the room from the front.'
      : 'The camera did not see a push-up. Bend your elbows and bring your chest towards the wall, then push back to straight arms.';
    return { headline: 'Not measured this time.', line, band, figure: null, sides: [], range: null };
  }
  const xb = num(raw, 'countBand') as Band | null;
  const reached = num(raw, 'reached90') ?? 0;
  const parts = [
    `Your elbows reached a right angle in ${reached} of ${plural(all, 'push-up', 'push-ups')} (${depth}%).`,
    xb !== null ? `That is band ${xb} of 5 against the Isotropy target of 20.` : null,
    wallAdvice(raw),
  ];
  return {
    headline: `${plural(count, 'wall push-up', 'wall push-ups')}.`,
    line: parts.filter(Boolean).join(' '),
    band,
    figure: { value: String(count), unit: count === 1 ? 'wall push-up' : 'wall push-ups', caption: 'elbows to a right angle, body straight' },
    sides: [],
    range: null,
  };
}

/** The "What we measured" rows for Level 1 (wall push-ups). */
export function wallMeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const completed = num(raw, 'setCompleted') === 1;
  const all = num(raw, 'allPushUps');
  const ran = completed && all !== null && all > 0;
  const count = num(raw, 'wallPushUps');
  const xb = num(raw, 'countBand') as Band | null;
  const depth = num(raw, 'depthPct');
  const yb = num(raw, 'depthBand') as Band | null;
  const shallow = num(raw, 'shallowPushUps');
  const bent = num(raw, 'bentPushUps');
  const deepest = num(raw, 'deepestBendDeg');
  const read = num(raw, 'elbowReadPct');
  const body = num(raw, 'bodyReadPct');
  const setSec = num(raw, 'setSec');
  const arm = raw.armUsed === 'left' ? 'Left arm' : raw.armUsed === 'right' ? 'Right arm' : null;
  const end = setEndWords(raw.endedBy);
  return [
    { label: 'Wall push-ups', value: !ran || count === null ? NOT_MEASURED : `${count} · elbows to a right angle, body straight` },
    { label: 'Band', value: xb === null ? NOT_MEASURED : `${xb} of 5 · ${WALL_BAND_TEXT[xb]} (Isotropy target 20)` },
    { label: 'All push-ups', value: !ran || all === null ? NOT_MEASURED : String(all) },
    { label: 'Depth', value: depth === null ? NOT_MEASURED : `${depth}% reached a right angle${yb !== null ? ` · band ${yb} of 5 (${DEPTH_BAND_TEXT[yb]})` : ''}` },
    { label: 'Stopped short', value: !ran || shallow === null ? NOT_MEASURED : String(shallow) },
    { label: 'Hips bent', value: !ran || bent === null ? NOT_MEASURED : String(bent) },
    { label: 'Deepest bend', value: deepest === null ? NOT_MEASURED : `${deepest}° at the elbow` },
    { label: 'The set', value: setSec === null ? NOT_MEASURED : `${Math.round(setSec)} s${end ? ` · ended when ${end}` : ''}` },
    { label: 'Arm the camera read', value: arm ? `${arm} · nearer the phone` : NOT_MEASURED },
    { label: 'Elbow read', value: read === null ? NOT_MEASURED : `${read}% of the set` },
    { label: 'Body line read', value: body === null ? NOT_MEASURED : `${body}% of the set, shoulder to ${raw.bodyReadTo === 'knee' ? 'knee' : 'ankle'}` },
    { label: 'Endurance score', value: 'Coming soon' },
    { label: 'Pauses', value: String(num(raw, 'pauseCount') ?? 0) },
  ];
}

/** The "do this next" tile for the wall push-up. */
export const WALL_AGAIN = { title: 'Retest in 7 days', line: 'One reading is a number. Two is a direction. Come back to the akhada wall next week.' };

// ── Levels 2 and 3: on the mat ───────────────────────────────────────────
//
// Code X p.159, "What the player sees": "12 push-ups. For women 40–49, 11–14
// is rated good." (Level 2) and "22 push-ups. For men 30–39, 22–29 is rated
// very good." (Level 3). Code X's own range table (p.158) gives above
// typical, typical and below typical for women from the knees and men from
// the toes at 20–29, 40–49 and 60–69; those rows are what is shown [the CSEP
// rating words "good" and "very good" are not in the source's table, and it
// has no 30–39 row, so the typical range of a published row is shown
// instead]. Knee push-ups are the CSEP standard for women and full push-ups
// for men (Build Spec C2): for anyone else the count is shown with its band,
// and no range is put on it.

/** What tells Level 2's report from Level 3's. */
export interface MatReportSpec {
  /** The raw field with the count. */
  countKey: 'kneePushUps' | 'fullPushUps';
  /** "knee push-up" / "full push-up". */
  unit: string;
  /** The row label of the count. */
  countLabel: string;
  /** The norm row's sex, and the word for it. */
  sex: 'W' | 'M';
  sexWord: 'women' | 'men';
  /** Where the published rows are read from (CSEP: women from the knees, men from the toes). */
  standard: string;
  rangeFor: (age: number) => KneeRangeRow | null;
  bandText: Readonly<Record<Band, string>>;
  /** The end of the straight line: "knees" or "heels". */
  lineTo: 'knees' | 'heels';
  /** Not seen ready on the mat. */
  notReady: string;
}

export const KNEE_REPORT: MatReportSpec = Object.freeze({
  countKey: 'kneePushUps',
  unit: 'knee push-up',
  countLabel: 'Knee push-ups',
  sex: 'W',
  sexWord: 'women',
  standard: 'women from the knees',
  rangeFor: kneeRangeFor,
  bandText: KNEE_BAND_TEXT,
  lineTo: 'knees',
  notReady: 'The camera could not see you ready on the mat. Stand the phone sideways on the floor, side-on to the mat, kneel with your hands under your shoulders and your arms straight, and light the room from the front.',
});

export const FULL_REPORT: MatReportSpec = Object.freeze({
  countKey: 'fullPushUps',
  unit: 'full push-up',
  countLabel: 'Full push-ups',
  sex: 'M',
  sexWord: 'men',
  standard: 'men from the toes',
  rangeFor: fullRangeFor,
  bandText: FULL_BAND_TEXT,
  lineTo: 'heels',
  notReady: 'The camera could not see you ready on the mat. Stand the phone sideways on the floor, side-on to the mat, get into a plank on your toes with your hands under your shoulders and your arms straight, and light the room from the front.',
});

/** How the set on the mat ended, in words for the report. */
export function matEndWords(raw: Record<string, unknown>): string | null {
  if (raw.endedBy === 'bodyLine') {
    if (raw.breakKind === 'knees') return 'your knees came down to the mat';
    return raw.breakKind === 'pike' ? 'your hips rose out of the line (a pike)' : 'your hips dropped out of the line (a sag)';
  }
  if (raw.endedBy === 'rest') return raw.satBack === 1 ? 'you sat back to rest' : 'you rested';
  return setEndWords(raw.endedBy);
}

/** The one most useful thing to keep or change on the mat. Null when all was well. */
export function matAdvice(raw: Record<string, unknown>, spec: MatReportSpec = KNEE_REPORT): string | null {
  const all = num(raw, 'allPushUps') ?? 0;
  const shallow = num(raw, 'shallowPushUps') ?? 0;
  const read = num(raw, 'elbowReadPct');
  if (read !== null && read < READ_SHARE_GOOD) {
    return `The camera read your elbow for ${read}% of the set. Keep the phone on the floor side-on to the mat, with light from the front and a sleeve that shows the elbow.`;
  }
  if (raw.endedBy === 'bodyLine') {
    if (raw.breakKind === 'knees') return 'Next time, stay up on your toes all the way through: when the knees come down, the set ends.';
    return raw.breakKind === 'pike'
      ? `Next time, keep one straight line from your head to your ${spec.lineTo}, like a plank of teak.`
      : `Next time, tighten your stomach and keep one straight line from your head to your ${spec.lineTo}.`;
  }
  if (all > 0 && shallow * 3 >= all) {
    return `${plural(shallow, 'push-up', 'push-ups')} stopped short. Lower your chest until your elbows make a right angle.`;
  }
  return null;
}

/** Level 2's advice (kept for its callers). */
export function kneeAdvice(raw: Record<string, unknown>): string | null {
  return matAdvice(raw, KNEE_REPORT);
}

/** "Typical for women 40–49 is 5–14." with where the count sits, or null when there is no row. */
export function matTypicalSentence(raw: Record<string, unknown>, spec: MatReportSpec = KNEE_REPORT): string | null {
  const age = num(raw, 'ageAtTest');
  const count = num(raw, spec.countKey);
  if (age === null || count === null || raw.normSex !== spec.sex) return null;
  const row = spec.rangeFor(age);
  if (!row) return null;
  const place = kneeRangePlace(count, row);
  const where = place === 'above' ? 'You are above typical.' : place === 'below' ? 'You are below typical.' : 'You are in the typical range.';
  return `Typical for ${spec.sexWord} ${row.ageMin}–${row.ageMax} is ${row.lo}–${row.hi}. ${where}`;
}

/** Level 2's typical sentence (kept for its callers). */
export function kneeTypicalSentence(raw: Record<string, unknown>): string | null {
  return matTypicalSentence(raw, KNEE_REPORT);
}

/** The verdict a level on the mat shows while Endurance is coming soon: the result in plain units. */
export function matResultVerdict(raw: Record<string, unknown>, spec: MatReportSpec): ResultVerdict {
  const band = 'Endurance score · coming soon';
  const completed = num(raw, 'setCompleted') === 1;
  const all = num(raw, 'allPushUps') ?? 0;
  const count = num(raw, spec.countKey) ?? 0;
  const depth = num(raw, 'depthPct');
  if (!completed || all === 0 || depth === null) {
    const line = raw.endedBy === 'notReady'
      ? spec.notReady
      : raw.endedBy === 'bodyLine' && raw.breakKind === 'knees'
        ? 'The set ended at the first push-up, when your knees came down. Stay up on your toes, one straight line from your head to your heels, lower until your elbows make a right angle, and push back up.'
        : raw.endedBy === 'bodyLine'
          ? `The set ended at the first push-up, when your body line broke. Keep one straight line from your head to your ${spec.lineTo}, lower until your elbows make a right angle, and push back up.`
          : 'The camera did not see a push-up. Lower your chest until your elbows make a right angle, then push back up to straight arms.';
    return { headline: 'Not measured this time.', line, band, figure: null, sides: [], range: null };
  }
  const xb = num(raw, 'countBand') as Band | null;
  const reached = num(raw, 'reached90') ?? 0;
  const age = num(raw, 'ageAtTest');
  const row = age !== null && raw.normSex === spec.sex ? spec.rangeFor(age) : null;
  const typical = matTypicalSentence(raw, spec);
  const end = matEndWords(raw);
  const parts = [
    typical ?? (xb !== null ? `That is band ${xb} of 5 on the CSEP scale for ${spec.unit}s (${spec.sexWord}).` : null),
    `Your elbows reached a right angle in ${reached} of ${plural(all, 'push-up', 'push-ups')} (${depth}%).`,
    end ? `The set ended when ${end}.` : null,
    matAdvice(raw, spec),
  ];
  return {
    headline: `${plural(count, 'push-up', 'push-ups')}.`,
    line: parts.filter(Boolean).join(' '),
    band,
    figure: { value: String(count), unit: count === 1 ? spec.unit : `${spec.unit}s`, caption: 'without stopping, elbows to a right angle' },
    sides: [],
    range: row ? { lo: row.lo, hi: row.hi, label: `Typical, ${spec.sexWord} ${row.ageMin}–${row.ageMax}` } : null,
  };
}

/** The "What we measured" rows for a level on the mat. */
export function matMeasuredRows(raw: Record<string, unknown>, spec: MatReportSpec): MeasuredRow[] {
  const completed = num(raw, 'setCompleted') === 1;
  const all = num(raw, 'allPushUps');
  const ran = completed && all !== null && all > 0;
  const count = num(raw, spec.countKey);
  const xb = num(raw, 'countBand') as Band | null;
  const depth = num(raw, 'depthPct');
  const yb = num(raw, 'depthBand') as Band | null;
  const shallow = num(raw, 'shallowPushUps');
  const deepest = num(raw, 'deepestBendDeg');
  const read = num(raw, 'elbowReadPct');
  const body = num(raw, 'bodyReadPct');
  const setSec = num(raw, 'setSec');
  const age = num(raw, 'ageAtTest');
  const arm = raw.armUsed === 'left' ? 'Left arm' : raw.armUsed === 'right' ? 'Right arm' : null;
  const end = matEndWords(raw);
  const row = age !== null ? spec.rangeFor(age) : null;
  const Sex = spec.sexWord === 'women' ? 'Women' : 'Men';
  const typical = raw.normSex !== spec.sex
    ? `Published for ${spec.sexWord} only (CSEP: ${spec.standard})`
    : row ? `${Sex} ${row.ageMin}–${row.ageMax}: ${row.lo}–${row.hi} typical · ${row.above} or more above` : 'No published row for your age';
  return [
    { label: spec.countLabel, value: !ran || count === null ? NOT_MEASURED : `${count} · without stopping, elbows to a right angle` },
    { label: 'Band', value: xb === null ? NOT_MEASURED : `${xb} of 5 · ${spec.bandText[xb]} (CSEP, ${spec.sexWord})` },
    { label: 'Typical range', value: typical },
    { label: 'All push-ups', value: !ran || all === null ? NOT_MEASURED : String(all) },
    { label: 'Depth', value: depth === null ? NOT_MEASURED : `${depth}% reached a right angle${yb !== null ? ` · band ${yb} of 5 (${DEPTH_BAND_TEXT[yb]})` : ''}` },
    { label: 'Stopped short', value: !ran || shallow === null ? NOT_MEASURED : String(shallow) },
    { label: 'Deepest bend', value: deepest === null ? NOT_MEASURED : `${deepest}° at the elbow` },
    { label: 'The set', value: setSec === null ? NOT_MEASURED : `${Math.round(setSec)} s${end ? ` · ended when ${end}` : ''}` },
    { label: 'Arm the camera read', value: arm ? `${arm} · nearer the phone` : NOT_MEASURED },
    { label: 'Elbow read', value: read === null ? NOT_MEASURED : `${read}% of the set` },
    { label: 'Body line read', value: body === null ? NOT_MEASURED : `${body}% of the set, shoulder to knee` },
    { label: 'Endurance score', value: 'Coming soon' },
    { label: 'Pauses', value: String(num(raw, 'pauseCount') ?? 0) },
  ];
}

/** Level 2 (knee push-ups). */
export function kneeResultVerdict(raw: Record<string, unknown>): ResultVerdict {
  return matResultVerdict(raw, KNEE_REPORT);
}
export function kneeMeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  return matMeasuredRows(raw, KNEE_REPORT);
}

/** Level 3 (full push-ups). */
export function fullResultVerdict(raw: Record<string, unknown>): ResultVerdict {
  return matResultVerdict(raw, FULL_REPORT);
}
export function fullMeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  return matMeasuredRows(raw, FULL_REPORT);
}
