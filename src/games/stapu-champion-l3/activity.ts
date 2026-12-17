// activity.ts — Stapu Champion · Level 3 (The Final) round engine.
//
// The real stapu: standing on one leg with the other foot in the air and the
// hands on the hips, the player hops into the lit box, holds the landing still
// for 2 seconds, and hops back to the centre. Five rounds of the two boxes
// (the free-leg side, then the standing-leg side) on the right leg, a
// 6-second switch card, then five on the left: 20 hops.
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause or a hold freezes. Silent cap: 270 s.
//
// The hop logic lives in the pure `StapuHopMachine`. The court is fixed on
// the floor: it must fit the visible frame when it is placed or re-centred,
// and the shared body-relative court-room rule does not run here (the player
// leaves the centre on purpose).

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, SIDE_IDX, ankleSwapSuspect, dist, footAtFloor, heightAboveLL,
  hipMidX, median, otherSide, ownSideOf, shoulderMidX, vis,
  type LegSide, type Lm, type VisibleFrame,
} from '@/lib/stapu/stapu-geometry';
import { HANDS_OFF_SW, StapuSlipDetector } from '@/lib/stapu/stapu-slips';
import { ControlTracker, controlMedians, type ControlPeaks } from '@/lib/stapu/stapu-control';
import {
  FREE_UNSEEN_VIS, HOP_BOX_LL, StapuHopMachine, hopBoxP, hopCourtFits, hopTrackingUnsure,
  type HopBox, type HopCue, type HopEvent, type HopFrame, type HopPhase, type HopSlip,
} from '@/lib/stapu/stapu-hops';
import { initialStapuHud, stapuHudEqual, type StapuCue, type StapuHeldReason } from '@/lib/stapu/stapu-hud';
import {
  createHopFx, createStapuFx, drawStapuHopFloor, fxPuff, fxResetLeg, fxSlip, hopFxResetLeg, hopFxRingEnd,
  hopFxStoneHome, hopFxStoneHop, hopFxStoneReset, hopStonePoint, type HopCourtView,
} from './ui';
import {
  cancelAllSpeech, playCompleteChime, sfxCheer, sfxClean, sfxScuff, sfxSlide, sfxSwitch, sfxTok, speak,
} from './audio';
import { stapuL3BaseScore } from './scoring';
import type { CalibrationData, FrameCallback, HUDState, RawGameData, SlipLogEntry } from './types';

export const GAME = {
  ATTEMPTS_PER_LEG: 10,
  TOTAL_ATTEMPTS: 20,
  SWITCH_MS: 6000,
  REST_MS: 6000,
  /** Slipped or supported attempts in a row that bring up the rest card. */
  REST_AFTER: 3,
  ROUND_CAP_MS: 270000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 3000,
  CUE_MS: 2500,
  SLIDE_EASE_MS: 300,
  STANDING: ['right', 'left'] as const,
};

export const LINE_LEG_ONE = 'The final. The whole lane is watching. Stand on your right leg. Hop into the glowing box and hold still.';
export const LINE_LEG_TWO = 'Swap legs. Stand on your left leg.';
export const LINE_DONE = 'Well done. Your results are ready.';

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

/** What the court looks like right now (for tests and the preview). */
export interface CourtSnapshot {
  phase: HopPhase;
  box: HopBox;
  lit: boolean;
  /** The centre mark, LL along the free side's axis; null before it is placed. */
  centre: number | null;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
  court: () => CourtSnapshot;
}

export interface ActivityOptions {
  /** Real-clock override for tests. */
  now?: NowFn;
  /** Draw the full pose skeleton (development only). */
  debugPose?: boolean;
}

interface LegTally {
  clean: number;
  slips: number;
  attempts: number;
  missed: number;
  landings: number;
  unsettled: number;
  /** Time to steady of each clean landing, ms. */
  settles: number[];
  control: ControlPeaks[];
  completed: boolean;
  /** One code per filed attempt: c clean, s slipped, u not steady in time, m missed. */
  outcomes: string;
  /** Clean landings per box, for the chalk stars on the court. */
  stars: Record<HopBox, number>;
}

function emptyLeg(): LegTally {
  return {
    clean: 0, slips: 0, attempts: 0, missed: 0, landings: 0, unsettled: 0,
    settles: [], control: [], completed: false, outcomes: '', stars: { free: 0, stand: 0 },
  };
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const round1 = (v: number) => Math.round(v * 10) / 10;

function initialHud(): HUDState {
  return {
    ...initialStapuHud(GAME.TOTAL_ATTEMPTS),
    switchGemsTotal: GAME.ATTEMPTS_PER_LEG,
    cleanLandings: 0, bigCheerKey: 0, resting: false, restSecs: 0, storyKey: 0, holding: false,
  };
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const slips = new StapuSlipDetector();
  const fx = createStapuFx();
  const hf = createHopFx();
  let control = new ControlTracker({ LL: 1, HW: 1, TR: 1, hipDiffBase: 0 });
  let controlOpen = false;

  let running = false;
  let cal: CalibrationData | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'playing' | 'switch' | 'rest' | 'done' = 'playing';
  let legIdx: 0 | 1 = 0;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let unsureSince: number | null = null;
  let poseLost = false;
  let switchUntil = 0;
  let restUntil = 0;
  let restBreaks = 0;
  let badStreak = 0;
  let curAspect = 1;
  let anchorFrom = 0;
  let anchorTo = 0;
  let anchorT0 = -1e9;
  let prevLA: Lm | null = null;
  let prevRA: Lm | null = null;
  const prevLAbuf: Lm = { x: 0, y: 0 };
  const prevRAbuf: Lm = { x: 0, y: 0 };

  let legs: [LegTally, LegTally] = [emptyLeg(), emptyLeg()];
  const typeTotals: Record<HopSlip, number> = { footDown: 0, hop: 0, handsOff: 0 };
  let supportTouches = 0;
  let attemptSupport = false;
  let slipLog: SlipLogEntry[] = [];
  let attemptSlipLive = false;
  let lastFreeClean = false;

  let cue: StapuCue = null;
  let cueUntil = 0;
  const hud: HUDState = initialHud();
  let lastSent: HUDState | null = null;

  const standing = (): LegSide => GAME.STANDING[legIdx];
  const free = (): LegSide => otherSide(standing());
  const own = (): 1 | -1 => ownSideOf(free(), (cal as CalibrationData).leftDir);
  /** A raw landmark x as LL along the free side's axis. */
  const toLL = (x: number): number => (x * curAspect * own()) / (cal as CalibrationData).LL;

  const hops = new StapuHopMachine({
    attempts: GAME.ATTEMPTS_PER_LEG,
    fits: c => hopCourtFits(c, own(), curAspect, (cal as CalibrationData).LL, vf),
  });

  const courtView: HopCourtView = {
    anchorX: 0, floorY: 0, LLpx: 0, dir: 1, boxDist: HOP_BOX_LL, lit: null, holdBox: null, hold: null, steady: false,
    flight: null, stars: { free: 0, stand: 0 },
  };

  function anchorAt(t: number): number {
    return anchorFrom + (anchorTo - anchorFrom) * ease((t - anchorT0) / GAME.SLIDE_EASE_MS);
  }

  function setCue(c: Exclude<StapuCue, null>, t: number): void {
    cue = c;
    cueUntil = t + GAME.CUE_MS;
    hud.cueId++;
  }

  function liftCue(): Exclude<StapuCue, null> {
    return free() === 'left' ? 'liftLeft' : 'liftRight';
  }

  function cueFor(c: HopCue): Exclude<StapuCue, null> {
    switch (c) {
      case 'liftFree': return liftCue();
      case 'otherLeg': return 'otherLeg';
      case 'hold': return 'hold';
      case 'hopBack': return 'hopBack';
      case 'hopBackMiddle': return 'hopBackMiddle';
    }
  }

  function startLeg(t: number): void {
    stage = 'playing';
    hops.startLeg();
    slips.reset();
    control.cancel();
    controlOpen = false;
    attemptSlipLive = false;
    attemptSupport = false;
    lastFreeClean = false;
    badStreak = 0;
    fxResetLeg(fx);
    hopFxResetLeg(hf);
    speak(legIdx === 0 ? LINE_LEG_ONE : LINE_LEG_TWO, 'normal');
    hud.storyKey++;
    setCue(standing() === 'right' ? 'standRight' : 'standLeft', t);
  }

  function liveSlips(): number {
    return legs[0].slips + legs[1].slips + (attemptSlipLive ? 1 : 0);
  }

  function cleanLandings(): number {
    return legs[0].clean + legs[1].clean;
  }

  function dropOpenAttemptLog(): void {
    const leg = standing();
    const attempt = hops.attemptIndex + 1;
    slipLog = slipLog.filter(e => !(e.leg === leg && e.attempt === attempt));
  }

  function closeControl(): void {
    if (!controlOpen) return;
    controlOpen = false;
    const peaks = control.end();
    if (peaks) legs[legIdx].control.push(peaks);
  }

  function onSlip(slip: HopSlip, t: number): void {
    slipLog.push({ t: round1((t - startPlay) / 1000), type: slip, leg: standing(), attempt: hops.attemptIndex + 1 });
    if (!attemptSlipLive) {
      attemptSlipLive = true;
      fxSlip(fx, t);
      hopFxStoneHome(hf, t);
      sfxScuff();
      hud.slipKey++;
    }
    if (slip === 'footDown') setCue(liftCue(), t);
    else if (slip === 'handsOff') setCue('hands', t);
    else setCue('hold', t);
  }

  function onHopEvent(e: HopEvent, t: number): void {
    const leg = legs[legIdx];
    switch (e.kind) {
      case 'placed':
        anchorFrom = anchorTo = e.centre;
        anchorT0 = -1e9;
        break;
      case 'slide':
        anchorFrom = anchorAt(t);
        anchorTo = e.to;
        anchorT0 = t;
        break;
      case 'lit':
        hopFxStoneReset(hf);
        break;
      case 'unlit':
        break;
      case 'takeoff':
        slips.beginAttempt();
        attemptSlipLive = false;
        attemptSupport = false;
        hopFxStoneHop(hf, hopBoxP(e.box), t);
        sfxSlide();
        break;
      case 'landed':
        sfxTok();
        control.begin();
        controlOpen = true;
        break;
      case 'steady':
        break;
      case 'holdEnd':
        closeControl();
        if (e.steady && !hops.slipped) {
          sfxClean();
          hopFxRingEnd(hf, hopBoxP(hops.box), 'clean', t);
          const pt = hopStonePoint(courtView, hopBoxP(hops.box));
          fxPuff(fx, pt.x, pt.y, courtView.LLpx, t);
        } else {
          hopFxRingEnd(hf, hopBoxP(hops.box), 'unsettled', t);
          hopFxStoneHome(hf, t);
        }
        break;
      case 'slip':
        closeControl();
        onSlip(e.slip, t);
        break;
      case 'cue':
        setCue(cueFor(e.cue), t);
        break;
      case 'outcome': {
        closeControl();
        leg.attempts++;
        if (e.landed) leg.landings++;
        attemptSlipLive = false;
        if (e.outcome === 'slipped') {
          leg.slips++;
          for (const k of e.slips) typeTotals[k]++;
        } else if (e.outcome === 'missed') {
          leg.missed++;
          hopFxStoneHome(hf, t);
        } else if (e.outcome === 'unsettled') {
          leg.unsettled++;
        }
        leg.outcomes += e.outcome === 'clean' ? 'c' : e.outcome === 'slipped' ? 's' : e.outcome === 'unsettled' ? 'u' : 'm';
        if (e.outcome === 'clean') {
          leg.clean++;
          leg.stars[e.box]++;
          if (e.settleMs !== null) leg.settles.push(e.settleMs);
          // A clean round: both boxes clean, back to back.
          if (e.box === 'stand' && lastFreeClean) {
            hud.cheerKey++;
            sfxCheer();
          }
        }
        lastFreeClean = e.box === 'free' && e.outcome === 'clean';
        // Three slipped or supported attempts in a row: a short rest.
        badStreak = e.outcome === 'slipped' || attemptSupport ? badStreak + 1 : 0;
        attemptSupport = false;
        if (badStreak >= GAME.REST_AFTER && !hops.done) {
          badStreak = 0;
          restBreaks++;
          stage = 'rest';
          restUntil = t + GAME.REST_MS;
          cue = null;
          slips.reset();
        }
        break;
      }
    }
  }

  function processPlay(lm: readonly Lm[], t: number, aspect: number): void {
    const c = cal as CalibrationData;
    const st = SIDE_IDX[standing()];
    const fr = SIDE_IDX[free()];
    const hopA = lm[st.ankle];
    const freeA = lm[fr.ankle];
    const floor = { ankleFloorY: c.ankleFloorY, toeFloorY: c.toeFloorY };
    const wristExcessL = dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], aspect) / c.SW - c.wristBaseL;
    const wristExcessR = dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], aspect) / c.SW - c.wristBaseR;

    const frame: HopFrame = {
      t,
      hopX: toLL(hopA.x),
      hopLift: heightAboveLL(c.ankleFloorY, hopA.y, c.LL),
      hopAtFloor: footAtFloor(lm[st.toe], hopA, floor, c.LL),
      freeAtFloor: footAtFloor(lm[fr.toe], freeA, floor, c.LL),
      freeVis: vis(freeA),
      hipX: toLL(hipMidX(lm)),
      handsOnHips: wristExcessL < HANDS_OFF_SW && wristExcessR < HANDS_OFF_SW,
    };
    for (const e of hops.step(frame)) onHopEvent(e, t);

    // Hands off hips and reaching for support: the shared rule, unchanged.
    // Its foot rules are fed neutral values; the hop machine owns those here.
    const slipEvents = slips.step({
      t,
      inAttempt: hops.inAttempt,
      freeAtFloor: false,
      freeHome: true,
      freeInBox: false,
      freeXLL: 0,
      freeYLL: 0,
      g: 1,
      hipTowardFreeLL: 0,
      standLiftLL: 0,
      standShiftLL: 0,
      wristExcessL,
      wristExcessR,
      msSinceTouch: null,
    });
    for (const e of slipEvents) {
      if (e.kind === 'support') {
        supportTouches++;
        attemptSupport = true;
      } else if (e.kind === 'slip' && e.slip === 'handsOff') {
        for (const he of hops.addSlip('handsOff', t)) onHopEvent(he, t);
      } else if (e.kind === 'retractHandsOff') {
        // The hand went on to the chair: support, not a slip.
        const leg = standing();
        const attempt = hops.attemptIndex + 1;
        slipLog = slipLog.filter(x => !(x.leg === leg && x.attempt === attempt && x.type === 'handsOff'));
        hops.flags.handsOff = false;
        if (!hops.slipped) attemptSlipLive = false;
      }
    }

    if (controlOpen && hops.phase === 'hold') {
      const sh = lm[st.hip];
      const sk = lm[st.knee];
      control.sample({
        hipX: sh.x * aspect, hipY: sh.y,
        kneeX: sk.x * aspect, kneeY: sk.y,
        ankleX: hopA.x * aspect, ankleY: hopA.y,
        hipDiffY: lm[SIDE_IDX.left.hip].y - lm[SIDE_IDX.right.hip].y,
        trunkOffsetX: (shoulderMidX(lm) - hipMidX(lm)) * aspect,
      });
    }

    if (hops.done && stage !== 'done') endLeg(t);
  }

  function endLeg(t: number): void {
    const leg = legs[legIdx];
    leg.completed = true;
    // The whole lane cheers a leg with every landing clean.
    if (leg.clean === GAME.ATTEMPTS_PER_LEG) {
      hud.bigCheerKey++;
      sfxCheer();
    }
    if (legIdx === 0) {
      stage = 'switch';
      switchUntil = t + GAME.SWITCH_MS;
      slips.reset();
      control.cancel();
      controlOpen = false;
      cue = null;
      sfxSwitch();
    } else {
      finish();
    }
  }

  function updateHud(held: boolean, reason: StapuHeldReason): void {
    const carded = stage === 'switch' || stage === 'rest';
    hud.stage = carded ? 'switch' : 'playing';
    hud.resting = stage === 'rest';
    hud.holding = stage === 'playing' && hops.phase === 'hold';
    hud.restSecs = stage === 'rest' ? Math.max(0, Math.ceil((restUntil - playNow) / 1000)) : 0;
    hud.leg = (legIdx + 1) as 1 | 2;
    hud.standing = standing();
    hud.footLabel = free() === 'left' ? 'Left foot' : 'Right foot';
    hud.cleanTaps = cleanLandings();
    hud.cleanLandings = cleanLandings();
    hud.slips = liveSlips();
    hud.held = held;
    hud.heldReason = reason;
    hud.cue = cue;
    hud.switchSecs = stage === 'switch' ? Math.max(0, Math.ceil((switchUntil - playNow) / 1000)) : 0;
    hud.switchGemsLit = legs[0].clean;
    hud.switchGemsTotal = GAME.ATTEMPTS_PER_LEG;
    hud.outcomesLeg1 = legs[0].outcomes;
    hud.outcomesLeg2 = legs[1].outcomes;
    if (!lastSent || !stapuHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function settleSec(ms: number[]): number | null {
    const m = median(ms);
    return m === null ? null : round1(m / 1000);
  }

  function buildRaw(): RawGameData {
    const r = legs[0];
    const l = legs[1];
    const clean = r.clean + l.clean;
    const slipsTotal = r.slips + l.slips;
    const legsCompleted = ((r.completed ? 1 : 0) + (l.completed ? 1 : 0)) as 0 | 1 | 2;
    const raw: RawGameData = {
      gameId: 'stapu-champion-l3',
      level: 3,
      elapsedSec: Math.min(GAME.ROUND_CAP_MS / 1000, round1(Math.max(0, playNow - startPlay) / 1000)),
      attempts: r.attempts + l.attempts,
      missed: r.missed + l.missed,
      landings: r.landings + l.landings,
      cleanLandings: clean,
      standRightClean: r.clean,
      standLeftClean: l.clean,
      unsettledLandings: r.unsettled + l.unsettled,
      slips: slipsTotal,
      standRightSlips: r.slips,
      standLeftSlips: l.slips,
      slipFootDown: typeTotals.footDown,
      slipHop: typeTotals.hop,
      slipHandsOff: typeTotals.handsOff,
      supportTouches,
      legsCompleted,
      restBreaks,
      cleanRun: legsCompleted === 2 && slipsTotal === 0 && supportTouches === 0 ? 1 : 0,
      heldMs: Math.round(heldMs),
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
      baseScore: stapuL3BaseScore(clean),
      bonusScore: 0,
      slipLog: slipLog.map(e => ({ ...e })),
    };
    const rs = settleSec(r.settles);
    const ls = settleSec(l.settles);
    if (rs !== null) raw.standRightSettleSec = rs;
    if (ls !== null) raw.standLeftSettleSec = ls;
    const rc = controlMedians(r.control);
    const lc = controlMedians(l.control);
    if (rc) {
      raw.standRightKneeWobblePct = rc.kneeWobblePct;
      raw.standRightHipDropPct = rc.hipDropPct;
      raw.standRightTrunkLeanPct = rc.trunkLeanPct;
    }
    if (lc) {
      raw.standLeftKneeWobblePct = lc.kneeWobblePct;
      raw.standLeftHipDropPct = lc.hipDropPct;
      raw.standLeftTrunkLeanPct = lc.trunkLeanPct;
    }
    return raw;
  }

  function finish(): void {
    if (!running) return;
    // An attempt still open at the cap was never filed: it is not counted.
    if (stage === 'playing' && hops.inAttempt) {
      dropOpenAttemptLog();
      attemptSlipLive = false;
    }
    stage = 'done';
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cue = null;
    updateHud(false, 'none');
    playCompleteChime();
    speak(LINE_DONE, 'high');
    callbacks.onComplete(buildRaw());
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;

    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const c = cal as CalibrationData;
    const real = clock.nowMs();
    const dt = Math.min(GAME.MAX_DT_MS, Math.max(0, real - lastClock));
    lastClock = real;
    const aspect = w / h;
    curAspect = aspect;
    const hopIdx = SIDE_IDX[standing()].ankle;

    // Is tracking sure enough to play? The free ankle is not required.
    let unsure = hopTrackingUnsure(raw, standing());
    if (!unsure && raw) {
      const la = raw[SIDE_IDX.left.ankle];
      const ra = raw[SIDE_IDX.right.ankle];
      const bothSeen = vis(la) >= FREE_UNSEEN_VIS && vis(ra) >= FREE_UNSEEN_VIS;
      if (bothSeen && prevLA && prevRA && ankleSwapSuspect(prevLA, prevRA, la, ra, aspect, c.LL)) {
        unsure = true;
      } else if (bothSeen) {
        prevLAbuf.x = la.x; prevLAbuf.y = la.y;
        prevRAbuf.x = ra.x; prevRAbuf.y = ra.y;
        prevLA = prevLAbuf;
        prevRA = prevRAbuf;
      }
    }

    let held = false;
    let reason: StapuHeldReason = 'none';
    let lm: readonly Lm[] | null = null;
    if (unsure) {
      smoother.reset();
      held = true;
      reason = 'tracking';
      unsureSince ??= real;
      if (!poseLost && real - unsureSince >= GAME.POSE_LOST_MS) {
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
      if (lm[hopIdx].y - lm[IDX.NOSE].y < MIN_BODY_SPAN) {
        held = true;
        reason = 'tooFar';
      } else if (stage === 'playing' && hops.phase === 'place' && !hopCourtFits(toLL(lm[hopIdx].x), own(), aspect, c.LL, vf)) {
        // Court room is measured from the court: only when it is placed or re-centred.
        held = true;
        reason = 'courtRoom';
      }
    }
    if (held) heldMs += dt;
    playNow = real - heldMs;

    if (stage === 'switch' && playNow >= switchUntil) {
      legIdx = 1;
      startLeg(playNow);
    }
    if (stage === 'rest' && playNow >= restUntil) {
      stage = 'playing';
      hops.rearm();
      slips.reset();
    }
    if (stage === 'playing' && !held && lm) processPlay(lm, playNow, aspect);
    if (!running) return;
    if (cue !== null && playNow >= cueUntil) cue = null;
    if (playNow - startPlay >= GAME.ROUND_CAP_MS) {
      finish();
      return;
    }

    // Draw.
    const LLpx = c.LL * h;
    const placed = hops.centre !== null && (stage === 'playing' || stage === 'rest');
    courtView.dir = own();
    courtView.anchorX = (anchorAt(playNow) * c.LL * h) * courtView.dir;
    courtView.floorY = c.ankleFloorY * h;
    courtView.LLpx = LLpx;
    courtView.lit = stage === 'playing' && hops.lit ? hops.box : null;
    const hold = stage === 'playing' ? hops.holdProgress(playNow) : null;
    courtView.hold = hold;
    courtView.holdBox = hold !== null ? hops.box : null;
    courtView.steady = hold !== null && hops.settleMs !== null;
    courtView.flight = stage === 'playing' && hops.phase === 'flight' ? hops.box : null;
    courtView.stars = legs[legIdx].stars;
    drawStapuHopFloor(ctx, w, h, playNow, fx, hf, {
      court: placed ? courtView : null,
      body: lm,
      freeFoot: free(),
      hopFoot: lm ? { x: lm[hopIdx].x * w, y: c.ankleFloorY * h } : null,
      debugPose: options.debugPose === true,
      held,
    });

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      control = new ControlTracker({ LL: calData.LL, HW: calData.HW, TR: calData.TR, hipDiffBase: calData.hipDiffBase });
      controlOpen = false;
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
      legs = [emptyLeg(), emptyLeg()];
      for (const k of Object.keys(typeTotals) as HopSlip[]) typeTotals[k] = 0;
      supportTouches = 0;
      restBreaks = 0;
      slipLog = [];
      cue = null;
      lastSent = null;
      Object.assign(hud, initialHud());
      legIdx = 0;
      registerPausableActivity(engine);
      startLeg(playNow);
      updateHud(false, 'none');
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return buildRaw();
    },

    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },

    court() {
      return { phase: hops.phase, box: hops.box, lit: stage === 'playing' && hops.lit, centre: hops.centre };
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
    },

    resume() {
      if (!running) return;
      clock.resume();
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
