/**
 * monsoon-march-summary.ts — the raw-data fields of a march on the spot
 * (Level 1, First Showers), from the round's steps, stretches and splashes.
 * Pure.
 *
 * What the doctor sees, from the source document: the step count in two
 * minutes; the knee lift for the left and the right leg, and how many steps
 * cleared the water line on each side; the step rhythm (how even the time
 * between steps is); the borrowed movement (trunk lean, hip hitch); the drift
 * from the starting spot; the first 30 seconds against the last 30; left
 * against right throughout.
 *
 * Level 3 adds its holds: "time on one leg for each side, and settling time
 * when the foot comes down". The time spent holding a knee up through a wave
 * is left out of the step rhythm (a held knee is a wait, not an uneven step).
 *
 * A measure the run did not produce is left out (an optional field absent),
 * never written as zero. A real count of zero is zero.
 */
import { median, round1, type Side } from './monsoon-geometry';
import type { MarchStep } from './monsoon-march';
import type { MarchSplashEntry, MarchStepEntry, MarchStretch, MarchWaveRecord, MonsoonMarchScript } from './monsoon-march-round';

/** A gap between steps longer than this is a rest, not part of the rhythm, ms. */
export const RHYTHM_MAX_GAP_MS = 3000;
/** Fewer gaps than this and the rhythm is not read. */
const RHYTHM_MIN_GAPS = 4;
/** The first and the last this many seconds are compared ... */
const END_SEC = 30;
/** ... once the march lasted at least this long. */
const ENDS_MIN_SEC = 60;

export interface MarchSummary {
  /** The water line: % of the way from kneecap to hip. */
  linePct: number;
  /** The march asked for, and the march played (play clock), seconds. */
  marchTargetSec: number;
  marchSec: number;
  stretchesPlanned: number;
  stretchesFiled: number;
  /** Ten-second stretches with no splash, and stretches spent resting (fewer than four steps). */
  dryStretches: number;
  restedStretches: number;
  /** Every step, and each leg's. */
  steps: number;
  stepsLeft: number;
  stepsRight: number;
  /** Steps whose knee rose over the water line. */
  stepsCleared: number;
  clearedLeft: number;
  clearedRight: number;
  /** Splashes: a knee under the line, the feet off the spot, a lurch. */
  splashes: number;
  lowKnee: number;
  lowKneeLeft: number;
  lowKneeRight: number;
  offSpot: number;
  stumbles: number;
  /** Peak knee lift per step, median, % of the way from kneecap to hip. */
  kneeLiftPct?: number;
  kneeLiftLeftPct?: number;
  kneeLiftRightPct?: number;
  /** Steps a minute over the march. */
  cadenceSpm?: number;
  /** The time from one step to the next, median, seconds (rests left out). */
  stepIntervalSec?: number;
  /** How uneven that time is: its spread against its mean, % (lower is more even). */
  rhythmCvPct?: number;
  /** The first 30 seconds against the last 30: steps, knee lift and rhythm. */
  first30Steps?: number;
  last30Steps?: number;
  first30KneePct?: number;
  last30KneePct?: number;
  first30RhythmCvPct?: number;
  last30RhythmCvPct?: number;
  /** Borrowed movement, median of each step's peak, degrees: overall and lifting each knee. */
  trunkLeanDeg?: number;
  trunkLeanLeftDeg?: number;
  trunkLeanRightDeg?: number;
  hipHitchDeg?: number;
  hipHitchLeftDeg?: number;
  hipHitchRightDeg?: number;
  /** How far the feet wandered sideways from the starting spot: the largest, and on average, % of leg length. */
  driftMaxPct?: number;
  driftMeanPct?: number;
  /** The jalebi box's dry meter at the end, 0..100. */
  dryMeter: number;
  cleanRun: 0 | 1;
  baseScore: number;
  stretchLog: MarchStretch[];
  splashLog: MarchSplashEntry[];
  stepLog: MarchStepEntry[];
  /*
   * Level 3 only (the waves); absent at Levels 1 and 2. "Standing on the
   * left" is the left leg stood on while the right knee is held up.
   */
  /** How long each knee had to be held up, seconds. */
  holdAskedSec?: number;
  wavesPlanned?: number;
  wavesFiled?: number;
  /** Waves waited out with the knee held up the whole time, all and per standing leg (and how many waves each leg stood). */
  holdsOk?: number;
  holdsOkStandLeft?: number;
  holdsOkStandRight?: number;
  wavesStandLeft?: number;
  wavesStandRight?: number;
  /** Waves not waited out: the foot came down before the wave had passed, or never went up. */
  footDowns?: number;
  /** Time on one leg: the longest unbroken hold of each wave, averaged per standing leg, seconds. */
  holdSecStandLeft?: number;
  holdSecStandRight?: number;
  /** Settling after the foot came down from a full hold, median per standing leg, seconds. */
  settleSecStandLeft?: number;
  settleSecStandRight?: number;
  waveLog?: MarchWaveRecord[];
}

export interface MarchSummaryInput {
  script: MonsoonMarchScript;
  /** The play clock when the drum started (null if the march never began), and how long it lasted, ms. */
  marchAt: number | null;
  marchedMs: number;
  steps: readonly MarchStep[];
  stretches: readonly MarchStretch[];
  splashLog: readonly MarchSplashEntry[];
  /** The feet's drift from the spot: the largest, and the sum and number of frames for its mean, LL. */
  maxDrift: number | null;
  driftSum: number;
  driftFrames: number;
  dryMeter: number;
  ceiling: number;
  /** Level 3: the waves filed, and the play-clock spans they took. */
  waves?: readonly MarchWaveRecord[];
  waveSpans?: readonly { from: number; to: number }[];
}

/** Play-clock spans left out of the rhythm (Level 3's waves). */
type Spans = readonly { from: number; to: number }[];

function med1(values: readonly number[]): number | undefined {
  const m = median(values);
  return m === null ? undefined : round1(m);
}

function mean1(values: readonly number[]): number | undefined {
  return values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : undefined;
}

/** The gaps from one step's start to the next, rests and waves left out, ms. */
function gapsOf(starts: readonly number[], spans: Spans = []): number[] {
  const out: number[] = [];
  for (let i = 1; i < starts.length; i++) {
    const a = starts[i - 1];
    const b = starts[i];
    const g = b - a;
    // A gap that touches a wave holds a knee up, not an even step.
    if (spans.some(s => s.from <= b && s.to >= a)) continue;
    if (g > 0 && g <= RHYTHM_MAX_GAP_MS) out.push(g);
  }
  return out;
}

/** The spread of the gaps between steps against their mean, %; undefined with too few gaps. */
export function rhythmCv(starts: readonly number[], spans: Spans = []): number | undefined {
  const gaps = gapsOf(starts, spans);
  if (gaps.length < RHYTHM_MIN_GAPS) return undefined;
  const m = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - m) * (b - m), 0) / gaps.length);
  return m > 0 ? round1((sd / m) * 100) : undefined;
}

export function summarizeMarch(i: MarchSummaryInput): MarchSummary {
  const at = i.marchAt ?? 0;
  const planned = Math.max(1, Math.round(i.script.marchMs / i.script.stretchMs));
  const marchSec = round1(Math.max(0, i.marchedMs) / 1000);
  const steps = [...i.steps].sort((a, b) => a.startAt - b.startAt);
  const on = (foot: Side) => steps.filter(s => s.foot === foot);
  const lift = (ss: readonly MarchStep[]) => med1(ss.map(s => s.peakFrac * 100));
  const lean = (ss: readonly MarchStep[]) => med1(ss.map(s => s.leanDeg));
  const hitch = (ss: readonly MarchStep[]) => med1(ss.map(s => s.hitchDeg));
  const lows = i.splashLog.filter(s => s.type === 'lowKnee');
  const waves = i.script.waves ? i.waves ?? [] : null;
  const spans = i.waveSpans ?? [];
  const wavePoints = waves ? waves.reduce((a, w) => a + w.points, 0) : 0;
  const baseScore = Math.min(i.ceiling, Math.round(i.stretches.reduce((a, s) => a + s.points, 0) + wavePoints));
  const rested = i.stretches.filter(s => s.rested).length;
  const wavesPlanned = i.script.waves?.length ?? 0;
  const allHeld = !waves || (waves.length === wavesPlanned && waves.every(w => w.held));

  const out: MarchSummary = {
    linePct: Math.round(i.script.lineFrac * 100),
    marchTargetSec: Math.round(i.script.marchMs / 1000),
    marchSec,
    stretchesPlanned: planned,
    stretchesFiled: i.stretches.length,
    dryStretches: i.stretches.filter(s => s.dry).length,
    restedStretches: rested,
    steps: steps.length,
    stepsLeft: on('left').length,
    stepsRight: on('right').length,
    stepsCleared: steps.filter(s => s.cleared).length,
    clearedLeft: on('left').filter(s => s.cleared).length,
    clearedRight: on('right').filter(s => s.cleared).length,
    splashes: i.splashLog.length,
    lowKnee: lows.length,
    lowKneeLeft: lows.filter(s => s.foot === 'left').length,
    lowKneeRight: lows.filter(s => s.foot === 'right').length,
    offSpot: i.splashLog.filter(s => s.type === 'offSpot').length,
    stumbles: i.splashLog.filter(s => s.type === 'stumble').length,
    dryMeter: Math.max(0, Math.min(100, Math.round(i.dryMeter))),
    cleanRun: i.stretches.length === planned && i.splashLog.length === 0 && rested === 0 && allHeld ? 1 : 0,
    baseScore,
    stretchLog: i.stretches.map(s => ({ ...s })),
    splashLog: i.splashLog.map(s => ({ ...s })),
    stepLog: steps.map(s => ({
      t: round1((s.startAt - at) / 1000),
      foot: s.foot,
      liftPct: round1(s.peakFrac * 100),
      cleared: s.cleared,
      upSec: round1((s.endAt - s.startAt) / 1000),
      leanDeg: round1(s.leanDeg),
      hitchDeg: round1(s.hitchDeg),
    })),
  };

  const set = (key: keyof MarchSummary, v: number | undefined) => {
    if (v !== undefined && Number.isFinite(v)) (out as unknown as Record<string, number>)[key] = v;
  };
  set('kneeLiftPct', lift(steps));
  set('kneeLiftLeftPct', lift(on('left')));
  set('kneeLiftRightPct', lift(on('right')));
  if (marchSec > 0 && steps.length > 0) set('cadenceSpm', round1(steps.length / (marchSec / 60)));
  const starts = steps.map(s => s.startAt);
  const gaps = gapsOf(starts, spans);
  if (gaps.length >= RHYTHM_MIN_GAPS) set('stepIntervalSec', med1(gaps.map(g => g / 1000)));
  set('rhythmCvPct', rhythmCv(starts, spans));
  if (marchSec >= ENDS_MIN_SEC) {
    const first = steps.filter(s => s.startAt - at < END_SEC * 1000);
    const last = steps.filter(s => s.startAt - at >= (marchSec - END_SEC) * 1000);
    set('first30Steps', first.length);
    set('last30Steps', last.length);
    set('first30KneePct', lift(first));
    set('last30KneePct', lift(last));
    set('first30RhythmCvPct', rhythmCv(first.map(s => s.startAt), spans));
    set('last30RhythmCvPct', rhythmCv(last.map(s => s.startAt), spans));
  }
  set('trunkLeanDeg', lean(steps));
  set('trunkLeanLeftDeg', lean(on('left')));
  set('trunkLeanRightDeg', lean(on('right')));
  set('hipHitchDeg', hitch(steps));
  set('hipHitchLeftDeg', hitch(on('left')));
  set('hipHitchRightDeg', hitch(on('right')));
  if (i.maxDrift !== null) set('driftMaxPct', round1(i.maxDrift * 100));
  if (i.driftFrames > 0) set('driftMeanPct', round1((i.driftSum / i.driftFrames) * 100));

  if (waves) {
    const standing = (leg: Side) => waves.filter(w => w.standLeg === leg);
    const settles = (ws: readonly MarchWaveRecord[]) => ws.flatMap(w => (w.settleSec !== undefined ? [w.settleSec] : []));
    set('holdAskedSec', round1((i.script.holdMs ?? 3000) / 1000));
    set('wavesPlanned', wavesPlanned);
    set('wavesFiled', waves.length);
    set('holdsOk', waves.filter(w => w.held).length);
    set('holdsOkStandLeft', standing('left').filter(w => w.held).length);
    set('holdsOkStandRight', standing('right').filter(w => w.held).length);
    set('wavesStandLeft', standing('left').length);
    set('wavesStandRight', standing('right').length);
    set('footDowns', i.splashLog.filter(s => s.type === 'footDown').length);
    set('holdSecStandLeft', mean1(standing('left').map(w => w.heldSec)));
    set('holdSecStandRight', mean1(standing('right').map(w => w.heldSec)));
    set('settleSecStandLeft', med1(settles(standing('left'))));
    set('settleSecStandRight', med1(settles(standing('right'))));
    out.waveLog = waves.map(w => ({ ...w }));
  }
  return out;
}
