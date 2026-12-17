// activity.ts — Stapu Champion · Level 1 (Lane Practice) round engine.
//
// Stand on one leg, hands on hips; the other foot taps two chalk boxes half a
// leg length away. Leg one stands on the RIGHT leg (left foot taps), five
// rounds of side box then cross box; a 6-second switch card; leg two mirrors.
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause or a hold freezes. Silent cap: 180 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, LandmarkSmoother, MIN_BODY_SPAN, SIDE_IDX, ankleSwapSuspect, bodySpan, courtRoom, dist,
  footAtFloor, heightAboveLL, hipMidX, otherSide, ownSideOf, shoulderMidX, signedGap, trackingUnsureOneLeg, vis,
  TAP_FLOOR_TOL, WRIST_MIN_VIS,
  type LegSide, type Lm, type VisibleFrame,
} from '@/lib/stapu/stapu-geometry';
import { HOP_LIFT_LL, SLIP_RAW_KEY, StapuSlipDetector, type SlipType } from '@/lib/stapu/stapu-slips';
import { ControlTracker, controlMedians, type ControlPeaks } from '@/lib/stapu/stapu-control';
import {
  L1_BOX_DISTANCE, L1_BOX_HALF_LL, L1_SEQUENCE, StapuTapMachine, fixedDistancePolicy, type BoxId, type TapEvent,
} from '@/lib/stapu/stapu-taps';
import { initialStapuHud, stapuHudEqual, type StapuCue, type StapuHeldReason } from '@/lib/stapu/stapu-hud';
import {
  boxCenterY, courtX, createStapuFx, drawStapuFloor, fxFlashBox, fxPuff, fxResetLeg, fxSlip, fxStoneHome,
  fxStoneReset, fxStoneToBox, fxTrailClear, fxTrailPush, type CourtView,
} from './ui';
import {
  cancelAllSpeech, playCompleteChime, sfxCheer, sfxClean, sfxScuff, sfxSlide, sfxSwitch, sfxTok, speak,
} from './audio';
import { stapuL1BaseScore } from './scoring';
import type { CalibrationData, FrameCallback, HUDState, RawGameData, SlipLogEntry } from './types';

export const GAME = {
  ATTEMPTS_PER_LEG: 10,
  TOTAL_TAPS: 20,
  SWITCH_MS: 6000,
  ROUND_CAP_MS: 180000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 3000,
  CUE_MS: 2500,
  REPLANT_EASE_MS: 300,
  STANDING: ['right', 'left'] as const,
};

/** Level 1 box depth on the floor, LL (the width comes from L1_BOX_HALF_LL). */
export const L1_BOX_DEPTH_LL = 0.22;
/** Chalk weight for Level 1's court, so it reads from three metres. */
export const L1_COURT_BOLD = 1.6;

export const LINE_LEG_ONE = 'A small court to warm up. Stand on your right leg. Tap with your left foot.';
export const LINE_LEG_TWO = 'Swap legs. Stand on your left leg. Tap with your right foot.';
export const LINE_DONE = 'Well done. Your results are ready.';

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface ActivityOptions {
  /** Real-clock override for tests. */
  now?: NowFn;
  /** Draw the full pose skeleton (development only). */
  debugPose?: boolean;
  /** Print the live tap readings on the canvas (development only). */
  debugTap?: boolean;
}

interface LegTally {
  clean: number;
  slips: number;
  attempts: number;
  missed: number;
  sideReach: number | null;
  crossReach: number | null;
  control: ControlPeaks[];
  completed: boolean;
  /** One code per filed attempt: c clean, s slipped, m missed. */
  outcomes: string;
}

function emptyLeg(): LegTally {
  return { clean: 0, slips: 0, attempts: 0, missed: 0, sideReach: null, crossReach: null, control: [], completed: false, outcomes: '' };
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const round1 = (v: number) => Math.round(v * 10) / 10;

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const slips = new StapuSlipDetector();
  const taps = new StapuTapMachine(fixedDistancePolicy(L1_BOX_DISTANCE), { boxHalf: L1_BOX_HALF_LL });
  const fx = createStapuFx();
  let control = new ControlTracker({ LL: 1, HW: 1, TR: 1, hipDiffBase: 0 });

  let running = false;
  let cal: CalibrationData | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'playing' | 'switch' | 'done' = 'playing';
  let legIdx: 0 | 1 = 0;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let unsureSince: number | null = null;
  let poseLost = false;
  let switchUntil = 0;
  let needPlant = true;
  let plantX = 0;
  let anchorFrom = 0;
  let anchorTo = 0;
  let anchorT0 = -1e9;
  let prevLA: Lm | null = null;
  let prevRA: Lm | null = null;
  const prevLAbuf: Lm = { x: 0, y: 0 };
  const prevRAbuf: Lm = { x: 0, y: 0 };

  let legs: [LegTally, LegTally] = [emptyLeg(), emptyLeg()];
  const typeTotals: Record<SlipType, number> = { footDown: 0, hop: 0, standMoved: 0, handsOff: 0 };
  let supportTouches = 0;
  let slipLog: SlipLogEntry[] = [];
  let attemptSlipLive = false;
  let lastSideClean = false;

  let cue: StapuCue = null;
  let cueUntil = 0;
  const hud: HUDState = initialStapuHud(GAME.TOTAL_TAPS);
  let lastSent: HUDState | null = null;

  const courtView: CourtView = {
    anchorX: 0, floorY: 0, LLpx: 0, dir: 1, sideDist: L1_BOX_DISTANCE, crossDist: L1_BOX_DISTANCE, lit: null,
    // The drawn box is the tested box: width = 2 x L1_BOX_HALF_LL.
    boxW: L1_BOX_HALF_LL * 2, boxDepth: L1_BOX_DEPTH_LL, bold: L1_COURT_BOLD,
  };
  /** The last frame's tap readings, for the development overlay. */
  const dbg = { g: 0, atFloor: false, toeH: 0, ankleH: 0, toeVis: 0, held: 'none' as StapuHeldReason };

  const standing = (): LegSide => GAME.STANDING[legIdx];
  const free = (): LegSide => otherSide(standing());

  function anchorAt(t: number): number {
    return anchorFrom + (anchorTo - anchorFrom) * ease((t - anchorT0) / GAME.REPLANT_EASE_MS);
  }

  function plant(x: number, t: number, smoothly: boolean): void {
    plantX = x;
    if (smoothly) {
      anchorFrom = anchorAt(t);
      anchorTo = x;
      anchorT0 = t;
    } else {
      anchorFrom = anchorTo = x;
      anchorT0 = -1e9;
    }
  }

  function setCue(c: Exclude<StapuCue, null>, t: number): void {
    cue = c;
    cueUntil = t + GAME.CUE_MS;
    hud.cueId++;
  }

  function startLeg(t: number): void {
    stage = 'playing';
    needPlant = true;
    slips.reset();
    control.cancel();
    attemptSlipLive = false;
    lastSideClean = false;
    fxResetLeg(fx);
    taps.startLeg(standing(), L1_SEQUENCE, t);
    speak(legIdx === 0 ? LINE_LEG_ONE : LINE_LEG_TWO, 'normal');
  }

  function liveSlips(): number {
    return legs[0].slips + legs[1].slips + (attemptSlipLive ? 1 : 0);
  }

  function dropOpenAttemptLog(): void {
    const leg = standing();
    const attempt = taps.attemptIndex + 1;
    slipLog = slipLog.filter(e => !(e.leg === leg && e.attempt === attempt));
  }

  function onSlipEvent(kind: 'slip' | 'support' | 'retractHandsOff' | 'replant', slip: SlipType | null, t: number, standA: Lm): void {
    if (kind === 'replant') {
      plant(standA.x, t, true);
      return;
    }
    if (kind === 'support') {
      supportTouches++;
      return;
    }
    const leg = standing();
    const attempt = taps.attemptIndex + 1;
    if (kind === 'retractHandsOff') {
      slipLog = slipLog.filter(e => !(e.leg === leg && e.attempt === attempt && e.type === 'handsOff'));
      if (!slips.slipped) attemptSlipLive = false;
      return;
    }
    if (!slip) return;
    slipLog.push({ t: round1((t - startPlay) / 1000), type: slip, leg, attempt });
    if (!attemptSlipLive) {
      attemptSlipLive = true;
      fxSlip(fx, t);
      fxStoneHome(fx, t);
      sfxScuff();
      hud.slipKey++;
    }
    if (slip === 'footDown') setCue('lightTap', t);
    else if (slip === 'handsOff') setCue('hands', t);
    else setCue('steady', t);
  }

  function onTapEvent(e: TapEvent, t: number): void {
    const leg = legs[legIdx];
    switch (e.kind) {
      case 'lit':
        if (fx.stoneBox) fxStoneReset(fx);
        break;
      case 'reach':
        slips.beginAttempt();
        control.begin();
        attemptSlipLive = false;
        fxTrailClear(fx);
        break;
      case 'touch':
        sfxTok();
        sfxSlide();
        fxStoneToBox(fx, e.box, taps.distance, t);
        break;
      case 'cue':
        setCue(e.cue, t);
        break;
      case 'outcome': {
        leg.attempts++;
        const peaks = control.end();
        if (peaks) leg.control.push(peaks);
        if (e.outcome === 'slipped') {
          leg.slips++;
          for (const k of Object.keys(typeTotals) as SlipType[]) if (slips.flags[k]) typeTotals[k]++;
        }
        attemptSlipLive = false;
        leg.outcomes += e.outcome === 'clean' ? 'c' : e.outcome === 'slipped' ? 's' : 'm';
        if (e.outcome === 'missed') leg.missed++;
        if (e.outcome === 'clean') {
          leg.clean++;
          if (e.peakG !== null) {
            const pct = Math.round(e.peakG * 100);
            if (e.box === 'side') leg.sideReach = Math.max(leg.sideReach ?? 0, pct);
            else leg.crossReach = Math.max(leg.crossReach ?? 0, pct);
          }
          sfxClean();
          setCue('nice', t);
          fxFlashBox(fx, e.box, t);
          fxPuff(fx, courtX(courtView, e.box === 'side' ? taps.distance : -taps.distance), boxCenterY(courtView, e.box), courtView.LLpx, t);
          if (e.box === 'cross' && lastSideClean) {
            hud.cheerKey++;
            sfxCheer();
          }
        } else {
          fxStoneHome(fx, t);
        }
        if (e.box === 'side') lastSideClean = e.outcome === 'clean';
        // The slip flags belong to the attempt just filed.
        slips.beginAttempt();
        break;
      }
    }
  }

  function processPlay(lm: readonly Lm[], t: number, aspect: number, h: number): void {
    const c = cal as CalibrationData;
    const st = SIDE_IDX[standing()];
    const fr = SIDE_IDX[free()];
    const standA = lm[st.ankle];
    const freeA = lm[fr.ankle];
    if (needPlant) {
      plant(standA.x, t, false);
      needPlant = false;
    }
    const own = ownSideOf(free(), c.leftDir);
    const anchor = anchorAt(t);
    const g = signedGap(freeA.x, anchor, own, aspect, c.LL);
    const floor = { ankleFloorY: c.ankleFloorY, toeFloorY: c.toeFloorY };
    // A light toe tap counts as a touch (and the resting foot as home) with the
    // toe-tap tolerance; whether the foot has TAKEN WEIGHT (a slip) is judged
    // with the strict one, so a foot hovering low near the box is not a slip.
    const freeAtFloor = footAtFloor(lm[fr.toe], freeA, floor, c.LL, TAP_FLOOR_TOL);
    const freeDown = footAtFloor(lm[fr.toe], freeA, floor, c.LL);
    dbg.g = g;
    dbg.atFloor = freeAtFloor;
    dbg.toeVis = vis(lm[fr.toe]);
    dbg.toeH = c.toeFloorY === null ? NaN : heightAboveLL(c.toeFloorY, lm[fr.toe].y, c.LL);
    dbg.ankleH = heightAboveLL(c.ankleFloorY, freeA.y, c.LL);
    const standLiftLL = heightAboveLL(c.ankleFloorY, standA.y, c.LL);
    const box: BoxId | null = taps.box;
    const freeHome = StapuTapMachine.isHome(g, freeAtFloor);
    const freeInBox = box !== null && (taps.lit || taps.inAttempt) && StapuTapMachine.inTouchZone(box, taps.distance, g, freeDown, L1_BOX_HALF_LL);

    const slipEvents = slips.step({
      t,
      inAttempt: taps.inAttempt,
      freeAtFloor: freeDown,
      freeHome,
      freeInBox,
      freeXLL: (freeA.x * aspect) / c.LL,
      freeYLL: freeA.y / c.LL,
      g,
      hipTowardFreeLL: ((hipMidX(lm) - standA.x) * aspect * own) / c.LL,
      standLiftLL,
      standShiftLL: (Math.abs(standA.x - plantX) * aspect) / c.LL,
      // A wrist the camera cannot see is not judged (hands on hips often hide them).
      wristExcessL: vis(lm[SIDE_IDX.left.wrist]) < WRIST_MIN_VIS ? 0
        : dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], aspect) / c.SW - c.wristBaseL,
      wristExcessR: vis(lm[SIDE_IDX.right.wrist]) < WRIST_MIN_VIS ? 0
        : dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], aspect) / c.SW - c.wristBaseR,
      msSinceTouch: taps.msSinceTouch(t),
    });
    for (const e of slipEvents) onSlipEvent(e.kind, e.kind === 'slip' ? e.slip : null, t, standA);

    const tapEvents = taps.step({ t, g, freeAtFloor, standLifted: standLiftLL > HOP_LIFT_LL, attemptSlipped: slips.slipped });
    for (const e of tapEvents) onTapEvent(e, t);

    if (taps.inAttempt && !freeHome) {
      const sh = lm[st.hip];
      const sk = lm[st.knee];
      control.sample({
        hipX: sh.x * aspect, hipY: sh.y,
        kneeX: sk.x * aspect, kneeY: sk.y,
        ankleX: standA.x * aspect, ankleY: standA.y,
        hipDiffY: lm[SIDE_IDX.left.hip].y - lm[SIDE_IDX.right.hip].y,
        trunkOffsetX: (shoulderMidX(lm) - hipMidX(lm)) * aspect,
      });
      fxTrailPush(fx, freeA.x * (aspect * h), freeA.y * h);
    }

    if (taps.done) endLeg(t);
  }

  function endLeg(t: number): void {
    legs[legIdx].completed = true;
    if (legIdx === 0) {
      stage = 'switch';
      switchUntil = t + GAME.SWITCH_MS;
      slips.reset();
      control.cancel();
      cue = null;
      sfxSwitch();
    } else {
      finish();
    }
  }

  function updateHud(held: boolean, reason: StapuHeldReason): void {
    hud.stage = stage === 'switch' ? 'switch' : 'playing';
    hud.leg = (legIdx + 1) as 1 | 2;
    hud.standing = standing();
    hud.footLabel = free() === 'left' ? 'Left foot' : 'Right foot';
    hud.cleanTaps = legs[0].clean + legs[1].clean;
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

  function buildRaw(): RawGameData {
    const r = legs[0];
    const l = legs[1];
    const cleanTaps = r.clean + l.clean;
    const slipsTotal = r.slips + l.slips;
    const legsCompleted = ((r.completed ? 1 : 0) + (l.completed ? 1 : 0)) as 0 | 1 | 2;
    const raw: RawGameData = {
      gameId: 'stapu-champion-l1',
      level: 1,
      elapsedSec: Math.min(180, round1(Math.max(0, playNow - startPlay) / 1000)),
      attempts: r.attempts + l.attempts,
      missed: r.missed + l.missed,
      cleanTaps,
      standRightClean: r.clean,
      standLeftClean: l.clean,
      slips: slipsTotal,
      standRightSlips: r.slips,
      standLeftSlips: l.slips,
      slipFootDown: typeTotals.footDown,
      slipHop: typeTotals.hop,
      slipStandMoved: typeTotals.standMoved,
      slipHandsOff: typeTotals.handsOff,
      supportTouches,
      legsCompleted,
      cleanRun: legsCompleted === 2 && slipsTotal === 0 && supportTouches === 0 ? 1 : 0,
      heldMs: Math.round(heldMs),
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
      baseScore: stapuL1BaseScore(cleanTaps),
      bonusScore: 0,
      slipLog: slipLog.map(e => ({ ...e })),
    };
    if (r.sideReach !== null) raw.standRightSideReachPct = r.sideReach;
    if (l.sideReach !== null) raw.standLeftSideReachPct = l.sideReach;
    if (r.crossReach !== null) raw.standRightCrossReachPct = r.crossReach;
    if (l.crossReach !== null) raw.standLeftCrossReachPct = l.crossReach;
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
    if (stage === 'playing' && taps.inAttempt) {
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

    // Is tracking sure enough to play?
    // Only the trunk and the standing leg can hold the round; the moving leg may
    // blur mid-reach and the wrists hide on the hips.
    let unsure = trackingUnsureOneLeg(raw, standing());
    if (!unsure && raw) {
      const la = raw[SIDE_IDX.left.ankle];
      const ra = raw[SIDE_IDX.right.ankle];
      if (prevLA && prevRA && ankleSwapSuspect(prevLA, prevRA, la, ra, aspect, c.LL)) {
        unsure = true;
      } else {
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
      if (bodySpan(lm) < MIN_BODY_SPAN) {
        held = true;
        reason = 'tooFar';
      } else if (!courtRoom(lm, aspect, c.LL, vf).ok) {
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
    if (stage === 'playing' && !held && lm) processPlay(lm, playNow, aspect, h);
    if (!running) return;
    if (cue !== null && playNow >= cueUntil) cue = null;
    if (playNow - startPlay >= GAME.ROUND_CAP_MS) {
      finish();
      return;
    }

    // Draw.
    const LLpx = c.LL * h;
    courtView.anchorX = anchorAt(playNow) * w;
    courtView.floorY = c.ankleFloorY * h;
    courtView.LLpx = LLpx;
    courtView.dir = ownSideOf(free(), c.leftDir);
    courtView.lit = stage === 'playing' && taps.lit ? taps.box : null;
    courtView.sideDist = courtView.crossDist = taps.distance || L1_BOX_DISTANCE;
    drawStapuFloor(ctx, w, h, playNow, fx, {
      court: stage === 'playing' && !needPlant ? courtView : null,
      body: lm,
      freeFoot: free(),
      debugPose: options.debugPose === true,
      held,
    });
    dbg.held = reason;
    if (options.debugTap) drawTapDebug(ctx, w, taps.phase, taps.lit ? taps.box : null, dbg);

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      control = new ControlTracker({ LL: calData.LL, HW: calData.HW, TR: calData.TR, hipDiffBase: calData.hipDiffBase });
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
      for (const k of Object.keys(typeTotals) as SlipType[]) typeTotals[k] = 0;
      supportTouches = 0;
      slipLog = [];
      cue = null;
      lastSent = null;
      Object.assign(hud, initialStapuHud(GAME.TOTAL_TAPS));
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

/** Development overlay: the live readings behind a tap, counter-mirrored. */
function drawTapDebug(
  ctx: CanvasRenderingContext2D, w: number, phase: string, lit: BoxId | null,
  d: { g: number; atFloor: boolean; toeH: number; ankleH: number; toeVis: number; held: StapuHeldReason },
): void {
  const lines = [
    `phase ${phase}  lit ${lit ?? '-'}  held ${d.held}`,
    `g ${d.g.toFixed(2)}  (home 0..0.35, box from ${(L1_BOX_DISTANCE - L1_BOX_HALF_LL).toFixed(2)})`,
    `foot down ${d.atFloor ? 'YES' : 'no'}  toe ${Number.isNaN(d.toeH) ? '-' : d.toeH.toFixed(2)} (<=${TAP_FLOOR_TOL.toe})  ankle ${d.ankleH.toFixed(2)} (<=${TAP_FLOOR_TOL.ankle})  toeVis ${d.toeVis.toFixed(2)}`,
  ];
  ctx.save();
  ctx.translate(w / 2, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(-300, 150, 600, 22 * lines.length + 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 0, 158 + i * 22));
  ctx.restore();
}

/** Raw-data key for a slip type (re-exported for the report and tests). */
export { SLIP_RAW_KEY };
