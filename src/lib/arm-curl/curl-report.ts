/**
 * curl-report.ts — the report rows and the practice verdict for Arm Curl.
 * Pure.
 *
 * Level 1 is practice: recorded, not scored, feeds nothing (Code X p.131;
 * Build Spec A6). What the player is shown is "Practice done." (Code X p.130,
 * "What the player sees") and what the camera found: whether it could read
 * the elbow angle all through the thirty seconds. The curls read are shown
 * only as practice, never as a score. A value the run did not produce reads
 * "Not measured this run", never 0 (Build Spec A9).
 */
import type { MeasuredRow, ResultVerdict } from '@/lib/isotropy/five-report-model';
import type { PracticeVerdict } from '@/lib/walk-speed/walk-report';
import { curlBandTextL2, curlRangeFor, fmtCurls } from './curl-scoring';

export const NOT_MEASURED = 'Not measured this run';

/** Below this share of the thirty seconds read, the camera set-up needs a change. */
export const READ_SHARE_GOOD = 0.8;

function num(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The "What we measured" rows for the practice pour (Level 1). */
export function curlL1MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const completed = num(raw, 'setCompleted') === 1;
  const share = num(raw, 'elbowReadPct');
  const pours = num(raw, 'fullCurls');
  const halves = num(raw, 'halfLifts');
  const swings = num(raw, 'swungCurls');
  const deepest = num(raw, 'deepestBendDeg');
  const straightest = num(raw, 'straightestDeg');
  const late = num(raw, 'lateCurlCounted') === 1;
  const arm = raw.armUsed === 'left' ? 'Left arm' : raw.armUsed === 'right' ? 'Right arm' : null;
  const ran = completed || (share !== null);
  return [
    { label: 'Practice pour', value: completed ? 'Done · 30 s' : 'Not finished this time' },
    { label: 'Camera check', value: num(raw, 'cameraCheckPassed') === 1 ? 'Passed · side-on, seated' : NOT_MEASURED },
    { label: 'Arm the camera read', value: arm ? `${arm} · nearer the phone` : NOT_MEASURED },
    { label: 'Elbow read', value: share === null ? NOT_MEASURED : `${Math.round(share)}% of the 30 s` },
    {
      label: 'Full curls',
      value: !ran || pours === null ? NOT_MEASURED : `${pours}${late ? ' (the last one more than halfway up at 30 s)' : ''} · practice, not scored`,
    },
    { label: 'Half lifts', value: !ran || halves === null ? NOT_MEASURED : String(halves) },
    { label: 'Swinging upper arm', value: !ran || swings === null ? NOT_MEASURED : String(swings) },
    { label: 'Most bent', value: deepest === null ? NOT_MEASURED : `${deepest}° at the elbow` },
    { label: 'Straightest', value: straightest === null ? NOT_MEASURED : `${straightest}° at the elbow` },
    { label: 'Pauses', value: String(num(raw, 'pauseCount') ?? 0) },
  ];
}

/**
 * The verdict a practice level shows in place of a score: "Practice done."
 * and the one most useful thing to keep or change before Level 2, or why the
 * practice did not finish.
 */
export function curlPracticeVerdict(raw: Record<string, unknown>): PracticeVerdict {
  return { ...verdict(raw), again: AGAIN };
}

const AGAIN = { title: 'Pour it again', line: 'Practise as often as you like. The next level counts the same curls with the curl weight, each arm.' };

function verdict(raw: Record<string, unknown>): PracticeVerdict {
  const band = 'Practice · not scored';
  const completed = num(raw, 'setCompleted') === 1;
  if (!completed) {
    const line = raw.endedEarly === 'notReady'
      ? 'The camera could not see your arm hanging straight to start. Sit side-on to the phone with the arm nearer it hanging by your side, and light the room from the front.'
      : 'Sit side-on to the phone, about two metres away, and try the practice pour again.';
    return { headline: 'Practice not finished.', line, band };
  }
  const share = num(raw, 'elbowReadPct') ?? 0;
  const pours = num(raw, 'fullCurls') ?? 0;
  const halves = num(raw, 'halfLifts') ?? 0;
  const swings = num(raw, 'swungCurls') ?? 0;
  if (share < READ_SHARE_GOOD * 100) {
    return {
      headline: 'Practice done.',
      line: `The camera read your elbow for ${Math.round(share)}% of the time. Sit fully side-on to the phone, with light from the front and a sleeve that shows the elbow, before Level 2.`,
      band,
    };
  }
  if (pours === 0) {
    return {
      headline: 'Practice done.',
      line: 'The camera did not see a full curl. Lift your hand all the way up to your shoulder, then lower it until the arm is straight.',
      band,
    };
  }
  if (swings > 0 && swings * 3 >= pours) {
    return {
      headline: 'Practice done.',
      line: `${plural(swings, 'curl', 'curls')} swung the upper arm. Keep your elbow pinned by your side and your back against the chair: only the forearm moves.`,
      band,
    };
  }
  if (halves > 0 && halves * 3 >= pours) {
    return {
      headline: 'Practice done.',
      line: `${plural(halves, 'lift', 'lifts')} stopped part way. Bring your hand all the way up to your shoulder each time.`,
      band,
    };
  }
  return {
    headline: 'Practice done.',
    line: 'The camera read your elbow all the way through. Level 2 counts the same curls with the curl weight, thirty seconds with each arm.',
    band,
  };
}

// ── Level 2 on: the scored levels ─────────────────────────────────────────
//
// Strength is "coming soon" (Build Spec A9, C2): no Strength number is shown
// until the panel opens the Isotropy. What the player is shown is the result
// in plain units with its band and the published range for their age (Code X
// p.130, "What the player sees": "16 curls. Typical for men 70–74 is 14–21.").
// Describe performance, not disease (A9): "your left arm did 12% fewer curls
// than your right", never "your left arm is weak".

/** One arm's thirty seconds as the raw data keeps it. */
export interface CurlArmRow {
  side: 'left' | 'right';
  order: number;
  completed: boolean;
  curls: number | null;
  partial: number | null;
  late: boolean;
  readPct: number | null;
}

/** The arms of a Level 2 or 3 run, in the order they were read. Pure. */
export function curlArmRows(raw: Record<string, unknown>): CurlArmRow[] {
  const arms = Array.isArray(raw.armData) ? (raw.armData as Record<string, unknown>[]) : [];
  return arms
    .filter(a => !!a && (a.side === 'left' || a.side === 'right'))
    .map((a, i) => ({
      side: a.side as 'left' | 'right',
      order: typeof a.order === 'number' ? a.order : i + 1,
      completed: num(a, 'completed') === 1,
      curls: num(a, 'fullCurls'),
      partial: num(a, 'partialCurls'),
      late: num(a, 'lateCurlCounted') === 1,
      readPct: num(a, 'elbowReadPct'),
    }));
}

const armName = (s: 'left' | 'right') => (s === 'left' ? 'Left arm' : 'Right arm');
const who = (sex: 'M' | 'W') => (sex === 'W' ? 'women' : 'men');
type B = 1 | 2 | 3 | 4 | 5;

/**
 * The published typical range as a sentence, or null when Code X gives no
 * row for this age (it publishes 60–64, 70–74, 80–84 and 90–94 only).
 */
export function curlTypicalSentence(age: number | null, sex: 'M' | 'W'): string | null {
  if (age === null) return null;
  const row = curlRangeFor(age);
  if (!row) return null;
  const [lo, hi] = row[sex];
  return `Typical for ${who(sex)} ${row.ageMin}–${row.ageMax} is ${lo}–${hi}.`;
}

/** "Your left arm did 12% fewer curls than your right." Null when even (90% or more) or not comparable. */
export function curlSideSentence(rows: CurlArmRow[]): string | null {
  const r = rows.find(a => a.side === 'right');
  const l = rows.find(a => a.side === 'left');
  if (!r || !l || r.curls === null || l.curls === null) return null;
  const hi = Math.max(r.curls, l.curls);
  const lo = Math.min(r.curls, l.curls);
  if (hi <= 0 || lo / hi >= 0.9) return null;
  const pct = Math.round((1 - lo / hi) * 100);
  const [fewer, more] = r.curls < l.curls ? ['right', 'left'] : ['left', 'right'];
  return `Your ${fewer} arm did ${pct}% fewer curls than your ${more}.`;
}

/** Level 3's sentence (Code X p.130): "18 right, 16 left with the heavier load." Null unless both arms were read. */
export function curlHeavierSentence(rows: CurlArmRow[]): string | null {
  const r = rows.find(a => a.side === 'right');
  const l = rows.find(a => a.side === 'left');
  if (!r || !l || r.curls === null || l.curls === null) return null;
  return `${r.curls} right, ${l.curls} left with the heavier load.`;
}

function rangeFor(age: number | null, sex: 'M' | 'W'): ResultVerdict['range'] {
  if (age === null) return null;
  const row = curlRangeFor(age);
  if (!row) return null;
  const [lo, hi] = row[sex];
  return { lo, hi, label: `Typical, ${who(sex)} ${row.ageMin}–${row.ageMax}` };
}

/** The verdict a scored Arm Curl level shows while Strength is coming soon: the result in plain units. */
export function curlResultVerdict(raw: Record<string, unknown>, level: 2 | 3): ResultVerdict {
  const band = 'Strength score · coming soon';
  const rows = curlArmRows(raw);
  const mean = num(raw, 'meanCurls');
  const sex: 'M' | 'W' = raw.normSex === 'W' ? 'W' : 'M';
  const age = num(raw, 'ageAtTest');
  const sides = rows.filter(a => a.curls !== null).map(a => ({ label: armName(a.side), value: a.curls as number }));
  if (mean === null) {
    const one = rows.find(a => a.curls !== null);
    const line = one
      ? `Only your ${one.side} arm was read: ${one.curls} ${one.curls === 1 ? 'curl' : 'curls'}. The result needs both arms. Between them, put the weight down, move the phone to your other side, the same distance away, and sit back down.`
      : raw.endedEarly === 'notReady'
        ? 'The camera could not see your arm hanging straight to start. Sit side-on to the phone with the weight in the hand nearer it, the arm hanging by your side, and light the room from the front.'
        : 'Sit side-on to the phone, about two metres away, with your arm hanging, and try again.';
    return { headline: 'Not measured this time.', line, band, figure: null, sides, range: null };
  }
  const bandNo = num(raw, 'curlBand');
  const typical = level === 2 ? curlTypicalSentence(age, sex) : null;
  const bandLine = bandNo === null
    ? ''
    : level === 2
      ? `That is band ${bandNo} of 5: ${curlBandTextL2(bandNo as B, sex)}.`
      : `That is band ${bandNo} of 5 against the Isotropy target of 20.`;
  // Level 3 (Code X p.130, "What the player sees"): "18 right, 16 left with the heavier load."
  const heavier = level === 3 ? curlHeavierSentence(rows) : null;
  const line = [heavier, typical ?? bandLine, curlSideSentence(rows)].filter(Boolean).join(' ');
  const unit = mean === 1 ? 'curl' : 'curls';
  return {
    headline: `${fmtCurls(mean)} ${unit}.`,
    line,
    band,
    figure: { value: fmtCurls(mean), unit, caption: 'in 30 seconds · mean of both arms' },
    sides,
    range: level === 2 ? rangeFor(age, sex) : null,
  };
}

/** The "What we measured" rows for Level 2 (standard load) and Level 3 (heavier load). */
export function curlScoredMeasuredRows(raw: Record<string, unknown>, level: 2 | 3): MeasuredRow[] {
  const rows = curlArmRows(raw);
  const mean = num(raw, 'meanCurls');
  const sex: 'M' | 'W' = raw.normSex === 'W' ? 'W' : 'M';
  const age = num(raw, 'ageAtTest');
  const kg = num(raw, 'curlWeightKg');
  const bandNo = num(raw, 'curlBand');
  const perSet = num(raw, 'partialPerSet');
  const pBand = num(raw, 'partialBand');
  const lsi = num(raw, 'symmetryPct');
  const zBand = num(raw, 'symmetryBand');
  const out: MeasuredRow[] = [
    { label: 'Curls in 30 s', value: mean === null ? NOT_MEASURED : `${fmtCurls(mean)} · mean of both arms` },
  ];
  for (const side of ['right', 'left'] as const) {
    const a = rows.find(x => x.side === side);
    out.push({
      label: armName(side),
      value: !a || a.curls === null
        ? NOT_MEASURED
        : `${a.curls} full ${a.curls === 1 ? 'curl' : 'curls'} · ${a.partial ?? 0} partial${a.late ? ' · the last more than halfway up at 30 s' : ''}${a.completed ? '' : ' · stopped early'}`,
    });
  }
  out.push({
    label: 'Band',
    value: bandNo === null
      ? NOT_MEASURED
      : level === 2
        ? `${bandNo} of 5 · ${curlBandTextL2(bandNo as B, sex)}`
        : `${bandNo} of 5 · Isotropy target 20 curls`,
  });
  if (level === 2) {
    const row = age === null ? null : curlRangeFor(age);
    out.push({
      label: 'Typical for your age',
      value: row
        ? `${sex === 'W' ? 'Women' : 'Men'} ${row.ageMin}–${row.ageMax}: ${row[sex][0]}–${row[sex][1]} curls (middle half, Senior Fitness Test)`
        : 'Published for ages 60–64, 70–74, 80–84 and 90–94 only',
    });
  }
  out.push({ label: 'Partial curls', value: perSet === null ? NOT_MEASURED : `${perSet} per set${pBand !== null ? ` · band ${pBand} of 5` : ''}` });
  out.push({ label: 'Even between arms', value: lsi === null ? NOT_MEASURED : `${lsi}% · weaker ÷ stronger${zBand !== null ? ` · band ${zBand} of 5` : ''}` });
  out.push({
    label: 'Curl weight',
    value: kg === null ? NOT_MEASURED : `${kg.toFixed(1)} kg · ${level === 2 ? 'the standard' : '1.5 × the standard'} for ${who(sex)} (declared, not seen by the camera)`,
  });
  const reads = rows.filter(a => a.readPct !== null).map(a => `${a.side === 'left' ? 'Left' : 'Right'} ${a.readPct}%`);
  out.push({ label: 'Elbow read', value: reads.length ? reads.join(' · ') : NOT_MEASURED });
  out.push({ label: 'Strength score', value: 'Coming soon' });
  out.push({ label: 'Pauses', value: String(num(raw, 'pauseCount') ?? 0) });
  return out;
}

/** The "do this next" tile for a scored Arm Curl level. */
export const CURL_AGAIN = { title: 'Retest in 7 days', line: 'One reading is a number. Two is a direction. Pour again next week with the same weight.' };
