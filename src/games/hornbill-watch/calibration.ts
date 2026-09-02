// calibration.ts — The Hornbill Watch: seated-or-standing neutral head/shoulder
// calibration gate (see build spec §4.1)
//
// Player may be seated or standing, facing the camera, with head and
// shoulders in frame. There is no dedicated MediaPipe "chin" landmark, so
// NOSE stands in for the upward tilt — the vertical gap between the nose and
// the shoulder line grows as the neck extends and the head tips back to look
// up. LEFT_EAR/RIGHT_EAR give side-lean (height asymmetry), and
// LEFT_SHOULDER/RIGHT_SHOULDER give the fixed centre-line and scale
// reference — the same landmark set and stand-in logic used by The Ras Lila
// of Manipur's chin-glide mechanic.

import { drawSkeleton, drawNeckGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  CENTRED_TOL_K: 0.35,   // |nose.x - shoulderMidX| < shoulderW * K → facing centred
  LEVEL_TOL: 0.045,      // |leftShoulder.y - rightShoulder.y| < TOL → shoulders level
  UP_TOL_K: 0.42,        // shoulderW-scaled gap increase required for a scored upward tilt
  RETURN_TOL_K: 0.18,    // shoulderW-scaled tolerance for "returned cleanly to centre"
};

const CONFIRM_DURATION = 700;
const TIMEOUT_DURATION = 30000;

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onMessageUpdate: (msg: string) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (frac: number) => void;
  onTimerUpdate: (text: string) => void;
  onTimeout: () => void;
  onComplete: (data: Baseline) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop: () => void;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const nose = lm[0], le = lm[7], re = lm[8], ls = lm[11], rs = lm[12];
  if (![nose, le, re, ls, rs].every(vis)) return null;
  return { nose, leftEar: le, rightEar: re, leftShoulder: ls, rightShoulder: rs };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating = false;
  let calibStartTime = 0;
  let holdStartTime = 0;
  let isHolding = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawNeckGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step into frame — head and shoulders visible');
      callbacks.onMessageUpdate('Get your head and shoulders in frame, seated or standing');
      callbacks.onChecklistUpdate([
        { label: 'Head and shoulders in frame', pass: false },
        { label: 'Facing the camera, centred', pass: false },
        { label: 'Hold still…', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let facingCentred = false;

    if (roles) {
      const shoulderMidX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
      const shoulderW = Math.hypot(roles.leftShoulder.x - roles.rightShoulder.x, roles.leftShoulder.y - roles.rightShoulder.y);
      const noseOffset = Math.abs(roles.nose.x - shoulderMidX);
      const shoulderLevel = Math.abs(roles.leftShoulder.y - roles.rightShoulder.y) < GAME.LEVEL_TOL;
      facingCentred = shoulderLevel && noseOffset < shoulderW * GAME.CENTRED_TOL_K;
    }

    const allPassed = bodyVisible && facingCentred;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your nose, ears and shoulders all in frame';
    } else if (!facingCentred) {
      msg = 'Face the camera squarely, shoulders level';
    } else {
      msg = 'Hold still — capturing your neutral position…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Head and shoulders in frame', pass: bodyVisible },
      { label: 'Facing the camera, centred', pass: facingCentred },
      { label: 'Hold still…', pass: allPassed },
    ]);

    if (allPassed && roles) {
      if (!isHolding) {
        holdStartTime = now;
        isHolding = true;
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
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(roles: LandmarkRoles): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const shoulderMidX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
    const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
    const shoulderW = Math.max(0.05, Math.hypot(
      roles.leftShoulder.x - roles.rightShoulder.x,
      roles.leftShoulder.y - roles.rightShoulder.y,
    ));

    const data: Baseline = {
      noseGapNeutral: shoulderMidY - roles.nose.y,
      earLevelBaseline: roles.leftEar.y - roles.rightEar.y,
      shoulderMidXBaseline: shoulderMidX,
      shoulderW,
      upReach: shoulderW * GAME.UP_TOL_K,
      returnTolerance: shoulderW * GAME.RETURN_TOL_K,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(): void {
      calibrating = true;
      calibStartTime = performance.now();
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;

      const msg = 'Seated or standing, face the camera — head and shoulders in frame, then hold still';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Sit or stand facing the camera, with your head and shoulders in frame. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
