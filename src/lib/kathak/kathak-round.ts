/**
 * kathak-round.ts — the round of every Kathak level, as a pure, level-agnostic
 * state machine.
 *
 * It takes a turn plan (each turn's starting direction, size in quarters,
 * finishing side, whether a return half turn follows, whether it reverses
 * halfway) and a script of story lines, and is stepped once per frame with
 * the round clock and the smoothed landmarks (or null when there are none).
 * It owns no audio, no canvas and no timers: every sound, line and the
 * completion come out as effects for the engine to perform, and every timer
 * reads the time it is given.
 */
import {
  IDX, MIN_BODY_SPAN, FULL_FRAME, ankleMidX, ankleMidY, bodySpan, faceState, handRaised, handsDown,
  insideFrame, median, round1, shoulderRatio, trackingUnsure,
  type Lm, type TurnDir, type VisibleFrame,
} from './kathak-geometry';
import type { KathakCalibration } from './kathak-calibration';
import type { AlpanaState, BellsState, HoldRingMode } from './kathak-fx';
import {
  READY_TEXT, initialKathakHud,
  type KathakBeatId, type KathakCaption, type KathakHudState, type KathakStage, type ReadyProblem,
} from './kathak-hud';
import { HOLD_MS, SettleTracker, handsAtChest, type HandsRecord } from './kathak-settle';
import { StepCounter } from './kathak-steps';
import { StumbleDetector, type StumbleEntry, type StumbleQuarter, type StumbleType } from './kathak-stumbles';
import { TurnTracker, WIDE_RATIO, type Facing } from './kathak-turn';

// ---------------------------------------------------------------------------
// The plan and the script
// ---------------------------------------------------------------------------

export interface PlannedTurn {
  /** The direction called (the turn is named by it). */
  dir: TurnDir;
  /** The turn's size in quarters: 2 a half turn, 4 a full turn. */
  quarters: number;
  /** Which way the body faces at the finish. */
  finishFacing: Facing;
  /** A cued, unscored return half turn to the front follows the held finish. */
  returnAfter: boolean;
  /**
   * The turn is two segments of half its quarters each: one way, then, at the
   * turning point facing the camera, straight back the other way (Level 3).
   */
  reverseHalfway: boolean;
}

export type TurnPlan = readonly PlannedTurn[];

const half = (dir: TurnDir): PlannedTurn => ({ dir, quarters: 2, finishFacing: 'back', returnAfter: true, reverseHalfway: false });

/** Level 1: six half turns, alternating and starting to the left, each followed by a return. */
export const LEVEL1_PLAN: TurnPlan = Object.freeze([
  half('left'), half('right'), half('left'), half('right'), half('left'), half('right'),
]);

const full = (dir: TurnDir): PlannedTurn => ({ dir, quarters: 4, finishFacing: 'front', returnAfter: false, reverseHalfway: false });

/** Level 2: six full turns, alternating and starting to the left, each finishing facing the camera. */
export const LEVEL2_PLAN: TurnPlan = Object.freeze([
  full('left'), full('right'), full('left'), full('right'), full('left'), full('right'),
]);

const stageTurn = (dir: TurnDir): PlannedTurn => ({ dir, quarters: 8, finishFacing: 'front', returnAfter: false, reverseHalfway: true });

/**
 * Level 3: six stage turns, alternating and starting to the left. Each is a
 * full turn the called way, then straight into a full turn the other way,
 * finishing facing the camera.
 */
export const LEVEL3_PLAN: TurnPlan = Object.freeze([
  stageTurn('left'), stageTurn('right'), stageTurn('left'), stageTurn('right'), stageTurn('left'), stageTurn('right'),
]);

/** A level's story lines and beats. */
export interface LevelScript {
  levelName: string;
  introCaption: KathakCaption;
  introLine: string;
  briefLine: string;
  firstStillCaption: KathakCaption;
  firstStillLine: string;
  halfwayCaption: KathakCaption;
  halfwayLine: string;
  endPerfectCaption: KathakCaption;
  endPerfectLine: string;
  endCaption: KathakCaption;
  endLine: string;
  /** Spoken at the turning point of a turn that reverses (Level 3). */
  reverseLine: string;
  /** Spoken on a steady finish; Level 1 says LINES.still. */
  stillLine?: string;
  /** Spoken on a finish that was not steady; Level 1 says LINES.notStill. */
  notStillLine?: string;
  /** The calls; Levels 1 and 2 say LINES.callLeft and LINES.callRight. */
  callLeft?: string;
  callRight?: string;
  /** A short beat just before the first call (Level 3's teacher in the wings). */
  wings?: { caption: KathakCaption; line: string };
}

export const LEVEL1_SCRIPT: LevelScript = Object.freeze({
  levelName: 'First Lesson',
  introCaption: { eyebrow: 'First Lesson', line: '"Anyone can spin. A dancer is known by the stillness after."', small: '— your teacher' },
  introLine: 'Welcome to class. Anyone can spin. A dancer is known by the stillness after.',
  briefLine: 'Six turns today. Three start to the left, three to the right. Listen for the tabla.',
  firstStillCaption: { line: 'The first lamp is lit.' },
  firstStillLine: 'Good. That is the stillness.',
  halfwayCaption: { line: 'Now the other side, the same stillness.' },
  halfwayLine: 'Halfway. Breathe.',
  endPerfectCaption: { eyebrow: 'First Lesson', line: 'Six lamps. Tomorrow, the full turn.' },
  endPerfectLine: 'Six lamps. Tomorrow, the full turn.',
  endCaption: { eyebrow: 'First Lesson', line: 'Every lamp is a stillness learned.' },
  endLine: 'Well done. Your results are ready.',
  reverseLine: 'Now the other way.',
});

export const LEVEL2_SCRIPT: LevelScript = Object.freeze({
  levelName: 'Dress Rehearsal',
  introCaption: { eyebrow: 'Dress Rehearsal', line: '"Ankle bells on. I will be watching closely."', small: '— your teacher' },
  introLine: 'Dress rehearsal. Ankle bells on. I will be watching closely.',
  briefLine: 'Six full turns. Three start to the left, three to the right. All the way round, then stillness.',
  firstStillCaption: { line: 'The first lamp of the rehearsal.' },
  firstStillLine: 'Good. That is the stillness.',
  halfwayCaption: { line: 'Now the other side. Same stillness.' },
  halfwayLine: 'Halfway. Breathe.',
  endPerfectCaption: { eyebrow: 'Dress Rehearsal', line: 'You are ready for the stage.' },
  endPerfectLine: 'You are ready for the stage.',
  endCaption: { eyebrow: 'Dress Rehearsal', line: 'Every lamp is a stillness learned.' },
  endLine: 'Well done. Your results are ready.',
  reverseLine: 'Now the other way.',
  stillLine: 'Still. The teacher nods.',
  notStillLine: 'Breathe, and find the stillness on the next one.',
});

export const LEVEL3_SCRIPT: LevelScript = Object.freeze({
  levelName: 'Stage Night',
  introCaption: { eyebrow: 'Stage Night', line: 'The hall is full. One way, then the other, and then stillness.' },
  introLine: 'Stage night. The hall is full. One way, then the other, and then, stillness.',
  briefLine: 'Six stage turns. Each one goes all the way round, and straight back the other way. Three start to the left, three to the right.',
  wings: {
    caption: { line: '"Remember: the stillness after."', small: '— your teacher, from the wings' },
    line: 'Remember. The stillness after.',
  },
  firstStillCaption: { line: 'The first lamp on the stage.' },
  firstStillLine: 'Beautiful.',
  halfwayCaption: { line: 'Now the other side. The hall is with you.' },
  halfwayLine: 'Halfway. Breathe.',
  endPerfectCaption: { eyebrow: 'Stage Night', line: 'A full hall on its feet.' },
  endPerfectLine: 'Six lamps. A full hall on its feet.',
  endCaption: { eyebrow: 'Stage Night', line: 'The hall applauds. Every lamp is a stillness.' },
  endLine: 'Well done. Your results are ready.',
  reverseLine: 'And back.',
  stillLine: 'Still. The hall is silent.',
  notStillLine: 'Breathe. The next one is yours.',
  callLeft: 'Turn to your left, then back.',
  callRight: 'Turn to your right, then back.',
});

// ---------------------------------------------------------------------------
// Lines and timings
// ---------------------------------------------------------------------------

export const LINES = {
  callLeft: 'Turn to your left.',
  callRight: 'Turn to your right.',
  stop: 'Feet together. Hands joined. Hold.',
  still: 'Still.',
  notStill: 'Breathe, and try for stillness on the next one.',
  handsReminder: 'Hands joined at your chest, next time.',
  returnCall: 'Now turn back to the front.',
  rest: 'Rest.',
  restDizzyHint: 'If you feel dizzy, raise one hand above your head and we will pause.',
  nextLeft: 'Next, to your left.',
  nextRight: 'Next, to your right.',
  timeOut: 'Stop where you are, and rest.',
  again: "Let's take that one again.",
  dizzy: "Let's pause. Hold the chair and breathe. Sit down if you need to. When you are ready, lower your hand, then raise it again.",
  safety: "Let's pause for a moment. Hold the chair and breathe.",
  kindEnd: 'We will stop here for today. Well done.',
  trackingLost: 'Step back into frame',
} as const;

export const DIZZY_CAPTION: KathakCaption = Object.freeze({
  line: "Let's pause.",
  small: 'Hold the chair and breathe. Sit down if you need to. When you are ready, lower your hand, then raise it again.',
});

/** The lesson-begins beat. */
export const INTRO_MS = 5000;
/** Time given to the spoken brief before the first call. */
export const BRIEF_MS = 4500;
/** Ready must hold this long before a call. */
export const READY_MS = 600; // a moment of standing square, not a fleeting frame
/** Ready: the ankle mid-point within this of the circle's centre, in LL. */
export const READY_CIRCLE_LL = 0.35;
/** A ready problem is shown after it has lasted this long, and spoken after READY_SAY_MS. */
export const READY_SHOW_MS = 500;
export const READY_SAY_MS = 1000;
export const READY_RESAY_MS = 6000;
/** One beat of the tabla at 72 per minute. */
export const BEAT_MS = 60000 / 72;
/** The count: three light strokes one beat apart after the spoken call, then "go". */
export const COUNT_LEAD_MS = 1500;
const COUNT_TIMES = [COUNT_LEAD_MS, COUNT_LEAD_MS + BEAT_MS, COUNT_LEAD_MS + 2 * BEAT_MS, COUNT_LEAD_MS + 3 * BEAT_MS];
/** "Go" comes this long after a call begins. */
export const GO_AFTER_MS = COUNT_TIMES[3];
/** No turn start this long after "go": the call is repeated once. */
export const CALL_REPEAT_MS = 8000;
/** No turn start this long after "go": the turn is filed "not started". */
export const NOT_STARTED_MS = 15000;
/** A turn (or return) not arrived this long after its start is stopped. */
export const TURN_TIMEOUT_MS = 30000;
/** A full turn has this long from its start to arrive (Level 2 on). */
export const FULL_TURN_TIMEOUT_MS = 45000;
/** A stage turn (both segments) has this long from its start to arrive (Level 3). */
export const STAGE_TURN_TIMEOUT_MS = 90000;
/** Facing the camera this long at the turning point without starting back is "stopped mid-turn". */
export const CHANGE_STALL_MS = 2500;
/** The ring of light at the turning point pulses outwards over this long. */
export const CHANGE_PULSE_MS = 900;
/** The teacher-in-the-wings beat before the first call (Level 3). */
export const WINGS_MS = 2500;
/** A steady finish settles within this many seconds of the closing stroke. */
export const STEADY_LIMIT_S = 3.0; // time for the closing step and the hands after the stroke
/** Settling between the two limits is "settled late". */
export const LATE_LIMIT_S = 4.5;
/** Decisions use the back-dated settle moment, so they are made this much after their deadline. */
export const DECIDE_LAG_MS = 400;
/** The first-lamp beat. */
export const FIRST_STILL_MS = 2500;
/** The rest between turns. */
export const REST_MS = 10000;
/** The next direction is spoken this long before the next call. */
export const NEXT_SAY_BEFORE_MS = 2000;
/** The halfway caption stays up this long at the start of its rest. */
export const HALFWAY_CAPTION_MS = 3000;
/** The lesson-ends beat. */
export const ENDING_MS = 4000;
/** A kind early end. */
export const KIND_END_MS = 3000;
/** No landmarks at all for longer than this during a turn, its hold or the return voids it. */
export const GAP_VOID_MS = 1500;
/** The tracking-lost line shows after a gap this long. */
export const GAP_SHOW_MS = 300;
/** A turn slot is offered at most this many times. */
export const MAX_OFFERS = 3;
/** Safety: a stumble followed within this long by a long gap. */
export const SAFETY_GAP_WINDOW_MS = 3000;
/** Safety: stumbles on this many turns in a row. */
export const SAFETY_STREAK = 3;
/** Dizziness: a raised hand for this long in a rest or while ready ... */
export const RAISE_MS_CALM = 1000;
/** ... or this long at any other time. */
export const RAISE_MS_BUSY = 1500; // a longer hold while turning, so a swinging arm is never a report
/** To go on: both hands down this long, then one raised this long. */
export const LOWER_MS = 1000;
export const RESUME_RAISE_MS = 1000;
/** After going on, the hand must be down this long before a new raise can be a report. */
export const REARM_MS = 500;
/** No resume within this long ends the round kindly. */
export const DIZZY_TIMEOUT_MS = 120000;
/** The silent cap on the round, not counting dizziness and safety pauses. */
export const ROUND_CAP_MS = 480000;
/** Level 3's silent cap: two full turns a slot take longer. */
export const LEVEL3_ROUND_CAP_MS = 600000;
/** Level 3's curtain call lasts this long. */
export const STAGE_ENDING_MS = 5000;
/** The flash or break of the hold ring lasts this long. */
export const RING_FADE_MS = 600;
/** The coral stumble tint lasts this long. */
export const STUMBLE_TINT_MS = 330;

/*
 * Points: provisional, uncalibrated, to be confirmed by the clinical owner
 * against published 360-degree turn norms (Berg Balance Scale item 11) and
 * turn-and-settle data.
 */
export const POINTS_STEADY = 20;
export const POINTS_FINISHED_CLEAN = 8;
export const POINTS_FINISHED_STUMBLED = 2;

// ---------------------------------------------------------------------------
// Effects, logs and the summary
// ---------------------------------------------------------------------------

export type RoundEffect =
  | { kind: 'speak'; text: string; high?: boolean }
  | { kind: 'cancel-speech' }
  | { kind: 'count' }
  | { kind: 'go' }
  | { kind: 'rhythm-start' }
  | { kind: 'rhythm-stop' }
  | { kind: 'closing-stroke' }
  /** The short rising roll at the turning point: change direction, the rhythm carries on. */
  | { kind: 'change-roll' }
  | { kind: 'bells-clean' }
  | { kind: 'bells-jangle' }
  | { kind: 'bell-step' }
  | { kind: 'lamp' }
  | { kind: 'applause' }
  | { kind: 'stumble'; type: StumbleType }
  | { kind: 'complete' };

export type FinishKind = 'steady' | 'settled-late' | 'not-steady' | 'not-finished' | 'not-started' | 'void';

const ARRIVED: readonly FinishKind[] = ['steady', 'settled-late', 'not-steady'];

/** One segment of a turn that reverses: its own direction, turn time and steps. */
export interface TurnSegmentLog {
  /** The direction turned, read from the nose at the segment's start. */
  dir: TurnDir;
  /** Seconds with one decimal; present once the segment came round. */
  turnSec?: number;
  steps?: number;
}

export interface TurnLogEntry {
  turn: number;
  called: TurnDir;
  /** The direction actually turned; absent when the turn never started. */
  actual?: TurnDir;
  quarters: number;
  /** Turn start on the round clock, seconds with one decimal. */
  startSec?: number;
  turnSec?: number;
  steps?: number;
  settleSec?: number;
  finish: FinishKind;
  points: number;
  wrongWay: boolean;
  /** How many times this slot was offered. */
  offers: number;
  stumbles: { type: StumbleType; quarter: StumbleQuarter }[];
  /** The hands at the end of the hold, for a finished turn when the level records them. */
  hands?: HandsRecord;
  /** A turn that reverses: the segments that started, in order. */
  segments?: TurnSegmentLog[];
  /** The turning point on the round clock, seconds with one decimal, once reached. */
  turningPointSec?: number;
  /** From the turning point to the second segment's start, seconds with one decimal. */
  changePauseSec?: number;
  /** The second segment went the same way as the first ("did not change direction"). */
  noChange?: boolean;
}

export interface RoundSummary {
  elapsedSec: number;
  turnsPlanned: number;
  turnsStarted: number;
  turnsFinished: number;
  steadyFinishes: number;
  leftSteady: number;
  rightSteady: number;
  settledLate: number;
  notSteady: number;
  leftTurnSec?: number;
  rightTurnSec?: number;
  leftSteps?: number;
  rightSteps?: number;
  leftSettleSec?: number;
  rightSettleSec?: number;
  stumbles: number;
  stumbleExtraSteps: number;
  stumbleSideStep: number;
  stumbleStoppedMidTurn: number;
  stumbleSupport: number;
  firstStumbleAt?: string;
  /** Finished turns by the hands at the finish; present only when the level records them. */
  handsJoined?: number;
  handsNotJoined?: number;
  handsNotChecked?: number;
  /** Turns that reverse: those that reached the turning point, changed direction, or did not. */
  turningPoints?: number;
  changedTurns?: number;
  noChangeTurns?: number;
  returnSupportTouches: number;
  wrongWayTurns: number;
  voidTurns: number;
  dizzinessPauses: number;
  safetyPauses: number;
  cleanRun: 0 | 1;
  baseScore: number;
  bonusScore: number;
  turnLog: TurnLogEntry[];
  stumbleLog: StumbleEntry[];
}

/** What the canvas draws this frame. */
export interface KathakFxView {
  circleX: number;
  circleY: number;
  LL: number;
  alpana: AlpanaState;
  bells: BellsState;
  /** Turn progress 0..1 and its screen direction, while turning; `segment` 2 is the turn back. */
  trail: { progress: number; dirSign: number; segment?: 1 | 2 } | null;
  /** 0..1 through the ring of light at the turning point, while it pulses. */
  changePulse?: number;
  holdRing: { frac: number; mode: HoldRingMode; fade: number } | null;
  /** 0..1 strength of the coral stumble tint. */
  stumbleTint: number;
  dizzy: boolean;
}

// ---------------------------------------------------------------------------
// The round
// ---------------------------------------------------------------------------

interface Attempt {
  slot: number;
  called: TurnDir;
  goAt: number;
  tracker: TurnTracker;
  steps: StepCounter;
  stepTimes: number[];
  startedDetectAt: number | null;
  stumbles: StumbleEntry[];
  settle: SettleTracker | null;
  strokeAt: number;
  jangled: boolean;
  finish: FinishKind | null;
  /** A turn that reverses: the second segment's tracker, made at the turning point. */
  back: TurnTracker | null;
  /** The turning point (the first segment's arrival), round clock. */
  turningPointAt: number | null;
  /** When the turning point was detected, for the ring of light. */
  turningSeenAt: number | null;
  changeStalled: boolean;
}

interface ReturnTurn {
  tracker: TurnTracker | null;
  steps: StepCounter;
  startedAt: number | null;
  goAt: number;
  touched: boolean;
}

interface Count {
  base: number;
  next: number;
  /** What happens at "go". */
  onGo: 'turn' | 'return' | 'none';
}

export interface KathakRoundOptions {
  plan: TurnPlan;
  script: LevelScript;
  cal: KathakCalibration;
  /** Canvas width over height. */
  aspect: number;
  /** How long a started turn has to arrive. Default TURN_TIMEOUT_MS. */
  turnTimeoutMs?: number;
  /** Record whether the hands are joined at the chest at each finish. It never changes a finish. */
  recordHands?: boolean;
  /** The silent cap on the round. Default ROUND_CAP_MS. */
  roundCapMs?: number;
  /** How long the closing beat lasts. Default ENDING_MS. */
  endingMs?: number;
}

const otherWay = (d: TurnDir): TurnDir => (d === 'left' ? 'right' : 'left');

export class KathakRound {
  readonly plan: TurnPlan;
  readonly script: LevelScript;
  private readonly cal: KathakCalibration;
  private readonly aspect: number;
  private readonly turnTimeoutMs: number;
  private readonly recordHands: boolean;
  private readonly roundCapMs: number;
  private readonly endingMs: number;
  /** The latest landmarks of the hold, for the hands record. */
  private holdLm: readonly Lm[] | null = null;
  private vf: VisibleFrame = FULL_FRAME;
  private readonly detector: StumbleDetector;
  /** Effects collected during the current call into the round. */
  private out: RoundEffect[] = [];

  private h: KathakHudState;
  private stageAt = 0;
  private startT = 0;
  private endT = 0;
  private ended = false;
  private completeAt: number | null = null;

  private slot = 0;
  private readonly offers: number[];
  private attempt: Attempt | null = null;
  private ret: ReturnTurn | null = null;
  private count: Count | null = null;
  private callRepeated = false;
  private beatUntil = 0;
  private afterBeat: ((now: number) => void) | null = null;
  private captionUntil = 0;

  // ready
  private readySince: number | null = null;
  private readyNotBefore = 0;
  private problemSince: number | null = null;
  private problemNow: ReadyProblem | 'tracking' = null;
  private problemSaidAt = -Infinity;
  private problemSaid = '';

  // rest
  private restAt = 0;
  private restCount = 0;
  private nextSaid = false;

  // gaps
  private gapFrom: number | null = null;
  private lastStumbleAt = -Infinity;

  // dizziness and safety
  private raiseSince: number | null = null;
  private raiseArmed = true;
  private downSince: number | null = null;
  private dizzyAt = 0;
  private dizzyLowered = false;
  private dizzyLowSince: number | null = null;
  private dizzyRaiseSince: number | null = null;
  private dizzyTotalMs = 0;
  private dizzinessPauses = 0;
  private safetyPauses = 0;
  private stumbleStreak = 0;
  private slotHadStumble = false;
  private pendingShellVoid = false;

  // records and art state
  private readonly turnLog: TurnLogEntry[] = [];
  private readonly stumbleLog: StumbleEntry[] = [];
  private readonly attemptTypes: StumbleType[][] = [];
  private returnSupportTouches = 0;
  private voidTurns = 0;
  private smudged = 0;
  private stumbleAt = -Infinity;
  private readonly bells: BellsState = { liftAt0: -Infinity, liftAt1: -Infinity, cleanAt: -Infinity, jangleAt: -Infinity };
  private ringEnd: { at: number; mode: HoldRingMode } | null = null;
  private lastLifted = false;

  constructor(opts: KathakRoundOptions) {
    this.plan = opts.plan;
    this.script = opts.script;
    this.cal = opts.cal;
    this.aspect = opts.aspect;
    this.turnTimeoutMs = opts.turnTimeoutMs ?? TURN_TIMEOUT_MS;
    this.recordHands = opts.recordHands ?? false;
    this.roundCapMs = opts.roundCapMs ?? ROUND_CAP_MS;
    this.endingMs = opts.endingMs ?? ENDING_MS;
    this.detector = new StumbleDetector(opts.cal.LL, opts.cal.SW0, opts.cal.TR, opts.aspect);
    this.h = initialKathakHud(opts.plan.length);
    this.h.direction = opts.plan[0]?.dir ?? 'left';
    this.offers = opts.plan.map(() => 0);
  }

  setVisibleFrame(vf: VisibleFrame): void {
    this.vf = vf;
  }

  get done(): boolean {
    return this.ended;
  }

  hud(): KathakHudState {
    return this.h;
  }

  /** The time spent in dizziness and safety pauses, including one in progress. */
  dizzyMs(t: number): number {
    return this.dizzyTotalMs + (this.h.stage === 'dizzy' ? t - this.dizzyAt : 0);
  }

  // -------------------------------------------------------------------------
  // Start, per-frame step, shell pause
  // -------------------------------------------------------------------------

  start(t: number): RoundEffect[] {
    this.out = [];
    this.startT = t;
    this.setStage('intro', t);
    this.setBeat('lesson-begins', this.script.introCaption, t + INTRO_MS);
    this.h.reactionKey += 1; // the teacher raises a hand
    this.out.push({ kind: 'speak', text: this.script.introLine, high: true });
    this.afterBeat = now => {
      this.out.push({ kind: 'speak', text: this.script.briefLine });
      const wings = this.script.wings;
      if (!wings) {
        this.enterReady(now, BRIEF_MS);
        return;
      }
      // Level 3: the brief, then the teacher in the wings, then the first call.
      this.beatUntil = now + BRIEF_MS;
      this.afterBeat = n2 => {
        this.setBeat('from-the-wings', wings.caption, n2 + WINGS_MS);
        this.out.push({ kind: 'speak', text: wings.line });
        this.afterBeat = n3 => this.enterReady(n3);
      };
    };
    return this.out;
  }

  step(t: number, lm: readonly Lm[] | null): RoundEffect[] {
    this.out = [];
    if (this.ended) return this.out;

    if (lm) this.gapFrom = null;
    else if (this.gapFrom === null) this.gapFrom = t;

    // The silent cap, not counting dizziness and safety pauses.
    if (this.h.stage !== 'ending' && t - this.startT - this.dizzyMs(t) >= this.roundCapMs) {
      this.out.push({ kind: 'rhythm-stop' });
      if (this.h.stage === 'dizzy') this.dizzyTotalMs += t - this.dizzyAt;
      this.complete(t);
      return this.out;
    }

    if (this.captionUntil > 0 && t >= this.captionUntil) {
      this.h.caption = null;
      this.h.beat = null;
      this.captionUntil = 0;
    }

    const s0 = this.h.stage;
    if (s0 !== 'dizzy' && s0 !== 'ending' && s0 !== 'calibrating' && this.checkReport(t, lm)) return this.out;

    this.runCount(t);
    this.trackLifts(t, lm);

    switch (this.h.stage) {
      case 'intro':
        if (t >= this.beatUntil) this.runAfterBeat(t);
        break;
      case 'ready':
        this.stepReady(t, lm);
        break;
      case 'turning':
      case 'change':
        this.stepTurning(t, lm);
        break;
      case 'hold':
        this.stepHold(t, lm);
        break;
      case 'return':
        this.stepReturn(t, lm);
        break;
      case 'rest':
        this.stepRest(t);
        break;
      case 'dizzy':
        this.stepDizzy(t, lm);
        break;
      case 'ending':
        if (this.completeAt !== null && t >= this.completeAt) this.complete(t);
        break;
      default:
        // 'call' waits for the count to reach "go".
        break;
    }
    this.h.trackingLost = this.trackingLostNow(t, lm);
    return this.out;
  }

  /** The shell paused the round. A turn under way becomes void when it resumes. */
  shellPause(): RoundEffect[] {
    const s = this.h.stage;
    if (s === 'call' || s === 'turning' || s === 'change' || (s === 'hold' && this.attempt?.finish === null)) this.pendingShellVoid = true;
    return [{ kind: 'rhythm-stop' }];
  }

  shellResume(t: number): RoundEffect[] {
    this.out = [];
    if (this.ended) return this.out;
    if (this.pendingShellVoid) {
      this.pendingShellVoid = false;
      this.voidAttempt(t, true);
    } else if (this.h.stage === 'return') {
      // The return is not scored: a pause simply ends it.
      this.out.push({ kind: 'rhythm-stop' });
      this.afterTurn(t);
    }
    return this.out;
  }

  // -------------------------------------------------------------------------
  // Stages
  // -------------------------------------------------------------------------

  private setStage(s: KathakStage, t: number): void {
    this.h.stage = s;
    this.stageAt = t;
    this.h.tablaPlaying = s === 'turning' || s === 'change';
    this.h.dizzy = s === 'dizzy';
    if (s !== 'ready') this.h.readyProblem = null;
    if (s !== 'rest') this.h.rest = null;
  }

  private setBeat(id: KathakBeatId | null, caption: KathakCaption | null, until: number): void {
    this.h.beat = id;
    this.h.caption = caption;
    this.beatUntil = until;
    this.captionUntil = 0;
  }

  private runAfterBeat(t: number): void {
    const next = this.afterBeat;
    this.afterBeat = null;
    this.h.beat = null;
    this.h.caption = null;
    if (next) next(t);
  }

  private enterReady(t: number, notBeforeMs = 0): void {
    this.setStage('ready', t);
    this.h.turn = this.slot + 1;
    this.h.direction = this.plan[this.slot].dir;
    this.readySince = null;
    this.problemSince = null;
    this.problemNow = null;
    this.readyNotBefore = t + notBeforeMs;
  }

  private readyProblem(lm: readonly Lm[] | null): ReadyProblem | 'tracking' {
    if (!lm || trackingUnsure(lm)) return 'tracking';
    if (!insideFrame(lm[IDX.L_ANKLE], this.vf, 0) || !insideFrame(lm[IDX.R_ANKLE], this.vf, 0)) return 'tracking';
    if (shoulderRatio(lm, this.aspect, this.cal.SW0) < WIDE_RATIO || faceState(lm) !== 'seen') return 'face';
    if (bodySpan(lm) < MIN_BODY_SPAN) return 'closer';
    const dx = (ankleMidX(lm) - this.cal.circleX) * this.aspect;
    const dy = ankleMidY(lm) - this.cal.circleY;
    if (Math.hypot(dx, dy) > READY_CIRCLE_LL * this.cal.LL) return 'circle';
    return null;
  }

  private stepReady(t: number, lm: readonly Lm[] | null): void {
    const p = this.readyProblem(lm);
    if (p === null) {
      this.problemSince = null;
      this.problemNow = null;
      this.h.readyProblem = null;
      if (this.readySince === null) this.readySince = t;
      if (t - this.readySince >= READY_MS && t >= this.readyNotBefore) this.beginCall(t);
      return;
    }
    this.readySince = null;
    if (p !== this.problemNow) {
      this.problemNow = p;
      this.problemSince = t;
    }
    const lasted = t - (this.problemSince ?? t);
    this.h.readyProblem = p !== 'tracking' && lasted >= READY_SHOW_MS ? p : null;
    if (lasted >= READY_SAY_MS) {
      const text = p === 'tracking' ? LINES.trackingLost : READY_TEXT[p];
      if (text !== this.problemSaid || t - this.problemSaidAt >= READY_RESAY_MS) {
        this.problemSaid = text;
        this.problemSaidAt = t;
        this.out.push({ kind: 'speak', text });
      }
    }
  }

  private callLine(dir: TurnDir): string {
    return dir === 'left' ? this.script.callLeft ?? LINES.callLeft : this.script.callRight ?? LINES.callRight;
  }

  private callCaption(dir: TurnDir): KathakCaption {
    return { line: dir === 'left' ? 'Left' : 'Right', arrow: dir };
  }

  private beginCall(t: number): void {
    const turn = this.plan[this.slot];
    this.offers[this.slot] += 1;
    this.setStage('call', t);
    this.h.turn = this.slot + 1;
    this.h.direction = turn.dir;
    this.h.beat = null;
    this.h.caption = this.callCaption(turn.dir);
    this.captionUntil = 0;
    this.callRepeated = false;
    this.problemSaid = '';
    this.out.push({ kind: 'speak', text: this.callLine(turn.dir), high: true });
    this.count = { base: t, next: 0, onGo: 'turn' };
  }

  private runCount(t: number): void {
    const c = this.count;
    if (!c) return;
    while (c.next < COUNT_TIMES.length && t >= c.base + COUNT_TIMES[c.next]) {
      const isGo = c.next === COUNT_TIMES.length - 1;
      this.out.push({ kind: isGo ? 'go' : 'count' });
      c.next += 1;
      if (isGo) {
        this.count = null;
        if (c.onGo === 'turn') this.onGo(t);
        else if (c.onGo === 'return') this.onReturnGo(t);
        else this.captionUntil = t + 1000;
        return;
      }
    }
  }

  private onGo(t: number): void {
    const turn = this.plan[this.slot];
    this.attempt = {
      slot: this.slot,
      called: turn.dir,
      goAt: t,
      tracker: new TurnTracker({
        // A turn that reverses tracks its first segment here, its second from the turning point.
        goAt: t, called: turn.dir, quarters: turn.reverseHalfway ? turn.quarters / 2 : turn.quarters, startFacing: 'front',
        LL: this.cal.LL, SW0: this.cal.SW0, aspect: this.aspect, leftDir: this.cal.leftDir,
      }),
      steps: new StepCounter(this.cal.LL),
      stepTimes: [],
      startedDetectAt: null,
      stumbles: [],
      settle: null,
      strokeAt: 0,
      jangled: false,
      finish: null,
      back: null,
      turningPointAt: null,
      turningSeenAt: null,
      changeStalled: false,
    };
    this.attemptTypes.push([]);
    this.holdLm = null;
    this.detector.begin(null);
    this.ringEnd = null;
    this.setStage('turning', t);
    this.h.caption = null;
    this.out.push({ kind: 'rhythm-start' });
  }

  private addStumble(t: number, type: StumbleType, quarter: StumbleQuarter): void {
    const a = this.attempt;
    if (!a) return;
    const e = this.detector.record(type, t, a.slot + 1, quarter);
    if (!e) return;
    a.stumbles.push(e);
    this.stumbleLog.push(e);
    this.attemptTypes[this.attemptTypes.length - 1].push(type);
    this.slotHadStumble = true;
    this.lastStumbleAt = t;
    this.noteStumble(t, type);
    if (quarter === 'after-stop' && !a.jangled) {
      a.jangled = true;
      this.bells.jangleAt = t;
      this.out.push({ kind: 'bells-jangle' });
    }
    if (this.detector.count() >= 2) this.enterPause('safety', t);
  }

  private noteStumble(t: number, type: StumbleType): void {
    this.stumbleAt = t;
    this.smudged |= 1 << ((this.stumbleLog.length * 3) % 8);
    this.h.stumbles += 1;
    this.out.push({ kind: 'stumble', type });
  }

  private trackLifts(t: number, lm: readonly Lm[] | null): void {
    if (!lm) return;
    const steps = this.h.stage === 'return' ? this.ret?.steps : this.attempt?.steps;
    if (!steps) {
      this.lastLifted = false;
      return;
    }
    if (steps.lifted && !this.lastLifted) {
      if (steps.liftedAnkle === IDX.L_ANKLE) this.bells.liftAt0 = t;
      else this.bells.liftAt1 = t;
    }
    this.lastLifted = steps.lifted;
  }

  private gapTooLong(t: number): boolean {
    return this.gapFrom !== null && t - this.gapFrom > GAP_VOID_MS;
  }

  private stepTurning(t: number, lm: readonly Lm[] | null): void {
    const a = this.attempt;
    if (!a) return;
    if (!lm) {
      if (this.gapTooLong(t)) this.voidByGap(t);
      return;
    }
    if (a.steps.step(t, lm)) {
      a.stepTimes.push(t);
      this.out.push({ kind: 'bell-step' });
    }
    if (a.back) {
      this.stepBack(t, lm, a, a.back);
      return;
    }
    const tr = a.tracker;
    for (const e of tr.step(t, lm, a.steps.steps)) {
      if (e.kind === 'start') {
        a.startedDetectAt = t;
        this.detector.begin(lm);
      } else if (e.kind === 'stall') {
        this.addStumble(t, 'stopped-mid-turn', e.quarters);
      } else if (e.kind === 'arrive') {
        if (this.plan[a.slot].reverseHalfway) this.turningPoint(t, a);
        else this.arrive(t);
        return;
      }
      if (!this.turningNow()) return;
    }
    if (tr.started) {
      if (this.detector.sideStep(lm)) this.addStumble(t, 'side-step', tr.quarters);
      if (!this.turningNow()) return;
      if (this.detector.support(t, lm)) this.addStumble(t, 'support', tr.quarters);
      if (!this.turningNow()) return;
      if (a.startedDetectAt !== null && t - a.startedDetectAt >= this.turnTimeoutMs) this.timeOut(t);
      return;
    }
    if (!this.callRepeated && t - a.goAt >= CALL_REPEAT_MS) {
      this.callRepeated = true;
      this.h.caption = this.callCaption(a.called);
      this.out.push({ kind: 'speak', text: this.callLine(a.called), high: true });
      this.count = { base: t, next: 0, onGo: 'none' };
    }
    if (t - a.goAt >= NOT_STARTED_MS) {
      this.out.push({ kind: 'rhythm-stop' });
      this.h.caption = null;
      this.fileTurn(t, 'not-started');
      this.afterTurn(t);
    }
  }

  /** True while a turn is under way: turning, or at the turning point of one that reverses. */
  private turningNow(): boolean {
    return this.h.stage === 'turning' || this.h.stage === 'change';
  }

  /** Where in the turn a stumble falls: quarters so far, or the change of direction (Level 3). */
  private place(a: Attempt): StumbleQuarter {
    const b = a.back;
    if (!b) return a.tracker.quarters;
    return b.started && b.quarters > 0 ? a.tracker.spec.quarters + b.quarters : 'change';
  }

  /** The first segment came round: the rhythm carries on, the roll calls the change. */
  private turningPoint(t: number, a: Attempt): void {
    const first = a.tracker.direction ?? a.called;
    a.turningPointAt = a.tracker.arrivalAt ?? t;
    a.turningSeenAt = t;
    a.back = new TurnTracker({
      goAt: t, called: otherWay(first), quarters: a.tracker.spec.quarters, startFacing: 'front',
      LL: this.cal.LL, SW0: this.cal.SW0, aspect: this.aspect, leftDir: this.cal.leftDir,
    });
    this.setStage('change', t);
    this.out.push({ kind: 'change-roll' }, { kind: 'speak', text: this.script.reverseLine, high: true });
  }

  /** The turning point and the turn back, until it arrives. */
  private stepBack(t: number, lm: readonly Lm[], a: Attempt, b: TurnTracker): void {
    for (const e of b.step(t, lm, a.steps.steps)) {
      if (e.kind === 'start') {
        this.setStage('turning', t);
      } else if (e.kind === 'stall') {
        this.addStumble(t, 'stopped-mid-turn', this.place(a));
      } else if (e.kind === 'arrive') {
        this.arrive(t);
        return;
      }
      if (!this.turningNow()) return;
    }
    if (!b.started && !a.changeStalled && t - (a.turningPointAt ?? t) >= CHANGE_STALL_MS) {
      // Still facing the camera at the turning point: stopped mid-turn, at the change.
      a.changeStalled = true;
      this.addStumble(t, 'stopped-mid-turn', 'change');
      if (!this.turningNow()) return;
    }
    if (this.detector.sideStep(lm)) this.addStumble(t, 'side-step', this.place(a));
    if (!this.turningNow()) return;
    if (this.detector.support(t, lm)) this.addStumble(t, 'support', this.place(a));
    if (!this.turningNow()) return;
    if (a.startedDetectAt !== null && t - a.startedDetectAt >= this.turnTimeoutMs) this.timeOut(t);
  }

  private timeOut(t: number): void {
    this.out.push({ kind: 'closing-stroke' }, { kind: 'speak', text: LINES.timeOut, high: true });
    const a = this.attempt;
    if (a && !this.detector.has('stopped-mid-turn')) this.addStumble(t, 'stopped-mid-turn', this.place(a));
    if (!this.turningNow()) return;
    this.fileTurn(t, 'not-finished');
    this.afterTurn(t);
  }

  private arrive(t: number): void {
    const a = this.attempt;
    if (!a) return;
    a.strokeAt = t;
    a.settle = new SettleTracker(t, this.cal.LL, this.aspect);
    this.setStage('hold', t);
    this.out.push({ kind: 'closing-stroke' }, { kind: 'speak', text: LINES.stop, high: true });
  }

  private stepHold(t: number, lm: readonly Lm[] | null): void {
    const a = this.attempt;
    if (!a) return;
    if (a.finish !== null) {
      // The first-lamp beat, before the return call.
      if (t >= this.beatUntil) this.runAfterBeat(t);
      return;
    }
    const st = a.settle;
    if (!st) return;
    if (!lm) {
      if (this.gapTooLong(t)) this.voidByGap(t);
      return;
    }
    this.holdLm = lm;
    // A step already in the air at the stroke is the turn's last step, not one after the stop.
    const stepped = a.steps.step(t, lm) && a.steps.lastLiftAt >= a.strokeAt;
    for (const e of st.step(t, lm, stepped, a.steps.lifted)) {
      if (e.kind === 'extra-step') this.addStumble(t, 'extra-steps', 'after-stop');
      else if (e.kind === 'wobble') {
        this.finishHold(t, 'not-steady');
        return;
      }
      if (this.h.stage !== 'hold') return;
    }
    if (this.detector.sideStep(lm)) this.addStumble(t, 'side-step', 'after-stop');
    if (this.h.stage !== 'hold') return;
    if (this.detector.support(t, lm)) this.addStumble(t, 'support', 'after-stop');
    if (this.h.stage !== 'hold') return;

    if (st.settledAt === null) {
      if (t - a.strokeAt >= LATE_LIMIT_S * 1000 + DECIDE_LAG_MS) this.finishHold(t, 'not-steady');
      return;
    }
    const end = st.holdEndsAt();
    if (end !== null && t >= end) {
      const sec = st.settleSec ?? Infinity;
      this.finishHold(t, sec <= STEADY_LIMIT_S ? 'steady' : sec <= LATE_LIMIT_S ? 'settled-late' : 'not-steady');
    }
  }

  private finishHold(t: number, byTime: FinishKind): void {
    const a = this.attempt;
    if (!a) return;
    const kind: FinishKind = byTime === 'steady' && a.stumbles.length > 0 ? 'not-steady' : byTime;
    this.fileTurn(t, kind);
    // The hands are recorded, never judged: the finish above is already decided.
    const hands = this.recordHands && this.holdLm
      ? handsAtChest(this.holdLm, this.aspect, this.cal.SW0, this.cal.TR) : null;
    if (hands) this.turnLog[this.turnLog.length - 1].hands = hands;
    if (kind === 'steady') {
      this.h.lampsLit += 1;
      this.h.reactionKey += 1;
      this.bells.cleanAt = t;
      this.ringEnd = { at: t, mode: 'flash' };
      this.out.push({ kind: 'bells-clean' }, { kind: 'lamp' }, { kind: 'speak', text: this.script.stillLine ?? LINES.still });
    } else {
      this.ringEnd = { at: t, mode: 'break' };
      if (!a.jangled) {
        a.jangled = true;
        this.bells.jangleAt = t;
        this.out.push({ kind: 'bells-jangle' });
      }
      this.out.push({ kind: 'speak', text: this.script.notStillLine ?? LINES.notStill });
    }
    if (hands === 'not-joined') this.out.push({ kind: 'speak', text: LINES.handsReminder });
    const turn = this.plan[a.slot];
    const next = (now: number) => {
      if (turn.returnAfter) this.beginReturn(now);
      else this.afterTurn(now);
    };
    if (kind === 'steady' && this.h.lampsLit === 1) {
      this.setBeat('first-stillness', this.script.firstStillCaption, t + FIRST_STILL_MS);
      this.out.push({ kind: 'speak', text: this.script.firstStillLine });
      this.afterBeat = next;
    } else {
      next(t);
    }
  }

  private beginReturn(t: number): void {
    this.setStage('return', t);
    this.ret = { tracker: null, steps: new StepCounter(this.cal.LL), startedAt: null, goAt: 0, touched: false };
    this.detector.begin(null);
    this.out.push({ kind: 'speak', text: LINES.returnCall, high: true });
    this.count = { base: t, next: 0, onGo: 'return' };
  }

  private onReturnGo(t: number): void {
    const a = this.attempt;
    const r = this.ret;
    if (!a || !r) return;
    r.goAt = t;
    r.tracker = new TurnTracker({
      goAt: t, called: a.tracker.direction ?? a.called, quarters: 2, startFacing: 'back',
      LL: this.cal.LL, SW0: this.cal.SW0, aspect: this.aspect, leftDir: this.cal.leftDir,
    });
    this.h.tablaPlaying = true;
    this.out.push({ kind: 'rhythm-start' });
  }

  private stepReturn(t: number, lm: readonly Lm[] | null): void {
    const r = this.ret;
    const a = this.attempt;
    if (!r || !a || !r.tracker) return;
    if (!lm) {
      // The return is not scored: a long gap ends it rather than voiding the decided turn.
      if (this.gapTooLong(t)) {
        this.out.push({ kind: 'rhythm-stop' });
        this.afterTurn(t);
      }
      return;
    }
    if (r.steps.step(t, lm)) this.out.push({ kind: 'bell-step' });
    for (const e of r.tracker.step(t, lm, r.steps.steps)) {
      if (e.kind === 'start') {
        r.startedAt = t;
      } else if (e.kind === 'arrive') {
        this.out.push({ kind: 'closing-stroke' });
        this.afterTurn(t);
        return;
      }
    }
    if (!r.touched && this.detector.support(t, lm)) {
      r.touched = true;
      this.returnSupportTouches += 1;
      this.stumbleLog.push({ type: 'support', atSec: round1(t / 1000), turn: a.slot + 1, quarter: 'return' });
      this.noteStumble(t, 'support');
    }
    const stuck = r.startedAt === null ? t - r.goAt >= NOT_STARTED_MS : t - r.startedAt >= TURN_TIMEOUT_MS;
    if (stuck) {
      this.out.push({ kind: 'rhythm-stop' });
      this.afterTurn(t);
    }
  }

  /** Close the current slot and move the index on, without changing the stage. */
  private closeSlot(): void {
    this.ret = null;
    this.attempt = null;
    this.count = null;
    this.h.turnsDone = this.turnLog.length;
    this.stumbleStreak = this.slotHadStumble ? this.stumbleStreak + 1 : 0;
    this.slotHadStumble = false;
    this.slot += 1;
  }

  /** A turn slot is complete (filed, and its return done): rest, a safety pause, or the end. */
  private afterTurn(t: number): void {
    this.closeSlot();
    if (this.slot >= this.plan.length) {
      this.beginEnding(t);
      return;
    }
    if (this.stumbleStreak >= SAFETY_STREAK) {
      this.stumbleStreak = 0;
      this.enterPause('safety', t);
      return;
    }
    this.beginRest(t, this.slot === Math.floor(this.plan.length / 2));
  }

  private beginRest(t: number, halfway: boolean): void {
    this.setStage('rest', t);
    this.restAt = t;
    this.nextSaid = false;
    this.h.turn = this.slot + 1;
    this.h.direction = this.plan[this.slot].dir;
    this.out.push({ kind: 'speak', text: LINES.rest });
    if (this.restCount === 0) this.out.push({ kind: 'speak', text: LINES.restDizzyHint });
    this.restCount += 1;
    if (halfway) {
      this.h.beat = 'halfway';
      this.h.caption = this.script.halfwayCaption;
      this.captionUntil = t + HALFWAY_CAPTION_MS;
      this.out.push({ kind: 'speak', text: this.script.halfwayLine });
    } else {
      this.h.beat = null;
      this.h.caption = null;
      this.captionUntil = 0;
    }
    this.updateRest(t);
  }

  private updateRest(t: number): void {
    const dir = this.plan[this.slot].dir;
    const frac = Math.max(0, Math.min(1, (t - this.restAt) / REST_MS));
    this.h.rest = { text: 'Rest', detail: `Next: turn to your ${dir}`, progress: Math.round(frac * 100) / 100 };
  }

  private stepRest(t: number): void {
    this.updateRest(t);
    if (!this.nextSaid && t - this.restAt >= REST_MS - NEXT_SAY_BEFORE_MS) {
      this.nextSaid = true;
      this.out.push({ kind: 'speak', text: this.plan[this.slot].dir === 'left' ? LINES.nextLeft : LINES.nextRight });
    }
    if (t - this.restAt >= REST_MS) this.enterReady(t);
  }

  private beginEnding(t: number): void {
    this.setStage('ending', t);
    const perfect = this.h.lampsLit === this.plan.length;
    this.h.beat = 'lesson-ends';
    this.h.caption = perfect ? this.script.endPerfectCaption : this.script.endCaption;
    this.captionUntil = 0;
    this.h.applauseKey += 1;
    if (perfect) this.h.showerKey += 1;
    this.out.push({ kind: 'applause' }, { kind: 'speak', text: perfect ? this.script.endPerfectLine : this.script.endLine });
    this.completeAt = t + this.endingMs;
  }

  private endKindly(t: number): void {
    if (this.h.stage === 'dizzy') this.dizzyTotalMs += t - this.dizzyAt;
    this.out.push({ kind: 'rhythm-stop' }, { kind: 'speak', text: LINES.kindEnd, high: true });
    this.count = null;
    this.setStage('ending', t);
    this.h.beat = 'lesson-ends';
    this.h.caption = this.script.endCaption;
    this.captionUntil = 0;
    this.completeAt = t + KIND_END_MS;
  }

  private complete(t: number): void {
    this.ended = true;
    this.endT = t;
    this.out.push({ kind: 'complete' });
  }

  // -------------------------------------------------------------------------
  // Voids, gaps, pauses
  // -------------------------------------------------------------------------

  private voidByGap(t: number): void {
    const gapStart = this.gapFrom ?? t;
    if (gapStart - this.lastStumbleAt <= SAFETY_GAP_WINDOW_MS) {
      this.enterPause('safety', t);
      return;
    }
    this.voidAttempt(t, true);
  }

  /** Throw away the current attempt (its stumbles stay logged) and offer the slot again, or file it void. */
  private voidAttempt(t: number, speakAgain: boolean): void {
    this.out.push({ kind: 'rhythm-stop' });
    this.count = null;
    this.ringEnd = null;
    if (this.offers[this.slot] >= MAX_OFFERS) {
      this.voidTurns += 1;
      this.fileTurn(t, 'void');
      this.afterTurn(t);
      return;
    }
    if (speakAgain) this.out.push({ kind: 'speak', text: LINES.again, high: true });
    this.attempt = null;
    this.beginRest(t, false);
  }

  private trackingLostNow(t: number, lm: readonly Lm[] | null): boolean {
    const s = this.h.stage;
    if (s === 'ready') return this.problemNow === 'tracking' && t - (this.problemSince ?? t) >= READY_SHOW_MS;
    if (s === 'turning' || s === 'change' || s === 'hold' || s === 'return') return !lm && this.gapFrom !== null && t - this.gapFrom >= GAP_SHOW_MS;
    return false;
  }

  /** A raised hand reports dizziness. Returns true when the stage changed. */
  private checkReport(t: number, lm: readonly Lm[] | null): boolean {
    if (!lm) {
      this.raiseSince = null;
      return false;
    }
    const raised = handRaised(lm, this.cal.TR);
    if (!this.raiseArmed) {
      if (!raised) {
        if (this.downSince === null) this.downSince = t;
        if (t - this.downSince >= REARM_MS) this.raiseArmed = true;
      } else {
        this.downSince = null;
      }
      return false;
    }
    if (!raised) {
      this.raiseSince = null;
      return false;
    }
    if (this.raiseSince === null) this.raiseSince = t;
    const calm = this.h.stage === 'rest' || this.h.stage === 'ready';
    if (t - this.raiseSince < (calm ? RAISE_MS_CALM : RAISE_MS_BUSY)) return false;
    this.raiseSince = null;
    this.dizzinessPauses += 1;
    if (this.dizzinessPauses >= 2) this.endKindly(t);
    else this.enterPause('dizzy', t);
    return true;
  }

  private enterPause(kind: 'dizzy' | 'safety', t: number): void {
    if (kind === 'safety') {
      this.safetyPauses += 1;
      if (this.safetyPauses >= 2) {
        this.endKindly(t);
        return;
      }
    }
    const s = this.h.stage;
    const turnUnderWay = s === 'call' || s === 'turning' || s === 'change' || (s === 'hold' && this.attempt?.finish === null);
    if (turnUnderWay) {
      // The current turn is void; it is offered again after the pause unless it has had its offers.
      if (this.offers[this.slot] >= MAX_OFFERS) {
        this.voidTurns += 1;
        this.fileTurn(t, 'void');
        this.closeSlot();
      }
      this.attempt = null;
    } else if (s === 'hold' || s === 'return') {
      // The turn was already decided: the return is not scored, so the slot is complete.
      this.closeSlot();
    }
    this.count = null;
    this.ret = null;
    this.afterBeat = null;
    this.ringEnd = null;
    this.out.push(
      { kind: 'rhythm-stop' },
      { kind: 'cancel-speech' },
      { kind: 'speak', text: kind === 'dizzy' ? LINES.dizzy : LINES.safety, high: true },
    );
    this.setStage('dizzy', t);
    this.h.beat = null;
    this.h.caption = DIZZY_CAPTION;
    this.captionUntil = 0;
    this.dizzyAt = t;
    this.dizzyLowered = false;
    this.dizzyLowSince = null;
    this.dizzyRaiseSince = null;
  }

  private stepDizzy(t: number, lm: readonly Lm[] | null): void {
    if (t - this.dizzyAt >= DIZZY_TIMEOUT_MS) {
      this.endKindly(t);
      return;
    }
    if (!lm) return;
    if (!this.dizzyLowered) {
      if (handsDown(lm)) {
        if (this.dizzyLowSince === null) this.dizzyLowSince = t;
        if (t - this.dizzyLowSince >= LOWER_MS) this.dizzyLowered = true;
      } else {
        this.dizzyLowSince = null;
      }
      return;
    }
    if (handRaised(lm, this.cal.TR)) {
      if (this.dizzyRaiseSince === null) this.dizzyRaiseSince = t;
      if (t - this.dizzyRaiseSince >= RESUME_RAISE_MS) this.resumeFromPause(t);
    } else {
      this.dizzyRaiseSince = null;
    }
  }

  private resumeFromPause(t: number): void {
    this.dizzyTotalMs += t - this.dizzyAt;
    this.raiseArmed = false;
    this.downSince = null;
    this.raiseSince = null;
    this.h.caption = null;
    if (this.slot >= this.plan.length) this.beginEnding(t);
    else this.beginRest(t, false);
  }

  // -------------------------------------------------------------------------
  // Filing and the summary
  // -------------------------------------------------------------------------

  private fileTurn(t: number, kind: FinishKind): void {
    const a = this.attempt;
    const turn = this.plan[this.slot];
    const tr = a?.tracker;
    const started = !!tr?.started && kind !== 'not-started';
    const arrived = ARRIVED.includes(kind);
    const actual = started ? (tr?.direction ?? turn.dir) : undefined;
    const stumbled = (a?.stumbles.length ?? 0) > 0;
    const points = !arrived ? 0 : kind === 'steady' ? POINTS_STEADY : stumbled ? POINTS_FINISHED_STUMBLED : POINTS_FINISHED_CLEAN;
    const entry: TurnLogEntry = {
      turn: this.slot + 1,
      called: turn.dir,
      quarters: turn.quarters,
      finish: kind,
      points,
      wrongWay: !!actual && actual !== turn.dir,
      offers: this.offers[this.slot],
      stumbles: (a?.stumbles ?? []).map(s => ({ type: s.type, quarter: s.quarter })),
    };
    if (actual) entry.actual = actual;
    if (started && tr && tr.startAt !== null) entry.startSec = round1(tr.startAt / 1000);
    if (arrived && a) {
      if (a.back) {
        // A turn that reverses: the whole stage turn, from its start to the second segment's arrival.
        if (a.tracker.startAt !== null && a.back.arrivalAt !== null) {
          entry.turnSec = round1(Math.max(0, a.back.arrivalAt - a.tracker.startAt) / 1000);
        }
      } else {
        const ts = a.tracker.turnSec();
        if (ts !== null) entry.turnSec = ts;
      }
      const from = a.tracker.startAt ?? 0;
      const to = (a.back ?? a.tracker).arrivalAt ?? t;
      entry.steps = a.stepTimes.filter(x => x >= from && x <= to).length;
      const ss = a.settle?.settleSec;
      if (ss !== null && ss !== undefined) entry.settleSec = ss;
    }
    if (a && started && turn.reverseHalfway) this.fileSegments(entry, a);
    if (a) a.finish = kind;
    this.turnLog.push(entry);
    this.h.turnsDone = this.turnLog.length;
  }

  /** Each segment of a turn that reverses, with its own direction, turn time and steps. */
  private fileSegments(entry: TurnLogEntry, a: Attempt): void {
    const seg = (tr: TurnTracker): TurnSegmentLog => {
      const s: TurnSegmentLog = { dir: tr.direction ?? tr.spec.called };
      const ts = tr.turnSec();
      if (ts !== null) s.turnSec = ts;
      const from = tr.startAt;
      const to = tr.arrivalAt;
      if (from !== null && to !== null) s.steps = a.stepTimes.filter(x => x >= from && x <= to).length;
      return s;
    };
    const first = seg(a.tracker);
    entry.segments = [first];
    if (a.turningPointAt !== null) entry.turningPointSec = round1(a.turningPointAt / 1000);
    const b = a.back;
    if (b?.started) {
      const second = seg(b);
      entry.segments.push(second);
      entry.noChange = second.dir === first.dir;
      if (b.startAt !== null && a.turningPointAt !== null) {
        entry.changePauseSec = round1(Math.max(0, b.startAt - a.turningPointAt) / 1000);
      }
    }
  }

  summary(): RoundSummary {
    const log = this.turnLog;
    const finished = log.filter(e => ARRIVED.includes(e.finish));
    const med = (xs: number[], whole = false): number | undefined => {
      const m = median(xs);
      if (m === null) return undefined;
      return whole ? Math.round(m) : round1(m);
    };
    // A turn that reverses is read by its segments, each under its own direction;
    // any other turn is one segment in the direction actually turned.
    const segsOf = (e: TurnLogEntry): TurnSegmentLog[] =>
      e.segments ?? (e.actual ? [{ dir: e.actual, turnSec: e.turnSec, steps: e.steps }] : []);
    // Settling is filed under the direction the body settles from: the last segment's.
    const settleDir = (e: TurnLogEntry): TurnDir | undefined => {
      const segs = segsOf(e);
      return segs.length > 0 ? segs[segs.length - 1].dir : undefined;
    };
    const pick = (d: TurnDir, k: 'turnSec' | 'steps' | 'settleSec') => {
      if (k === 'settleSec') {
        return finished.flatMap(e => (settleDir(e) === d && e.settleSec !== undefined ? [e.settleSec] : []));
      }
      return finished.flatMap(e => segsOf(e).flatMap(s => (s.dir === d && s[k] !== undefined ? [s[k] as number] : [])));
    };
    const typeCount = (type: StumbleType) => this.attemptTypes.filter(ts => ts.includes(type)).length;
    const first = this.stumbleLog.find(e => e.quarter !== 'return');
    const steady = log.filter(e => e.finish === 'steady');
    const end = this.ended ? this.endT : this.stageAt;
    const elapsedMs = Math.max(0, Math.min(this.roundCapMs, end - this.startT - this.dizzyTotalMs));
    const allFinished = log.length === this.plan.length && finished.length === this.plan.length;
    const cleanRun: 0 | 1 = allFinished && this.stumbleLog.length === 0 && this.returnSupportTouches === 0
      && this.dizzinessPauses === 0 && this.safetyPauses === 0 ? 1 : 0;

    const out: RoundSummary = {
      elapsedSec: round1(elapsedMs / 1000),
      turnsPlanned: this.plan.length,
      turnsStarted: log.filter(e => e.actual !== undefined).length,
      turnsFinished: finished.length,
      steadyFinishes: steady.length,
      leftSteady: steady.filter(e => e.actual === 'left').length,
      rightSteady: steady.filter(e => e.actual === 'right').length,
      settledLate: log.filter(e => e.finish === 'settled-late').length,
      notSteady: log.filter(e => e.finish === 'not-steady').length,
      stumbles: this.attemptTypes.filter(ts => ts.length > 0).length,
      stumbleExtraSteps: typeCount('extra-steps'),
      stumbleSideStep: typeCount('side-step'),
      stumbleStoppedMidTurn: typeCount('stopped-mid-turn'),
      stumbleSupport: typeCount('support'),
      returnSupportTouches: this.returnSupportTouches,
      wrongWayTurns: log.filter(e => e.wrongWay).length,
      voidTurns: this.voidTurns,
      dizzinessPauses: this.dizzinessPauses,
      safetyPauses: this.safetyPauses,
      cleanRun,
      baseScore: Math.min(120, log.reduce((s, e) => s + e.points, 0)),
      bonusScore: 0,
      turnLog: log.map(e => ({ ...e, stumbles: [...e.stumbles] })),
      stumbleLog: this.stumbleLog.map(e => ({ ...e })),
    };
    const lt = med(pick('left', 'turnSec'));
    const rt = med(pick('right', 'turnSec'));
    const ls = med(pick('left', 'steps'), true);
    const rs = med(pick('right', 'steps'), true);
    const lset = med(pick('left', 'settleSec'));
    const rset = med(pick('right', 'settleSec'));
    if (lt !== undefined) out.leftTurnSec = lt;
    if (rt !== undefined) out.rightTurnSec = rt;
    if (ls !== undefined) out.leftSteps = ls;
    if (rs !== undefined) out.rightSteps = rs;
    if (lset !== undefined) out.leftSettleSec = lset;
    if (rset !== undefined) out.rightSettleSec = rset;
    if (this.recordHands) {
      out.handsJoined = log.filter(e => e.hands === 'joined').length;
      out.handsNotJoined = log.filter(e => e.hands === 'not-joined').length;
      out.handsNotChecked = log.filter(e => e.hands === 'not-checked').length;
    }
    if (this.plan.some(p => p.reverseHalfway)) {
      out.turningPoints = log.filter(e => e.turningPointSec !== undefined).length;
      out.changedTurns = log.filter(e => (e.segments?.length ?? 0) >= 2 && e.noChange === false).length;
      out.noChangeTurns = log.filter(e => e.noChange === true).length;
    }
    if (first) {
      out.firstStumbleAt = first.quarter === 'after-stop' || first.quarter === 'change' ? first.quarter
        : first.quarter === 0 ? 'start' : `quarter-${first.quarter}`;
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // What the canvas draws
  // -------------------------------------------------------------------------

  fx(t: number): KathakFxView {
    const a = this.attempt;
    const s = this.h.stage;
    let trail: KathakFxView['trail'] = null;
    let ring: KathakFxView['holdRing'] = null;
    const dirSign = (dir: TurnDir) => (dir === 'left' ? 1 : -1) * this.cal.leftDir;
    const b = a?.back ?? null;
    if (a && b && (s === 'turning' || s === 'change')) {
      // A turn that reverses: the first full turn stays drawn until the turn back begins.
      const first = dirSign(a.tracker.direction ?? a.called);
      trail = b.started
        ? { progress: b.progress(), dirSign: dirSign(b.direction ?? b.spec.called), segment: 2 }
        : { progress: 1, dirSign: first, segment: 1 };
    } else if (s === 'turning' && a && a.tracker.started) {
      trail = { progress: a.tracker.progress(), dirSign: dirSign(a.tracker.direction ?? a.called) };
      if (this.plan[a.slot].reverseHalfway) trail.segment = 1;
    } else if (s === 'return' && this.ret?.tracker?.started) {
      trail = { progress: this.ret.tracker.progress(), dirSign: dirSign(this.ret.tracker.spec.called) };
    }
    if (s === 'hold' && a?.settle && a.finish === null) {
      const at = a.settle.settledAt;
      ring = { frac: at === null ? 0 : Math.min(1, (t - at) / HOLD_MS), mode: 'filling', fade: 0 };
    } else if (this.ringEnd && t - this.ringEnd.at < RING_FADE_MS) {
      ring = { frac: 1, mode: this.ringEnd.mode, fade: (t - this.ringEnd.at) / RING_FADE_MS };
    }
    const sideOn = (s === 'turning' && !!a?.tracker.started) || s === 'change' || (s === 'hold' && a?.finish === null);
    const view: KathakFxView = {
      circleX: this.cal.circleX,
      circleY: this.cal.circleY,
      LL: this.cal.LL,
      alpana: { smudged: this.smudged, side: sideOn ? this.detector.sideSigned : 0 },
      bells: this.bells,
      trail,
      holdRing: ring,
      stumbleTint: Math.max(0, 1 - (t - this.stumbleAt) / STUMBLE_TINT_MS),
      dizzy: s === 'dizzy',
    };
    const seen = a?.turningSeenAt ?? null;
    if (seen !== null && s !== 'dizzy' && t - seen < CHANGE_PULSE_MS) view.changePulse = Math.max(0, (t - seen) / CHANGE_PULSE_MS);
    return view;
  }
}
