// kathak-calibration.ts — the one calibration gate every Kathak level uses.
//
// Standing facing the camera, arms relaxed, whole body in the visible frame
// with room to turn. All checks must pass together for 1000 ms (a HoldTracker
// with a 250 ms grace, so one noisy frame does not reset the hold). On lock:
// a beep, onLocked(), a 3, 2, 1 on the canvas, then onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, ankleMidX, ankleMidY, bodySizes, bodySpan, faceState,
  floorLineY, hipMidY, insideFrame, leftDirOf, median, noseBetweenShoulders, turnRoom, vis,
  type Lm, type VisibleFrame,
} from './kathak-geometry';
import { drawBodyLight, drawKathakCountdown } from './kathak-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './kathak-audio';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 40000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Nose and ankles inside the visible frame with this margin, a share of its height. */
export const FRAME_MARGIN = 0.02;
/** Arms relaxed: both wrists below the hip line raised by this share of TR ... */
export const ARMS_BELOW_TR = 0.25; // hands hang by the thighs, never at the waist or higher
/** ... and each within this share of SW0 sideways of its own hip. */
export const ARMS_NEAR_SW = 0.6;

export const COUNTDOWN_LINE = 'Listen for the tabla.';

export const MSG_NO_BODY = 'Step in front of the camera. Stand three metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_STEP_BACK = 'Step back a little.';
export const MSG_MIDDLE = 'Step to the middle.';
export const MSG_FACE = 'Face the camera.';
export const MSG_ARMS = 'Let your arms hang relaxed.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room to turn', 'Facing the camera', 'Arms relaxed'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type KathakFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the gate hands to the engine. Sizes in frame-height units. */
export interface KathakCalibration {
  LL: number;
  SW0: number;
  HW0: number;
  TR: number;
  /** The ankle floor line, normalised y. */
  ankleFloorY: number;
  /** +1 when the player's left side lies at larger raw x. */
  leftDir: 1 | -1;
  /** The centre of the floor circle: the ankle mid-point, normalised. */
  circleX: number;
  circleY: number;
  timestamp: number;
}

export interface KathakCalibrationCallbacks {
  onComplete: (cal: KathakCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: KathakFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface KathakCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface KathakCalibrationOptions {
  /** The line under the 3, 2, 1. Defaults to "Listen for the tabla." */
  countdownLine?: string;
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
}

/** The result of the five checks on one (smoothed) frame. */
export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the five checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame): GateResult {
  const checks = [false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: MSG_NO_BODY };

  const upper = [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP];
  const lower = [IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE];
  // A face clearly turned away still means a body is there: the facing check names that problem.
  const noseOk = vis(lm[IDX.NOSE]) >= CALIB_VIS || faceState(lm) === 'hidden';
  const upperOk = noseOk && upper.every(i => vis(lm[i]) >= CALIB_VIS);
  const lowerOk = lower.every(i => vis(lm[i]) >= CALIB_VIS);
  const feetIn = insideFrame(lm[IDX.L_ANKLE], vf, FRAME_MARGIN) && insideFrame(lm[IDX.R_ANKLE], vf, FRAME_MARGIN);
  const noseIn = insideFrame(lm[IDX.NOSE], vf, FRAME_MARGIN);
  checks[0] = upperOk && lowerOk && feetIn && noseIn;

  const sizes = bodySizes(lm, aspect);
  checks[1] = bodySpan(lm) >= MIN_BODY_SPAN;
  const room = turnRoom(lm, aspect, sizes.LL, vf);
  checks[2] = room.ok;

  checks[3] = faceState(lm) === 'seen' && noseBetweenShoulders(lm);

  const line = hipMidY(lm) - ARMS_BELOW_TR * sizes.TR;
  const near = ARMS_NEAR_SW * sizes.SW0;
  const lw = lm[IDX.L_WRIST];
  const rw = lm[IDX.R_WRIST];
  checks[4] = lw.y > line && rw.y > line
    && Math.abs(lw.x - lm[IDX.L_HIP].x) * aspect <= near
    && Math.abs(rw.x - lm[IDX.R_HIP].x) * aspect <= near;

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk && noseIn ? MSG_FEET : MSG_NO_BODY;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = room.stepBack ? MSG_STEP_BACK : MSG_MIDDLE;
  else if (!checks[3]) message = MSG_FACE;
  else if (!checks[4]) message = MSG_ARMS;
  return { checks, message };
}

export function createKathakCalibrationEngine(
  callbacks: KathakCalibrationCallbacks,
  options: KathakCalibrationOptions = {},
): KathakCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'countdown' = 'idle';
  let startMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: KathakCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  // Hold-window samples, for the medians.
  let sLL: number[] = [];
  let sSW: number[] = [];
  let sHW: number[] = [];
  let sTR: number[] = [];
  let sFloor: number[] = [];
  let sLeft: number[] = [];
  let sCx: number[] = [];
  let sCy: number[] = [];

  function clearSamples(): void {
    sLL = []; sSW = []; sHW = []; sTR = []; sFloor = []; sLeft = []; sCx = []; sCy = [];
  }

  function addSample(lm: readonly Lm[], aspect: number): void {
    const s = bodySizes(lm, aspect);
    sLL.push(s.LL); sSW.push(s.SW0); sHW.push(s.HW0); sTR.push(s.TR);
    sFloor.push(floorLineY(lm));
    sLeft.push(leftDirOf(lm));
    sCx.push(ankleMidX(lm));
    sCy.push(ankleMidY(lm));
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
    cal = {
      LL: median(sLL) as number,
      SW0: median(sSW) as number,
      HW0: median(sHW) as number,
      TR: median(sTR) as number,
      ankleFloorY: median(sFloor) as number,
      leftDir: (median(sLeft) as number) >= 0 ? 1 : -1,
      circleX: median(sCx) as number,
      circleY: median(sCy) as number,
      timestamp: Date.now(),
    };
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.onLocked();
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: KathakFrameCallback = (raw, ctx, w, h) => {
    if (stage === 'idle') return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();
    const LLpx = (cal?.LL ?? 0.25) * h;
    if (lm) drawBodyLight(ctx, lm, w, h, LLpx);

    if (stage === 'countdown') {
      const secLeft = COUNTDOWN_SECS - Math.floor((now - countdownStart) / 1000);
      const cx = ((vf.x0 + vf.x1) / 2) * w;
      const cy = (vf.y0 + (vf.y1 - vf.y0) * 0.36) * h;
      if (secLeft > 0) {
        drawKathakCountdown(ctx, w, secLeft, countdownLine, cx, cy);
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

    const gate = evaluateGate(lm, aspect, vf);
    emitChecklist(gate.checks);
    emitMessage(gate.message, now);
    const pass = gate.checks.every(Boolean);
    const state = hold.update(now, pass);
    if (state.broke || !hold.holding) clearSamples();
    if (pass && lm) addSample(lm, aspect);
    callbacks.onProgressUpdate(state.frac);
    if (state.done && sLL.length > 0) lock(now);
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
