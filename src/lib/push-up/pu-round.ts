/**
 * pu-round.ts — the round of the wall push-up in the old akhada at Kolhapur
 * (Push-up Test, Level 1, "Warm-Up at the Akhada Wall"): Ustad shows the
 * dand, the player stands with the hands on the wall and the arms straight,
 * the dhol counts three, then as many push-ups as the player can, each clean
 * one beating the big dhol (Code X p.159: "Body straight; elbows reach 90°.
 * As many as you can").
 *
 *   intro → show → ready → count → set → bas → ending
 *
 * The push-ups are read by the DandCounter (pu-counter.ts) from the elbow of
 * the arm nearer the phone, chosen at the camera check, and the line of the
 * body from the shoulder through the hip to the ankle (or the knee).
 *
 * When the set ends. Code X gives Level 1 no time and no end rule beyond "as
 * many as you can". The set ends [added]:
 *   - when the player rests: no push-up under way for REST_END_MS after the
 *     last one (before the first, FIRST_WAIT_MS, with reminders); the rest
 *     shows on screen as it runs;
 *   - when the player steps back from the wall (the hands leave it) for
 *     AWAY_MS between push-ups;
 *   - when the camera loses the player for UNSEEN_END_MS;
 *   - and, whatever happens, after SET_MAX_MS.
 * Nothing about it is timed for the score: the count is the result.
 *
 * On the mat (Levels 2 and 3, `script.posture = 'floor'`; Code X p.159:
 * "Keep going without stopping"; "The test ends at the first push-up with a
 * broken body line (hip sag or pike) or a rest"):
 *   - the line from the shoulder through the hip to the knee is watched every
 *     frame of the set; closing more than BREAK_DEG from how the player held
 *     it at the camera check, for BREAK_MS, once the first push-up has
 *     started, ends the set ('bodyLine': the hips sagged or piked). The
 *     push-up under way then is not counted. A much bigger closing (the hips
 *     sat back towards the heels) is a rest [added];
 *   - a rest is shorter than at the wall: no push-up moving for
 *     FLOOR_REST_END_MS ends the set (shown from FLOOR_REST_SHOW_MS) [added:
 *     the source gives no time for "a rest"];
 *   - getting up off the hands (the hands or the knees moving off their
 *     places, or kneeling up) for AWAY_MS ends it ('up').
 * The thresholds are mine [added]; the source names the rule, not the
 * tolerance.
 *
 * On the toes (Level 3, `script.support = 'toes'`; Code X p.159: "On the
 * mat, hands under the shoulders, on the toes"; Build Spec B5: "body
 * straight from head to heels"), the same rules, and one more: the knees
 * coming down to the mat (the knee within KNEE_DOWN_TR of the trunk, or
 * KNEE_DOWN_FRAC of its camera-check height, above the hands; or the leg
 * folding at the knee) for BREAK_MS once the first push-up has started breaks
 * the line from head to heels and ends the set ('bodyLine', 'knees') [added:
 * the source says "a broken body line"]. Before the first push-up it is a
 * reminder to get up on the toes. The line itself is still read from the
 * shoulder through the hip to the knee: in a plank the leg is straight, so
 * the hips sagging or piking close that angle just as they close the one to
 * the ankle, and the knee reads far steadier than the foot (Build Spec A8).
 *
 * Time runs on a PausableClock. A pause during the set stops every timer and
 * drops the push-up under way; a pause while getting ready goes back to
 * getting ready.
 */
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import { HoldTracker } from '@/lib/game/calibration-hold';
import {
  ARM_IDX, IDX, LEG_IDX, LEG_VIS, LandmarkSmoother, armSeen, bodyLineDeg, clamp01, depthFrac, elbowAngleDeg, hipOffLine, inclineDeg,
  kneeAboveHand, kneeAngleDeg, vis,
  type ArmSide, type Lm, type P, type PuPosture, type PuSupport, type VisibleFrame,
} from './pu-geometry';
import { DEPTH_DEG, DandCounter, allPushUps, deepPushUps, type DandEvent, type DandEventKind, type DandTally } from './pu-counter';
import type { PuCalibration, PuFrameCallback } from './pu-calibration';
import {
  cancelAllSpeech, playCompleteChime, sfxBell, sfxBent, sfxCheer, sfxCountBeat, sfxDhol, sfxDholRoll, sfxShallow, speak,
} from './akhada-audio';

export type { DandEventKind };

export const INTRO_MS = 4600;
export const SHOW_MS = 6800;
/** Hands on the wall, arms straight, this long: then the count. */
export const READY_STILL_MS = 700;
export const READY_GRACE_MS = 200;
/** Never seen ready in this long: the round ends. */
export const READY_GIVE_UP_MS = 45000;
export const COUNT_BEATS = 3;
export const BEAT_MS = 900;
/** No push-up under way this long after the last: the rest shows. */
export const REST_SHOW_MS = 2400;
/** …and this long: the set ends. */
export const REST_END_MS = 6000;
/** Before the first push-up, the set waits this long for it (with reminders). */
export const FIRST_WAIT_MS = 15000;
export const FIRST_HINT_MS = 5000;
/** The hands off the wall this long between push-ups: the player stepped back, the set ends. */
export const AWAY_MS = 1500;
/** The player out of sight this long: the set ends. */
export const UNSEEN_END_MS = 8000;
/** The set ends after this long, whatever happens. */
export const SET_MAX_MS = 180000;
/** Out of sight this long during the set: the player is told. */
export const LOST_TELL_MS = 1200;
/** Spoken hints at most this often. */
export const HINT_GAP_MS = 3500;
/** Ustad's bell, before the ending card. */
export const BAS_MS = 2600;
export const ENDING_MS = 7800;
/** Held still part way down a push-up, the rest that ends the set is this much longer. */
export const MID_REP_EXTRA_MS = 2000;
// -- on the mat [added: the source names the rules, not the times] --
/** No push-up moving this long after the last: the rest shows. */
export const FLOOR_REST_SHOW_MS = 2000;
/** ...and this long: the set ends ("without stopping"). */
export const FLOOR_REST_END_MS = 4500;
export const FLOOR_MID_REP_EXTRA_MS = 1500;
/** The body line closing this far from the camera check's, held BREAK_MS, is a broken line: the set ends. */
export const BREAK_DEG = 25;
export const BREAK_MS = 500;
/** From this far it is a warning. */
export const WARN_DEG = 14;
/** Closing this far is not a sag or a pike but sitting back on the heels: a rest. */
export const SIT_BACK_DEG = 55;
/** Kneeling up: the line from the knee to the shoulder steeper than this. */
const KNEEL_UP_DEG = 68;
// -- on the toes [added] --
/** The knees down on the mat: the knee at most this share of the trunk above the hands... */
export const KNEE_DOWN_TR = 0.1;
/** ...or at most this share of how high it was above them at the camera check (at the bottom of a push-up it is about half). */
export const KNEE_DOWN_FRAC = 0.3;
/** ...or the leg folded at the knee past this (the knees down and the hips back). */
export const KNEE_FOLD_DEG = 135;

/** The elbow moving this much counts as activity (the rest timer starts again). */
const ACTIVITY_DEG = 9;
const MAX_DT_MS = 250;

export type PuStage = 'intro' | 'show' | 'ready' | 'count' | 'set' | 'bas' | 'ending';
export type HudTone = 'calm' | 'good' | 'warn';
/** How the set ended. On the mat: 'bodyLine' (the hips sagged or piked), 'up' (got up off the hands). */
export type SetEnd = 'rest' | 'stepBack' | 'lost' | 'time' | 'notReady' | 'bodyLine' | 'up';
/** How the body line broke, on the mat: the hips sagged or piked, or (on the toes) the knees came down. */
export type BreakKind = 'sag' | 'pike' | 'knees';

/** What a level gives the round. */
export interface PuLevelScript {
  level: number;
  levelName: string;
  /** Ustad's welcome, said as the akhada appears. */
  welcome: string;
  /** How he shows the dand. */
  show: string;
  /** Said as the player gets ready. */
  readyLine: string;
  /** Said when the set ends with push-ups counted. */
  doneLine: string;
  /** Said when the round ends with none. */
  notDoneLine: string;
  /** Standing at a wall (Level 1, the default) or on the mat (Levels 2 and 3). */
  posture?: PuPosture;
  /** On the mat: on the knees (Level 2, the default) or the toes (Level 3). */
  support?: PuSupport;
}

export interface PuHud {
  stage: PuStage;
  eyebrow: string;
  message: string;
  tone: HudTone;
  /** The count before the set: 3, 2, 1, then 0 for "Go!". */
  count: number;
  /** 0..1 of the hands-on-the-wall hold before the count. */
  readyFrac: number;
  /** Push-ups counted (to 90°, body straight). */
  dands: number;
  shallow: number;
  bent: number;
  /** Every push-up judged. */
  all: number;
  /** The player seen this moment. */
  tracking: boolean;
  /** Bumped on every push-up event. */
  eventKey: number;
  lastEvent: DandEventKind | null;
  /** 0..1 of the rest that ends the set (0 while working). */
  restFrac: number;
  /** Whole seconds left of the rest, while it shows. */
  restLeft: number;
  /** Seconds of the set so far. */
  setSec: number;
  /** Set at the ending: the set ran. */
  completed: boolean | null;
  /** How the set ended, once it has. */
  endedBy: SetEnd | null;
  side: ArmSide | null;
  /** On the mat: 0..1 of the way from the warning to a broken line (0 while the line is good). */
  lineWarn: number;
  /** On the mat: how the line broke, when it ended the set. */
  breakKind: BreakKind | null;
}

/** What the painted akhada reads every frame (not React state). Points in raw frame shares. */
export interface PuView {
  /** Real time of this reading (performance.now()). */
  at: number;
  seen: boolean;
  shoulder: P;
  elbow: P;
  wrist: P;
  hand: P;
  hip: P;
  nose: P;
  /** The knee and ankle on the near side, when seen. */
  knee: P | null;
  ankle: P | null;
  angle: number | null;
  /** 0 arms straight .. 1 a right angle at the elbow. */
  depth: number;
  /** The body line closed past the allowance in the push-up under way. */
  bent: boolean;
  /** The body line this frame, degrees, and as the player stood. */
  body: number | null;
  restBody: number | null;
  /** 0..1 of the way to a broken line (the closing over BREAK_DEG); 0 when not read. */
  lineFrac: number;
  /** On the mat: which way the hips are off the line, 1 sagging, -1 piked, 0 on it or not read. */
  lineSide: -1 | 0 | 1;
  /** On the toes: the knees are down on the mat this moment. */
  kneesDown: boolean;
  stage: PuStage;
}

export interface PuEventRecord {
  /** Seconds after "Go!", one decimal. */
  t: number;
  kind: DandEventKind;
  /** The smallest elbow angle of that push-up, whole degrees. */
  minDeg: number;
  /** The most the body line closed, whole degrees. */
  bendDeg: number;
}

export interface PuRoundSummary {
  side: ArmSide | null;
  facing: 1 | -1 | null;
  /** The set ran (the count reached "Go!" and the set ended on its own). */
  completed: boolean;
  endedBy: SetEnd | null;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** Seconds the set ran, one decimal (null when it never started). */
  setSec: number | null;
  tally: DandTally;
  /** All push-ups judged, and those whose elbows reached 90°. */
  all: number;
  deep: number;
  /** Share of the set in which the elbow angle was read, 0..1 (null when the set never ran). */
  elbowReadShare: number | null;
  /** Share of the set in which the body line was read, 0..1 (null when the set never ran). */
  bodyReadShare: number | null;
  /** Seconds of the set with the arm out of sight, one decimal. */
  lostSec: number;
  restAngle: number | null;
  topDeg: number | null;
  restBody: number | null;
  via: 'ankle' | 'knee' | null;
  pauseCount: number;
  events: PuEventRecord[];
  posture: PuPosture;
  /** On the mat: on the knees or the toes (at the wall, 'toes'). */
  support: PuSupport;
  /** On the mat: how the body line broke, when it ended the set. */
  breakKind: BreakKind | null;
  /** On the mat: the rest that ended the set was sitting back on the heels. */
  satBack: boolean;
}

export interface PuRoundCallbacks<Raw> {
  startDetectionLoop: (cb: PuFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: PuHud) => void;
  onView?: (view: PuView) => void;
  onComplete: (raw: Raw) => void;
}

export interface PuRoundOptions {
  /** Clock override for tests (real time; the round pauses on top of it). */
  now?: NowFn;
  /** Speak the lines (default true). */
  voice?: boolean;
  /** Draw the pose skeleton on the canvas (development). */
  debugPose?: boolean;
}

export interface PuRoundEngine extends PausableActivity {
  startGame: (cal: PuCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
  summary: () => PuRoundSummary;
}

/** The numbers the wrestlers call, in English (Ustad's count). */
const NUMBER_WORDS = [
  'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
  'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
];
export const LINE_SHALLOW = 'Lower until your elbows make a right angle.';
export const LINE_BENT = 'Keep your body straight, like a plank of teak.';
export const LINE_SHORT_TOP = 'Push all the way back, arms straight.';
export const LINE_LOST = 'Stay side-on, so the camera can see you.';
export const LINE_FIRST = 'Bend your elbows and bring your chest towards the wall.';
export const LINE_REST = 'Another one if you can. If you rest, Ustad ends the set.';
export const LINE_GO = 'Go!';
export const LINE_BELL = 'Shabaash!';
// On the mat.
export const LINE_F_SHORT_TOP = 'Push all the way up, arms straight.';
export const LINE_F_FIRST = 'Bend your elbows and lower your chest towards the mat.';
export const LINE_F_REST = 'Keep going! A rest ends the set.';
export const LINE_F_WARN = 'Keep one straight line, head to knees!';
export const LINE_F_SAG = 'Bas! Your hips dropped.';
export const LINE_F_PIKE = 'Bas! Your hips rose.';
export const LINE_F_SAT = 'Bas! You sat back to rest.';
export const LINE_F_UP = 'Bas! You came up off the mat.';
// On the toes.
export const LINE_T_WARN = 'Keep one straight line, head to heels!';
export const LINE_T_TOES = 'Up on your toes, knees off the mat.';
export const LINE_T_KNEES = 'Bas! Your knees came down.';

export function initialPuHud(script: PuLevelScript): PuHud {
  return {
    stage: 'intro',
    eyebrow: script.levelName,
    message: script.welcome,
    tone: 'calm',
    count: COUNT_BEATS,
    readyFrac: 0,
    dands: 0,
    shallow: 0,
    bent: 0,
    all: 0,
    tracking: true,
    eventKey: 0,
    lastEvent: null,
    restFrac: 0,
    restLeft: 0,
    setSec: 0,
    completed: null,
    endedBy: null,
    side: null,
    lineWarn: 0,
    breakKind: null,
  };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The words Ustad says for a counted dand. */
export function countWord(n: number): string {
  return NUMBER_WORDS[n - 1] ?? String(n);
}

/**
 * Build the round for a level.
 *
 * @param finishRaw Turns the round's summary into the level's raw data.
 */
export function createPuRound<Raw>(
  script: PuLevelScript,
  callbacks: PuRoundCallbacks<Raw>,
  finishRaw: (summary: PuRoundSummary) => Raw,
  options: PuRoundOptions = {},
): PuRoundEngine {
  const realNow: NowFn = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const clock = new PausableClock(realNow);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const readyHold = new HoldTracker(READY_STILL_MS, READY_GRACE_MS);
  const floor = script.posture === 'floor';
  const posture: PuPosture = floor ? 'floor' : 'wall';
  const toes = floor && script.support === 'toes';
  const support: PuSupport = floor ? (toes ? 'toes' : 'knees') : 'toes';
  const lineWarnText = toes ? LINE_T_WARN : LINE_F_WARN;
  const restShowMs = floor ? FLOOR_REST_SHOW_MS : REST_SHOW_MS;
  const restEndMs = floor ? FLOOR_REST_END_MS : REST_END_MS;
  const midRepExtraMs = floor ? FLOOR_MID_REP_EXTRA_MS : MID_REP_EXTRA_MS;
  const lineShortTop = floor ? LINE_F_SHORT_TOP : LINE_SHORT_TOP;
  const lineFirst = floor ? LINE_F_FIRST : LINE_FIRST;
  const lineRest = floor ? LINE_F_REST : LINE_REST;

  let running = false;
  let finished = false;
  let cal: PuCalibration | null = null;
  let counter: DandCounter | null = null;
  let stage: PuStage = 'intro';
  let stageAt = 0;
  let startAt = 0;
  let lastMs = 0;
  let setAt = 0;
  let setStarted = false;
  let setMs = 0;
  let readMs = 0;
  let bodyMs = 0;
  let lostMs = 0;
  let unseenSince: number | null = null;
  let awaySince: number | null = null;
  let lastActivity = 0;
  let activityAngle: number | null = null;
  let anyRep = false;
  let firstHints = 0;
  let restHinted = false;
  let lastHintAt = -1e9;
  let beatsPlayed = 0;
  let endedBy: SetEnd | null = null;
  let resumeTo: 'ready' | 'set' | null = null;
  let angles: number[] = [];
  /** On the mat: the last few body-line readings (a median against stray frames), the broken line's timer and which way it broke. */
  let bodies: number[] = [];
  let breakSince: number | null = null;
  let breakOff = 0;
  let breakKind: BreakKind | null = null;
  let sitBack = false;
  let lastOff: number | null = null;
  /** On the toes: since when the knees have been down, and whether they are this frame. */
  let kneesSince: number | null = null;
  let kneesNow = false;
  let events: PuEventRecord[] = [];
  let hud: PuHud = initialPuHud(script);
  let lastHudKey = '';
  let eventKey = 0;

  const say = (text: string, priority: 'high' | 'normal' = 'normal') => {
    if (options.voice !== false && text) speak(text, priority);
  };

  function emitHud(patch: Partial<PuHud>): void {
    hud = { ...hud, ...patch };
    const key = [
      hud.stage, hud.message, hud.tone, hud.count, hud.readyFrac.toFixed(2), hud.dands, hud.shallow, hud.bent, hud.tracking, hud.eventKey,
      hud.restFrac.toFixed(2), hud.restLeft, hud.setSec, hud.completed, hud.eyebrow, hud.endedBy, hud.side, hud.lineWarn.toFixed(1), hud.breakKind,
    ].join('|');
    if (key === lastHudKey) return;
    lastHudKey = key;
    callbacks.onHUDUpdate(hud);
  }

  function enter(next: PuStage, now: number): void {
    stage = next;
    stageAt = now;
  }

  function hint(text: string, now: number, tone: HudTone = 'warn'): void {
    emitHud({ message: text, tone });
    if (now - lastHintAt >= HINT_GAP_MS) {
      lastHintAt = now;
      say(text);
    }
  }

  // ── reading the body ──────────────────────────────────────────────────
  /** The elbow angle, with a median of three against a single stray frame. */
  function readAngle(lm: readonly Lm[], aspect: number): number | null {
    if (!cal) return null;
    const a = elbowAngleDeg(lm, aspect, cal.side, cal.forearm * 0.3);
    if (a === null) {
      angles = [];
      return null;
    }
    angles.push(a);
    if (angles.length > 3) angles.shift();
    const sorted = [...angles].sort((x, y) => x - y);
    return sorted[sorted.length >> 1];
  }

  function readBody(lm: readonly Lm[], aspect: number): number | null {
    if (!cal || !cal.via) return null;
    const b = bodyLineDeg(lm, aspect, cal.side, cal.via);
    if (!floor) return b;
    // On the mat a broken line ends the set: a median of five against a stray frame.
    if (b === null) {
      bodies = [];
      return null;
    }
    bodies.push(b);
    if (bodies.length > 5) bodies.shift();
    const sorted = [...bodies].sort((x, y) => x - y);
    return sorted[sorted.length >> 1];
  }

  /** How far the body line has closed from the camera check's, degrees, or null when not read. */
  function closedBy(body: number | null): number | null {
    if (!cal || cal.restBody === null || body === null) return null;
    return Math.max(0, cal.restBody - body);
  }

  /** On the mat: the hands and the knees still on their places, leaning on the hands (not kneeling up). */
  function onMat(lm: readonly Lm[], aspect: number): boolean {
    if (!cal) return false;
    const a = ARM_IDX[cal.side];
    const g = LEG_IDX[cal.side];
    if (vis(lm[a.wrist]) < 0.4) return false;
    const TR = cal.TR;
    if (Math.abs(lm[a.wrist].x - cal.wrist.x) * aspect > 0.55 * TR || Math.abs(lm[a.wrist].y - cal.wrist.y) > 0.4 * TR) return false;
    if (vis(lm[g.knee]) >= LEG_VIS) {
      if (cal.knee && (Math.abs(lm[g.knee].x - cal.knee.x) * aspect > 0.7 * TR || Math.abs(lm[g.knee].y - cal.knee.y) > 0.45 * TR)) return false;
      if (inclineDeg(lm[g.knee], lm[a.shoulder], aspect) > KNEEL_UP_DEG) return false;
    }
    return true;
  }

  /**
   * On the toes: are the knees down on the mat? Null when the knee is not
   * seen. Read from the knee's height above the hands, against how high it
   * was at the camera check, and from the leg folding at the knee.
   */
  function kneesDown(lm: readonly Lm[], aspect: number): boolean | null {
    if (!cal || !toes) return null;
    const g = LEG_IDX[cal.side];
    const a = ARM_IDX[cal.side];
    if (vis(lm[g.knee]) < LEG_VIS || vis(lm[a.wrist]) < 0.4) return null;
    const fold = kneeAngleDeg(lm, aspect, cal.side);
    if (fold !== null && fold < KNEE_FOLD_DEG) return true;
    const calUp = cal.knee ? cal.wrist.y - cal.knee.y : 0;
    return kneeAboveHand(lm, cal.side) <= Math.max(KNEE_DOWN_TR * cal.TR, KNEE_DOWN_FRAC * calUp);
  }

  /** In position for the push-up: hands on the wall, or on the mat (on the toes, the knees up). */
  function inPosition(lm: readonly Lm[], aspect: number): boolean {
    if (!floor) return handsOnWall(lm, aspect);
    return onMat(lm, aspect) && !(toes && kneesDown(lm, aspect) === true);
  }

  /** Are the hands still on the wall: the wrist near where it rested, not drawn back or dropped? */
  function handsOnWall(lm: readonly Lm[], aspect: number): boolean {
    if (!cal) return false;
    const a = ARM_IDX[cal.side];
    if (vis(lm[a.wrist]) < 0.4) return false;
    const armLen = cal.upperArm + cal.forearm;
    const back = (cal.wallX - lm[a.wrist].x) * aspect * cal.facing;
    const drop = Math.abs(lm[a.wrist].y - cal.wrist.y);
    return back <= 0.45 * armLen && drop <= 0.6 * cal.TR;
  }

  function emitView(lm: readonly Lm[] | null, seen: boolean, angle: number | null, body: number | null): void {
    if (!callbacks.onView || !cal) return;
    const c = cal;
    const top = counter?.topDeg ?? 150;
    if (!lm) {
      callbacks.onView({
        at: realNow(), seen: false, shoulder: c.shoulder, elbow: c.elbow, wrist: c.wrist, hand: c.wrist, hip: c.hip, nose: c.nose,
        knee: c.knee, ankle: c.ankle, angle: null, depth: 0, bent: false, body: null, restBody: c.restBody, lineFrac: 0, lineSide: 0,
        kneesDown: false, stage,
      });
      return;
    }
    const closed = closedBy(body);
    const a = ARM_IDX[c.side];
    const g = LEG_IDX[c.side];
    const p = (i: number): P => ({ x: lm[i].x, y: lm[i].y });
    const wrist = p(a.wrist);
    const elbow = p(a.elbow);
    const hand = vis(lm[a.index]) >= 0.5 ? p(a.index) : { x: wrist.x + (wrist.x - elbow.x) * 0.3, y: wrist.y + (wrist.y - elbow.y) * 0.3 };
    callbacks.onView({
      at: realNow(), seen, shoulder: p(a.shoulder), elbow, wrist, hand, hip: p(a.hip), nose: p(IDX.NOSE),
      knee: vis(lm[g.knee]) >= LEG_VIS ? p(g.knee) : null, ankle: vis(lm[g.ankle]) >= LEG_VIS ? p(g.ankle) : null,
      angle, depth: depthFrac(angle, top, DEPTH_DEG), bent: !!counter?.bentNow || (floor && breakSince !== null), body, restBody: c.restBody,
      lineFrac: closed === null ? 0 : clamp01(closed / BREAK_DEG),
      lineSide: lastOff === null || Math.abs(lastOff) < 0.02 * c.TR ? 0 : lastOff > 0 ? 1 : -1, kneesDown: kneesNow, stage,
    });
  }

  // ── stages ────────────────────────────────────────────────────────────
  function enterReady(now: number): void {
    enter('ready', now);
    readyHold.reset();
    counter?.reset();
    emitHud({ stage: 'ready', eyebrow: 'Get ready', message: script.readyLine, tone: 'calm', readyFrac: 0, count: COUNT_BEATS });
    say(script.readyLine);
  }

  function enterCount(now: number): void {
    enter('count', now);
    beatsPlayed = 0;
    emitHud({ stage: 'count', eyebrow: 'Get ready', message: 'Ustad raises his hand…', tone: 'calm', count: COUNT_BEATS, readyFrac: 1 });
  }

  function enterSet(now: number): void {
    enter('set', now);
    setAt = now;
    setStarted = true;
    lastActivity = now;
    activityAngle = null;
    unseenSince = null;
    awaySince = null;
    anyRep = false;
    firstHints = 0;
    restHinted = false;
    breakSince = null;
    breakOff = 0;
    counter?.reset();
    sfxDholRoll();
    say(LINE_GO, 'high');
    emitHud({ stage: 'set', eyebrow: 'Dand!', message: 'Down to a right angle, then push all the way back.', tone: 'good', count: 0, restFrac: 0, restLeft: 0 });
  }

  function endSet(now: number, why: SetEnd): void {
    endedBy = why;
    setMs = now - setAt;
    enter('bas', now);
    sfxBell();
    const t = counter?.counts();
    const n = t?.dands ?? 0;
    if (n > 0) setTimeout(() => sfxCheer(true), 450);
    // On the mat Ustad says why the set ended, then the count.
    const why1 = !floor ? null
      : why === 'bodyLine' ? (breakKind === 'knees' ? LINE_T_KNEES : breakKind === 'pike' ? LINE_F_PIKE : LINE_F_SAG)
        : why === 'up' ? LINE_F_UP
          : why === 'rest' && sitBack ? LINE_F_SAT : null;
    const tail = n > 0 ? `${LINE_BELL} ${n} ${n === 1 ? 'dand' : 'dands'}.` : null;
    const msg = why1
      ? [why1, tail].filter(Boolean).join(' ')
      : why === 'time' ? 'Bas! That is the set.' : tail ?? 'Bas! Rest now.';
    say(msg, 'high');
    emitHud({ stage: 'bas', eyebrow: 'Bas!', message: msg, tone: n > 0 ? 'good' : 'calm', restFrac: 0, restLeft: 0, endedBy: why, breakKind, lineWarn: 0 });
  }

  /** On the mat: the body line broke (or the player sat back): the set ends. */
  function endOnLine(now: number, closed: number): void {
    if (closed >= SIT_BACK_DEG) {
      sitBack = true;
      breakKind = null;
      endSet(now, 'rest');
      return;
    }
    breakKind = breakOff < 0 ? 'pike' : 'sag';
    endSet(now, 'bodyLine');
  }

  function enterEnding(now: number): void {
    enter('ending', now);
    setTimeout(() => playCompleteChime(), 300);
    const t = counter?.counts();
    const completed = setStarted && endedBy !== 'notReady';
    const counted = completed && !!t && allPushUps(t) > 0;
    const msg = counted ? script.doneLine : script.notDoneLine;
    say(msg);
    emitHud({
      stage: 'ending', eyebrow: counted ? 'Shabaash!' : 'Not finished', message: msg, tone: counted ? 'good' : 'calm', completed, endedBy,
    });
  }

  function record(ev: DandEvent, now: number): void {
    if (!counter) return;
    events.push({ t: round1(Math.max(0, ev.t - setAt) / 1000), kind: ev.kind, minDeg: Math.round(ev.minAngle), bendDeg: Math.round(ev.bendDeg) });
    eventKey++;
    const t = counter.counts();
    const counts = { dands: t.dands, shallow: t.shallow, bent: t.bent, all: allPushUps(t) };
    switch (ev.kind) {
      case 'dand':
        sfxDhol();
        if (t.dands % 5 === 0) setTimeout(() => sfxCheer(false), 120);
        say(countWord(t.dands), 'high');
        lastHintAt = now;
        emitHud({
          ...counts, eventKey, lastEvent: 'dand', tone: 'good',
          message: t.dands % 5 === 0 ? `${t.dands}! The wrestlers roar.` : floor ? 'Down to a right angle, then all the way up.' : 'Down to a right angle, then all the way back.',
        });
        break;
      case 'shallow':
        sfxShallow();
        emitHud({ ...counts, eventKey, lastEvent: 'shallow' });
        hint(LINE_SHALLOW, now);
        break;
      case 'bent':
        sfxBent();
        emitHud({ ...counts, eventKey, lastEvent: 'bent' });
        if (floor) {
          // On the mat a push-up with a broken body line ends the set.
          breakOff = lastOff ?? 1;
          endOnLine(now, ev.bendDeg);
          return;
        }
        hint(LINE_BENT, now);
        break;
      case 'shortTop':
        emitHud({ eventKey, lastEvent: 'shortTop' });
        hint(lineShortTop, now);
        break;
    }
  }

  function processSet(lm: readonly Lm[] | null, seen: boolean, angle: number | null, body: number | null, aspect: number, now: number, dt: number): void {
    if (!counter) return;
    const elapsed = now - setAt;
    if (seen && angle !== null) readMs += dt;
    if (seen && body !== null) bodyMs += dt;
    if (!seen) {
      lostMs += dt;
      if (unseenSince === null) unseenSince = now;
    } else {
      unseenSince = null;
    }

    const before = counter.phase;
    const ev = counter.update(now, lm && seen && angle !== null ? { angle, body } : null);
    if (counter.inRep) anyRep = true;
    // Activity: the push-up moving on, or the elbow moving.
    const moved = angle !== null && (activityAngle === null || Math.abs(angle - activityAngle) >= ACTIVITY_DEG);
    if (counter.phase !== before || moved) {
      if (counter.phase !== before || activityAngle !== null) lastActivity = now;
      if (angle !== null) activityAngle = angle;
      restHinted = false;
    }
    if (ev) {
      record(ev, now);
      if (stage !== 'set') return;
    }

    // ── the end of the set ────────────────────────────────────────────
    if (elapsed >= SET_MAX_MS) {
      endSet(now, 'time');
      return;
    }
    if (unseenSince !== null && now - unseenSince >= UNSEEN_END_MS) {
      endSet(now, 'lost');
      return;
    }
    // On the toes: the knees coming down break the line from head to heels (once a push-up has started).
    if (toes) {
      if (kneesNow) {
        if (kneesSince === null) kneesSince = now;
        if (now - kneesSince >= BREAK_MS && anyRep) {
          const closed = closedBy(body);
          if (closed !== null && closed >= SIT_BACK_DEG) {
            sitBack = true;
            breakKind = null;
            endSet(now, 'rest');
          } else {
            breakKind = 'knees';
            endSet(now, 'bodyLine');
          }
          return;
        }
      } else kneesSince = null;
    }
    // On the mat: the body line, every frame. It ends the set once a push-up has started; before that, a warning.
    let lineWarn = 0;
    if (floor) {
      const closed = seen ? closedBy(body) : null;
      if (closed !== null && closed > BREAK_DEG) {
        if (breakSince === null) {
          breakSince = now;
          breakOff = 0;
        }
        breakOff += lastOff ?? 0;
        if (now - breakSince >= BREAK_MS && anyRep) {
          endOnLine(now, closed);
          return;
        }
      } else breakSince = null;
      if (closed !== null) lineWarn = clamp01((closed - WARN_DEG) / (BREAK_DEG - WARN_DEG));
      if (lineWarn > 0) hint(lineWarnText, now);
      else if (toes && kneesNow && !anyRep) hint(LINE_T_TOES, now);
    }

    const away = seen && !!lm && !counter.inRep && !inPosition(lm, aspect);
    if (away) {
      if (awaySince === null) awaySince = now;
      if (now - awaySince >= AWAY_MS && anyRep) {
        endSet(now, floor ? 'up' : 'stepBack');
        return;
      }
    } else awaySince = null;

    // A rest ends the set; held still part way down, a little later.
    const idle = now - lastActivity;
    const restEnd = !anyRep ? FIRST_WAIT_MS : counter.inRep ? restEndMs + midRepExtraMs : restEndMs;
    if (idle >= restEnd) {
      endSet(now, unseenSince !== null ? 'lost' : 'rest');
      return;
    }

    const setSec = Math.floor(elapsed / 1000);
    const lost = unseenSince !== null && now - unseenSince >= LOST_TELL_MS;
    if (lost) {
      hint(LINE_LOST, now);
      emitHud({ tracking: false, restFrac: 0, restLeft: 0, setSec, lineWarn: 0 });
      return;
    }
    // Before the first push-up: reminders, no rest shown.
    if (!anyRep) {
      const due = Math.floor(idle / FIRST_HINT_MS);
      if (due > firstHints) {
        firstHints = due;
        hint(lineFirst, now, 'calm');
      }
      emitHud({ tracking: true, restFrac: 0, restLeft: 0, setSec, lineWarn });
      return;
    }
    // Resting: the rest shows as it runs out.
    if (idle >= restShowMs) {
      const frac = Math.min(1, (idle - restShowMs) / (restEnd - restShowMs));
      if (!restHinted) {
        restHinted = true;
        hint(counter.inRep ? lineShortTop : lineRest, now, 'calm');
      }
      emitHud({ tracking: true, restFrac: frac, restLeft: Math.max(1, Math.ceil((restEnd - idle) / 1000)), setSec, lineWarn });
      return;
    }
    emitHud({ tracking: true, restFrac: 0, restLeft: 0, setSec, lineWarn });
  }

  function summary(): PuRoundSummary {
    const t: DandTally = counter ? { ...counter.counts() } : { dands: 0, shallow: 0, bent: 0, shortTops: 0, deepest: null, straightest: null };
    const ran = setStarted ? (stage === 'set' ? clock.nowMs() - setAt : setMs) : 0;
    return {
      side: cal?.side ?? null,
      facing: cal?.facing ?? null,
      completed: setStarted && endedBy !== null && endedBy !== 'notReady',
      endedBy,
      elapsedSec: round1((clock.nowMs() - startAt) / 1000),
      setSec: setStarted ? round1(ran / 1000) : null,
      tally: {
        ...t,
        deepest: t.deepest === null ? null : Math.round(t.deepest),
        straightest: t.straightest === null ? null : Math.round(t.straightest),
      },
      all: allPushUps(t),
      deep: deepPushUps(t),
      elbowReadShare: setStarted && ran > 0 ? Math.max(0, Math.min(1, readMs / ran)) : null,
      bodyReadShare: setStarted && ran > 0 ? Math.max(0, Math.min(1, bodyMs / ran)) : null,
      lostSec: round1(lostMs / 1000),
      restAngle: cal ? Math.round(cal.restAngle) : null,
      topDeg: counter ? Math.round(counter.topDeg) : null,
      restBody: cal?.restBody == null ? null : Math.round(cal.restBody),
      via: cal?.via ?? null,
      pauseCount: clock.pauseCount(),
      events: events.slice(),
      posture,
      support,
      breakKind,
      satBack: sitBack,
    };
  }

  function finish(): void {
    if (finished) return;
    finished = true;
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    callbacks.onComplete(finishRaw(summary()));
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;
    framingProbe.sample(realNow(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;
    const now = clock.nowMs();
    const dt = Math.min(MAX_DT_MS, Math.max(0, now - lastMs));
    lastMs = now;
    const aspect = w / Math.max(1, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();
    const seen = !!lm && !!cal && armSeen(lm, cal.side);
    const angle = seen && lm ? readAngle(lm, aspect) : null;
    if (!seen) {
      angles = [];
      bodies = [];
    }
    const body = seen && lm ? readBody(lm, aspect) : null;
    lastOff = floor && seen && lm && cal ? hipOffLine(lm, aspect, cal.side, 'knee') : null;
    kneesNow = toes && seen && !!lm && kneesDown(lm, aspect) === true;

    if (resumeTo) {
      const to = resumeTo;
      resumeTo = null;
      if (to === 'ready') enterReady(now);
      else {
        counter?.reset();
        lastActivity = now;
        awaySince = null;
        unseenSince = null;
        breakSince = null;
        kneesSince = null;
        bodies = [];
      }
    }

    const since = now - stageAt;
    switch (stage) {
      case 'intro':
        if (since >= INTRO_MS) {
          enter('show', now);
          emitHud({ stage: 'show', eyebrow: 'Watch Ustad', message: script.show, tone: 'calm' });
          say(script.show);
        }
        break;
      case 'show':
        if (since >= SHOW_MS) enterReady(now);
        break;
      case 'ready': {
        const closed = floor ? closedBy(body) : null;
        const lineOk = !floor || closed === null || closed < WARN_DEG;
        const ok = seen && !!lm && angle !== null && !!counter && angle >= counter.topDeg && inPosition(lm, aspect) && lineOk && !kneesNow;
        const st = readyHold.update(now, ok);
        if (st.done) {
          enterCount(now);
          break;
        }
        if (since >= READY_GIVE_UP_MS) {
          endedBy = 'notReady';
          enterEnding(now);
          break;
        }
        emitHud({
          readyFrac: st.frac, tracking: seen,
          message: !seen ? LINE_LOST : kneesNow ? LINE_T_TOES : lineOk ? script.readyLine : lineWarnText, tone: seen && lineOk && !kneesNow ? 'calm' : 'warn',
          lineWarn: closed === null ? 0 : clamp01((closed - WARN_DEG) / (BREAK_DEG - WARN_DEG)),
        });
        break;
      }
      case 'count': {
        const beat = Math.floor(since / BEAT_MS);
        while (beatsPlayed < Math.min(beat + 1, COUNT_BEATS)) {
          beatsPlayed++;
          sfxCountBeat(false);
          if (beatsPlayed === 1) say('Ready…');
        }
        if (since >= COUNT_BEATS * BEAT_MS) {
          enterSet(now);
          break;
        }
        emitHud({ count: COUNT_BEATS - Math.min(COUNT_BEATS - 1, beat), tracking: seen });
        break;
      }
      case 'set':
        processSet(lm, seen, angle, body, aspect, now, dt);
        break;
      case 'bas':
        if (since >= BAS_MS) enterEnding(now);
        break;
      case 'ending':
        if (since >= ENDING_MS) {
          finish();
          return;
        }
        break;
    }
    if (!running) return;

    emitView(lm, seen, angle, body);
    ctx.clearRect(0, 0, w, h);
    if (lm && options.debugPose) drawSkeleton(ctx, lm, w, h);
  }

  const engine: PuRoundEngine = {
    startGame(calData: PuCalibration) {
      cal = calData;
      counter = new DandCounter({
        restAngle: calData.restAngle, restBody: calData.restBody, ...(floor ? { bendDeg: BREAK_DEG, bendMs: BREAK_MS } : {}),
      });
      running = true;
      finished = false;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      readyHold.reset();
      startAt = clock.nowMs();
      lastMs = startAt;
      setAt = 0;
      setStarted = false;
      setMs = 0;
      readMs = 0;
      bodyMs = 0;
      lostMs = 0;
      unseenSince = null;
      awaySince = null;
      endedBy = null;
      resumeTo = null;
      angles = [];
      bodies = [];
      breakSince = null;
      breakOff = 0;
      breakKind = null;
      sitBack = false;
      lastOff = null;
      kneesSince = null;
      kneesNow = false;
      events = [];
      eventKey = 0;
      lastHudKey = '';
      lastHintAt = -1e9;
      hud = { ...initialPuHud(script), side: calData.side };
      enter('intro', startAt);
      registerPausableActivity(engine);
      say(script.welcome);
      emitHud({ stage: 'intro', eyebrow: script.levelName, message: script.welcome, tone: 'calm', side: calData.side });
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },
    // The round reads only angles and its own calibration: the visible frame does not change them.
    setVisibleFrame() {},
    summary,
    pause() {
      if (!running || clock.isPaused()) return;
      clock.pause();
      cancelAllSpeech();
      if (stage === 'ready' || stage === 'count') resumeTo = 'ready';
      else if (stage === 'set') resumeTo = 'set';
    },
    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      lastMs = clock.nowMs();
    },
    isPaused() {
      return clock.isPaused();
    },
    framing(): FramingState {
      return framingProbe.state(realNow());
    },
  };
  return engine;
}

/** Development only: the pose skeleton. */
function drawSkeleton(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28],
  ];
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 255, 200, 0.85)';
  ctx.lineWidth = 3;
  for (const [a, b] of pairs) {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.restore();
}
