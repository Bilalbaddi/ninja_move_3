// hampi-calibration.ts — the one camera check every Boulders of Hampi level
// uses. The same flow as Stapu Champion's: standing on both feet, hands on
// hips, whole body in view, the camera measures the leg length (so the gap
// between the boulders is set fairly for the player's height) and checks
// there is room either side for both rocks.
//
// All checks must pass together for 1000 ms (a HoldTracker with a 250 ms
// grace, so one noisy frame does not reset the hold). On lock: a bell,
// onLocked(cal) (so the river bank paints itself round the player during the
// count), a 3-2-1 on the canvas, then onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  BOULDER_HALF_LL, FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, TOE_MIN_VIS, bodySizes, bodySpan, dist, hipMidX, hipMidY,
  insideFrame, leftDirOf, median, shoulderMidX, vis,
  type Lm, type VisibleFrame,
} from './hampi-geometry';
import { drawHampiBodyGlow, drawHampiCountdown } from './hampi-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './hampi-audio';
import type { HampiCalibration, HampiFrameCallback } from './hampi-types';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at the check. */
export const CALIB_VIS = 0.5;
/** Shoulder mid-point within this share of TR sideways of the hip mid-point. */
export const TALL_TRUNK_TR = 0.18;
/** Feet apart sideways between these, LL. */
export const FEET_MIN_LL = 0.03;
export const FEET_MAX_LL = 0.4;
/** Feet level within this, LL. */
export const FEET_LEVEL_LL = 0.06;
/** Each wrist within this of its own hip, SW. */
export const HANDS_ON_HIPS_SW = 0.55;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;
/**
 * Room either side of the hip mid-point, LL: half the level's gap between the
 * rocks, plus a rock's half-width, plus this to spare.
 */
export const ROOM_SPARE_LL = 0.06;

/** The room a level needs either side of the hips, LL, for its gap between the rocks. */
export function roomHalfFor(gapLL: number): number {
  return gapLL / 2 + BOULDER_HALF_LL + ROOM_SPARE_LL;
}
const ROOM_X_MARGIN = 0.03;
const ROOM_Y_MARGIN = 0.02;

export const COUNTDOWN_LINE = 'Step onto the glowing boulder.';
/** Level 1's gap between the rocks (the River Bank: a wide sideways step), LL. */
export const LEVEL1_GAP_LL = 0.55;

export const MSG_NO_BODY = 'Step in front of the camera. Stand three metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_STEP_BACK = 'Step back a little.';
export const MSG_MIDDLE = 'Step to the middle.';
export const MSG_TALL = 'Stand tall, feet under your hips.';
export const MSG_HANDS = 'Put your hands on your hips.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room for the boulders', 'Standing tall', 'Hands on hips'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface HampiCalibrationCallbacks {
  onComplete: (cal: HampiCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: (cal: HampiCalibration) => void;
  startDetectionLoop: (cb: HampiFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface HampiCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface HampiCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. */
  countdownLine?: string;
  /** The level's centre-to-centre gap between the rocks, LL (sets the room checked for). Default Level 1's. */
  gapLL?: number;
}

/** Room for both rocks either side of the hips, and the feet inside the frame. */
export function boulderRoom(lm: readonly Lm[], aspect: number, LL: number, vf: VisibleFrame, roomHalfLL: number): { ok: boolean; narrow: boolean } {
  const half = (roomHalfLL * LL) / aspect;
  const narrow = vf.x1 - vf.x0 - 2 * ROOM_X_MARGIN < 2 * half;
  const hx = hipMidX(lm);
  const fitsX = hx - half >= vf.x0 + ROOM_X_MARGIN && hx + half <= vf.x1 - ROOM_X_MARGIN;
  const ankleIn = (l: Lm) => l.y >= vf.y0 + ROOM_Y_MARGIN && l.y <= vf.y1 - ROOM_Y_MARGIN;
  const fitsY = ankleIn(lm[IDX.L_ANKLE]) && ankleIn(lm[IDX.R_ANKLE]);
  return { ok: fitsX && fitsY && !narrow, narrow };
}

/** The result of the five checks on one (smoothed) frame. */
export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the five checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, roomHalfLL = roomHalfFor(LEVEL1_GAP_LL)): GateResult {
  const checks = [false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: MSG_NO_BODY };

  const upper = [IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP];
  const lower = [IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE];
  const upperOk = upper.every(i => vis(lm[i]) >= CALIB_VIS);
  const lowerOk = lower.every(i => vis(lm[i]) >= CALIB_VIS);
  const inFrame = insideFrame(lm[IDX.NOSE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.L_ANKLE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.R_ANKLE], vf, FRAME_MARGIN);
  checks[0] = upperOk && lowerOk && inFrame;

  const sizes = bodySizes(lm, aspect);
  checks[1] = bodySpan(lm) >= MIN_BODY_SPAN;
  const room = boulderRoom(lm, aspect, sizes.LL, vf, roomHalfLL);
  checks[2] = room.ok;

  const trunkOff = Math.abs(shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const feetDx = Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect / sizes.LL;
  const feetDy = Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / sizes.LL;
  checks[3] = trunkOff <= TALL_TRUNK_TR * sizes.TR && feetDx >= FEET_MIN_LL && feetDx <= FEET_MAX_LL && feetDy <= FEET_LEVEL_LL;

  checks[4] = dist(lm[IDX.L_WRIST], lm[IDX.L_HIP], aspect) <= HANDS_ON_HIPS_SW * sizes.SW
    && dist(lm[IDX.R_WRIST], lm[IDX.R_HIP], aspect) <= HANDS_ON_HIPS_SW * sizes.SW;

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : MSG_NO_BODY;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = room.narrow ? MSG_STEP_BACK : MSG_MIDDLE;
  else if (!checks[3]) message = MSG_TALL;
  else if (!checks[4]) message = MSG_HANDS;
  return { checks, message };
}

export function createHampiCalibrationEngine(
  callbacks: HampiCalibrationCallbacks,
  options: HampiCalibrationOptions = {},
): HampiCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const roomHalf = roomHalfFor(options.gapLL ?? LEVEL1_GAP_LL);
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'countdown' = 'idle';
  let startMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: HampiCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  // Hold-window samples, for the medians.
  const S = {
    LL: [] as number[], SW: [] as number[], HW: [] as number[], TR: [] as number[],
    ankleY: [] as number[], toeY: [] as number[], wristL: [] as number[], wristR: [] as number[],
    leftDir: [] as number[], hipX: [] as number[], hipY: [] as number[], shoulderY: [] as number[],
    noseY: [] as number[], kneeY: [] as number[], ankleX: [] as number[],
  };
  let toeSeen = 0;

  function clearSamples(): void {
    for (const k of Object.keys(S) as (keyof typeof S)[]) S[k] = [];
    toeSeen = 0;
  }

  function addSample(lm: readonly Lm[], aspect: number): void {
    const s = bodySizes(lm, aspect);
    S.LL.push(s.LL); S.SW.push(s.SW); S.HW.push(s.HW); S.TR.push(s.TR);
    S.ankleY.push((lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2);
    if (vis(lm[IDX.L_TOE]) >= TOE_MIN_VIS && vis(lm[IDX.R_TOE]) >= TOE_MIN_VIS) {
      S.toeY.push((lm[IDX.L_TOE].y + lm[IDX.R_TOE].y) / 2);
      toeSeen++;
    }
    S.wristL.push(dist(lm[IDX.L_WRIST], lm[IDX.L_HIP], aspect) / s.SW);
    S.wristR.push(dist(lm[IDX.R_WRIST], lm[IDX.R_HIP], aspect) / s.SW);
    S.leftDir.push(leftDirOf(lm));
    S.hipX.push(hipMidX(lm));
    S.hipY.push(hipMidY(lm));
    S.shoulderY.push((lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2);
    S.noseY.push(lm[IDX.NOSE].y);
    S.kneeY.push((lm[IDX.L_KNEE].y + lm[IDX.R_KNEE].y) / 2);
    S.ankleX.push((lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2);
  }

  function emitChecklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(CHECK_LABELS.map((label, i) => ({ label, pass: checks[i] })));
  }

  function emitMessage(msg: string, now: number): void {
    voice.say(msg === MSG_HOLD ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function lock(now: number): void {
    const n = S.LL.length;
    const m = (a: number[]) => median(a) as number;
    cal = {
      LL: m(S.LL),
      SW: m(S.SW),
      HW: m(S.HW),
      TR: m(S.TR),
      ankleFloorY: m(S.ankleY),
      toeFloorY: toeSeen >= n / 2 ? m(S.toeY) : null,
      leftDir: m(S.leftDir) >= 0 ? 1 : -1,
      wristBaseL: m(S.wristL),
      wristBaseR: m(S.wristR),
      hipX: m(S.hipX),
      hipY: m(S.hipY),
      shoulderY: m(S.shoulderY),
      noseY: m(S.noseY),
      kneeY: m(S.kneeY),
      ankleMidX: m(S.ankleX),
      timestamp: Date.now(),
    };
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.onLocked(cal);
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: HampiFrameCallback = (raw, ctx, w, h) => {
    if (stage === 'idle') return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();

    if (stage === 'countdown') {
      const secLeft = COUNTDOWN_SECS - Math.floor((now - countdownStart) / 1000);
      const cx = ((vf.x0 + vf.x1) / 2) * w;
      const cy = (vf.y0 + (vf.y1 - vf.y0) * 0.36) * h;
      if (secLeft > 0) {
        drawHampiCountdown(ctx, w, h, secLeft, countdownLine, cx, cy, now);
        if (secLeft < lastTick) {
          lastTick = secLeft;
          playCountdownTick();
        }
        return;
      }
      playCountdownGo();
      stage = 'idle';
      callbacks.stopDetectionLoop();
      if (cal) callbacks.onComplete(cal);
      return;
    }

    if (lm) drawHampiBodyGlow(ctx, lm, w, h);
    const elapsed = now - startMs;
    const timer = Math.ceil(elapsed / 1000) + 's';
    if (timer !== lastTimer) {
      lastTimer = timer;
      callbacks.onTimerUpdate(timer);
    }
    if (elapsed > CALIB_TIMEOUT_MS) {
      stage = 'idle';
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      return;
    }

    const gate = evaluateGate(lm, aspect, vf, roomHalf);
    emitChecklist(gate.checks);
    emitMessage(gate.message, now);
    const pass = gate.checks.every(Boolean);
    const state = hold.update(now, pass);
    if (state.broke || !hold.holding) clearSamples();
    if (pass && lm) addSample(lm, aspect);
    callbacks.onProgressUpdate(state.frac);
    if (state.done && S.LL.length > 0) lock(now);
  };

  return {
    start() {
      stage = 'gate';
      startMs = clock();
      lastMs = 0;
      hold.reset();
      smoother.reset();
      voice.reset();
      clearSamples();
      cal = null;
      lastChecklist = '';
      lastMessage = '';
      lastTimer = '';
      emitChecklist([false, false, false, false, false]);
      callbacks.onMessageUpdate(MSG_NO_BODY);
      lastMessage = MSG_NO_BODY;
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      stage = 'idle';
      callbacks.stopDetectionLoop();
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
  };
}
