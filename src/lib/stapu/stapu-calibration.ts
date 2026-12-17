// stapu-calibration.ts — the one calibration gate every Stapu level uses.
//
// Standing on both feet, hands on hips, whole body and the whole court in the
// visible frame. All checks must pass together for 1000 ms (a HoldTracker with
// a 250 ms grace, so one noisy frame does not reset the hold). On lock: a
// beep, onLocked(), a 3-2-1 on the canvas, then onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, TOE_MIN_VIS, bodySizes, bodySpan, courtRoom,
  dist, hipMidX, insideFrame, leftDirOf, median, shoulderMidX, vis,
  type Lm, type VisibleFrame,
} from './stapu-geometry';
import { drawBodyGlow, drawStapuCountdown } from './stapu-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './stapu-audio';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 40000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Shoulder mid-point within this share of TR sideways of the hip mid-point. */
export const TALL_TRUNK_TR = 0.18;
/** Feet apart sideways between these, LL. */
export const FEET_MIN_LL = 0.05;
export const FEET_MAX_LL = 0.35;
/** Feet level within this, LL. */
export const FEET_LEVEL_LL = 0.06;
/** Each wrist within this of its own hip, SW. */
export const HANDS_ON_HIPS_SW = 0.55;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;

export const COUNTDOWN_LINE = 'Tap the glowing box.';

export const MSG_NO_BODY = 'Step in front of the camera. Stand three metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_STEP_BACK = 'Step back a little.';
export const MSG_MIDDLE = 'Step to the middle.';
export const MSG_TALL = 'Stand tall, feet under your hips.';
export const MSG_HANDS = 'Put your hands on your hips.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room for the court', 'Standing tall', 'Hands on hips'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type StapuFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the gate hands to the engine. Sizes in frame-height units. */
export interface StapuCalibration {
  LL: number;
  SW: number;
  HW: number;
  TR: number;
  ankleFloorY: number;
  toeFloorY: number | null;
  leftDir: 1 | -1;
  /** Each wrist's distance from its own hip, SW. */
  wristBaseL: number;
  wristBaseR: number;
  /** Left hip y minus right hip y, frame-height units. */
  hipDiffBase: number;
  timestamp: number;
}

export interface StapuCalibrationCallbacks {
  onComplete: (cal: StapuCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: StapuFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface StapuCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface StapuCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. Defaults to Level 1's. */
  countdownLine?: string;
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
  const room = courtRoom(lm, aspect, sizes.LL, vf);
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

export function createStapuCalibrationEngine(
  callbacks: StapuCalibrationCallbacks,
  options: StapuCalibrationOptions = {},
): StapuCalibrationEngine {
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
  let cal: StapuCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  // Hold-window samples, for the medians.
  let sLL: number[] = [];
  let sSW: number[] = [];
  let sHW: number[] = [];
  let sTR: number[] = [];
  let sAnkleY: number[] = [];
  let sToeY: number[] = [];
  let toeSeen = 0;
  let sWristL: number[] = [];
  let sWristR: number[] = [];
  let sHipDiff: number[] = [];
  let sLeftDir: number[] = [];

  function clearSamples(): void {
    sLL = []; sSW = []; sHW = []; sTR = []; sAnkleY = []; sToeY = [];
    toeSeen = 0; sWristL = []; sWristR = []; sHipDiff = []; sLeftDir = [];
  }

  function addSample(lm: readonly Lm[], aspect: number): void {
    const s = bodySizes(lm, aspect);
    sLL.push(s.LL); sSW.push(s.SW); sHW.push(s.HW); sTR.push(s.TR);
    sAnkleY.push((lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2);
    if (vis(lm[IDX.L_TOE]) >= TOE_MIN_VIS && vis(lm[IDX.R_TOE]) >= TOE_MIN_VIS) {
      sToeY.push((lm[IDX.L_TOE].y + lm[IDX.R_TOE].y) / 2);
      toeSeen++;
    }
    sWristL.push(dist(lm[IDX.L_WRIST], lm[IDX.L_HIP], aspect) / s.SW);
    sWristR.push(dist(lm[IDX.R_WRIST], lm[IDX.R_HIP], aspect) / s.SW);
    sHipDiff.push(lm[IDX.L_HIP].y - lm[IDX.R_HIP].y);
    sLeftDir.push(leftDirOf(lm));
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
    const n = sLL.length;
    const toeFloor = toeSeen >= n / 2 ? median(sToeY) : null;
    cal = {
      LL: median(sLL) as number,
      SW: median(sSW) as number,
      HW: median(sHW) as number,
      TR: median(sTR) as number,
      ankleFloorY: median(sAnkleY) as number,
      toeFloorY: toeFloor,
      leftDir: (median(sLeftDir) as number) >= 0 ? 1 : -1,
      wristBaseL: median(sWristL) as number,
      wristBaseR: median(sWristR) as number,
      hipDiffBase: median(sHipDiff) as number,
      timestamp: Date.now(),
    };
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.onLocked();
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: StapuFrameCallback = (raw, ctx, w, h) => {
    if (stage === 'idle') return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();
    if (lm) drawBodyGlow(ctx, lm, w, h, null);

    if (stage === 'countdown') {
      const secLeft = COUNTDOWN_SECS - Math.floor((now - countdownStart) / 1000);
      const cx = ((vf.x0 + vf.x1) / 2) * w;
      const cy = ((vf.y0 + vf.y1) / 2) * h;
      if (secLeft > 0) {
        drawStapuCountdown(ctx, w, h, secLeft, countdownLine, cx, cy);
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
