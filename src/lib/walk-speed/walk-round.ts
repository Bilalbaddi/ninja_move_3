// walk-round.ts — one Walk Speed round after the camera check, for every level.
//
// The camera check leaves the player standing in the middle of the picture,
// with both lamp posts planted either side of them. The round then:
//
//   toStart    "walk back to the start of the path": done once the player is
//              seen behind line 1, or has walked out of the picture on that
//              side;
//   ready      "stand at the start and wait for the bell": once they are
//              still (or out of view at the start) for a moment;
//   countdown  three small bells, then the conch;
//   walking    the walk itself (walk-tracker.ts): crossing line 1 lights the
//              first lamp post, crossing line 2 lights the second and the row
//              of diyas between them;
//   finishing  the player walks on to the end of the path;
//   again      a walk that could not be read: why, then back to the start
//              (up to `maxAttempts` walks);
//   ending     the lamps burn; a walk with no stop sets a diya floating down
//              the river (story, Build Spec B1); then the result.
//
// Level 1 (First Look at the Ghat) is practice: one walk at the usual pace,
// recorded and not scored (Code X p.100–101). The camera check it reports is
// what Level 2's timing depends on: both lines seen, the walker followed the
// whole way between them, the feet in the picture. Level 2 times two walks at
// the usual pace. Level 3 gives each walk a pace (`plan`): one usual walk,
// then two walks as fast as is safe.
//
// Time runs on a PausableClock; a pause in the middle of a walk cancels that
// walk (its timing would be meaningless) and sends the player back to the
// start, and does not count it as an attempt.

import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  DepthRatio, FULL_FRAME, IDX, LandmarkSmoother, TIMED_METRES, bestVis, bodyBox, depthScaledX, hipMid, progressAlong, walkerSeen,
  type BodyBox, type Lm, type VisibleFrame,
} from './walk-geometry';
import { WalkTracker } from './walk-tracker';
import type { WalkCalibration, WalkFrameCallback } from './walk-calibration';

export type WalkStage = 'toStart' | 'ready' | 'countdown' | 'walking' | 'finishing' | 'again' | 'ending';

/**
 * How a walk is walked: at the usual, everyday pace, or as fast as is safe
 * with no running (Code X p.100, Level 3).
 */
export type WalkPace = 'usual' | 'fast';

export type WalkFailReason = 'notSeen' | 'missedLine1' | 'lost' | 'turnedBack' | 'incomplete' | 'implausible' | 'ran';

/** The lines a level says at each turn of the round. */
export interface WalkLines {
  /** After the camera check, the first time back to the start. */
  firstToStart: string;
  /** Back to the start after a walk that was not read. */
  toStart: string;
  /** Waiting at the start for the bell. */
  ready: string;
  /** The conch: walk now. */
  walk: string;
  /** A walk was read and another is still to come. */
  nextWalk: string;
  /** Shown at the end when the walks were read. */
  doneTitle: string;
  /** Said at the end when the walks were read; `diya` when a clean walk set a diya on the river. */
  doneSpoken: (diya: boolean, walksRead: number) => string;
}

/** What a level hands the round. */
export interface WalkLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  /** Walks that must be read before the round ends. */
  walks: number;
  /** Walks that may be started in all. */
  maxAttempts: number;
  /** Practice levels record and do not score. */
  scored: boolean;
  /**
   * How far behind line 1 counts as "at the start", in shares of the 4 m.
   * Default `AT_START_S` (40 cm). Out of view on the start side always counts.
   */
  startBehindS?: number;
  /** This level's lines in place of the shared ones. */
  lines?: Partial<WalkLines>;
  /**
   * The pace of each walk in turn, `walks` long (default: every walk at the
   * usual pace). A walk not read is walked again at the same pace.
   */
  plan?: readonly WalkPace[];
  /** Lines for a walk at a given pace, in place of `lines`. */
  paceLines?: Partial<Record<WalkPace, Partial<Pick<WalkLines, 'toStart' | 'ready' | 'walk'>>>>;
  /** Said after each walk read, in turn, in place of `lines.nextWalk`. */
  nextWalkLines?: readonly string[];
}

/** The pace of walk `index` (0-based) in a level's plan. */
export function paceOf(script: WalkLevelScript, index: number): WalkPace {
  return script.plan?.[Math.min(index, script.plan.length - 1)] ?? 'usual';
}

/** True when a level asks for a walk at this pace. */
export function planHas(script: WalkLevelScript, pace: WalkPace): boolean {
  return (script.plan ?? []).includes(pace);
}

export const LEVEL1_SCRIPT: WalkLevelScript = Object.freeze({
  level: 1,
  levelName: 'First Look at the Ghat',
  walks: 1,
  maxAttempts: 3,
  scored: false,
}) as WalkLevelScript;

/**
 * Level 2, The Lamp Lighter's Walk (Code X p.100-101; Build Spec B1 L2): the
 * 4-metre walk of the SPPB at the usual pace, timed between the two lamp posts,
 * twice; the faster walk is scored. Start 1 m before line 1, so the walker is
 * already walking when the timed section begins: "at the start" here is
 * 80 cm or more behind the line (or out of view on that side), with the
 * spoken line asking for the full metre.
 */
export const LEVEL2_SCRIPT: WalkLevelScript = Object.freeze({
  level: 2,
  levelName: "The Lamp Lighter's Walk",
  walks: 2,
  // Two walks to read, and up to two more for walks the camera could not read.
  maxAttempts: 4,
  scored: true,
  startBehindS: 0.2,
  lines: Object.freeze({
    firstToStart: 'Both lamp posts stand on the ghat. Walk to the glowing start mark, just left of the first lamp post, and stand on it.',
    toStart: 'Walk back to the glowing start mark, just left of the first lamp post.',
    ready: 'Stand at the start and wait for the bell. Then walk the way you walk every day.',
    walk: 'Walk now, the way you walk every day, all the way to the end of the path.',
    nextWalk: 'First walk done. Walk back to the start, one metre behind the first lamp post, for your second walk.',
    doneTitle: 'The lamps are lit.',
    doneSpoken: (diya: boolean, walksRead: number) => (walksRead >= 2
      ? `Both walks are done. The lamps are lit${diya ? ', your diya floats down the river,' : ''} and the river remembers your better walk.`
      : `One walk was read. The lamps are lit${diya ? ', and your diya floats down the river' : ''}.`),
  }),
}) as WalkLevelScript;

/**
 * Level 3, Before the Bells Ring (Code X p.100-101; Build Spec B1 L3): one
 * walk at the usual pace first (the gait speed reserve needs it; Build Spec
 * Part C), then the path walked as fast as is safe, no running, twice; the
 * better fast walk is scored. Start 1 m before line 1, as Level 2.
 */
export const LEVEL3_SCRIPT: WalkLevelScript = Object.freeze({
  level: 3,
  levelName: 'Before the Bells Ring',
  walks: 3,
  // Three walks to read, and up to three more for walks the camera could not read.
  maxAttempts: 6,
  scored: true,
  startBehindS: 0.2,
  plan: Object.freeze(['usual', 'fast', 'fast']) as readonly WalkPace[],
  lines: Object.freeze({
    firstToStart: 'Both lamp posts stand on the ghat. Walk to the glowing start mark, just left of the first lamp post, and stand on it.',
    toStart: 'Walk back to the glowing start mark, just left of the first lamp post.',
    ready: 'Stand at the start and wait for the bell. First, one walk the way you walk every day.',
    walk: 'Walk now, the way you walk every day, all the way to the end of the path.',
    nextWalk: 'Walk back to the start, one metre behind the first lamp post.',
    doneTitle: 'The aarti begins.',
    doneSpoken: (_diya: boolean, walksRead: number) => (walksRead >= 3
      ? 'Both fast walks are done. The lamps are lit before the bells, and the aarti begins.'
      : 'One fast walk was read. The lamps are lit, and the aarti begins.'),
  }),
  paceLines: Object.freeze({
    fast: Object.freeze({
      toStart: 'Walk back to the glowing start mark, just left of the first lamp post, for a fast walk.',
      ready: 'Stand at the start and wait for the bell. Then walk as fast as is safe. No running.',
      walk: 'Walk now, as fast as is safe, all the way to the end of the path. No running.',
    }),
  }),
  nextWalkLines: Object.freeze([
    'Everyday walk done. Walk back to the start, one metre behind the first lamp post. Next, walk as fast as is safe.',
    'First fast walk done. Walk back to the start for your second fast walk.',
  ]),
}) as WalkLevelScript;

/**
 * A fast walk read faster than this is taken for running, which the level
 * does not allow (no running on the wet steps), m/s. 3.0 m/s is well above
 * the fastest walking speeds published for young adults (about 2.5 m/s,
 * Bohannon 1997) and inside jogging speeds. [added by me, not in the source
 * documents: the source says "no running" but gives no way to read it; the
 * camera reads speed, not the flight phase of a running stride.]
 */
export const FAST_RUN_MPS = 3.0;

/**
 * Seen behind line 1 by this much counts as at the start, shares of the timed
 * section (40 cm of 2 m; the start mark is at 70 cm). The player must be SEEN
 * there: the whole walk, the start included, is in the picture.
 */
export const AT_START_S = 0.2;
/** Out of view this long at the start: ask them back into the picture, ms. */
export const OFF_VIEW_MS = 1200;
/** Out of view this long, wherever last seen, and the bell is rung anyway so the round cannot hang, ms. */
export const UNSEEN_GIVE_UP_MS = 25000;
/** Past line 1 by this much while waiting for the bell: they went too soon. */
export const TOO_SOON_S = 0.05;
/** Still at the start this long before the countdown, ms. */
export const READY_STILL_MS = 700;
/** Below this speed counts as still at the start, m/s. */
export const READY_STILL_MPS = 0.25;
/** The ready stage lasts at least this long so its line can be said, ms. */
export const READY_MIN_MS = 1800;
export const COUNTDOWN_SECS = 3;
/** No line 1 this long after the conch: the walk is not happening, ms. */
export const NO_WALK_MS = 30000;
/** Line 1 but no line 2 this long after it, ms. */
export const INCOMPLETE_MS = 30000;
/** Lost between the lines this long, ms. */
export const LOST_MS = 2500;
/** The finish: past line 2 by this much, or out of view this long, or at most this long, ms. */
export const FINISH_PAST_S = 0.12;
export const FINISH_LOST_MS = 500;
export const FINISH_MAX_MS = 2500;
/** A gap longer than this between the lines means the walker was not followed throughout, ms. */
export const TRACK_GAP_MS = 700;
/** Share of frames between the lines with the feet seen for "feet in the picture". */
export const FEET_SEEN_SHARE = 0.8;
/** A walk faster or slower than these is not a usual-pace walk read right, m/s. */
export const MIN_PLAUSIBLE_MPS = 0.2;
export const MAX_PLAUSIBLE_MPS = 3.5;
/** How long the reason for a walk not read stays up, ms. */
export const AGAIN_MS = 4200;
/** How long the ending plays, ms. */
export const ENDING_MS = 6500;
/** Re-say the current stage's line this often while nothing changes, ms. */
export const REPROMPT_MS = 9000;

export const LINE_FIRST_TO_START = 'Both lamp posts stand on the ghat. Walk to the glowing start mark, just left of the first lamp post, and stand on it.';
export const LINE_TO_START = 'Walk back to the glowing start mark, just left of the first lamp post.';
export const LINE_READY = 'Stand at the start and wait for the bell.';
export const LINE_TOO_SOON = 'Wait for the bell. Go back to the start mark.'
export const LINE_IN_VIEW = 'Step back into the picture, onto the glowing start mark.';
export const LINE_WALK = 'Walk now, at your usual pace, all the way to the end of the path.';
export const LINE_KEEP_GOING = 'Keep going, all the way to the end.';
export const LINE_PAUSED = 'Walk back to the start. The bell will ring again.';
export const LINE_WRONG_END = 'You are at the far end of the path. Walk back to the start, behind the first lamp post.';
/** Seen this far beyond line 2 before crossing line 1: the walker is at the wrong end. */
export const WRONG_END_S = 0.05;

/** Level 1's lines: a level giving none of its own uses these. */
export const DEFAULT_LINES: WalkLines = Object.freeze({
  firstToStart: LINE_FIRST_TO_START,
  toStart: LINE_TO_START,
  ready: LINE_READY,
  walk: LINE_WALK,
  nextWalk: LINE_TO_START,
  doneTitle: 'Practice done.',
  doneSpoken: (diya: boolean) => (diya ? 'Practice done. The lamps are lit, and your diya floats down the river.' : 'Practice done. The lamps are lit.'),
});

/** A level's lines, with the shared ones where it gives none. */
export function linesFor(script: WalkLevelScript): WalkLines {
  return { ...DEFAULT_LINES, ...(script.lines ?? {}) };
}

export const FAIL_LINE: Record<WalkFailReason, string> = {
  notSeen: 'The camera did not see you walk. Walk across the picture, past both lamp posts.',
  missedLine1: 'The camera did not see you reach the first lamp post. Start a little further back, behind the first line.',
  lost: 'The camera lost you between the lamp posts. Keep the same distance from the camera as when you stood still.',
  turnedBack: 'You turned back. This time, walk all the way past the second lamp post.',
  incomplete: 'Walk all the way past the second lamp post, to the end of the path.',
  implausible: 'That walk could not be read. Walk at your usual pace, no running.',
  ran: 'That looked like running. Quick feet, but no running on the wet steps: walk as fast as is safe.',
};

/** Why a walk was not read, as said for a walk at this pace. */
export function failLine(reason: WalkFailReason, pace: WalkPace): string {
  if (pace === 'fast' && reason === 'implausible') return 'That walk could not be read. Walk as fast as is safe, no running.';
  return FAIL_LINE[reason];
}

/** What the screen shows. Everything here is the engine's own state. */
export interface WalkHudState {
  stage: WalkStage;
  /** The one line on screen. */
  message: string;
  countdown: number | null;
  lamp1Lit: boolean;
  lamp2Lit: boolean;
  rowLit: boolean;
  /** The walker's progress along the timed section, 0..1, while walking; else null. */
  progress: number | null;
  /** Walks started (after the conch). */
  attempt: number;
  maxAttempts: number;
  stops: number;
  /** The ending: a diya floats on the river. */
  diya: boolean;
  /** The ending: the walk was read. */
  completed: boolean | null;
  /** Walks read so far, and how many the level needs. */
  walksRead: number;
  walksNeeded: number;
  /** The pace of the walk under way or next to come. */
  pace: WalkPace;
  /** Each walk read, in order (shown only at the end: never a race). */
  results: WalkResultView[];
  /** Diyas set on the river: one for each walk read with no stop. */
  diyas: number;
  /** Bumped on each lamp lighting and each walk not read, for one-shot effects. */
  litKey: number;
  againKey: number;
}

/** One walk read, as the ending shows it. */
export interface WalkResultView {
  timeSec: number;
  speedMps: number;
  stops: number;
  pace: WalkPace;
}

export function initialWalkHud(maxAttempts: number, walksNeeded = 1, firstLine = LINE_FIRST_TO_START, firstPace: WalkPace = 'usual'): WalkHudState {
  return {
    stage: 'toStart',
    message: firstLine,
    countdown: null,
    lamp1Lit: false,
    lamp2Lit: false,
    rowLit: false,
    progress: null,
    attempt: 0,
    maxAttempts,
    stops: 0,
    diya: false,
    completed: null,
    walksRead: 0,
    walksNeeded,
    pace: firstPace,
    results: [],
    diyas: 0,
    litKey: 0,
    againKey: 0,
  };
}

/** The walker each frame, for the lamplit window round them. */
export interface WalkerView {
  box: BodyBox;
  s: number;
}

/** One walk that was read. */
export interface WalkRecord {
  pace: WalkPace;
  timeSec: number;
  speedMps: number;
  stops: number;
  line1Seen: boolean;
  line2Seen: boolean;
  trackedThrough: boolean;
  feetInView: boolean;
  maxGapMs: number;
}

/** What the round reports; each level adds its own fields. */
export interface WalkRoundResult {
  attempts: number;
  walks: WalkRecord[];
  failReasons: WalkFailReason[];
  elapsedSec: number;
  pauseCount: number;
  pausedTotalMs: number;
}

/** The sounds the round plays; injectable so the node tests run silent. */
export interface WalkSounds {
  ting: () => void;
  conch: () => void;
  lampLit: (pitch: number) => void;
  rowLit: (count: number, spanMs: number) => void;
  diya: () => void;
  again: () => void;
  startRiver: () => void;
  stopRiver: () => void;
}

export interface WalkRoundCallbacks {
  startDetectionLoop: (cb: WalkFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: WalkHudState) => void;
  onWalker?: (view: WalkerView | null) => void;
  onComplete: (result: WalkRoundResult) => void;
}

export interface WalkRoundOptions {
  now?: () => number;
  speak?: (text: string, priority?: 'high' | 'normal') => boolean;
  sounds?: Partial<WalkSounds>;
  /** Development: draw the pose skeleton on the canvas. */
  debugPose?: boolean;
  /** Diyas in the row between the lamp posts (the effect's count, for the chime). */
  rowCount?: number;
}

export interface WalkRoundEngine extends PausableActivity {
  startGame: (cal: WalkCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

const SILENT: WalkSounds = {
  ting: () => {}, conch: () => {}, lampLit: () => {}, rowLit: () => {}, diya: () => {}, again: () => {},
  startRiver: () => {}, stopRiver: () => {},
};

const BONES: Array<[number, number]> = [
  [11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];

function drawSkeleton(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.9)';
  ctx.lineWidth = 3;
  for (const [a, b] of BONES) {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.restore();
}

export function createWalkRound(
  script: WalkLevelScript,
  callbacks: WalkRoundCallbacks,
  options: WalkRoundOptions = {},
): WalkRoundEngine {
  const realNow = options.now ?? (() => performance.now());
  const clock = new PausableClock(realNow);
  const speakFn = options.speak ?? (() => false);
  const sounds: WalkSounds = { ...SILENT, ...(options.sounds ?? {}) };
  const rowCount = options.rowCount ?? 9;
  const voice = createGuidanceVoice(text => speakFn(text), REPROMPT_MS);
  const framing = new FramingProbe();
  const boxSmoother = new LandmarkSmoother();
  const depth = new DepthRatio();
  const tracker = new WalkTracker(TIMED_METRES);
  const lines = linesFor(script);
  const startBehind = script.startBehindS ?? AT_START_S;
  const freshHud = () => initialWalkHud(script.maxAttempts, script.walks, lines.firstToStart, paceOf(script, 0));
  /** The pace of the walk under way or next to come. */
  const pace = (): WalkPace => paceOf(script, walks.length);
  /** A level's line for the coming walk's pace. */
  const paceLine = (kind: 'toStart' | 'ready' | 'walk'): string => script.paceLines?.[pace()]?.[kind] ?? lines[kind];
  /**
   * The level has a result: a walk at the pace it scores. A level with fast
   * walks scores the fast walk (Code X p.101), so the usual walk alone is not
   * a result there.
   */
  const hasResult = (): boolean => (planHas(script, 'fast') ? walks.some(w => w.pace === 'fast') : walks.length > 0);

  let cal: WalkCalibration | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let running = false;
  let finished = false;
  let interrupted = false;
  let hud: WalkHudState = freshHud();
  let stageAt = 0;
  let lastFrameMs = 0;
  let lastSeenAt = -Infinity;
  let stillSince: number | null = null;
  /** The bell was rung for a player out of view (the give-up), so the wait need not see them. */
  let forcedReady = false;
  let lastTick = COUNTDOWN_SECS + 1;
  let walkStartAt = 0;
  let missedFlagged = false;
  let feetFrames = 0;
  let feetSeenFrames = 0;
  const walks: WalkRecord[] = [];
  const failReasons: WalkFailReason[] = [];

  function emit(patch: Partial<WalkHudState>): void {
    hud = { ...hud, ...patch };
    callbacks.onHUDUpdate(hud);
  }

  function say(text: string, now: number, high = false): void {
    voice.reset();
    if (high) speakFn(text, 'high');
    else voice.say(text, now);
  }

  function enter(stage: WalkStage, now: number, message: string, speakIt = true, high = false): void {
    stageAt = now;
    stillSince = null;
    emit({ stage, message, countdown: null });
    if (speakIt) say(message, now, high);
  }

  function beginWalk(now: number): void {
    tracker.reset();
    walkStartAt = now;
    missedFlagged = false;
    feetFrames = 0;
    feetSeenFrames = 0;
    sounds.conch();
    const walkLine = paceLine('walk');
    emit({
      stage: 'walking', message: walkLine, countdown: null, attempt: hud.attempt + 1,
      lamp1Lit: false, lamp2Lit: false, rowLit: false, progress: null, stops: 0, pace: pace(),
    });
    stageAt = now;
    say(walkLine, now, true);
  }

  function fail(reason: WalkFailReason, now: number): void {
    failReasons.push(reason);
    sounds.again();
    if (hud.attempt >= script.maxAttempts) {
      // Out of walks: a level needing more ends on the ones it read, if they give a result.
      finish(now, hasResult());
      return;
    }
    emit({ againKey: hud.againKey + 1, progress: null, lamp1Lit: false, lamp2Lit: false, rowLit: false });
    enter('again', now, failLine(reason, pace()), true, true);
  }

  function finish(now: number, completed: boolean): void {
    const diya = completed && walks.some(w => w.stops === 0);
    // Some walks read but not the one the level scores (a fast walk): say which.
    const notRead = walks.length > 0 ? 'The camera could not read a fast walk this time.' : 'The camera could not read a whole walk this time.';
    emit({
      stage: 'ending', message: completed ? lines.doneTitle : notRead,
      countdown: null, completed, diya, progress: null,
      lamp1Lit: completed || hud.lamp1Lit, lamp2Lit: completed || hud.lamp2Lit, rowLit: completed || hud.rowLit,
    });
    stageAt = now;
    if (completed) {
      say(lines.doneSpoken(diya, walks.length), now, true);
    } else {
      say(`${notRead} Your report shows what to change.`, now, true);
    }
  }

  function readWalk(now: number): void {
    const time = tracker.timeSec;
    if (time === null || !tracker.cross1 || !tracker.cross2) {
      fail('incomplete', now);
      return;
    }
    const speed = TIMED_METRES / Math.max(1e-6, time);
    const walkPace = pace();
    // A fast walk at a running speed: not a walk (no running on the wet steps).
    if (walkPace === 'fast' && speed > FAST_RUN_MPS && speed <= MAX_PLAUSIBLE_MPS * 1.5) {
      fail('ran', now);
      return;
    }
    if (!(speed >= MIN_PLAUSIBLE_MPS && speed <= MAX_PLAUSIBLE_MPS)) {
      fail('implausible', now);
      return;
    }
    const rec: WalkRecord = {
      pace: walkPace,
      timeSec: time,
      speedMps: speed,
      stops: tracker.stops,
      line1Seen: tracker.cross1.seen,
      line2Seen: tracker.cross2.seen,
      trackedThrough: tracker.maxGapMs <= TRACK_GAP_MS,
      feetInView: feetFrames > 0 && feetSeenFrames / feetFrames >= FEET_SEEN_SHARE,
      maxGapMs: Math.round(tracker.maxGapMs),
    };
    walks.push(rec);
    // A walk with no stop sets a diya floating down the river (story, Build Spec B1).
    const clean = rec.stops === 0;
    if (clean) sounds.diya();
    emit({
      walksRead: walks.length,
      results: walks.map(w => ({ timeSec: w.timeSec, speedMps: w.speedMps, stops: w.stops, pace: w.pace })),
      diyas: hud.diyas + (clean ? 1 : 0),
      pace: pace(),
    });
    if (walks.length >= script.walks) finish(now, hasResult());
    else enter('toStart', now, script.nextWalkLines?.[walks.length - 1] ?? lines.nextWalk);
  }

  function complete(): void {
    if (finished) return;
    finished = true;
    running = false;
    callbacks.stopDetectionLoop();
    callbacks.onWalker?.(null);
    sounds.stopRiver();
    unregisterPausableActivity(engine);
    callbacks.onComplete({
      attempts: hud.attempt,
      walks: walks.slice(),
      failReasons: failReasons.slice(),
      elapsedSec: Math.round(clock.elapsedMs() / 100) / 10,
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
    });
  }

  const onFrame: WalkFrameCallback = (raw, ctx, w, h) => {
    const seen = walkerSeen(raw);
    framing.sample(realNow(), seen);
    if (!running || clock.isPaused() || !cal) return;
    const now = clock.nowMs();
    const dt = lastFrameMs ? now - lastFrameMs : 33;
    lastFrameMs = now;
    ctx.clearRect(0, 0, w, h);

    let s: number | null = null;
    if (seen && raw) {
      s = progressAlong(depthScaledX(hipMid(raw).x, cal.centreX, depth.update(raw, cal.standHeight, dt)), cal.line1X, cal.line2X);
      lastSeenAt = now;
      const sm = boxSmoother.smooth(raw, dt);
      const box = bodyBox(sm);
      callbacks.onWalker?.(box ? { box, s } : null);
      if (options.debugPose) drawSkeleton(ctx, raw, w, h);
    } else {
      boxSmoother.reset();
      callbacks.onWalker?.(null);
    }
    const unseenMs = now - lastSeenAt;
    const sinceStage = now - stageAt;

    switch (hud.stage) {
      case 'toStart': {
        // At the start means SEEN on the start side. Out of view for very long
        // (round the back of the camera, say): carry on to the bell rather than
        // wait for ever, so the round cannot hang.
        const gaveUp = s === null && unseenMs >= UNSEEN_GIVE_UP_MS && sinceStage >= UNSEEN_GIVE_UP_MS;
        if ((s !== null && s < -startBehind) || gaveUp) {
          forcedReady = gaveUp;
          enter('ready', now, paceLine('ready'));
          break;
        }
        if (s === null && unseenMs >= OFF_VIEW_MS && hud.message !== LINE_IN_VIEW) {
          enter('toStart', stageAt, LINE_IN_VIEW);
          break;
        }
        if (s !== null && hud.message === LINE_IN_VIEW) {
          enter('toStart', stageAt, lines.toStart);
          break;
        }
        voice.say(hud.message, now);
        break;
      }
      case 'ready': {
        if (s !== null && s > TOO_SOON_S) {
          enter('toStart', now, LINE_TOO_SOON);
          break;
        }
        // Waiting at the start means waiting where the camera can see you.
        if (s === null && !forcedReady && unseenMs >= OFF_VIEW_MS) {
          enter('toStart', now, LINE_IN_VIEW);
          break;
        }
        const still = s === null ? forcedReady && unseenMs >= 1000 : false;
        if (s !== null) {
          // The tracker is idle before the walk; feed it here only for the speed.
          tracker.push(now, s);
          const sp = tracker.speedMps;
          if (sp !== null && sp < READY_STILL_MPS) {
            if (stillSince === null) stillSince = now;
          } else {
            stillSince = null;
          }
        }
        const ready = still || (stillSince !== null && now - stillSince >= READY_STILL_MS);
        if (ready && sinceStage >= READY_MIN_MS) {
          tracker.reset();
          lastTick = COUNTDOWN_SECS + 1;
          emit({ stage: 'countdown', message: 'Wait for the bell…', countdown: COUNTDOWN_SECS });
          stageAt = now;
        } else {
          voice.say(hud.message, now);
        }
        break;
      }
      case 'countdown': {
        if (s !== null && s > TOO_SOON_S) {
          enter('toStart', now, LINE_TOO_SOON, true, true);
          break;
        }
        const left = COUNTDOWN_SECS - Math.floor(sinceStage / 1000);
        if (left <= 0) {
          beginWalk(now);
          break;
        }
        if (left < lastTick) {
          lastTick = left;
          sounds.ting();
          if (hud.countdown !== left) emit({ countdown: left });
        }
        break;
      }
      case 'walking':
      case 'finishing': {
        const events = tracker.push(now, s);
        for (const ev of events) {
          if (ev.type === 'cross1') {
            sounds.lampLit(1);
            emit({ lamp1Lit: true, litKey: hud.litKey + 1 });
          } else if (ev.type === 'cross2') {
            sounds.lampLit(1.26);
            sounds.rowLit(rowCount, 900);
            emit({ lamp2Lit: true, rowLit: true, litKey: hud.litKey + 1, stage: 'finishing', message: LINE_KEEP_GOING });
            stageAt = now;
          } else if (ev.type === 'stop') {
            emit({ stops: tracker.stops });
            if (tracker.stops === 1) say(LINE_KEEP_GOING, now);
          } else if (ev.type === 'turnedBack') {
            fail('turnedBack', now);
            return;
          }
        }
        if (hud.stage === 'walking') {
          if (tracker.between && raw && seen) {
            feetFrames++;
            const ankleVis = bestVis(raw, IDX.L_ANKLE, IDX.R_ANKLE);
            const ay = Math.max(raw[IDX.L_ANKLE].y, raw[IDX.R_ANKLE].y);
            if (ankleVis >= 0.5 && ay <= vf.y1 && ay >= vf.y0) feetSeenFrames++;
          } else if (tracker.between) {
            feetFrames++;
          }
          if (s !== null) {
            const p = Math.max(0, Math.min(1, s));
            if (hud.progress === null || Math.abs(p - hud.progress) >= 0.02) emit({ progress: p });
          }
          if (!tracker.cross1 && tracker.missedLine1) missedFlagged = true;
          if (missedFlagged && !tracker.cross1 && ((s !== null && s >= 1) || unseenMs >= 1000)) {
            fail('missedLine1', now);
            return;
          }
          // Seen beyond line 2 before line 1 was crossed: the bell rang with
          // the walker out of view at the far end. Not a walk; back to the start.
          if (!tracker.cross1 && !missedFlagged && s !== null && s > 1 + WRONG_END_S) {
            emit({ attempt: Math.max(0, hud.attempt - 1), progress: null });
            tracker.reset();
            enter('toStart', now, LINE_WRONG_END, true, true);
            break;
          }
          if (!tracker.cross1 && now - walkStartAt > NO_WALK_MS) {
            fail(lastSeenAt < walkStartAt ? 'notSeen' : 'incomplete', now);
            return;
          }
          if (tracker.between && unseenMs > LOST_MS) {
            fail('lost', now);
            return;
          }
          if (tracker.cross1 && !tracker.cross2 && now - tracker.cross1.t > INCOMPLETE_MS) {
            fail('incomplete', now);
            return;
          }
        } else {
          // `stageAt` may have moved on this very frame (line 2 just crossed).
          const done = (s !== null && s > 1 + FINISH_PAST_S) || unseenMs >= FINISH_LOST_MS || now - stageAt >= FINISH_MAX_MS;
          if (done) readWalk(now);
        }
        break;
      }
      case 'again': {
        if (sinceStage >= AGAIN_MS) enter('toStart', now, paceLine('toStart'));
        break;
      }
      case 'ending': {
        if (sinceStage >= ENDING_MS) complete();
        break;
      }
    }
  };

  const engine: WalkRoundEngine = {
    startGame(next: WalkCalibration) {
      cal = next;
      running = true;
      finished = false;
      interrupted = false;
      walks.length = 0;
      failReasons.length = 0;
      tracker.reset();
      boxSmoother.reset();
      framing.reset();
      voice.reset();
      lastSeenAt = -Infinity;
      depth.reset();
      lastFrameMs = 0;
      clock.start();
      hud = freshHud();
      callbacks.onHUDUpdate(hud);
      stageAt = clock.nowMs();
      say(lines.firstToStart, stageAt);
      sounds.startRiver();
      registerPausableActivity(engine);
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      running = false;
      callbacks.stopDetectionLoop();
      sounds.stopRiver();
      unregisterPausableActivity(engine);
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
    pause() {
      if (clock.isPaused() || !running) return;
      clock.pause();
      // A walk under way cannot be timed across a pause.
      if (hud.stage === 'countdown' || hud.stage === 'walking' || hud.stage === 'finishing') interrupted = true;
    },
    resume() {
      if (!clock.isPaused()) return;
      clock.resume();
      if (interrupted) {
        interrupted = false;
        const now = clock.nowMs();
        if (hud.stage === 'walking' || hud.stage === 'finishing') emit({ attempt: Math.max(0, hud.attempt - 1) });
        tracker.reset();
        emit({ progress: null, lamp1Lit: false, lamp2Lit: false, rowLit: false, stops: 0 });
        enter('toStart', now, LINE_PAUSED);
      }
    },
    isPaused() {
      return clock.isPaused();
    },
    framing(): FramingState {
      // Walking out of the picture is part of this activity (the start and the
      // end of the path may be out of view), so being unseen is never "lost":
      // the absence pause must not stop a walk.
      const f = framing.state(realNow());
      return f === 'framed' ? 'framed' : 'unknown';
    },
  };

  return engine;
}
