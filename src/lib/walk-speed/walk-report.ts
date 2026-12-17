/**
 * walk-report.ts — the report rows and the practice verdict for Walk Speed.
 * Pure.
 *
 * Level 1 is practice: recorded, not scored, feeds nothing (Code X p.101;
 * Build Spec A6). What the player is shown is "Practice done." and what the
 * camera check found. A value the run did not produce reads "Not measured this
 * run", never 0 (Build Spec A9). The practice time and speed are shown only as
 * what the camera read, marked "practice, not scored".
 */
import type { MeasuredRow } from '@/lib/isotropy/five-report-model';
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import { lowSpeedCut, typicalUsualSpeed, type NormSex } from './walk-scoring';

export const NOT_MEASURED = 'Not measured this run';

/** What the report says above the rows for a practice level. */
export interface PracticeVerdict {
  /** "Practice done." or why not. */
  headline: string;
  /** One thing to keep or change before the timed level. */
  line: string;
  /** The label beside it. */
  band: string;
  /** The "do this next" tile: its title and line (Walk Speed's when absent). */
  again?: { title: string; line: string };
}

function num(raw: Record<string, unknown>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function flag(raw: Record<string, unknown>, key: string): boolean | null {
  const v = num(raw, key);
  return v === null ? null : v === 1;
}

function lineText(v: boolean | null, estimated: boolean | null): string {
  if (v === null) return NOT_MEASURED;
  if (v) return 'Seen';
  return estimated ? 'Just out of view' : 'Not seen';
}

/** The "What we measured" rows for the practice walk (Level 1). */
export function walkMeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const completed = flag(raw, 'walkCompleted');
  const passed = flag(raw, 'cameraCheckPassed');
  const time = num(raw, 'practiceTimeSec');
  const speed = num(raw, 'practiceSpeedMps');
  const stops = num(raw, 'stops');
  const tracked = flag(raw, 'trackedThrough');
  const feet = flag(raw, 'feetInView');
  const rows: MeasuredRow[] = [
    { label: 'Practice walk', value: completed === null ? NOT_MEASURED : completed ? 'Done' : 'Not read this time' },
    { label: 'Camera check', value: passed === null ? NOT_MEASURED : passed ? 'Passed' : 'Needs a change' },
    { label: 'First lamp post (start line)', value: lineText(flag(raw, 'line1Seen'), completed) },
    { label: 'Second lamp post (finish line)', value: lineText(flag(raw, 'line2Seen'), completed) },
    { label: 'Followed between the posts', value: tracked === null ? NOT_MEASURED : tracked ? 'All the way' : 'Lost for a moment' },
    { label: 'Feet in the picture', value: feet === null ? NOT_MEASURED : feet ? 'Yes' : 'Sometimes cut off' },
    { label: 'Time between the posts', value: time === null ? NOT_MEASURED : `${time.toFixed(1)} s · practice, not scored` },
    { label: 'Walking speed', value: speed === null ? NOT_MEASURED : `${speed.toFixed(2)} m/s · practice, not scored` },
    { label: 'Stops between the posts', value: stops === null ? NOT_MEASURED : String(stops) },
    { label: 'Walks started', value: String(num(raw, 'attempts') ?? 0) },
  ];
  return rows;
}

/**
 * The verdict a practice level shows in place of a score: "Practice done."
 * and the one most useful thing for the camera set-up, or why the walk was
 * not read.
 */
export function walkPracticeVerdict(raw: Record<string, unknown>): PracticeVerdict {
  const completed = flag(raw, 'walkCompleted') === true;
  const reasons = Array.isArray(raw.failReasons) ? (raw.failReasons as string[]) : [];
  const band = 'Practice · not scored';
  if (!completed) {
    const last = reasons[reasons.length - 1];
    let line = 'Set the camera on its side and stand about three metres back, so both lamp posts fit in the picture with room beyond them, then walk it again.';
    if (last === 'missedLine1') line = 'The camera did not see you reach the first lamp post. Start on the glowing start mark, and step a little further back from the camera for the camera check, so there is room beyond the posts.';
    else if (last === 'lost') line = 'The camera lost you between the lamp posts. Light the room from the front, not from a window behind you, and walk straight across, the same distance from the camera as where you stood.';
    else if (last === 'turnedBack' || last === 'incomplete') line = 'Walk all the way along the path, past the second lamp post, without turning back.';
    else if (last === 'implausible') line = 'Walk at your usual, everyday pace. No running.';
    return { headline: 'Practice not finished.', line, band };
  }
  if (flag(raw, 'line1Seen') === false) {
    return { headline: 'Practice done.', line: 'The first lamp post was right at the edge of the picture. Stand a little further back from the camera for the camera check before Level 2.', band };
  }
  if (flag(raw, 'line2Seen') === false) {
    return { headline: 'Practice done.', line: 'The second lamp post was right at the edge of the picture. Stand a little further back from the camera for the camera check before Level 2.', band };
  }
  if (flag(raw, 'trackedThrough') === false) {
    return { headline: 'Practice done.', line: 'The camera lost you for a moment between the lines. Light from the front helps, and fitted clothes.', band };
  }
  if (flag(raw, 'feetInView') === false) {
    return { headline: 'Practice done.', line: 'Your feet were sometimes cut off. Tilt the phone down a little, or move it back towards three metres.', band };
  }
  return { headline: 'Practice done.', line: 'The camera saw the whole walk. Level 2 times it: the same walk, at your everyday pace, twice.', band };
}

// ───────────────────────────────────────────────────────────────────────────
// Level 2 · The Lamp Lighter's Walk (scored)
// ───────────────────────────────────────────────────────────────────────────

const BAND_TEXT_SPEED: Record<number, string> = {
  5: '1.30 m/s or more',
  4: '1.15–1.29 m/s',
  3: '1.00–1.14 m/s',
  2: '0.80–0.99 m/s',
  1: 'under 0.80 m/s',
};

const BAND_TEXT_STOPS: Record<number, string> = {
  5: 'no stops',
  4: '1 stop',
  3: '2 stops',
  2: '3 stops',
  1: '4 or more stops',
};

const SEX_WORD: Record<string, string> = { M: 'men', W: 'women' };

function sexOf(raw: Record<string, unknown>): NormSex {
  return raw.sex === 'M' || raw.sex === 'W' ? raw.sex : null;
}

function stopsText(n: number): string {
  return n === 0 ? 'no stops' : n === 1 ? '1 stop' : `${n} stops`;
}

/** "Typical for women 70–79 is 1.13 m/s." — or the men's and women's rows when no sex was given. */
export function walkTypicalLine(age: number, sex: NormSex): string {
  const t = typicalUsualSpeed(age, sex);
  if (t) return `Typical for ${SEX_WORD[sex as string]} ${t.ages} is ${t.text} m/s.`;
  const m = typicalUsualSpeed(age, 'M')!;
  const w = typicalUsualSpeed(age, 'W')!;
  return `Typical at ${m.ages} is ${m.text} m/s for men and ${w.text} m/s for women.`;
}

function walksOf(raw: Record<string, unknown>): Array<{ timeSec: number; speedMps: number; stops: number }> {
  if (!Array.isArray(raw.walks)) return [];
  return (raw.walks as unknown[]).filter((w): w is { timeSec: number; speedMps: number; stops: number } => {
    const o = w as Record<string, unknown>;
    return !!o && typeof o.timeSec === 'number' && typeof o.speedMps === 'number' && typeof o.stops === 'number';
  });
}

/** The "What we measured" rows for Level 2. */
export function walkL2MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const speed = num(raw, 'usualSpeedMps');
  const age = num(raw, 'ageAtPlay');
  const sex = sexOf(raw);
  const walks = walksOf(raw);
  const best = num(raw, 'bestWalk');
  const stops = num(raw, 'stops');
  const sb = num(raw, 'speedBand');
  const yb = num(raw, 'steadyBand');
  const pre = num(raw, 'preConditionedScore');
  const factor = num(raw, 'ageFactor');
  const passed = flag(raw, 'cameraCheckPassed');
  const cohort = typeof raw.cohort === 'string' ? raw.cohort : null;

  const rows: MeasuredRow[] = [
    {
      label: 'Usual walking speed',
      value: speed === null ? NOT_MEASURED : `${speed.toFixed(2)} m/s · ${walks.length >= 2 ? 'the better of 2 walks' : 'the one walk read'}`,
    },
  ];
  if (age !== null) {
    rows.push({ label: 'Typical for your age', value: `${walkTypicalLine(age, sex)} Under ${lowSpeedCut(age).toFixed(1)} m/s is low.` });
  }
  for (let i = 0; i < 2; i++) {
    const w = walks[i];
    const star = best === i + 1 && walks.length > 1 ? ' · counts' : '';
    rows.push({
      label: `Walk ${i + 1}`,
      value: w ? `${w.timeSec.toFixed(2)} s · ${w.speedMps.toFixed(2)} m/s · ${stopsText(w.stops)}${star}` : 'Not read this time',
    });
  }
  rows.push(
    { label: 'Stops in the walk that counts', value: stops === null ? NOT_MEASURED : String(stops) },
    { label: 'Hand on the wall', value: 'Not measured · the camera reads stops only' },
    { label: 'How much · speed band', value: sb === null ? NOT_MEASURED : `${sb} of 5 · ${BAND_TEXT_SPEED[sb]}` },
    { label: 'How steady · stops band', value: yb === null ? NOT_MEASURED : `${yb} of 5 · ${BAND_TEXT_STOPS[yb]}` },
    { label: 'Score before age', value: pre === null ? NOT_MEASURED : `${pre} of 100 · speed 70%, steadiness 30%` },
    {
      label: 'Age factor',
      value: factor === null
        ? NOT_MEASURED
        : `× ${factor.toFixed(2)} · ${sex ? `${SEX_WORD[sex]} ` : ''}${cohort ?? ''} · published norms${sex ? '' : ', the smaller row (no sex given)'}`,
    },
    { label: 'Camera check', value: passed === null ? NOT_MEASURED : passed ? 'Passed' : 'Needs a change' },
    { label: 'Walks started', value: String(num(raw, 'attempts') ?? 0) },
  );
  const reasons = Array.isArray(raw.failReasons) ? (raw.failReasons as string[]) : [];
  if (walks.length < 2 && reasons.length > 0) {
    rows.push({ label: 'What to change', value: FIX_LINE[reasons[reasons.length - 1]] ?? FIX_LINE.notSeen });
  }
  return rows;
}

/** For a walk the camera could not read: the one change most likely to help. */
const FIX_LINE: Record<string, string> = {
  notSeen: 'Set the camera on its side and stand about three metres back, so both lamp posts fit in the picture.',
  missedLine1: 'Turn the phone a little towards the start of the path, and start a full metre behind the first line.',
  lost: 'Light the room from the front, not from a window behind you, and walk straight across at the same distance from the camera as where you stood.',
  turnedBack: 'Walk all the way past the second lamp post before turning round.',
  incomplete: 'Walk all the way past the second lamp post, to the end of the path.',
  implausible: 'Walk at your usual, everyday pace. No running.',
};

/** The score card's takeaway for Level 2: the speed, the stops, the published comparison. */
export function walkL2Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const speed = num(raw, 'usualSpeedMps') ?? 0;
  const stops = num(raw, 'stops') ?? 0;
  const age = num(raw, 'ageAtPlay') ?? 65;
  const sex = sexOf(raw);
  const low = lowSpeedCut(age);
  const tip = `${walkTypicalLine(age, sex)} Under ${low.toFixed(1)} m/s is low.`;
  return {
    kind: 'reading',
    headline: `${speed.toFixed(2)} m/s, everyday pace`,
    stat: {
      value: String(stops),
      label: 'Stops',
      note: stops === 0 ? 'Walked straight through' : 'In the timed 2 m',
      tone: stops === 0 ? 'good' : 'watch',
    },
    tip,
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Level 3 · Before the Bells Ring (scored)
// ───────────────────────────────────────────────────────────────────────────

const BAND_TEXT_FAST: Record<number, string> = {
  5: '2.00 m/s or more',
  4: '1.60–1.99 m/s',
  3: '1.20–1.59 m/s',
  2: '0.80–1.19 m/s',
  1: 'under 0.80 m/s',
};

const BAND_TEXT_RESERVE: Record<number, string> = {
  5: '0.60 m/s or more',
  4: '0.45–0.59 m/s',
  3: '0.30–0.44 m/s',
  2: '0.15–0.29 m/s',
  1: 'under 0.15 m/s',
};

interface WalkRow { pace: string; timeSec: number; speedMps: number; stops: number }

function walksWithPace(raw: Record<string, unknown>): WalkRow[] {
  if (!Array.isArray(raw.walks)) return [];
  return (raw.walks as unknown[]).filter((w): w is WalkRow => {
    const o = w as Record<string, unknown>;
    return !!o && typeof o.pace === 'string' && typeof o.timeSec === 'number' && typeof o.speedMps === 'number' && typeof o.stops === 'number';
  });
}

/** "+0.55 m/s" — the reserve with its sign. */
export function reserveText(r: number): string {
  const v = Math.round(r * 100) / 100;
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)} m/s`;
}

/** For a fast walk the camera could not read: the one change most likely to help. */
const FIX_LINE_FAST: Record<string, string> = {
  ...FIX_LINE,
  implausible: 'Walk as fast as is safe, with no running.',
  ran: 'Walk as fast as is safe, with no running: one foot always on the ground.',
};

/** The "What we measured" rows for Level 3. */
export function walkL3MeasuredRows(raw: Record<string, unknown>): MeasuredRow[] {
  const fast = num(raw, 'fastSpeedMps');
  const usual = num(raw, 'usualSpeedMps');
  const reserve = num(raw, 'reserveMps');
  const age = num(raw, 'ageAtPlay');
  const sex = sexOf(raw);
  const walks = walksWithPace(raw);
  const usualWalk = walks.find(w => w.pace === 'usual') ?? null;
  const fastWalks = walks.filter(w => w.pace === 'fast');
  const best = num(raw, 'bestFastWalk');
  const stops = num(raw, 'stops');
  const sb = num(raw, 'speedBand');
  const rb = num(raw, 'reserveBand');
  const pre = num(raw, 'preConditionedScore');
  const factor = num(raw, 'ageFactor');
  const passed = flag(raw, 'cameraCheckPassed');
  const cohort = typeof raw.cohort === 'string' ? raw.cohort : null;

  const rows: MeasuredRow[] = [
    {
      label: 'Fast walking speed',
      value: fast === null ? NOT_MEASURED : `${fast.toFixed(2)} m/s · ${fastWalks.length >= 2 ? 'the better of 2 fast walks' : 'the one fast walk read'}`,
    },
    { label: 'Everyday walking speed', value: usual === null ? NOT_MEASURED : `${usual.toFixed(2)} m/s · the walk at your usual pace` },
    {
      label: 'Gait speed reserve',
      value: reserve === null ? NOT_MEASURED : `${reserveText(reserve)} · fast minus everyday, the speed you have in hand`,
    },
  ];
  if (age !== null) {
    rows.push({ label: 'Typical everyday speed for your age', value: `${walkTypicalLine(age, sex)} Under ${lowSpeedCut(age).toFixed(1)} m/s is low.` });
  }
  rows.push({
    label: 'Everyday walk',
    value: usualWalk ? `${usualWalk.timeSec.toFixed(2)} s · ${usualWalk.speedMps.toFixed(2)} m/s · ${stopsText(usualWalk.stops)}` : 'Not read this time',
  });
  for (let i = 0; i < 2; i++) {
    const w = fastWalks[i];
    const star = best === i + 1 && fastWalks.length > 1 ? ' · counts' : '';
    rows.push({
      label: `Fast walk ${i + 1}`,
      value: w ? `${w.timeSec.toFixed(2)} s · ${w.speedMps.toFixed(2)} m/s · ${stopsText(w.stops)}${star}` : 'Not read this time',
    });
  }
  rows.push(
    { label: 'How much · fast speed band', value: sb === null ? NOT_MEASURED : `${sb} of 5 · ${BAND_TEXT_FAST[sb]}` },
    { label: 'How steady · reserve band', value: rb === null ? NOT_MEASURED : `${rb} of 5 · ${BAND_TEXT_RESERVE[rb]}` },
    { label: 'Score before age', value: pre === null ? NOT_MEASURED : `${pre} of 100 · fast speed 70%, reserve 30%` },
    {
      label: 'Age factor',
      value: factor === null ? NOT_MEASURED : `× ${factor.toFixed(2)} · ${cohort ?? ''} · Isotropy Age Standard, Timing table`,
    },
    { label: 'Stops in the fast walk that counts', value: stops === null ? NOT_MEASURED : `${stops} · reported, not scored` },
    { label: 'Camera check', value: passed === null ? NOT_MEASURED : passed ? 'Passed' : 'Needs a change' },
    { label: 'Walks started', value: String(num(raw, 'attempts') ?? 0) },
  );
  const reasons = Array.isArray(raw.failReasons) ? (raw.failReasons as string[]) : [];
  if (fastWalks.length < 2 && reasons.length > 0) {
    const last = reasons[reasons.length - 1];
    rows.push({ label: 'What to change', value: (usualWalk ? FIX_LINE_FAST[last] : FIX_LINE[last]) ?? FIX_LINE.notSeen });
  }
  return rows;
}

/** The score card's takeaway for Level 3: "Fast 1.85 m/s, usual 1.30 m/s: a reserve of 0.55 m/s." */
export function walkL3Takeaway(raw: Record<string, unknown>): ScoreCardTakeaway {
  const fast = num(raw, 'fastSpeedMps') ?? 0;
  const usual = num(raw, 'usualSpeedMps') ?? 0;
  const reserve = num(raw, 'reserveMps') ?? 0;
  const r = Math.round(reserve * 100) / 100;
  return {
    kind: 'reading',
    headline: `${fast.toFixed(2)} m/s, as fast as is safe`,
    stat: {
      value: reserveText(r).replace(' m/s', ''),
      label: 'Reserve, m/s',
      // Band 3 or better (0.30 m/s and more) is speed in hand.
      note: r >= 0.3 ? 'Speed in hand' : 'Little to spare',
      tone: r >= 0.3 ? 'good' : 'watch',
    },
    tip: r >= 0
      ? `Fast ${fast.toFixed(2)} m/s, usual ${usual.toFixed(2)} m/s: a reserve of ${r.toFixed(2)} m/s.`
      : `Fast ${fast.toFixed(2)} m/s, usual ${usual.toFixed(2)} m/s: the fast walk was ${Math.abs(r).toFixed(2)} m/s slower.`,
  };
}
