/**
 * curl-round.ts — the round every Arm Curl level plays at Raman Chettan's
 * chai stall: Chettan shows the pour, the player lets the arm hang straight,
 * a three-beat count, then thirty seconds of curls, each full one pouring a
 * glass of frothy pulled tea (Code X p.130: "Curl fully up and down for 30 s").
 *
 *   intro → show → ready → count → pour → time → ending           (one arm)
 *   intro → show → ready → count → pour → time
 *         → switch → ready → count → pour → time → ending         (each arm)
 *
 * The curls are read by the CurlCounter (curl-counter.ts) from the elbow of
 * the arm nearer the phone, chosen at the camera check. Level 1 is practice
 * (Code X p.131) and reads one arm. From Level 2 every arm takes a turn
 * (Code X p.130: "30 s per arm"; Build Spec B4 L2: "Switch the weight to the
 * other hand and repeat the 30 s").
 *
 * Between arms. The phone sees the player side-on, so only the arm nearer it
 * can be read; the other is hidden behind the body. The chair's back legs
 * stay against the wall (Build Spec A7), so the chair cannot be turned round:
 * the player puts the jug down, moves the phone to their other side, and sits
 * back down with the jug in the other hand [added: the source says only
 * "Switch the weight to the other hand"]. The `switch` stage then runs the
 * same camera check again, asking for the OTHER arm nearer the phone, and its
 * calibration is the one the second arm is read against. While the phone is
 * being moved nobody is in the picture, so the round tells the shell its
 * framing is unknown (no "nobody in frame" pause); a pause pressed meanwhile
 * still works as usual.
 *
 * What the round does not stop for: the thirty seconds run on whatever
 * happens (Code X gives a fixed 30 s). The arm out of sight drops the curl
 * under way and says so; the time out of sight is recorded.
 *
 * Time runs on a PausableClock. A pause during the pour stops the thirty
 * seconds and drops the curl under way; a pause while getting ready goes back
 * to getting ready; a pause between arms starts that camera check again.
 */
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  ARM_IDX, FULL_FRAME, IDX, LandmarkSmoother, armSeen, elbowAngleDeg, liftFrac, trunkLeanDeg, upperArmDeg, vis,
  type ArmSide, type Lm, type P, type VisibleFrame,
} from './curl-geometry';
import { CurlCounter, FULL_DEG, type CurlEvent, type CurlEventKind } from './curl-counter';

export type { CurlEventKind };
import { CHECK_LABELS, CurlCalSampler, MSG_HOLD, type CurlCalibration, type CurlFrameCallback } from './curl-calibration';
import {
  cancelAllSpeech, playCalibrationBeep, playCompleteChime, sfxCountBeat, sfxDribble, sfxPour, sfxSplash, sfxStationChime, sfxTrainHorn,
  sfxWhistle, speak,
} from './chai-audio';

export const INTRO_MS = 4600;
export const SHOW_MS = 5600;
/** The arm hanging straight this long, then the count. */
export const READY_STILL_MS = 600;
export const READY_GRACE_MS = 200;
/** Never seen ready in this long: the round ends (practice not finished). */
export const READY_GIVE_UP_MS = 40000;
export const COUNT_BEATS = 3;
export const BEAT_MS = 900;
export const TIME_MS = 1800;
export const ENDING_MS = 7200;
/** The arm unseen this long during the pour: the player is told. */
export const LOST_TELL_MS = 1200;
/** No curl started in this long during the pour: a reminder. */
export const IDLE_HINT_MS = 4500;
/** Spoken hints at most this often. */
export const HINT_GAP_MS = 3500;
/** Between arms: the camera check for the other arm is not accepted before this (the instructions are heard first). */
export const SWITCH_MIN_MS = 2500;
/** Between arms: the other arm never checked in this long, the round ends with the first arm only. */
export const SWITCH_GIVE_UP_MS = 150000;
const MAX_DT_MS = 250;

export type CurlStage = 'intro' | 'show' | 'ready' | 'count' | 'pour' | 'time' | 'switch' | 'ending';
export type HudTone = 'calm' | 'good' | 'warn';
export type CurlEndedEarly = 'notReady' | 'noSecondArm';

/** What a level gives the round. */
export interface CurlLevelScript {
  level: number;
  levelName: string;
  /** Seconds of curls (each arm). */
  pourSec: number;
  /** Chettan's welcome, said as the stall appears. */
  welcome: string;
  /** How he shows the pour. */
  show: string;
  /** Said at the end. */
  doneLine: string;
  /** Arms read in turn (default 1: the arm nearer the phone). */
  arms?: 1 | 2;
  /** Between arms: what to do (said once as the switch starts). */
  switchLine?: string;
  /** Said as the second arm's turn begins. */
  secondArmLine?: string;
  /** The ending's eyebrow, finished or not (default the practice wording). */
  endEyebrow?: { done: string; notDone: string };
  /** Said at an ending that did not finish (default the practice wording). */
  notDoneLine?: string;
}

/** One arm's counts, for the slate. */
export interface ArmTally {
  side: ArmSide;
  pours: number;
  dribbles: number;
  splashes: number;
}

export interface CurlHud {
  stage: CurlStage;
  eyebrow: string;
  message: string;
  tone: HudTone;
  /** Seconds of the pour left, one decimal. */
  secLeft: number;
  pourSec: number;
  /** The count before the pour: 3, 2, 1, then 0 for "Pour!". */
  count: number;
  /** 0..1 of the arm held straight before the count. */
  readyFrac: number;
  /** This arm's counts. */
  pours: number;
  dribbles: number;
  splashes: number;
  /** The arm seen this moment. */
  tracking: boolean;
  /** Bumped on every curl event. */
  eventKey: number;
  lastEvent: CurlEventKind | null;
  side: ArmSide | null;
  /** Set at the ending: every arm's thirty seconds ran to the end. */
  completed: boolean | null;
  /** Which arm is pouring (1-based) and how many there are. */
  armNo: number;
  arms: number;
  /** The arms already finished, in order. */
  done: ArmTally[];
  /** Between arms: 0..1 of the camera check's hold for the other arm. */
  switchFrac: number;
  /** Between arms: the camera check's checks (CHECK_LABELS order). */
  switchChecks: boolean[];
  /** Between arms: the camera check's live line. */
  switchMsg: string;
}

/** What the painted stall reads every frame (not React state). Points in raw frame shares. */
export interface CurlView {
  /** Real time of this reading (performance.now()). */
  at: number;
  seen: boolean;
  shoulder: P;
  elbow: P;
  wrist: P;
  /** The hand: the index knuckle when seen, else past the wrist along the forearm. */
  hand: P;
  hip: P;
  nose: P;
  angle: number | null;
  /** 0 straight .. 1 fully bent. */
  lift: number;
  stage: CurlStage;
}

export interface CurlEventRecord {
  /** Seconds after "Pour!", one decimal. */
  t: number;
  kind: CurlEventKind;
  /** The smallest elbow angle of that lift, whole degrees. */
  minDeg: number;
  /** Which arm (1-based); left out with one arm. */
  arm?: number;
}

/** One arm's thirty seconds. */
export interface CurlArmResult {
  side: ArmSide;
  facing: 1 | -1;
  /** The thirty seconds ran to the end. */
  completed: boolean;
  pours: number;
  dribbles: number;
  splashes: number;
  late: number;
  shortBottoms: number;
  deepestDeg: number | null;
  straightestDeg: number | null;
  /** Share of the thirty seconds in which the elbow angle was read, 0..1 (null when the pour never ran). */
  elbowReadShare: number | null;
  /** Seconds of the thirty with the arm out of sight, one decimal. */
  lostSec: number;
  restAngle: number;
  downDeg: number;
  events: CurlEventRecord[];
}

export interface CurlRoundSummary {
  /** The first arm read. */
  side: ArmSide | null;
  facing: 1 | -1 | null;
  pourSec: number;
  /** Every arm's thirty seconds ran to the end. */
  completed: boolean;
  /** Why the round ended early, if it did. */
  endedEarly: CurlEndedEarly | null;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** Totals over the arms read. */
  pours: number;
  dribbles: number;
  splashes: number;
  late: number;
  shortBottoms: number;
  deepestDeg: number | null;
  straightestDeg: number | null;
  /** Share of the pours in which the elbow angle was read, 0..1 (null when no pour ran). */
  elbowReadShare: number | null;
  /** Seconds of the pours with the arm out of sight, one decimal. */
  lostSec: number;
  restAngle: number | null;
  downDeg: number | null;
  pauseCount: number;
  events: CurlEventRecord[];
  /** Arms asked for. */
  arms: number;
  /** Each arm whose thirty seconds started, in order. */
  armResults: CurlArmResult[];
}

export interface CurlRoundCallbacks<Raw> {
  startDetectionLoop: (cb: CurlFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: CurlHud) => void;
  onView?: (view: CurlView) => void;
  /** Between arms: the other arm's camera check locked; the stall turns to face it. */
  onArm?: (cal: CurlCalibration, armNo: number) => void;
  onComplete: (raw: Raw) => void;
}

export interface CurlRoundOptions {
  /** Clock override for tests (real time; the round pauses on top of it). */
  now?: NowFn;
  /** Speak the lines (default true). */
  voice?: boolean;
  /** Draw the pose skeleton on the canvas (development). */
  debugPose?: boolean;
}

export interface CurlRoundEngine extends PausableActivity {
  startGame: (cal: CurlCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
  summary: () => CurlRoundSummary;
}

const POUR_LINES = [
  'A full glass!',
  'Lovely and frothy.',
  'Knee to shoulder. Perfect.',
  'That is a proper pour.',
  'Again, just like that.',
  'Chettan nods. Good elbow.',
];
export const LINE_DRIBBLE = 'Only a dribble. Lift all the way up to your shoulder.';
export const LINE_SPLASH = 'Splash! Keep your elbow by your side.';
export const LINE_ROCK = 'Splash! Keep your back against the chair.';
export const LINE_SHORT = 'Lower all the way down, arm straight, before the next pour.';
export const LINE_LOST = 'Turn so the camera can see your arm.';
export const LINE_IDLE = 'Keep pouring: up to your shoulder, then all the way down.';
export const LINE_READY = 'Let your arm hang straight down by your side.';
export const LINE_POUR = 'Pour!';
export const LINE_TIME = 'Time!';
export const LINE_SWITCH_DEFAULT = 'Time! Now your other arm. Put the weight down and move your phone to your other side, the same distance away. Then sit tall with the weight in your other hand, arm hanging.';
export const LINE_SECOND_DEFAULT = 'Now your other arm. Let it hang straight down by your side.';
export const LINE_NOT_DONE_DEFAULT = 'Chettan will be here tomorrow. Sit side-on to the phone and try again.';

export function initialCurlHud(script: CurlLevelScript): CurlHud {
  return {
    stage: 'intro',
    eyebrow: script.levelName,
    message: script.welcome,
    tone: 'calm',
    secLeft: script.pourSec,
    pourSec: script.pourSec,
    count: COUNT_BEATS,
    readyFrac: 0,
    pours: 0,
    dribbles: 0,
    splashes: 0,
    tracking: true,
    eventKey: 0,
    lastEvent: null,
    side: null,
    completed: null,
    armNo: 1,
    arms: script.arms ?? 1,
    done: [],
    switchFrac: 0,
    switchChecks: CHECK_LABELS.map(() => false),
    switchMsg: '',
  };
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const otherSide = (s: ArmSide): ArmSide => (s === 'left' ? 'right' : 'left');

/** One arm's turn while it runs. */
interface ArmRun {
  cal: CurlCalibration;
  counter: CurlCounter;
  pourAt: number;
  /** Set once the thirty seconds ran (ms of pour). */
  pourMs: number;
  readMs: number;
  lostMs: number;
  started: boolean;
  completed: boolean;
  events: CurlEventRecord[];
}

/**
 * Build the round for a level.
 *
 * @param finishRaw Turns the round's summary into the level's raw data.
 */
export function createCurlRound<Raw>(
  script: CurlLevelScript,
  callbacks: CurlRoundCallbacks<Raw>,
  finishRaw: (summary: CurlRoundSummary) => Raw,
  options: CurlRoundOptions = {},
): CurlRoundEngine {
  const realNow: NowFn = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const clock = new PausableClock(realNow);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const readyHold = new HoldTracker(READY_STILL_MS, READY_GRACE_MS);
  const sampler = new CurlCalSampler();
  const switchVoice = createGuidanceVoice(text => (options.voice !== false ? speak(text) : false));
  const POUR_MS = Math.max(5, script.pourSec) * 1000;
  const ARMS = script.arms ?? 1;

  let running = false;
  let finished = false;
  let vf: VisibleFrame = FULL_FRAME;
  let runs: ArmRun[] = [];
  let arm: ArmRun | null = null;
  let stage: CurlStage = 'intro';
  let stageAt = 0;
  let startAt = 0;
  let lastMs = 0;
  let unseenSince: number | null = null;
  let lastActivity = 0;
  let lastHintAt = -1e9;
  let beatsPlayed = 0;
  let endedEarly: CurlEndedEarly | null = null;
  let resumeTo: 'ready' | 'pour' | 'switch' | null = null;
  let angles: number[] = [];
  let hud: CurlHud = initialCurlHud(script);
  let lastHudKey = '';
  let eventKey = 0;
  let pourLine = 0;

  const say = (text: string, priority: 'high' | 'normal' = 'normal') => {
    if (options.voice !== false && text) speak(text, priority);
  };

  function emitHud(patch: Partial<CurlHud>): void {
    hud = { ...hud, ...patch };
    const key = [
      hud.stage, hud.message, hud.tone, hud.secLeft.toFixed(1), hud.count, hud.readyFrac.toFixed(2), hud.pours, hud.dribbles,
      hud.splashes, hud.tracking, hud.eventKey, hud.completed, hud.eyebrow, hud.armNo, hud.done.length, hud.switchFrac.toFixed(2),
      hud.switchChecks.join(''), hud.switchMsg, hud.side,
    ].join('|');
    if (key === lastHudKey) return;
    lastHudKey = key;
    callbacks.onHUDUpdate(hud);
  }

  function enter(next: CurlStage, now: number): void {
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

  function newRun(cal: CurlCalibration): ArmRun {
    return {
      cal,
      counter: new CurlCounter({ restAngle: cal.restAngle, restUpperArm: cal.restUpperArm, restLean: cal.restLean }),
      pourAt: 0,
      pourMs: 0,
      readMs: 0,
      lostMs: 0,
      started: false,
      completed: false,
      events: [],
    };
  }

  function tallyOf(run: ArmRun): ArmTally {
    const t = run.counter.counts();
    return { side: run.cal.side, pours: t.pours, dribbles: t.dribbles, splashes: t.splashes };
  }

  // ── reading the arm ───────────────────────────────────────────────────
  /** The elbow angle, with a median of three against a single stray frame. */
  function readAngle(lm: readonly Lm[], aspect: number): number | null {
    if (!arm) return null;
    const a = elbowAngleDeg(lm, aspect, arm.cal.side, arm.cal.forearm * 0.3);
    if (a === null) {
      angles = [];
      return null;
    }
    angles.push(a);
    if (angles.length > 3) angles.shift();
    const sorted = [...angles].sort((x, y) => x - y);
    return sorted[sorted.length >> 1];
  }

  function emitView(lm: readonly Lm[] | null, seen: boolean, angle: number | null): void {
    if (!callbacks.onView || !arm) return;
    const cal = arm.cal;
    if (!lm) {
      callbacks.onView({
        at: realNow(), seen: false, shoulder: cal.shoulder, elbow: cal.shoulder, wrist: cal.wrist, hand: cal.wrist,
        hip: cal.hip, nose: cal.nose, angle: null, lift: 0, stage,
      });
      return;
    }
    const a = ARM_IDX[cal.side];
    const p = (i: number): P => ({ x: lm[i].x, y: lm[i].y });
    const wrist = p(a.wrist);
    const elbow = p(a.elbow);
    let hand: P;
    if (vis(lm[a.index]) >= 0.5) hand = p(a.index);
    else hand = { x: wrist.x + (wrist.x - elbow.x) * 0.3, y: wrist.y + (wrist.y - elbow.y) * 0.3 };
    callbacks.onView({
      at: realNow(), seen, shoulder: p(a.shoulder), elbow, wrist, hand, hip: p(a.hip), nose: p(IDX.NOSE),
      angle, lift: liftFrac(angle, arm.counter.downDeg, FULL_DEG), stage,
    });
  }

  // ── stages ────────────────────────────────────────────────────────────
  function enterReady(now: number, line: string = LINE_READY): void {
    enter('ready', now);
    readyHold.reset();
    arm?.counter.reset();
    emitHud({ stage: 'ready', eyebrow: 'Get ready', message: line, tone: 'calm', readyFrac: 0, count: COUNT_BEATS });
    say(line);
  }

  function enterCount(now: number): void {
    enter('count', now);
    beatsPlayed = 0;
    emitHud({ stage: 'count', eyebrow: 'Get ready', message: 'The first glass is waiting…', tone: 'calm', count: COUNT_BEATS, readyFrac: 1 });
  }

  function enterPour(now: number): void {
    if (!arm) return;
    enter('pour', now);
    arm.pourAt = now;
    arm.started = true;
    lastActivity = now;
    unseenSince = null;
    sfxStationChime();
    say(LINE_POUR, 'high');
    emitHud({ stage: 'pour', eyebrow: 'Pour!', message: 'Knee to shoulder, elbow by your side.', tone: 'good', count: 0, secLeft: script.pourSec });
  }

  function endPour(now: number): void {
    if (!arm) return;
    arm.pourMs = POUR_MS;
    arm.completed = true;
    const late = arm.counter.finish(now);
    if (late) record(late);
    enter('time', now);
    sfxWhistle();
    say(LINE_TIME, 'high');
    const more = runs.length < ARMS;
    emitHud({
      stage: 'time', eyebrow: 'Time!',
      message: late ? 'That last one counts: it was more than halfway up.' : more ? 'That side is served. Arm down, and rest.' : 'Arm down, and rest.',
      tone: 'good', secLeft: 0,
    });
  }

  function enterSwitch(now: number): void {
    enter('switch', now);
    sampler.reset();
    switchVoice.reset();
    const line = script.switchLine ?? LINE_SWITCH_DEFAULT;
    emitHud({
      stage: 'switch', eyebrow: 'Switch hands', message: line, tone: 'calm',
      done: runs.map(tallyOf), switchFrac: 0, switchChecks: CHECK_LABELS.map(() => false), switchMsg: '', tracking: true,
    });
    say(line);
  }

  function processSwitch(lm: readonly Lm[] | null, aspect: number, now: number): void {
    if (!arm) return;
    const since = now - stageAt;
    if (since >= SWITCH_GIVE_UP_MS) {
      endedEarly = 'noSecondArm';
      enterEnding(now);
      return;
    }
    const want = otherSide(runs[0].cal.side);
    const st = sampler.step(lm, aspect, vf, now, want);
    if (since < SWITCH_MIN_MS) {
      sampler.reset();
      emitHud({ switchFrac: 0, switchChecks: st.gate.checks, switchMsg: st.gate.message === MSG_HOLD ? '' : st.gate.message });
      return;
    }
    switchVoice.say(st.gate.message === MSG_HOLD ? '' : st.gate.message, now);
    emitHud({ switchFrac: st.frac, switchChecks: st.gate.checks, switchMsg: st.gate.message });
    if (!st.cal) return;
    // The other arm is checked: its turn.
    arm = newRun(st.cal);
    runs.push(arm);
    angles = [];
    playCalibrationBeep();
    callbacks.onArm?.(st.cal, runs.length);
    emitHud({
      armNo: runs.length, side: st.cal.side, pours: 0, dribbles: 0, splashes: 0, lastEvent: null, switchFrac: 1, secLeft: script.pourSec,
    });
    enterReady(now, script.secondArmLine ?? LINE_SECOND_DEFAULT);
  }

  function enterEnding(now: number): void {
    enter('ending', now);
    sfxTrainHorn(false);
    setTimeout(() => playCompleteChime(), 900);
    const completed = runs.length === ARMS && runs.every(r => r.completed);
    const msg = completed ? script.doneLine : script.notDoneLine ?? LINE_NOT_DONE_DEFAULT;
    const eyebrow = script.endEyebrow ?? { done: 'Practice done', notDone: 'Practice not finished' };
    say(msg);
    emitHud({
      stage: 'ending', eyebrow: completed ? eyebrow.done : eyebrow.notDone, message: msg, tone: completed ? 'good' : 'calm', completed,
      done: runs.filter(r => r.started).map(tallyOf),
    });
  }

  function record(ev: CurlEvent): void {
    if (!arm) return;
    arm.events.push({
      t: round1(Math.max(0, ev.t - arm.pourAt) / 1000), kind: ev.kind, minDeg: Math.round(ev.minAngle),
      ...(ARMS > 1 ? { arm: runs.length } : {}),
    });
    eventKey++;
    const tally = arm.counter.counts();
    const counts = { pours: tally.pours, dribbles: tally.dribbles, splashes: tally.splashes };
    switch (ev.kind) {
      case 'pour':
      case 'late':
        sfxPour();
        emitHud({ ...counts, eventKey, lastEvent: ev.kind, message: POUR_LINES[pourLine++ % POUR_LINES.length], tone: 'good' });
        break;
      case 'dribble':
        sfxDribble();
        emitHud({ ...counts, eventKey, lastEvent: 'dribble' });
        hint(LINE_DRIBBLE, ev.t);
        break;
      case 'splash':
        sfxSplash();
        emitHud({ ...counts, eventKey, lastEvent: 'splash' });
        hint(ev.swing === 'rock' ? LINE_ROCK : LINE_SPLASH, ev.t);
        break;
      case 'shortBottom':
        emitHud({ eventKey, lastEvent: 'shortBottom' });
        hint(LINE_SHORT, ev.t);
        break;
    }
  }

  function processPour(lm: readonly Lm[] | null, seen: boolean, angle: number | null, aspect: number, now: number, dt: number): void {
    if (!arm) return;
    const { cal, counter } = arm;
    const elapsed = now - arm.pourAt;
    if (seen && angle !== null) arm.readMs += dt;
    if (!seen) {
      arm.lostMs += dt;
      if (unseenSince === null) unseenSince = now;
    } else {
      unseenSince = null;
    }
    const before = counter.phase;
    const sample = lm && seen && angle !== null
      ? { angle, upperArm: upperArmDeg(lm, aspect, cal.side, cal.facing), lean: trunkLeanDeg(lm, aspect, cal.side, cal.facing) }
      : null;
    const ev = counter.update(now, sample);
    if (counter.phase !== before) lastActivity = now;
    if (ev) record(ev);

    if (elapsed >= POUR_MS) {
      endPour(now);
      return;
    }
    const secLeft = Math.max(0, Math.ceil((POUR_MS - elapsed) / 100) / 10);
    const lost = unseenSince !== null && now - unseenSince >= LOST_TELL_MS;
    if (lost) {
      hint(LINE_LOST, now);
      emitHud({ secLeft, tracking: false });
      return;
    }
    if (!ev && now - lastActivity >= IDLE_HINT_MS && (counter.phase === 'down' || counter.phase === 'unknown')) {
      lastActivity = now;
      hint(LINE_IDLE, now, 'calm');
    }
    emitHud({ secLeft, tracking: true });
  }

  function armResult(run: ArmRun): CurlArmResult {
    const t = run.counter.counts();
    const ran = run === arm && stage === 'pour' ? clock.nowMs() - run.pourAt : run.pourMs;
    return {
      side: run.cal.side,
      facing: run.cal.facing,
      completed: run.completed,
      pours: t.pours,
      dribbles: t.dribbles,
      splashes: t.splashes,
      late: t.late,
      shortBottoms: t.shortBottoms,
      deepestDeg: t.deepest == null ? null : Math.round(t.deepest),
      straightestDeg: t.straightest == null ? null : Math.round(t.straightest),
      elbowReadShare: run.started && ran > 0 ? Math.max(0, Math.min(1, run.readMs / ran)) : null,
      lostSec: round1(run.lostMs / 1000),
      restAngle: Math.round(run.cal.restAngle),
      downDeg: Math.round(run.counter.downDeg),
      events: run.events.slice(),
    };
  }

  function summary(): CurlRoundSummary {
    const results = runs.filter(r => r.started).map(armResult);
    const sum = (k: 'pours' | 'dribbles' | 'splashes' | 'late' | 'shortBottoms') => results.reduce((n, r) => n + r[k], 0);
    const mins = results.map(r => r.deepestDeg).filter((v): v is number => v !== null);
    const maxs = results.map(r => r.straightestDeg).filter((v): v is number => v !== null);
    let ranMs = 0;
    let readMs = 0;
    for (const r of runs.filter(x => x.started)) {
      ranMs += r === arm && stage === 'pour' ? clock.nowMs() - r.pourAt : r.pourMs;
      readMs += r.readMs;
    }
    const first = runs[0] ?? null;
    return {
      side: first?.cal.side ?? null,
      facing: first?.cal.facing ?? null,
      pourSec: script.pourSec,
      completed: runs.length === ARMS && runs.every(r => r.completed),
      endedEarly,
      elapsedSec: round1((clock.nowMs() - startAt) / 1000),
      pours: sum('pours'),
      dribbles: sum('dribbles'),
      splashes: sum('splashes'),
      late: sum('late'),
      shortBottoms: sum('shortBottoms'),
      deepestDeg: mins.length ? Math.min(...mins) : null,
      straightestDeg: maxs.length ? Math.max(...maxs) : null,
      elbowReadShare: ranMs > 0 ? Math.max(0, Math.min(1, readMs / ranMs)) : null,
      lostSec: round1(runs.reduce((n, r) => n + r.lostMs, 0) / 1000),
      restAngle: first ? Math.round(first.cal.restAngle) : null,
      downDeg: first ? Math.round(first.counter.downDeg) : null,
      pauseCount: clock.pauseCount(),
      events: results.flatMap(r => r.events),
      arms: ARMS,
      armResults: results,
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
    const seen = !!lm && !!arm && armSeen(lm, arm.cal.side);
    const angle = seen && lm ? readAngle(lm, aspect) : null;
    if (!seen) angles = [];

    if (resumeTo) {
      const to = resumeTo;
      resumeTo = null;
      if (to === 'ready') enterReady(now);
      else if (to === 'switch') {
        sampler.reset();
        switchVoice.reset();
      } else arm?.counter.reset();
    }

    const since = now - stageAt;
    switch (stage) {
      case 'intro':
        if (since >= INTRO_MS) {
          enter('show', now);
          emitHud({ stage: 'show', eyebrow: 'Watch Chettan', message: script.show, tone: 'calm' });
          say(script.show);
        }
        break;
      case 'show':
        if (since >= SHOW_MS) enterReady(now);
        break;
      case 'ready': {
        const straight = seen && angle !== null && !!arm && angle >= arm.counter.downDeg;
        const st = readyHold.update(now, straight);
        if (st.done) {
          enterCount(now);
          break;
        }
        if (since >= READY_GIVE_UP_MS) {
          endedEarly = runs.length > 1 ? 'noSecondArm' : 'notReady';
          enterEnding(now);
          break;
        }
        emitHud({ readyFrac: st.frac, tracking: seen, message: seen ? hud.message === LINE_LOST ? LINE_READY : hud.message : LINE_LOST, tone: seen ? 'calm' : 'warn' });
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
          // The counter starts unknown: a curl counts only from a straight arm.
          enterPour(now);
          break;
        }
        emitHud({ count: COUNT_BEATS - Math.min(COUNT_BEATS - 1, beat), tracking: seen });
        break;
      }
      case 'pour':
        processPour(lm, seen, angle, aspect, now, dt);
        break;
      case 'time':
        if (since >= TIME_MS) {
          if (runs.length < ARMS) enterSwitch(now);
          else enterEnding(now);
        }
        break;
      case 'switch':
        processSwitch(lm, aspect, now);
        break;
      case 'ending':
        if (since >= ENDING_MS) {
          finish();
          return;
        }
        break;
    }
    if (!running) return;

    emitView(lm, seen, angle);
    ctx.clearRect(0, 0, w, h);
    if (lm && options.debugPose) drawSkeleton(ctx, lm, w, h);
  }

  const engine: CurlRoundEngine = {
    startGame(calData: CurlCalibration) {
      arm = newRun(calData);
      runs = [arm];
      running = true;
      finished = false;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      readyHold.reset();
      sampler.reset();
      switchVoice.reset();
      startAt = clock.nowMs();
      lastMs = startAt;
      unseenSince = null;
      endedEarly = null;
      resumeTo = null;
      angles = [];
      eventKey = 0;
      pourLine = 0;
      lastHudKey = '';
      lastHintAt = -1e9;
      hud = { ...initialCurlHud(script), side: calData.side };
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
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
    summary,
    pause() {
      if (!running || clock.isPaused()) return;
      clock.pause();
      cancelAllSpeech();
      if (stage === 'ready' || stage === 'count') resumeTo = 'ready';
      else if (stage === 'pour') resumeTo = 'pour';
      else if (stage === 'switch') resumeTo = 'switch';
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
      // Moving the phone between arms: nobody is in the picture, and that is
      // the plan, not an absence. A pause pressed meanwhile reads the camera.
      if (stage === 'switch' && !clock.isPaused()) return 'unknown';
      return framingProbe.state(realNow());
    },
  };
  return engine;
}

/** Development only: the pose skeleton. */
function drawSkeleton(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [24, 26],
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
