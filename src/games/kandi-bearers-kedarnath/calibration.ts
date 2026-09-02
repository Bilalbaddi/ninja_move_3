// calibration.ts — The Kandi Bearers of Kedarnath: standing, front-facing
// calibration gate (see build spec §0 ground rule 2 and §4.1).
//
// Standard standing calibration — no special camera-angle handling needed.
// Tracks LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_HIP, RIGHT_HIP (build spec §4.1);
// hips stand in as the stable reference below the shoulders that a shrug
// doesn't move. Elbows/wrists are also checked here (not part of the doc's
// literal calibration landmark list) purely so the locked baseline can seed
// an initial arm-relaxed reference for the arm-stillness gate in activity.ts.

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  UPRIGHT_MIN_GAP: 0.14,     // shoulderMidY must sit at least this far above hipMidY
  ARMS_RELAXED_TOL: 0.10,    // |wristY - hipMidY| < shoulderWidth-scaled tol → arms hang near the sides
  ELEVATION_K: 0.11,         // elevationThreshold = torsoLenNeutral * K
  RETURN_K: 0.4,             // returnThreshold = elevationThreshold * K (how close back to neutral counts as settled)
  ARM_STILL_K: 0.4,          // armStillTolerance = shoulderWidth * K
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
  onComplete:         (data: CalibrationData) => void;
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
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16], lh = lm[23], rh = lm[24];
  if (![ls, rs, le, re, lw, rw, lh, rh].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re,
    leftWrist: lw, rightWrist: rw, leftHip: lh, rightHip: rh,
  };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating      = false;
  let calibStartTime   = 0;
  let holdStartTime    = 0;
  let isHolding         = false;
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
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, standing tall');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',       pass: false },
        { label: 'Standing upright',         pass: false },
        { label: 'Arms relaxed at your sides', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let upright = false;
    let armsRelaxed = false;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      upright = (hipMidY - shoulderMidY) > GAME.UPRIGHT_MIN_GAP;

      const shoulderWidth = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const tol = Math.max(GAME.ARMS_RELAXED_TOL, shoulderWidth * 0.6);
      const leftDown  = Math.abs(roles.leftWrist.y - hipMidY) < tol;
      const rightDown = Math.abs(roles.rightWrist.y - hipMidY) < tol;
      armsRelaxed = leftDown && rightDown;
    }

    const allPassed = bodyVisible && upright && armsRelaxed;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!upright) {
      msg = 'Stand up tall, facing the camera';
    } else if (!armsRelaxed) {
      msg = 'Let your arms hang relaxed at your sides';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',         pass: bodyVisible },
      { label: 'Standing upright',           pass: upright },
      { label: 'Arms relaxed at your sides', pass: armsRelaxed },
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
    const hipMidNeutral = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const shoulderWidth = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const torsoLenNeutral = hipMidNeutral.y - shoulderMidNeutral.y;
    const elevationThreshold = Math.max(0.02, torsoLenNeutral * GAME.ELEVATION_K);

    const data: CalibrationData = {
      shoulderMidNeutral,
      hipMidNeutral,
      torsoLenNeutral,
      shoulderWidth,
      elevationThreshold,
      returnThreshold: elevationThreshold * GAME.RETURN_K,
      armStillTolerance: Math.max(0.03, shoulderWidth * GAME.ARM_STILL_K),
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

      const msg = 'Stand tall, full body in frame, arms relaxed at your sides';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand tall with your full body visible, arms relaxed at your sides. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
