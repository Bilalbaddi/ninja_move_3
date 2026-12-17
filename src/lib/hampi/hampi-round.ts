// hampi-round.ts — the round engine every Boulders of Hampi level plays
// through. Level-agnostic: a level hands it a script (the gap between the
// rocks, the crossings, the hold, the story) and gets back the shared
// summary. The landing logic itself is the pure `HampiLandingMachine`.
//
// Level 1, the River Bank: flat rocks close together at the water's edge. A
// wide sideways step onto one leg, one foot always on the ground; hold the
// landing still for three seconds with the free foot off the rock, hands on
// hips; then back the other way. Ten crossings, five landings on each leg,
// with a breather halfway.
//
// Level 2, the Boulder Field: gaps open up between the rocks. The same
// distance, now crossed as a small leap with both feet briefly in the air;
// the same landing on one foot and the same three-second hold. The one thing
// that changes is the leap.
//
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause or a tracking hold freezes. A framing
// problem is a hold, never a penalty. Silent cap: the script's.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, SIDE_IDX, ankleSeen, ankleSwapSuspect, dist, fitFirstBoulder,
  fromU, hipMidX, kneeInward, liftAboveOther, median, shoulderMidX, toU, trunkLeanDeg, vis,
  type BoulderId, type LegSide, type Lm, type VisibleFrame,
} from './hampi-geometry';
import {
  HampiLandingMachine, SLIDE_TYPES, type CrossMode, type LandCue, type LandEvent, type LandFrame, type LandOutcome, type SlideType,
} from './hampi-landing';
import { hampiHudEqual, initialHampiHud, type HampiCue, type HampiHeldReason, type HampiHudState, type RockState } from './hampi-hud';
import {
  ROCK_LOOK, createHampiFx, drawHampiPlay, fxGold, fxLand, fxScree, fxSplash, fxTakeoff, rockTopOf, type HampiLookKey, type HampiPlayView,
} from './hampi-fx';
import {
  cancelAllSpeech, playCompleteChime, playTempleBells, setHampiAmbience, sfxCheer, sfxCue, sfxGold, sfxLand, sfxLit, sfxRest, sfxSlide,
  sfxTakeoff, speak, startRiver, stopRiver,
} from './hampi-audio';
import { SLIDE_RAW_KEY, type HampiCrossingLog, type HampiSlideLog, type HampiSummary } from './hampi-summary';
import type { HampiCalibration, HampiFrameCallback } from './hampi-types';

// ---------------------------------------------------------------------------
// The level script
// ---------------------------------------------------------------------------

/** A story card: an eyebrow, the line, and a sentence under it. */
export interface HampiCaption {
  eyebrow?: string;
  line: string;
  sub?: string;
}

/** Which painted Hampi a level plays in. Level 1: the river bank at sunrise. Level 2: the boulder field in the morning. */
export type HampiLook = HampiLookKey;

export interface HampiLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  look: HampiLook;
  /** A step (one foot always on the ground) or a small leap (both feet briefly in the air). */
  mode: CrossMode;
  /** Centre-to-centre gap between the two rocks, LL. */
  gapLL: number;
  /** Landings on each leg. */
  perLeg: number;
  /** The hold after a landing, ms, and how long a landing is given to become still, ms. */
  holdMs: number;
  holdMaxMs: number;
  /** Filed crossings before the halfway breather (0 for none), and its length. */
  restAfter: number;
  restMs: number;
  /** Slides in a row that bring a short breather, and its length. */
  slideRestAfter: number;
  slideRestMs: number;
  /** The story card at the start, and its time on screen. */
  introCaption: HampiCaption;
  introMs: number;
  /** The line spoken as play begins. */
  introLine: string;
  endingCaptionAll: HampiCaption;
  endingCaptionSome: HampiCaption;
  /** The lines spoken at the end: after a clean level (the temple bells), and otherwise. */
  endingLineAll: string;
  endingLineSome: string;
  endingMs: number;
  countdownLine: string;
  /** Silent cap on the play clock, ms. */
  roundCapMs: number;
}

export const LEVEL1_SCRIPT: HampiLevelScript = {
  level: 1,
  levelName: 'The River Bank',
  look: 'riverbank',
  mode: 'step',
  gapLL: 0.55,
  perLeg: 5,
  holdMs: 3000,
  holdMaxMs: 6500,
  restAfter: 5,
  restMs: 9000,
  slideRestAfter: 3,
  slideRestMs: 7000,
  introCaption: {
    eyebrow: 'The River Bank',
    line: 'Sunrise over the ruins of Hampi.',
    sub: 'The old temple lies across the river. Flat rocks wait close together at the water’s edge: step from one to the next, land on one foot, and hold still.',
  },
  introMs: 6000,
  introLine: 'Sunrise at Hampi. Step onto the glowing boulder, and stand on your left leg, hands on your hips.',
  endingCaptionAll: {
    eyebrow: 'The River Bank',
    line: 'The temple bells are ringing.',
    sub: 'Ten still landings, every rock turned gold. The boulder field lies ahead, on the way to the temple.',
  },
  endingCaptionSome: {
    eyebrow: 'The River Bank',
    line: 'The sun is up over Hampi.',
    sub: 'Every still landing lit the way. Hold each one a breath longer, and the rocks will all turn gold.',
  },
  endingLineAll: 'Ten still landings. Listen: the temple bells.',
  endingLineSome: 'Well done. The sun is up over Hampi.',
  endingMs: 6500,
  countdownLine: 'Step onto the glowing boulder.',
  roundCapMs: 300000,
};

/**
 * Level 2, the Boulder Field. Gaps open up between the rocks: the same
 * distance as the River Bank (0.55 of leg length, centre to centre), now
 * crossed as a small leap with both feet briefly in the air, landing on the
 * other foot only. The hold, the landings and the rests are Level 1's, so a
 * change in the report points to the leap alone. A landing is given a little
 * longer to become still (a leap lands harder than a step).
 */
export const LEVEL2_SCRIPT: HampiLevelScript = {
  level: 2,
  levelName: 'The Boulder Field',
  look: 'boulderfield',
  mode: 'leap',
  gapLL: 0.55,
  perLeg: 5,
  holdMs: 3000,
  holdMaxMs: 7000,
  restAfter: 5,
  restMs: 10000,
  slideRestAfter: 3,
  slideRestMs: 8000,
  introCaption: {
    eyebrow: 'The Boulder Field',
    line: 'Gaps open up between the rocks.',
    sub: 'Past the river the path climbs into a field of giant boulders. The same distance, but now there is air between the rocks: leap across, land on one foot, and hold still.',
  },
  introMs: 6500,
  introLine: 'The boulder field. Step onto the glowing boulder, and stand on your left leg, hands on your hips. This time, you leap.',
  endingCaptionAll: {
    eyebrow: 'The Boulder Field',
    line: 'Across the boulder field.',
    sub: 'Ten leaps, ten still landings, every boulder turned gold. The temple steps are close now: the last and widest gaps wait below them.',
  },
  endingCaptionSome: {
    eyebrow: 'The Boulder Field',
    line: 'The sun is high over the boulders.',
    sub: 'Every still landing lit the way. Land soft, let the knee give, and hold a breath longer: the boulders will all turn gold.',
  },
  endingLineAll: 'Ten leaps, ten still landings. Listen: the temple bells.',
  endingLineSome: 'Well done. You crossed the boulder field.',
  endingMs: 6500,
  countdownLine: 'Step onto the glowing boulder.',
  roundCapMs: 330000,
};

// ---------------------------------------------------------------------------
// Rules the engine owns (the landing machine owns the rest)
// ---------------------------------------------------------------------------

export const ROUND = {
  MAX_DT_MS: 250,
  POSE_LOST_MS: 3000,
  /** A cue stays on screen this long. */
  CUE_MS: 2600,
  /** A wrist beyond its hands-on-hips baseline by this much has left the hip, SW (the Stapu rule). */
  HANDS_OFF_SW: 0.45,
  HANDS_OFF_MS: 400,
  /** ...and this far, it has gone out to the support. */
  SUPPORT_SW: 0.9,
  /** Off the hips this long while stepping: a reminder (never counted). */
  HANDS_CUE_MS: 900,
  /** Knee and trunk are read over this much of each landing, from the landing moment, ms. */
  CONTROL_MS: 1200,
  /** The tracking test: trunk points, knees, and the better-seen ankle. */
  CORE_VIS: 0.4,
  KNEE_VIS: 0.3,
} as const;

/**
 * The points a crossing is worth (12 at most; ten crossings are the 120
 * ceiling). Control earns them, not speed. On a leap level, a landing made
 * from a clear step instead of a leap gives up 2 of its landing points (the
 * level's one change is the leap); `leapt` is null on a step level.
 */
export function crossingPoints(outcome: LandOutcome, settleMs: number | null, leapt: boolean | null = null): number {
  if (outcome === 'missed') return 0;
  const stepped = leapt === false ? 2 : 0;
  if (outcome === 'slid') return 4 - stepped;
  if (outcome === 'unsettled' || settleMs === null) return 6 - stepped;
  const s = settleMs / 1000;
  const still = s <= 1 ? 6 : s <= 2 ? 5 : s <= 3.5 ? 3 : 1;
  return 4 + still + 2 - stepped;
}

// ---------------------------------------------------------------------------
// The engine
// ---------------------------------------------------------------------------

export interface HampiCallbacks {
  startDetectionLoop: (cb: HampiFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HampiHudState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (summary: HampiRoundResult) => void;
}

export interface HampiOptions {
  /** Real-clock override for tests. */
  now?: NowFn;
  /** Draw the full pose skeleton (development only). */
  debugPose?: boolean;
}

/** The shared summary plus the round's own bookkeeping. */
export interface HampiRoundResult extends HampiSummary {
  elapsedSec: number;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}

export interface HampiEngine extends PausableActivity {
  startGame: (cal: HampiCalibration) => void;
  stop: () => void;
  getRawData: () => HampiRoundResult;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

interface LegTally {
  crossings: number;
  still: number;
  slides: number;
  leaps: number;
  stepped: number;
  settles: number[];
  knee: number[];
  trunk: number[];
}

function emptyLeg(): LegTally {
  return { crossings: 0, still: 0, slides: 0, leaps: 0, stepped: 0, settles: [], knee: [], trunk: [] };
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const step05 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 20) / 20;

export function createHampiEngine(script: HampiLevelScript, callbacks: HampiCallbacks, options: HampiOptions = {}): HampiEngine {
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createHampiFx();
  const total = script.perLeg * 2;
  const look = ROCK_LOOK[script.look] ?? ROCK_LOOK.riverbank;
  const leapLevel = script.mode === 'leap';

  let running = false;
  let cal: HampiCalibration | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'intro' | 'play' | 'rest' | 'ending' | 'done' = 'intro';
  let stageUntil = 0;
  let restTotalMs = 0;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let unsureSince: number | null = null;
  let poseLost = false;
  let curAspect = 1;
  let prevLA: Lm | null = null;
  let prevRA: Lm | null = null;
  const prevLAbuf: Lm = { x: 0, y: 0 };
  const prevRAbuf: Lm = { x: 0, y: 0 };

  let machine: HampiLandingMachine | null = null;
  let legs: Record<LegSide, LegTally> = { left: emptyLeg(), right: emptyLeg() };
  const slideTotals: Record<SlideType, number> = { footDown: 0, hop: 0, stumble: 0, handsOff: 0 };
  let supportTouches = 0;
  let restBreaks = 0;
  let restDone = false;
  let slideStreak = 0;
  let lastStillLeg: LegSide | null = null;
  let crossingLog: HampiCrossingLog[] = [];
  let slideLog: HampiSlideLog[] = [];
  let firstSlideCrossing: number | null = null;
  let firstGoldSaid = false;
  let firstHoldSaid = false;
  let leapNextSaid = 0;

  // The open landing's knee and trunk peaks.
  let ctrlKnee: number | null = null;
  let ctrlTrunk: number | null = null;
  // Hands.
  let handsOffSince: number | null = null;
  let handsFar = false;
  let handsCueAt = -1e9;
  // Rocks as they look.
  const rockLook: Record<BoulderId, RockState> = { A: 'idle', B: 'idle' };

  let cue: HampiCue = null;
  let cueFoot: LegSide | null = null;
  let cueUntil = 0;
  const hud: HampiHudState = initialHampiHud(total, script.mode);
  let lastSent: HampiHudState | null = null;

  const playView: HampiPlayView = {
    rocks: null, LLpx: 0, lit: null, litIsStart: false, holdRock: null, hold: null, steady: false, sway: 'calm',
    standFoot: null, freeFoot: null, body: null, debugPose: options.debugPose === true, held: false, topRX: look.topRX,
  };
  const topOf = (cx: number, floorY: number, LLpx: number) => rockTopOf(cx, floorY, LLpx, look.topRX);

  const c = () => cal as HampiCalibration;
  const u = (x: number) => toU(x, curAspect, c().leftDir, c().LL);
  const rawX = (uu: number) => fromU(uu, curAspect, c().leftDir, c().LL);
  /** The floor line the rocks' tops are drawn on: the toes, or a little below the ankles. */
  const floorLine = () => c().toeFloorY ?? c().ankleFloorY + 0.07 * c().LL;

  function setCue(next: Exclude<HampiCue, null>, t: number, foot: LegSide | null = null): void {
    cue = next;
    cueFoot = foot;
    cueUntil = t + ROUND.CUE_MS;
    hud.msgId++;
  }

  function newMachine(): HampiLandingMachine {
    const C = c();
    // The first rock: half the gap to the player's left of where they stood.
    const startU = toU(C.ankleMidX, curAspect, C.leftDir, C.LL) + script.gapLL / 2;
    return new HampiLandingMachine({
      attempts: total,
      gapLL: script.gapLL,
      firstU: startU,
      holdMs: script.holdMs,
      holdMaxMs: script.holdMaxMs,
      mode: script.mode,
      // The floor under the ankles at the camera check, in the units the machine reads the ankles in.
      groundY: C.ankleFloorY / Math.max(1e-6, C.LL),
      fit: want => fitFirstBoulder(want, script.gapLL, curAspect, C.leftDir, C.LL, vf),
    });
  }

  // -------------------------------------------------------------------------
  // Events from the landing machine
  // -------------------------------------------------------------------------

  function rockPx(b: BoulderId, w: number): number {
    const m = machine as HampiLandingMachine;
    return rawX(m.uOf(b)) * w;
  }

  function onLandEvent(e: LandEvent, t: number, w: number, h: number): void {
    const m = machine as HampiLandingMachine;
    const C = c();
    const LLpx = C.LL * h;
    switch (e.kind) {
      case 'placed':
        rockLook.A = 'idle';
        rockLook.B = 'idle';
        break;
      case 'lit': {
        rockLook[e.target] = 'lit';
        const from = e.target === 'A' ? 'B' : 'A';
        if (rockLook[from] === 'lit' || rockLook[from] === 'start' || rockLook[from] === 'hold') rockLook[from] = 'idle';
        hud.litKey++;
        sfxLit();
        setCue('step', t, e.leg);
        speak(leapLevel ? (e.leg === 'left' ? 'Leap left.' : 'Leap right.') : (e.leg === 'left' ? 'Step left.' : 'Step right.'));
        ctrlKnee = null;
        ctrlTrunk = null;
        handsOffSince = null;
        handsFar = false;
        break;
      }
      case 'landed': {
        rockLook[e.target] = 'hold';
        hud.landKey++;
        sfxLand();
        const top = topOf(rockPx(e.target, w), floorLine() * h, LLpx);
        fxLand(fx, top.cx, top.cy, LLpx, t);
        setCue('hold', t, e.leg);
        if (!firstHoldSaid) {
          firstHoldSaid = true;
          speak('Hold still.');
        }
        break;
      }
      case 'steady': {
        rockLook[m.target] = 'gold';
        hud.goldKey++;
        sfxGold();
        const top = topOf(rockPx(m.target, w), floorLine() * h, LLpx);
        fxGold(fx, top.cx, top.cy, LLpx, t);
        setCue('gold', t);
        if (!firstGoldSaid) {
          firstGoldSaid = true;
          speak('Still as stone.');
        }
        break;
      }
      case 'slide': {
        slideLog.push({ t: round1((t - startPlay) / 1000), type: e.slide, leg: e.leg, crossing: e.attempt + 1 });
        firstSlideCrossing ??= e.attempt + 1;
        rockLook[e.target] = 'splash';
        hud.slideKey++;
        sfxSlide();
        const top = topOf(rockPx(e.target, w), floorLine() * h, LLpx);
        if (look.slide === 'scree') fxScree(fx, top.cx, top.cy, LLpx, t);
        else fxSplash(fx, top.cx, top.cy, LLpx, t);
        setCue(e.slide, t);
        speak(e.slide === 'footDown' ? 'Keep the free foot up.' : e.slide === 'hop' ? 'Land once, then still.' : e.slide === 'stumble' ? 'Stay on the rock.' : 'Hands on your hips.');
        break;
      }
      case 'cue':
        onCue(e.cue, e.foot ?? null, t);
        break;
      case 'takeoff': {
        // Both feet off the rock: a breath of dust off the rock just left.
        hud.takeoffKey++;
        sfxTakeoff();
        const from = e.target === 'A' ? 'B' : 'A';
        const top = topOf(rockPx(from, w), floorLine() * h, LLpx);
        fxTakeoff(fx, top.cx, top.cy, LLpx, t);
        break;
      }
      case 'outcome':
        onOutcome(e, t);
        break;
    }
  }

  function onCue(k: LandCue, foot: LegSide | null, t: number): void {
    sfxCue();
    switch (k) {
      case 'place':
        setCue('place', t, 'left');
        speak('Step onto the glowing boulder, on your left leg.');
        break;
      case 'otherLeg':
        setCue('otherLeg', t, 'left');
        speak('Other leg. Stand on your left leg.');
        break;
      case 'liftFree':
        setCue('liftFree', t, foot);
        speak(`Lift your ${foot ?? 'free'} foot.`);
        break;
      case 'onto':
        setCue('onto', t, foot);
        speak('Right onto the rock.');
        break;
      case 'hold':
        break;
    }
  }

  function onOutcome(e: Extract<LandEvent, { kind: 'outcome' }>, t: number): void {
    const leg = legs[e.leg];
    leg.crossings++;
    const leapt = leapLevel && e.landed ? e.leapt !== false : null;
    const points = crossingPoints(e.outcome, e.settleMs, leapt);
    const log: HampiCrossingLog = { n: e.attempt + 1, leg: e.leg, outcome: e.outcome, slides: [...e.slides], points };
    if (leapt !== null) {
      log.leapt = leapt;
      if (leapt) leg.leaps++;
      else leg.stepped++;
    }
    if (e.landed) {
      if (ctrlKnee !== null) {
        log.kneeInPct = Math.round(Math.max(0, ctrlKnee) * 100);
        leg.knee.push(log.kneeInPct);
      }
      if (ctrlTrunk !== null) {
        log.trunkLeanDeg = Math.round(ctrlTrunk);
        leg.trunk.push(log.trunkLeanDeg);
      }
    }
    if (e.outcome === 'clean') {
      leg.still++;
      if (e.settleMs !== null) {
        log.settleSec = round1(e.settleMs / 1000);
        leg.settles.push(e.settleMs);
      }
      // A still landing on each leg, one after the other: the bells answer.
      if (lastStillLeg !== null && lastStillLeg !== e.leg) {
        hud.cheerKey++;
        sfxCheer();
      }
      lastStillLeg = e.leg;
    } else lastStillLeg = null;
    if (e.outcome === 'slid') {
      leg.slides++;
      for (const k of e.slides) slideTotals[k]++;
    }
    if (e.outcome === 'unsettled') {
      rockLook[e.target] = 'dim';
      setCue('unsettled', t);
      speak('Nearly. Soften the knee, and let it go quiet.');
    }
    if (e.outcome === 'missed') {
      rockLook[e.target] = 'idle';
      setCue('missed', t);
    }
    // A clean landing that came from a step on a leap level: a gentle word for the next one (spoken the first two times).
    if (leapt === false && e.outcome === 'clean') {
      setCue('leapNext', t);
      if (leapNextSaid < 2) {
        leapNextSaid++;
        speak('Next time, a little leap. Both feet off the rock.');
      }
    }
    crossingLog.push(log);
    hud.pips += e.outcome === 'clean' ? 'c' : e.outcome === 'unsettled' ? 'u' : e.outcome === 'slid' ? 's' : 'm';
    hud.pipLegs += e.leg === 'left' ? 'l' : 'r';
    ctrlKnee = null;
    ctrlTrunk = null;

    slideStreak = e.outcome === 'slid' ? slideStreak + 1 : 0;
    const m = machine as HampiLandingMachine;
    if (m.done) return;
    // The halfway breather (once), or a breather after slides in a row.
    if (!restDone && script.restAfter > 0 && crossingLog.length === script.restAfter) {
      restDone = true;
      beginRest(t, script.restMs, 'rest');
    } else if (script.slideRestAfter > 0 && slideStreak >= script.slideRestAfter) {
      slideStreak = 0;
      beginRest(t, script.slideRestMs, 'restSlides');
    }
  }

  function beginRest(t: number, ms: number, kind: 'rest' | 'restSlides'): void {
    stage = 'rest';
    stageUntil = t + ms;
    restTotalMs = ms;
    restBreaks++;
    setCue(kind, t);
    cueUntil = stageUntil;
    sfxRest();
    speak(kind === 'rest' ? 'Halfway across. Both feet down, and breathe.' : 'Take a breath. Both feet down.');
  }

  // -------------------------------------------------------------------------
  // One play frame
  // -------------------------------------------------------------------------

  function processPlay(lm: readonly Lm[], t: number, w: number, h: number): void {
    const m = machine as HampiLandingMachine;
    const C = c();
    const aspect = curAspect;
    const LA = lm[IDX.L_ANKLE];
    const RA = lm[IDX.R_ANKLE];
    const wristExcessL = dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], aspect) / C.SW - C.wristBaseL;
    const wristExcessR = dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], aspect) / C.SW - C.wristBaseR;
    const wristsSeen = vis(lm[IDX.L_WRIST]) >= 0.3 && vis(lm[IDX.R_WRIST]) >= 0.3;
    const excess = Math.max(wristExcessL, wristExcessR);
    const handsOn = !wristsSeen || excess < ROUND.HANDS_OFF_SW;

    const frame: LandFrame = {
      t,
      uL: u(LA.x),
      uR: u(RA.x),
      liftL: liftAboveOther(lm, 'left', C.LL),
      liftR: liftAboveOther(lm, 'right', C.LL),
      seenL: ankleSeen(lm, 'left'),
      seenR: ankleSeen(lm, 'right'),
      yL: LA.y / C.LL,
      yR: RA.y / C.LL,
      hipU: u(hipMidX(lm)),
      shoulderU: u(shoulderMidX(lm)),
      handsOnHips: handsOn,
    };
    for (const e of m.step(frame)) onLandEvent(e, t, w, h);

    // Hands: a slide in the hold; a reminder (never counted) while stepping or placing.
    if (!handsOn) {
      handsOffSince ??= t;
      if (excess >= ROUND.SUPPORT_SW && !handsFar) {
        handsFar = true;
        if (m.phase === 'hold' || m.phase === 'lit') supportTouches++;
      }
      if (m.phase === 'hold' && t - handsOffSince >= ROUND.HANDS_OFF_MS) {
        for (const e of m.addSlide('handsOff', t)) onLandEvent(e, t, w, h);
      } else if ((m.phase === 'lit' || m.phase === 'place') && t - handsOffSince >= ROUND.HANDS_CUE_MS && t - handsCueAt >= 6000) {
        handsCueAt = t;
        setCue('hands', t);
        speak('Hands on your hips.');
      }
    } else {
      handsOffSince = null;
      handsFar = false;
    }

    // Landing control, over the first moments of the hold.
    if (m.phase === 'hold' && m.t0 !== null && t - m.t0 <= ROUND.CONTROL_MS) {
      const leg = m.leg;
      const s = SIDE_IDX[leg];
      const hip = { x: lm[s.hip].x * aspect, y: lm[s.hip].y };
      const knee = { x: lm[s.knee].x * aspect, y: lm[s.knee].y };
      const ankle = { x: lm[s.ankle].x * aspect, y: lm[s.ankle].y };
      // The mid-line lies toward the other hip.
      const other = SIDE_IDX[leg === 'left' ? 'right' : 'left'];
      const inward: 1 | -1 = lm[other.hip].x >= lm[s.hip].x ? 1 : -1;
      if (vis(lm[s.knee]) >= ROUND.KNEE_VIS) {
        const k = kneeInward(hip, knee, ankle, inward, C.LL);
        ctrlKnee = ctrlKnee === null ? k : Math.max(ctrlKnee, k);
      }
      const lean = trunkLeanDeg(lm, aspect);
      ctrlTrunk = ctrlTrunk === null ? lean : Math.max(ctrlTrunk, lean);
    }

    // The picture.
    const LLpx = C.LL * h;
    const floorPx = floorLine() * h;
    const standLeg: LegSide = m.phase === 'hold' ? m.leg : m.standingOn === 'A' ? 'left' : 'right';
    const freeLeg: LegSide = standLeg === 'left' ? 'right' : 'left';
    const standA = lm[SIDE_IDX[standLeg].ankle];
    const freeA = lm[SIDE_IDX[freeLeg].ankle];
    const freeUp = (freeLeg === 'left' ? m.footL : m.footR).isUp;
    playView.rocks = m.placed || m.phase === 'place' ? { a: rockPx('A', w), b: rockPx('B', w), floorY: floorPx } : null;
    playView.LLpx = LLpx;
    playView.lit = m.phase === 'place' ? 'A' : m.phase === 'lit' ? m.target : null;
    playView.litIsStart = m.phase === 'place';
    playView.holdRock = m.phase === 'hold' ? m.target : null;
    playView.hold = m.holdProgress(t);
    playView.steady = m.phase === 'hold' && m.settleMs !== null;
    playView.sway = m.settle.level;
    playView.standFoot = m.placed ? { x: standA.x * w, y: floorPx } : null;
    playView.freeFoot = { x: freeA.x * w, y: freeA.y * h, up: freeUp };
    playView.body = lm;

    hud.freeUp = m.phase === 'hold' || m.phase === 'place' ? freeUp : hud.freeUp;
    hud.sway = m.settle.level;

    if (m.done && stage === 'play') beginEnding(t);
  }

  /**
   * While a rock waits, or a hold runs, its own cue stays on screen once a
   * passing one (a reminder, the gold) has had its moment: the player is never
   * left without the step's direction or the hold's ring.
   */
  function keepPhaseCue(t: number): void {
    const m = machine;
    if (stage !== 'play' || !m) return;
    const own: HampiCue = m.phase === 'lit' ? 'step' : m.phase === 'hold' ? 'hold' : m.phase === 'place' ? 'place' : null;
    if (own === null) return;
    if (cue === null) {
      cue = own;
      cueFoot = own === 'place' ? 'left' : m.leg;
    }
    if (cue === own) cueUntil = Math.max(cueUntil, t + 400);
  }

  function beginEnding(t: number): void {
    stage = 'ending';
    stageUntil = t + script.endingMs;
    cue = null;
    const all = allClean();
    hud.allClean = all;
    playTempleBells(all);
    speak(all ? script.endingLineAll : script.endingLineSome, 'high');
  }

  function allClean(): boolean {
    return crossingLog.length === total
      && crossingLog.every(x => x.outcome === 'clean' && x.leapt !== false)
      && supportTouches === 0;
  }

  // -------------------------------------------------------------------------
  // HUD and the summary
  // -------------------------------------------------------------------------

  function updateHud(held: boolean, reason: HampiHeldReason): void {
    const m = machine;
    const t = playNow;
    hud.beat = stage === 'intro' ? 'river' : stage === 'ending' ? 'ending' : null;
    if (stage === 'intro') hud.stage = 'intro';
    else if (stage === 'rest') hud.stage = 'rest';
    else if (stage === 'ending' || stage === 'done') hud.stage = 'ending';
    else if (m) hud.stage = m.phase === 'place' ? 'place' : m.phase === 'lit' ? 'lit' : m.phase === 'hold' ? 'hold' : 'breath';
    hud.n = Math.min(total, crossingLog.length + (stage === 'play' && m && m.phase !== 'breath' && m.phase !== 'done' ? 1 : 0));
    hud.target = m && stage === 'play' && (m.phase === 'lit' || m.phase === 'hold') ? m.target : null;
    hud.landLeg = m && stage === 'play' && (m.phase === 'lit' || m.phase === 'hold') ? m.leg : m && m.phase === 'place' ? 'left' : null;
    hud.on = m ? m.standingOn : 'A';
    if (m && cal && (m.placed || m.phase === 'place')) {
      hud.rockAX = Math.round(rawX(m.uA) * 10000) / 10000;
      hud.rockBX = Math.round(rawX(m.uB) * 10000) / 10000;
      hud.floorY = Math.round(floorLine() * 10000) / 10000;
    }
    hud.rockA = m && m.phase === 'place' ? 'start' : rockLook.A;
    hud.rockB = rockLook.B;
    hud.gold = legs.left.still + legs.right.still;
    hud.slides = legs.left.slides + legs.right.slides;
    const hp = m && stage === 'play' ? m.holdProgress(t) : null;
    hud.holdFrac = hp === null ? 0 : step05(hp);
    hud.steady = !!m && m.phase === 'hold' && m.settleMs !== null;
    hud.restFrac = stage === 'rest' && restTotalMs > 0 ? step05(1 - (stageUntil - t) / restTotalMs) : 0;
    hud.restSecs = stage === 'rest' ? Math.max(0, Math.ceil((stageUntil - t) / 1000)) : 0;
    hud.msg = cue;
    hud.msgFoot = cueFoot;
    hud.held = held;
    hud.heldReason = reason;
    if (!lastSent || !hampiHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function med(v: number[]): number | null {
    const x = median(v);
    return x === null ? null : x;
  }

  function buildRaw(): HampiRoundResult {
    const L = legs.left;
    const R = legs.right;
    const landings = crossingLog.filter(x => x.outcome !== 'missed').length;
    const still = L.still + R.still;
    const slides = L.slides + R.slides;
    const baseScore = crossingLog.reduce((s, x) => s + x.points, 0);
    const raw: HampiRoundResult = {
      crossingsPlanned: total,
      crossings: crossingLog.length,
      landings,
      stillLandings: still,
      unsettledLandings: crossingLog.filter(x => x.outcome === 'unsettled').length,
      missed: crossingLog.filter(x => x.outcome === 'missed').length,
      slides,
      leftCrossings: L.crossings,
      rightCrossings: R.crossings,
      leftStill: L.still,
      rightStill: R.still,
      leftSlides: L.slides,
      rightSlides: R.slides,
      slideFootDown: slideTotals.footDown,
      slideHop: slideTotals.hop,
      slideStumble: slideTotals.stumble,
      slideHandsOff: slideTotals.handsOff,
      supportTouches,
      gapPct: Math.round(script.gapLL * 100),
      restBreaks,
      cleanRun: allClean() ? 1 : 0,
      baseScore: Math.min(120, Math.round(baseScore * (120 / (total * 12)))),
      crossingLog: crossingLog.map(x => ({ ...x, slides: [...x.slides] })),
      slideLog: slideLog.map(x => ({ ...x })),
      elapsedSec: Math.min(script.roundCapMs / 1000, round1(Math.max(0, playNow - startPlay) / 1000)),
      heldMs: Math.round(heldMs),
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
      bonusScore: 0,
    };
    const sec = (v: number | null) => (v === null ? null : round1(v / 1000));
    const ls = sec(med(L.settles));
    const rs = sec(med(R.settles));
    if (ls !== null) raw.leftSettleSec = ls;
    if (rs !== null) raw.rightSettleSec = rs;
    const all = sec(med([...L.settles, ...R.settles]));
    if (all !== null) raw.settleSec = all;
    const half = Math.ceil(total / 2);
    const firstHalf = crossingLog.filter(x => x.n <= half && x.settleSec !== undefined).map(x => x.settleSec as number);
    const secondHalf = crossingLog.filter(x => x.n > half && x.settleSec !== undefined).map(x => x.settleSec as number);
    const f = med(firstHalf);
    const s = med(secondHalf);
    if (f !== null) raw.firstHalfSettleSec = round1(f);
    if (s !== null) raw.secondHalfSettleSec = round1(s);
    const lk = med(L.knee);
    const rk = med(R.knee);
    if (lk !== null) raw.leftKneeInPct = Math.round(lk);
    if (rk !== null) raw.rightKneeInPct = Math.round(rk);
    const lt = med(L.trunk);
    const rt = med(R.trunk);
    if (lt !== null) raw.leftTrunkLeanDeg = Math.round(lt);
    if (rt !== null) raw.rightTrunkLeanDeg = Math.round(rt);
    if (firstSlideCrossing !== null) {
      raw.firstSlideCrossing = firstSlideCrossing;
      raw.firstSlideGapPct = Math.round(script.gapLL * 100);
    }
    if (leapLevel) {
      raw.leaps = L.leaps + R.leaps;
      raw.leftLeaps = L.leaps;
      raw.rightLeaps = R.leaps;
      raw.steppedLandings = L.stepped + R.stepped;
    }
    return raw;
  }

  function finish(): void {
    if (!running) return;
    stage = 'done';
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cue = null;
    updateHud(false, 'none');
    playCompleteChime();
    speak('Your results are ready.');
    callbacks.onComplete(buildRaw());
  }

  // -------------------------------------------------------------------------
  // The frame loop
  // -------------------------------------------------------------------------

  /** Trunk points, knees, and at least one ankle seen: a lifted foot may hide behind the standing leg. */
  function trackingUnsure(lm: readonly Lm[] | null): boolean {
    if (!lm || lm.length < 33) return true;
    for (const i of [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP]) if (vis(lm[i]) < ROUND.CORE_VIS) return true;
    if (vis(lm[IDX.L_KNEE]) < ROUND.KNEE_VIS || vis(lm[IDX.R_KNEE]) < ROUND.KNEE_VIS) return true;
    return Math.max(vis(lm[IDX.L_ANKLE]), vis(lm[IDX.R_ANKLE])) < ROUND.CORE_VIS;
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;
    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const C = c();
    const real = clock.nowMs();
    const dt = Math.min(ROUND.MAX_DT_MS, Math.max(0, real - lastClock));
    lastClock = real;
    curAspect = w / h;

    let unsure = trackingUnsure(raw);
    if (!unsure && raw) {
      const la = raw[IDX.L_ANKLE];
      const ra = raw[IDX.R_ANKLE];
      const bothSeen = vis(la) >= 0.4 && vis(ra) >= 0.4;
      if (bothSeen && prevLA && prevRA && ankleSwapSuspect(prevLA, prevRA, la, ra, curAspect, C.LL)) {
        unsure = true;
      } else if (bothSeen) {
        prevLAbuf.x = la.x; prevLAbuf.y = la.y;
        prevRAbuf.x = ra.x; prevRAbuf.y = ra.y;
        prevLA = prevLAbuf;
        prevRA = prevRAbuf;
      }
    }

    let held = false;
    let reason: HampiHeldReason = 'none';
    let lm: readonly Lm[] | null = null;
    const playing = stage === 'play';
    if (unsure) {
      smoother.reset();
      if (playing) {
        held = true;
        reason = 'tracking';
      }
      unsureSince ??= real;
      if (!poseLost && real - unsureSince >= ROUND.POSE_LOST_MS && playing) {
        poseLost = true;
        callbacks.onPoseLost(true);
      }
    } else {
      unsureSince = null;
      if (poseLost) {
        poseLost = false;
        callbacks.onPoseLost(false);
      }
      lm = smoother.smooth(raw as Lm[], dt);
      const ankleY = Math.max(lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].y);
      if (playing && ankleY - lm[IDX.NOSE].y < MIN_BODY_SPAN * 0.9) {
        held = true;
        reason = 'tooFar';
      }
    }
    if (held) heldMs += dt;
    playNow = real - heldMs;
    const t = playNow;

    if (stage === 'intro' && t >= stageUntil) {
      stage = 'play';
      speak(script.introLine, 'high');
      setCue('place', t, 'left');
    }
    if (stage === 'rest' && t >= stageUntil) {
      stage = 'play';
      machine?.rearm(t);
      setCue('nextSoon', t);
    }
    if (stage === 'ending' && t >= stageUntil) {
      finish();
      return;
    }

    if (stage === 'play' && lm && !held) processPlay(lm, t, w, h);
    if (!running) return;
    // The first rock cannot fit round the player: say so, but keep the clock running (the machine retries every frame).
    if (stage === 'play' && !held && machine?.needsRoom) reason = 'room';
    if (cue !== null && t >= cueUntil && stage !== 'rest') cue = null;
    keepPhaseCue(t);
    if (t - startPlay >= script.roundCapMs && stage !== 'ending') {
      finish();
      return;
    }

    // Draw. Before the first frame of play the rocks are not placed yet.
    playView.held = held;
    if (stage !== 'play' || !lm) {
      playView.lit = stage === 'rest' ? null : playView.lit;
      playView.hold = null;
      playView.holdRock = null;
      if (stage === 'intro') playView.rocks = null;
    }
    drawHampiPlay(ctx, w, h, t, fx, playView);
    updateHud(held || reason === 'room', reason);
  }

  const engine: HampiEngine = {
    startGame(calData: HampiCalibration) {
      cal = calData;
      running = true;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      startPlay = clock.nowMs();
      lastClock = startPlay;
      playNow = startPlay;
      heldMs = 0;
      unsureSince = null;
      poseLost = false;
      prevLA = prevRA = null;
      legs = { left: emptyLeg(), right: emptyLeg() };
      for (const k of SLIDE_TYPES) slideTotals[k] = 0;
      supportTouches = 0;
      restBreaks = 0;
      restDone = false;
      slideStreak = 0;
      lastStillLeg = null;
      crossingLog = [];
      slideLog = [];
      firstSlideCrossing = null;
      firstGoldSaid = false;
      firstHoldSaid = false;
      leapNextSaid = 0;
      rockLook.A = 'idle';
      rockLook.B = 'idle';
      cue = null;
      lastSent = null;
      Object.assign(hud, initialHampiHud(total, script.mode));
      // The rocks are fitted on the first frame (the aspect comes with it): see `ensureMachine`.
      machine = null;
      stage = 'intro';
      stageUntil = playNow + script.introMs;
      registerPausableActivity(engine);
      setHampiAmbience(script.look === 'boulderfield' ? 'field' : 'river');
      startRiver();
      updateHud(false, 'none');
      callbacks.startDetectionLoop((raw, ctx, w, h) => {
        if (!machine && cal) {
          curAspect = w / h;
          machine = newMachine();
        }
        onFrame(raw, ctx, w, h);
      });
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
      stopRiver();
    },

    getRawData() {
      return buildRaw();
    },

    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
      stopRiver();
    },

    resume() {
      if (!running) return;
      clock.resume();
      startRiver();
      machine?.rearm(clock.nowMs() - heldMs);
    },

    isPaused() {
      return clock.isPaused();
    },

    framing(): FramingState {
      return framingProbe.state(performance.now());
    },
  };
  return engine;
}

/** The raw-data count key for a slide type (re-exported for the report). */
export { SLIDE_RAW_KEY };
