/**
 * fsb-round.ts — the round every Four-Stage Balance level plays: Dadi Nat
 * shows a stance, the player places their feet and stands still, the drummer
 * counts ten beats while they hold it, and the next stance opens only when the
 * last one was held the full ten beats (Code X p.13).
 *
 *   intro → show → set → hold → held → (show → set → hold → …) → ending
 *                              ↘ broke → ending
 *
 * What ends a hold (Code X p.13, "without moving the feet or touching the
 * wall"):
 *   - a foot moves: either ankle shifts sideways or lifts from where it stood
 *     when the hold began, for 0.3 s (the two ankles are matched to their
 *     nearer baseline, so a left/right label swap is never a step);
 *   - a hand on the wall: one hand held still far out to the side (the wall is
 *     within arm's reach) while the other is not, for 1.2 s.
 * Either one inside the first 1.2 s of a hold is read as still getting set:
 * the hold starts again, twice at most per stance [added: the source starts
 * the clock once the person is in position; a camera cannot see the moment
 * a hand lets go, so the first second is given back].
 * If the round loses sight of the player the hold time stops; after 3 s the
 * stance is set again from the start (three times at most, then the stance
 * ends where it was).
 *
 * One leg (stage 4) is read differently. It is placed when one ankle is seen
 * raised: at least ONE_LEG_LIFT_LL of leg length above the other, and
 * ONE_LEG_RISE_LL higher than the two stood before (seen from the front, the
 * front foot of heel to toe already shows a little lower). The hold ends when
 * the raised foot comes back down to the floor, or the standing foot moves.
 * Heel to toe and one leg overlap the legs from the front, so a knee or ankle
 * hidden behind the other leg does not count as losing sight of the player,
 * and an ankle the model only guesses at is never read as a step.
 *
 * Sway is counted per the Build Spec (A3) by a SwayCounter per hold, from the
 * smoothed hip mid-point.
 *
 * Level 3 (Long tandem, Code X p.13) plays the same round with its script's
 * options, all off for Levels 1 and 2:
 *   - `holdSec` 30: the drummer's long roll of thirty beats;
 *   - `armsCrossed`: the drum starts only once the arms are seen crossed on
 *     the chest, and a hold ends when they uncross ("time stops if a foot
 *     moves, the arms uncross or the wall is touched");
 *   - `fronts`: one slot per foot in front (heel to toe with the left foot in
 *     front, then the right). The camera cannot tell which foot is in front
 *     from the front, so it is asked for and trusted, as half forward is;
 *   - `tries` 2 ("best of 2"): once every slot has had a try, a slot not held
 *     the full time is tried again; a slot already held is not;
 *   - `continueAfterBreak`: a hold that ends early does not end the round.
 * Each try is a "turn". `results` in the HUD are each slot's best turn.
 *
 * Time runs on a PausableClock; a pause during a hold or while the feet are
 * being placed cancels only that hold, which starts again on resume.
 */
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import { HoldTracker } from '@/lib/game/calibration-hold';
import {
  FULL_FRAME, IDX, LEG_SEEN_VIS, LandmarkSmoother, NOSE_TO_ANKLE_SHARE, ankleGap, ankles, armsCrossedRead, bodyMeasures, footShift, footShiftSeen, handOut,
  hipMid, hyp, legLength, pt, trackingUnsure, trackingUnsureRelaxed, vis,
  type Lm, type P, type VisibleFrame,
} from './fsb-geometry';
import type { FsbCalibration, FsbFrameCallback } from './fsb-calibration';
import { STANCES, type StanceId } from './fsb-stances';
import { SWAY_RADIUS_SHARE, SwayCounter, swayPer10s } from './fsb-sway';
import { round1 } from './fsb-scoring';
import {
  cancelAllSpeech, playCompleteChime, sfxDrumBeat, sfxDrumRoll, sfxStanceBroke, sfxStanceHeld, speak,
} from './fsb-audio';

// ── timings ────────────────────────────────────────────────────────────────
export const HOLD_MS = 10000;
/** Dadi Nat's welcome, once, before the first stance. */
export const INTRO_MS = 4600;
/** Dadi Nat shows the stance. */
export const SHOW_MS = 4400;
/** Feet placed and body still for this long before the drum starts. */
export const SET_STILL_MS = 1000;
export const SET_GRACE_MS = 250;
/** A stance that must change from the last one waits this long to see the feet move, then trusts the player. */
export const CHANGE_WAIT_MS = 7000;
/** No stance placed after this long: the stance is not held. */
export const SET_GIVEUP_MS = 45000;
/** Re-say the placing line this often while waiting. */
export const SET_REPROMPT_MS = 9000;
export const HELD_MS = 3400;
export const BROKE_MS = 4400;
export const ENDING_DONE_MS = 7600;
export const ENDING_SHORT_MS = 5600;
/** The round never runs longer than this. */
export const ROUND_CAP_MS = 300000;

// ── what ends a hold ───────────────────────────────────────────────────────
/** A foot moved: sideways shift beyond this share of leg length… */
export const FOOT_SHIFT_LL = 0.13;
/** …or lifted more than this share of leg length… */
export const FOOT_LIFT_LL = 0.1;
/** …for this long. */
export const FOOT_MOVE_MS = 300;
/** A hand on the wall: out to the side at least this share of arm length… */
export const SUPPORT_OUT_ARM = 0.7;
/** …the other hand no further out than this share… */
export const SUPPORT_OTHER_ARM = 0.35;
/** …the hand moving slower than this share of arm length per second… */
export const SUPPORT_STILL_ARM_S = 0.3;
/** …for this long. */
export const SUPPORT_MS = 1200;
/** A foot move or a hand on the wall this early in a hold means still getting set. */
export const SETTLE_MS = 1200;
export const MAX_SETTLE_RESETS = 2;
/** Out of sight this long during a hold: set the stance again. */
export const LOST_RESET_MS = 3000;
export const MAX_LOST_RESETS = 3;
/** Still enough to start: the hip moving slower than this share of standing height per second. */
export const STILL_STATURE_S = 0.05;
/** The feet changed from the last stance: an ankle moved this share of leg length. */
export const CHANGE_LL = 0.05;
export const CHANGE_MS = 200;
/** One leg: the raised ankle at least this share of leg length above the standing one... */
export const ONE_LEG_LIFT_LL = 0.08;
/** ...and the two ankles this much further apart in height than they stood before the lift. */
export const ONE_LEG_RISE_LL = 0.06;
/** The raised foot is down again when it comes back to within half its lift of the standing ankle... */
export const TOUCH_SHARE = 0.5;
/** ...but never nearer than this share of leg length, nor further than this one. */
export const TOUCH_MIN_LL = 0.025;
export const TOUCH_MAX_LL = 0.045;
/** Arms crossed (Level 3): an arm seen out of the cross for this long has uncrossed. */
export const ARMS_MS = 500;
/** Turns in a row whose stance was never placed before the round stops waiting (the player has stepped away) [added]. */
export const MAX_NOT_SET_RUN = 2;
/** Longest frame step the round integrates (a stalled tab does not count as holding). */
const MAX_DT_MS = 120;

// ── lines ──────────────────────────────────────────────────────────────────
export const LINE_LOST = 'Step back into the picture.';
export const LINE_STILL = 'Now stand still.';
export const LINE_READY = 'Hold it there. The drum is about to start.';
export const LINE_HOLD = 'Hold still. Arms free.';
export const LINE_SWAY = 'Easy. Let the rope settle.';
export const LINE_AGAIN = 'Let us set that stance again.';
export const LINE_HELD = 'Ten! Beautifully held.';
export const LINE_DONE_ALL = 'Both stances held. Dadi Nat ties on your first red turban.';
export const LINE_BREAK: Readonly<Record<BreakReason, string>> = Object.freeze({
  foot: 'Your foot moved. That is alright, rest a moment.',
  down: 'Your foot came down. That is alright, rest a moment.',
  support: 'A hand went to the wall. That is alright, rest a moment.',
  arms: 'Your arms uncrossed. That is alright, rest a moment.',
  lost: 'I lost sight of you. Rest a moment.',
  notSet: 'We will try this stance another day.',
});
/** Arms crossed (Level 3): the line while the feet are placed but the arms are not yet crossed. */
export const LINE_CROSS = 'Now cross your arms on your chest.';

export type FsbStage = 'intro' | 'show' | 'set' | 'hold' | 'held' | 'broke' | 'ending';
/**
 * `down`: the raised foot of the one-leg stance came back to the floor;
 * `arms`: the arms uncrossed (Level 3).
 */
export type BreakReason = 'foot' | 'down' | 'support' | 'arms' | 'lost' | 'notSet';
export type HudTone = 'calm' | 'warn' | 'good';
/** Which foot is in front, for a heel-to-toe slot of Level 3. */
export type FrontFoot = 'left' | 'right';

export interface StanceResult {
  stance: StanceId;
  held: boolean;
  /** Seconds held, one decimal, at most the level's hold (10 s; 30 s at Level 3). */
  sec: number;
  reason?: BreakReason;
  excursions: number;
  settleResets: number;
  lostResets: number;
  /** The slot this turn was for (its index in the script's stances). */
  slot?: number;
  /** The foot in front, when the script names one. */
  front?: FrontFoot;
  /** Which try of the slot this was, from 1. */
  tryNo?: number;
}

/** A level's script for the shared round. */
export interface FsbLevelScript {
  level: 1 | 2 | 3;
  /** The level's name, e.g. "Lesson on the Sand". */
  levelName: string;
  stances: readonly StanceId[];
  /** Dadi Nat's welcome line, spoken in the intro. */
  welcome: string;
  /** What she says when every stance was held. */
  doneAll: string;
  /** The ending line when not every stance was held (default "Lesson done for today."). */
  restLine?: string;
  /** This level's own words for a stance, in place of the shared ones. */
  lines?: Partial<Record<StanceId, { teach?: string; place?: string }>>;
  /** Seconds each hold lasts, one drum beat a second (default 10; Level 3 holds 30). */
  holdSec?: number;
  /** Every hold is done with the arms crossed on the chest (Level 3). */
  armsCrossed?: boolean;
  /** The foot in front for each slot (Level 3: left, then right). */
  fronts?: readonly FrontFoot[];
  /** Each slot's name on screen, in place of the stance's (Level 3: "Left foot in front"). */
  slotNames?: readonly string[];
  /** Each slot's own words; `retryTeach` is said on a second try. */
  slotLines?: readonly { teach: string; place?: string; retryTeach?: string }[];
  /** Tries per slot: a slot not held the full time is tried again after the others (default 1; Level 3 "best of 2"). */
  tries?: number;
  /** A hold that ends early does not end the round (Level 3). */
  continueAfterBreak?: boolean;
  /** Said when a hold is held to the last beat (default "Ten! Beautifully held."). */
  heldLine?: string;
  /** Said as the drum starts (default "Hold still. Arms free."). */
  holdLine?: string;
  /** The round never runs longer than this (default ROUND_CAP_MS). */
  capMs?: number;
}

export interface FsbHud {
  stage: FsbStage;
  stanceIdx: number;
  stance: StanceId;
  stanceCount: number;
  /** Drum beats struck in this hold, 0–10. */
  beat: number;
  /** How close the feet are to set, 0–1. */
  setFrac: number;
  eyebrow: string;
  message: string;
  tone: HudTone;
  /** One per stance: its result, or null until it ends. */
  results: (StanceResult | null)[];
  /** True at the ending when every stance was held. */
  completed: boolean | null;
  /** The player is seen. */
  tracking: boolean;
  /** Bumped on each held / broke / reset, for one-shot animations. */
  eventKey: number;
  /** Seconds a hold lasts: the drum's beats (10; 30 at Level 3). */
  holdSec: number;
  /** The foot in front for this slot, when the script names one. */
  front: FrontFoot | null;
  /** This turn's try of its slot, from 1, and the tries a slot gets. */
  tryNo: number;
  tries: number;
  /** The turn being played, from 0 (one per try of each slot). */
  turn: number;
  /** Arms crossed levels: the arms are seen crossed now (null when the level does not ask). */
  armsOk: boolean | null;
  /** Every turn played so far, in order. */
  attempts: StanceResult[];
}

/**
 * What the layer reads every frame, without a re-render: where the body,
 * head and feet are (raw frame shares: x of width, y of height), and the sway.
 */
export interface FsbView {
  /** Signed sideways sway, as a share of the buffer radius (0 while not holding). */
  sway: number;
  /** Hold progress, 0–1, smooth. */
  holdFrac: number;
  holding: boolean;
  /** The body: hip centre x, head top and feet bottom y (raw), half width (raw frame-height units). */
  body: { cx: number; top: number; bottom: number; half: number } | null;
  /** The head: centre (raw), radius (frame-height units), tilt (radians, raw picture). */
  head: { x: number; y: number; r: number; tilt: number } | null;
  /** Where the feet stand (raw): under the standing foot when one is raised. */
  feet: { x: number; y: number } | null;
  /** The two shoulders (raw), the player's left first. */
  shoulders: { l: { x: number; y: number }; r: { x: number; y: number } } | null;
  /** When this view was taken (performance.now()). */
  at: number;
}

export interface FsbRoundCallbacks<Raw> {
  startDetectionLoop: (cb: FsbFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: FsbHud) => void;
  onView?: (view: FsbView) => void;
  onComplete: (raw: Raw) => void;
}

export interface FsbRoundOptions {
  /** Clock override for tests. */
  now?: NowFn;
  /** Draw the full pose skeleton (development only). */
  debugPose?: boolean;
  /** Speak lines (default true). */
  voice?: boolean;
}

/** The round's own summary, which each level turns into its raw data. */
export interface FsbRoundSummary {
  /** Every turn played, in order (one per stance at Levels 1 and 2). */
  results: StanceResult[];
  /** Each slot's best turn (held, else the longest), or null if it was never tried. Optional so a level's tests can build a summary by hand. */
  best?: (StanceResult | null)[];
  stancesAttempted: number;
  stancesHeld: number;
  totalHeldSec: number;
  excursions: number;
  swayPer10s: number | null;
  completed: boolean;
  elapsedSec: number;
  pauseCount: number;
  settleResets: number;
  lostResets: number;
}

export interface FsbRoundEngine extends PausableActivity {
  startGame: (cal: FsbCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
  summary: () => FsbRoundSummary;
}

interface Tally {
  heldMs: number;
  sway: SwayCounter | null;
  excursionsBanked: number;
  settleResets: number;
  lostResets: number;
}

const newTally = (): Tally => ({ heldMs: 0, sway: null, excursionsBanked: 0, settleResets: 0, lostResets: 0 });

/** A level's hold length in seconds. */
export function holdSecOf(script: Pick<FsbLevelScript, 'holdSec'>): number {
  const s = script.holdSec ?? 10;
  return Number.isFinite(s) && s >= 1 ? Math.round(s) : 10;
}

/** The better of two turns of a slot: a held one, else the longer. */
export function betterTurn(a: StanceResult | null, b: StanceResult): StanceResult {
  if (!a) return b;
  if (a.held !== b.held) return a.held ? a : b;
  return b.sec > a.sec ? b : a;
}

export function initialFsbHud(stances: readonly StanceId[], levelName = '', script?: FsbLevelScript): FsbHud {
  return {
    stage: 'intro',
    stanceIdx: 0,
    stance: stances[0],
    stanceCount: stances.length,
    beat: 0,
    setFrac: 0,
    eyebrow: levelName,
    message: '',
    tone: 'calm',
    results: stances.map(() => null),
    completed: null,
    tracking: true,
    eventKey: 0,
    holdSec: script ? holdSecOf(script) : 10,
    front: script?.fronts?.[0] ?? null,
    tryNo: 1,
    tries: Math.max(1, script?.tries ?? 1),
    turn: 0,
    armsOk: script?.armsCrossed ? false : null,
    attempts: [],
  };
}

/**
 * Build the round for a level.
 *
 * @param finishRaw Turns the round's summary into the level's raw data.
 */
export function createFsbRound<Raw>(
  script: FsbLevelScript,
  callbacks: FsbRoundCallbacks<Raw>,
  finishRaw: (summary: FsbRoundSummary) => Raw,
  options: FsbRoundOptions = {},
): FsbRoundEngine {
  const realNow: NowFn = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const clock = new PausableClock(realNow);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const setHold = new HoldTracker(SET_STILL_MS, SET_GRACE_MS);
  const say = (text: string, priority: 'high' | 'normal' = 'normal') => {
    if (options.voice !== false) speak(text, priority);
  };

  /** Seconds and milliseconds of one hold: one drum beat a second. */
  const BEATS = holdSecOf(script);
  const HOLD = BEATS * 1000;
  const TRIES = Math.max(1, Math.round(script.tries ?? 1));
  const CAP_MS = script.capMs ?? ROUND_CAP_MS;
  /** Turns carry their slot, front and try in their result (Level 3). */
  const multi = TRIES > 1 || !!script.fronts;
  const lineHeld = script.heldLine ?? LINE_HELD;
  const lineHold = script.holdLine ?? LINE_HOLD;

  let running = false;
  let cal: FsbCalibration | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let stage: FsbStage = 'intro';
  let stageAt = 0;
  let startAt = 0;
  let lastMs = 0;
  // Turns: one per try of each slot, in the order played.
  let turns: { slot: number; tryNo: number }[] = [];
  let turn = 0;
  let cur: Tally = newTally();
  /** Each slot's best turn. */
  let results: (StanceResult | null)[] = [];
  /** Every turn, in order. */
  let attempts: StanceResult[] = [];
  let notSetRun = 0;
  let lastEndedSlot = -1;
  let hud: FsbHud = initialFsbHud(script.stances, script.levelName, script);
  let lastHudKey = '';
  let eventKey = 0;
  let resumeToSet = false;

  // Set.
  let setStartedAt = 0;
  let lastPrompt = 0;
  let changed = false;
  let changeSince: number | null = null;
  let prevBase: [P, P] | null = null;
  let lastHip: P | null = null;
  let hipSpeed = 0;
  // Hold.
  let base: [P, P] | null = null;
  let holdStature = 0;
  let holdLL = 0;
  let footSince: number | null = null;
  let footOnsetHeld = 0;
  let supportSince: number | null = null;
  let supportOnsetHeld = 0;
  let armsSince: number | null = null;
  let armsOnsetHeld = 0;
  let armsReason: BreakReason = 'arms';
  let lastWrist: { l: P; r: P } | null = null;
  let wristSpeedL = 1;
  let wristSpeedR = 1;
  let lostMs = 0;
  let beat = 0;
  let swayDx = 0;
  let footReason: BreakReason = 'foot';
  // One leg.
  let minOffset: number | null = null;
  let standIdx: 0 | 1 = 0;
  let trackS: P = { x: 0, y: 0 };
  let trackL: P = { x: 0, y: 0 };
  let standBase: P = { x: 0, y: 0 };
  let lift0 = 0;
  // View.
  let view: FsbView = { sway: 0, holdFrac: 0, holding: false, body: null, head: null, feet: null, shoulders: null, at: 0 };

  const slot = () => (turns[turn] ? turns[turn].slot : 0);
  const tryNo = () => (turns[turn] ? turns[turn].tryNo : 1);
  const stanceId = () => script.stances[slot()];
  const stanceDef = () => STANCES[stanceId()];
  const frontNow = (): FrontFoot | null => script.fronts?.[slot()] ?? null;
  const teachLine = () => {
    const own = script.slotLines?.[slot()];
    if (own) return tryNo() > 1 ? own.retryTeach ?? own.teach : own.teach;
    return script.lines?.[stanceId()]?.teach ?? stanceDef().teach;
  };
  const placeLine = () => script.slotLines?.[slot()]?.place ?? script.lines?.[stanceId()]?.place ?? stanceDef().place;

  function emitHud(patch: Partial<FsbHud>): void {
    hud = {
      ...hud,
      ...patch,
      stanceIdx: slot(),
      stance: stanceId(),
      stanceCount: script.stances.length,
      results: [...results],
      eventKey,
      holdSec: BEATS,
      front: frontNow(),
      tryNo: tryNo(),
      tries: TRIES,
      turn,
      attempts: [...attempts],
    };
    const key = JSON.stringify([
      hud.stage, hud.stanceIdx, hud.beat, Math.round(hud.setFrac * 20), hud.eyebrow, hud.message, hud.tone, hud.completed, hud.tracking, hud.eventKey,
      hud.turn, hud.armsOk,
    ]);
    if (key === lastHudKey) return;
    lastHudKey = key;
    callbacks.onHUDUpdate(hud);
  }

  function eyebrowFor(): string {
    const own = script.slotNames?.[slot()];
    if (own) return TRIES > 1 ? `${own} · Try ${tryNo()} of ${TRIES}` : own;
    const d = stanceDef();
    return `Stance ${slot() + 1} of ${script.stances.length} · ${d.name}`;
  }

  function enter(next: FsbStage, now: number): void {
    stage = next;
    stageAt = now;
  }

  function enterShow(now: number): void {
    enter('show', now);
    const teach = teachLine();
    say(teach);
    emitHud({ stage: 'show', beat: 0, setFrac: 0, eyebrow: eyebrowFor(), message: teach, tone: 'calm', armsOk: script.armsCrossed ? false : null });
  }

  function enterSet(now: number, message?: string): void {
    enter('set', now);
    setHold.reset();
    setStartedAt = now;
    lastPrompt = now;
    // The feet must be seen to change from the last stance, unless this is the same slot again.
    changed = !stanceDef().mustChange || prevBase === null || lastEndedSlot === slot();
    changeSince = null;
    minOffset = prevBase ? Math.abs(prevBase[0].y - prevBase[1].y) : null;
    footSince = null;
    supportSince = null;
    armsSince = null;
    lostMs = 0;
    beat = 0;
    lastHip = null;
    hipSpeed = 1;
    cur.heldMs = 0;
    cur.sway = null;
    emitHud({ stage: 'set', beat: 0, setFrac: 0, eyebrow: eyebrowFor(), message: message ?? placeLine(), tone: message ? 'warn' : 'calm' });
  }

  function startHold(lm: readonly Lm[], aspect: number, now: number): void {
    const m = bodyMeasures(lm, aspect);
    base = ankles(lm, aspect);
    holdStature = m.stature > 0 ? m.stature : (cal as FsbCalibration).stature;
    holdLL = m.LL > 0 ? m.LL : (cal as FsbCalibration).LL;
    if (stanceDef().oneLeg) {
      // The standing foot is the lower one; read the body from its straight leg.
      standIdx = base[0].y >= base[1].y ? 0 : 1;
      trackS = base[standIdx];
      trackL = base[1 - standIdx];
      standBase = trackS;
      lift0 = trackS.y - trackL.y;
      const leg = legLength(lm, aspect, standIdx);
      if (leg > 0) holdLL = leg;
      const st = (trackS.y - lm[IDX.NOSE].y) / NOSE_TO_ANKLE_SHARE;
      if (st > 0) holdStature = st;
    }
    cur.heldMs = 0;
    cur.sway = new SwayCounter(SWAY_RADIUS_SHARE * holdStature);
    footSince = null;
    supportSince = null;
    armsSince = null;
    lastWrist = null;
    wristSpeedL = 1;
    wristSpeedR = 1;
    lostMs = 0;
    beat = 0;
    swayDx = 0;
    enter('hold', now);
    sfxDrumRoll();
    emitHud({ stage: 'hold', beat: 0, setFrac: 1, eyebrow: eyebrowFor(), message: lineHold, tone: 'calm' });
  }

  function endStance(held: boolean, heldMs: number, now: number, reason?: BreakReason): void {
    const sec = held ? BEATS : Math.min(BEATS, Math.floor(Math.max(0, heldMs) / 100) / 10);
    const s = slot();
    const front = frontNow();
    const r: StanceResult = {
      stance: stanceId(),
      held,
      sec,
      ...(reason ? { reason } : {}),
      excursions: cur.sway ? cur.sway.count : 0,
      settleResets: cur.settleResets,
      lostResets: cur.lostResets,
      ...(multi ? { slot: s, tryNo: tryNo(), ...(front ? { front } : {}) } : {}),
    };
    attempts.push(r);
    results[s] = betterTurn(results[s], r);
    notSetRun = reason === 'notSet' ? notSetRun + 1 : 0;
    lastEndedSlot = s;
    eventKey++;
    prevBase = base;
    view = { ...view, holding: false, sway: 0, holdFrac: held ? 1 : view.holdFrac };
    if (held) {
      enter('held', now);
      sfxStanceHeld();
      say(lineHeld, 'high');
      emitHud({ stage: 'held', beat: BEATS, message: lineHeld, tone: 'good' });
    } else {
      enter('broke', now);
      sfxStanceBroke();
      const line = LINE_BREAK[reason ?? 'foot'];
      say(line, 'high');
      emitHud({ stage: 'broke', message: line, tone: 'warn' });
    }
  }

  const everySlotHeld = () => results.length === script.stances.length && results.every(r => r?.held);

  function enterEnding(now: number): void {
    enter('ending', now);
    const all = everySlotHeld();
    if (all) say(script.doneAll, 'high');
    playCompleteChime();
    emitHud({ stage: 'ending', completed: all, message: all ? script.doneAll : script.restLine ?? 'Lesson done for today.', tone: all ? 'good' : 'calm' });
  }

  /** On to the next turn: the next slot, a second try of a slot not held, or the ending. */
  function advance(now: number): void {
    if (turn + 1 >= turns.length) {
      const t = tryNo();
      if (t < TRIES) {
        for (let s = 0; s < script.stances.length; s++) if (!results[s]?.held) turns.push({ slot: s, tryNo: t + 1 });
      }
    }
    if (turn + 1 < turns.length) {
      turn++;
      cur = newTally();
      enterShow(now);
    } else {
      enterEnding(now);
    }
  }

  function summary(): FsbRoundSummary {
    const done = attempts;
    const totalHeldSec = round1(done.reduce((a, r) => a + r.sec, 0));
    const excursions = done.reduce((a, r) => a + r.excursions, 0);
    return {
      results: [...done],
      best: [...results],
      stancesAttempted: done.filter(r => r.reason !== 'notSet').length,
      stancesHeld: done.filter(r => r.held).length,
      totalHeldSec,
      excursions,
      swayPer10s: swayPer10s(excursions, totalHeldSec),
      completed: everySlotHeld(),
      elapsedSec: round1((clock.nowMs() - startAt) / 1000),
      pauseCount: clock.pauseCount(),
      settleResets: done.reduce((a, r) => a + r.settleResets, 0),
      lostResets: done.reduce((a, r) => a + r.lostResets, 0),
    };
  }

  function finish(): void {
    if (!running) return;
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    callbacks.onComplete(finishRaw(summary()));
  }

  /** The view for the layer: body box and head, raw frame shares. */
  function updateView(lm: readonly Lm[] | null, aspect: number): void {
    const holding = stage === 'hold';
    const holdFrac = holding ? Math.min(1, cur.heldMs / HOLD) : stage === 'held' ? 1 : 0;
    if (!lm) {
      view = { ...view, holding, holdFrac, sway: holding ? swayDx : 0, at: realNow() };
      callbacks.onView?.(view);
      return;
    }
    const m = bodyMeasures(lm, aspect);
    const nose = lm[IDX.NOSE];
    const la = lm[IDX.L_ANKLE];
    const ra = lm[IDX.R_ANKLE];
    // The lower ankle is the floor: with one foot raised the mean would sit above it.
    const footY = Math.max(la.y, ra.y);
    const fromFoot = (footY - nose.y) / NOSE_TO_ANKLE_SHARE;
    const stature = fromFoot > 0 ? fromFoot : m.stature > 0 ? m.stature : (cal as FsbCalibration).stature;
    const top = nose.y - 0.17 * stature;
    const bottom = footY + 0.05 * stature;
    const raised = Math.abs(la.y - ra.y) > 0.06 * stature;
    const feet = { x: raised ? (la.y >= ra.y ? la.x : ra.x) : (la.x + ra.x) / 2, y: footY };
    const ls = lm[IDX.L_SHOULDER];
    const rs = lm[IDX.R_SHOULDER];
    const half = Math.max(m.SW * 1.25, stature * 0.24);
    // The head: between the ears where both are seen, else round the nose.
    const le = lm[IDX.L_EAR];
    const re = lm[IDX.R_EAR];
    let head: FsbView['head'];
    if (vis(le) > 0.4 && vis(re) > 0.4) {
      // The ear line from the picture's left to its right, so the tilt stays
      // within ±90° whichever ear the model calls left.
      const p1 = pt(le, aspect);
      const p2 = pt(re, aspect);
      const [a, b] = p1.x <= p2.x ? [p1, p2] : [p2, p1];
      const ear = Math.max(hyp(a, b), stature * 0.06);
      head = {
        x: (le.x + re.x) / 2,
        y: (le.y + re.y) / 2,
        r: ear * 0.62,
        tilt: Math.atan2(b.y - a.y, b.x - a.x),
      };
    } else {
      head = { x: nose.x, y: nose.y + 0.005, r: stature * 0.042, tilt: 0 };
    }
    view = {
      sway: holding ? swayDx : 0,
      holdFrac,
      holding,
      body: { cx: (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2, top, bottom, half },
      head,
      feet,
      shoulders: { l: { x: ls.x, y: ls.y }, r: { x: rs.x, y: rs.y } },
      at: realNow(),
    };
    callbacks.onView?.(view);
  }

  function processSet(lm: readonly Lm[] | null, aspect: number, now: number, dt: number): void {
    const d = stanceDef();
    if (now - setStartedAt > SET_GIVEUP_MS) {
      endStance(false, 0, now, 'notSet');
      return;
    }
    if (!lm) {
      setHold.update(now, false);
      emitHud({ setFrac: 0, message: LINE_LOST, tone: 'warn', tracking: false });
      return;
    }
    const m = bodyMeasures(lm, aspect);
    const hip = m.hipMid;
    if (lastHip && dt > 0) {
      const v = hyp(hip, lastHip) / (dt / 1000);
      hipSpeed = hipSpeed * 0.8 + v * 0.2;
    }
    lastHip = hip;
    const stature = m.stature > 0 ? m.stature : (cal as FsbCalibration).stature;
    const still = hipSpeed <= STILL_STATURE_S * stature;
    const offset = Math.abs(m.ankleL.y - m.ankleR.y);
    // Arms crossed (Level 3): the drum starts only once they are seen crossed.
    const armsOk = script.armsCrossed ? armsCrossedRead(lm, aspect) === 'crossed' : true;
    const armsHud = script.armsCrossed ? armsOk : null;

    if (d.oneLeg) {
      // Placed when one foot is seen raised, against the straighter (standing) leg.
      const LLs = Math.max(legLength(lm, aspect, 0), legLength(lm, aspect, 1), 1e-6);
      minOffset = minOffset === null ? offset : Math.min(minOffset, offset);
      const lifted = offset >= ONE_LEG_LIFT_LL * LLs && offset >= minOffset + ONE_LEG_RISE_LL * LLs;
      const st = setHold.update(now, lifted && still && armsOk);
      const message = !lifted ? placeLine() : !armsOk ? LINE_CROSS : !still ? LINE_STILL : LINE_READY;
      if (now - lastPrompt > SET_REPROMPT_MS && message !== LINE_READY) {
        lastPrompt = now;
        say(message);
      }
      emitHud({ setFrac: st.frac, message, tone: 'calm', tracking: true, armsOk: armsHud });
      if (st.done) startHold(lm, aspect, now);
      return;
    }

    const feetLevel = offset <= d.levelLL * m.LL;
    const gapOk = ankleGap(lm, aspect) <= d.maxGapHW * Math.max(m.HW, (cal as FsbCalibration).HW * 0.8);

    if (!changed && prevBase) {
      const sh = footShift(prevBase, ankles(lm, aspect));
      const moved = sh.shift >= CHANGE_LL * m.LL || sh.lift >= CHANGE_LL * m.LL
        || Math.abs(ankles(lm, aspect)[0].y - prevBase[0].y) >= CHANGE_LL * m.LL
        || Math.abs(ankles(lm, aspect)[1].y - prevBase[1].y) >= CHANGE_LL * m.LL;
      if (moved) {
        changeSince ??= now;
        if (now - changeSince >= CHANGE_MS) changed = true;
      } else {
        changeSince = null;
      }
      if (now - setStartedAt >= CHANGE_WAIT_MS) changed = true;
    }

    const feetOk = gapOk && feetLevel && changed;
    const pass = feetOk && still && armsOk;
    const st = setHold.update(now, pass);
    let message = LINE_READY;
    if (!feetOk) message = placeLine();
    else if (!armsOk) message = LINE_CROSS;
    else if (!still) message = LINE_STILL;
    if (now - lastPrompt > SET_REPROMPT_MS && message !== LINE_READY) {
      lastPrompt = now;
      say(message);
    }
    emitHud({ setFrac: st.frac, message, tone: 'calm', tracking: true, armsOk: armsHud });
    if (st.done) startHold(lm, aspect, now);
  }

  function processHold(lm: readonly Lm[] | null, aspect: number, now: number, dt: number): void {
    const t = cur;
    if (!lm) {
      lostMs += dt;
      if (lostMs > LOST_RESET_MS) {
        t.lostResets++;
        if (t.lostResets > MAX_LOST_RESETS) {
          endStance(false, t.heldMs, now, 'lost');
          return;
        }
        enterSet(now, LINE_AGAIN);
        say(LINE_AGAIN);
        eventKey++;
        return;
      }
      emitHud({ message: LINE_LOST, tone: 'warn', tracking: false });
      return;
    }
    lostMs = 0;
    t.heldMs = Math.min(HOLD, t.heldMs + dt);

    // Sway (Build Spec A3), on the smoothed hip mid-point.
    const hip = hipMid(lm, aspect);
    const sw = (t.sway as SwayCounter).update(t.heldMs, hip.x, hip.y);
    swayDx = Math.max(-3, Math.min(3, sw.dx));

    // A foot moved, or (one leg) the raised foot came down.
    const feetNow = ankles(lm, aspect);
    const d = stanceDef();
    const seen: [boolean, boolean] = d.relaxedLegs
      ? [vis(lm[IDX.L_ANKLE]) >= LEG_SEEN_VIS, vis(lm[IDX.R_ANKLE]) >= LEG_SEEN_VIS]
      : [true, true];
    let footMoved = false;
    let reasonNow: BreakReason = 'foot';
    if (d.oneLeg) {
      // Keep each foot by matching it to where it was a frame ago, so a left/right label swap changes nothing.
      const o = (1 - standIdx) as 0 | 1;
      if (hyp(feetNow[o], trackS) + hyp(feetNow[standIdx], trackL) < hyp(feetNow[standIdx], trackS) + hyp(feetNow[o], trackL)) standIdx = o;
      trackS = feetNow[standIdx];
      trackL = feetNow[1 - standIdx];
      if (seen[standIdx]) {
        footMoved = Math.abs(trackS.x - standBase.x) > FOOT_SHIFT_LL * holdLL || standBase.y - trackS.y > FOOT_LIFT_LL * holdLL;
      }
      if (!footMoved && seen[1 - standIdx]) {
        const touch = Math.max(TOUCH_MIN_LL * holdLL, Math.min(TOUCH_MAX_LL * holdLL, TOUCH_SHARE * lift0));
        if (trackS.y - trackL.y < touch) {
          footMoved = true;
          reasonNow = 'down';
        }
      }
    } else {
      const sh = footShiftSeen(base as [P, P], feetNow, seen);
      footMoved = sh.shift > FOOT_SHIFT_LL * holdLL || sh.lift > FOOT_LIFT_LL * holdLL;
    }
    if (footMoved) {
      if (footSince === null) {
        footSince = now;
        footOnsetHeld = t.heldMs;
        footReason = reasonNow;
      }
    } else {
      footSince = null;
    }

    // A hand on the wall.
    const c = cal as FsbCalibration;
    const arm = Math.max(c.arm, 1e-6);
    const l = handOut(lm, aspect, 'left');
    const r = handOut(lm, aspect, 'right');
    const wl = pt(lm[IDX.L_WRIST], aspect);
    const wr = pt(lm[IDX.R_WRIST], aspect);
    if (lastWrist && dt > 0) {
      wristSpeedL = wristSpeedL * 0.7 + (hyp(wl, lastWrist.l) / (dt / 1000)) * 0.3;
      wristSpeedR = wristSpeedR * 0.7 + (hyp(wr, lastWrist.r) / (dt / 1000)) * 0.3;
    }
    lastWrist = { l: wl, r: wr };
    const band = (b: number) => b >= -0.15 * c.TR && b <= 1.5 * c.TR;
    const leftWall = vis(lm[IDX.L_WRIST]) > 0.4 && l.out >= SUPPORT_OUT_ARM * arm && r.out <= SUPPORT_OTHER_ARM * arm && band(l.below)
      && wristSpeedL < SUPPORT_STILL_ARM_S * arm;
    const rightWall = vis(lm[IDX.R_WRIST]) > 0.4 && r.out >= SUPPORT_OUT_ARM * arm && l.out <= SUPPORT_OTHER_ARM * arm && band(r.below)
      && wristSpeedR < SUPPORT_STILL_ARM_S * arm;
    if (leftWall || rightWall) {
      if (supportSince === null) {
        supportSince = now;
        supportOnsetHeld = t.heldMs;
      }
    } else {
      supportSince = null;
    }

    // The arms uncrossed (Level 3). A hand reaching far out to its own side is a hand going to the wall.
    let armsOk: boolean | null = null;
    if (script.armsCrossed) {
      const read = armsCrossedRead(lm, aspect);
      armsOk = read !== 'open';
      if (read === 'open') {
        if (armsSince === null) {
          armsSince = now;
          armsOnsetHeld = t.heldMs;
        }
        const reach = (vis(lm[IDX.L_WRIST]) > 0.3 && l.out >= SUPPORT_OUT_ARM * arm) || (vis(lm[IDX.R_WRIST]) > 0.3 && r.out >= SUPPORT_OUT_ARM * arm);
        armsReason = reach ? 'support' : 'arms';
      } else {
        // Crossed, or not read well enough to say: never read as uncrossed.
        armsSince = null;
      }
    }

    const footOut = footSince !== null && now - footSince >= FOOT_MOVE_MS;
    const armsOut = armsSince !== null && now - armsSince >= ARMS_MS;
    const wallOut = supportSince !== null && now - supportSince >= SUPPORT_MS;
    if (footOut || armsOut || wallOut) {
      const onset = footOut ? footOnsetHeld : armsOut ? armsOnsetHeld : supportOnsetHeld;
      if (onset < SETTLE_MS && t.settleResets < MAX_SETTLE_RESETS) {
        t.settleResets++;
        eventKey++;
        enterSet(now, LINE_AGAIN);
        say(LINE_AGAIN);
        return;
      }
      endStance(false, onset, now, footOut ? footReason : armsOut ? armsReason : 'support');
      return;
    }

    while (beat < BEATS && t.heldMs >= (beat + 1) * 1000) {
      beat++;
      sfxDrumBeat(beat === BEATS || beat % 10 === 0);
    }
    if (t.heldMs >= HOLD) {
      endStance(true, HOLD, now);
      return;
    }
    const message = sw.centred && sw.r > 1 ? LINE_SWAY : lineHold;
    emitHud({ beat, message, tone: 'calm', tracking: true, armsOk });
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;
    framingProbe.sample(realNow(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;
    const now = clock.nowMs();
    const dt = Math.min(MAX_DT_MS, Math.max(0, now - lastMs));
    lastMs = now;
    const aspect = w / h;

    const relaxed = STANCES[stanceId()].relaxedLegs && (stage === 'set' || stage === 'hold');
    const unsure = relaxed ? trackingUnsureRelaxed(raw) : trackingUnsure(raw);
    let lm: readonly Lm[] | null = null;
    if (unsure) smoother.reset();
    else lm = smoother.smooth(raw as Lm[], dt);

    if (resumeToSet) {
      resumeToSet = false;
      if (stage === 'hold' || stage === 'set') enterSet(now);
    }

    const since = now - stageAt;
    switch (stage) {
      case 'intro':
        if (since >= INTRO_MS) enterShow(now);
        break;
      case 'show':
        if (since >= SHOW_MS) enterSet(now);
        break;
      case 'set':
        processSet(lm, aspect, now, dt);
        break;
      case 'hold':
        processHold(lm, aspect, now, dt);
        break;
      case 'held':
        if (since >= HELD_MS) advance(now);
        break;
      case 'broke':
        // Levels 1 and 2 end at the first stance not held (Build Spec B2 L1, step 3);
        // Level 3 goes on to the other foot, and to its second try.
        if (since >= BROKE_MS) {
          if (script.continueAfterBreak && notSetRun < MAX_NOT_SET_RUN) advance(now);
          else enterEnding(now);
        }
        break;
      case 'ending': {
        const all = hud.completed === true;
        if (since >= (all ? ENDING_DONE_MS : ENDING_SHORT_MS)) {
          finish();
          return;
        }
        break;
      }
    }
    if (!running) return;
    if (now - startAt >= CAP_MS && stage !== 'ending') {
      if (stage === 'hold') endStance(false, cur.heldMs, now, 'lost');
      else if (stage === 'set' || stage === 'show') endStance(false, 0, now, 'notSet');
      enterEnding(now);
    }

    updateView(lm, aspect);
    ctx.clearRect(0, 0, w, h);
    if (lm) drawFeetGlow(ctx, lm, w, h, stage, hud.setFrac, stage === 'hold' ? cur.heldMs / HOLD : 0, now);
    if (lm && options.debugPose) drawSkeleton(ctx, lm, w, h);
  }

  const engine: FsbRoundEngine = {
    startGame(calData: FsbCalibration) {
      cal = calData;
      running = true;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      startAt = clock.nowMs();
      lastMs = startAt;
      turns = script.stances.map((_, i) => ({ slot: i, tryNo: 1 }));
      turn = 0;
      cur = newTally();
      results = script.stances.map(() => null);
      attempts = [];
      notSetRun = 0;
      lastEndedSlot = -1;
      prevBase = null;
      base = null;
      eventKey = 0;
      lastHudKey = '';
      resumeToSet = false;
      hud = initialFsbHud(script.stances, script.levelName, script);
      enter('intro', startAt);
      registerPausableActivity(engine);
      say(script.welcome);
      emitHud({ stage: 'intro', eyebrow: script.levelName, message: script.welcome, tone: 'calm' });
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
      void vf;
    },
    summary,
    pause() {
      if (!running || clock.isPaused()) return;
      clock.pause();
      cancelAllSpeech();
      if (stage === 'hold' || stage === 'set') resumeToSet = true;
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

/**
 * The sand under the feet: a soft glow round both feet, white while the feet
 * are being placed (a ring filling as they settle), marigold gold while a
 * stance is held, a ring of ten beads round it for the drum.
 */
function drawFeetGlow(
  ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number,
  stage: FsbStage, setFrac: number, holdFrac: number, now: number,
): void {
  if (stage !== 'set' && stage !== 'hold' && stage !== 'held') return;
  const la = lm[IDX.L_ANKLE];
  const ra = lm[IDX.R_ANKLE];
  // Under the standing foot when one is raised.
  const raised = Math.abs(la.y - ra.y) > Math.abs(lm[IDX.L_HIP].y - lm[IDX.L_ANKLE].y) * 0.12;
  const cx = (raised ? (la.y >= ra.y ? la.x : ra.x) : (la.x + ra.x) / 2) * w;
  const cy = Math.max(la.y, ra.y) * h + Math.abs(lm[IDX.L_HIP].y - lm[IDX.L_KNEE].y) * h * 0.08;
  const hipW = Math.abs(lm[IDX.L_HIP].x - lm[IDX.R_HIP].x) * w;
  const rx = Math.max(hipW * 1.35, w * 0.045);
  const ry = rx * 0.3;
  ctx.save();
  const gold = stage !== 'set';
  const pulse = 0.5 + 0.5 * Math.sin(now / 260);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 1.15);
  g.addColorStop(0, gold ? `rgba(255, 190, 70, ${0.42 + 0.1 * pulse})` : 'rgba(255, 244, 220, 0.24)');
  g.addColorStop(0.6, gold ? 'rgba(255, 150, 40, 0.16)' : 'rgba(255, 244, 220, 0.08)');
  g.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, rx * 0.045);
  ctx.strokeStyle = gold ? 'rgba(255, 214, 120, 0.35)' : 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  const frac = stage === 'set' ? setFrac : stage === 'held' ? 1 : holdFrac;
  if (frac > 0) {
    ctx.strokeStyle = gold ? 'rgba(255, 200, 80, 0.95)' : 'rgba(255, 250, 235, 0.95)';
    ctx.shadowColor = 'rgba(255, 170, 40, 0.8)';
    ctx.shadowBlur = rx * 0.12;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Development only: the pose skeleton. */
function drawSkeleton(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  const pairs: [number, number][] = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
    [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [28, 30], [27, 31], [28, 32],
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
