// calibration.ts — The Mango Orchards of Andhra: standing-or-seated,
// front-facing calibration gate.
//
// Standard calibration — no special camera-angle handling (unlike The
// Mallakhamb Pole, The Bihu Boat Race or The Zanskar Ice Crossing). Player
// may calibrate standing or seated, tracked at the wrists, elbows and
// shoulders only — no hip/knee/ankle requirement, since the movement itself
// (a forward arm reach) never touches the lower body.

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  SHOULDER_LEVEL_TOL: 0.06,   // |leftShoulderY - rightShoulderY| < TOL → shoulders level
  ARMS_RELAXED_MARGIN: 0.02,  // wristY must sit at least this far below shoulderY (resting)
  TARGET_RADIUS_K: 0.55,      // targetRadius = shoulderWidth * K
  TARGET_OFFSET_K: 0.02,      // targetOffsetY = shoulderWidth * K (target sits just above shoulder line)
};

const CONFIRM_DURATION = 700;
const TIMEOUT_DURATION = 30000;

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onMessageUpdate:    (msg: string) => void;
  onChecklistUpdate:  (items: CheckItem[]) => void;
  onProgressUpdate:   (frac: number) => void;
  onTimerUpdate:      (text: string) => void;
  onTimeout:          () => void;
  onComplete:         (data: Baseline) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop:  () => void;
}

function _dist2d(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  if (![ls, rs, le, re, lw, rw].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs,
    leftElbow: le, rightElbow: re,
    leftWrist: lw, rightWrist: rw,
  };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating      = false;
  let calibStartTime   = 0;
  let holdStartTime    = 0;
  let isHolding        = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawStandingGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see your shoulders and arms');
      callbacks.onMessageUpdate('Get your shoulders, elbows and wrists in frame, arms relaxed');
      callbacks.onChecklistUpdate([
        { label: 'Shoulders and arms in frame', pass: false },
        { label: 'Facing the camera',           pass: false },
        { label: 'Arms relaxed at your sides',  pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let facingCamera = false;
    let armsRelaxed  = false;

    if (roles) {
      facingCamera = Math.abs(roles.leftShoulder.y - roles.rightShoulder.y) < GAME.SHOULDER_LEVEL_TOL;
      const shoulderMeanY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const wristMeanY    = (roles.leftWrist.y + roles.rightWrist.y) / 2;
      armsRelaxed = wristMeanY > shoulderMeanY + GAME.ARMS_RELAXED_MARGIN;
    }

    const allPassed = bodyVisible && facingCamera && armsRelaxed;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows and wrists all in frame';
    } else if (!facingCamera) {
      msg = 'Face the camera directly, shoulders level';
    } else if (!armsRelaxed) {
      msg = 'Let your arms hang relaxed at your sides';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Shoulders and arms in frame', pass: bodyVisible },
      { label: 'Facing the camera',           pass: facingCamera },
      { label: 'Arms relaxed at your sides',  pass: armsRelaxed },
    ]);

    if (allPassed && roles) {
      if (!isHolding) {
        holdStartTime    = now;
        isHolding        = true;
        risingTonePlayed = false;
      }
      if (!risingTonePlayed) {
        playRisingTone(CONFIRM_DURATION);
        risingTonePlayed = true;
      }
      const frac = Math.min(1, (now - holdStartTime) / CONFIRM_DURATION);
      callbacks.onProgressUpdate(frac);
      if (now - holdStartTime >= CONFIRM_DURATION) {
        _calibSuccess(roles);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(roles: LandmarkRoles): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const shoulderMidNeutral = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const armLength = (
      (_dist2d(roles.leftShoulder, roles.leftElbow) + _dist2d(roles.leftElbow, roles.leftWrist)) +
      (_dist2d(roles.rightShoulder, roles.rightElbow) + _dist2d(roles.rightElbow, roles.rightWrist))
    ) / 2;
    const wristRestY = (roles.leftWrist.y + roles.rightWrist.y) / 2;

    const data: Baseline = {
      shoulderMidNeutral,
      wristRestY,
      shoulderW,
      armLength,
      targetRadius: Math.max(0.035, shoulderW * GAME.TARGET_RADIUS_K),
      targetOffsetY: shoulderW * GAME.TARGET_OFFSET_K,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(): void {
      calibrating      = true;
      calibStartTime   = performance.now();
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;

      const msg = 'Stand or sit facing the camera — shoulders, elbows and wrists visible, arms relaxed';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand or sit facing the camera, with your shoulders and arms visible. Let your arms hang relaxed, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
