// calibration.ts — The Ras Lila of Manipur: neutral head/shoulder calibration gate (see build spec §4.1)
//
// Player may be seated or standing, facing the camera, with head and
// shoulders in frame. There is no dedicated MediaPipe "chin" landmark, so
// NOSE stands in for the anteroposterior glide (its z, depth from camera,
// tracks with the same forward/back displacement as the chin), while
// LEFT_EAR/RIGHT_EAR give tilt (y asymmetry) and turn (x-separation shrink),
// and LEFT_SHOULDER/RIGHT_SHOULDER give the fixed centre-line reference —
// same stand-in style as the bent-knee check used by The Konark Wheel.

import { drawSkeleton, drawNeckGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  CENTRED_TOL_K: 0.35,     // |nose.x - shoulderMidX| < shoulderW * K → facing centred
  LEVEL_TOL: 0.045,        // |leftShoulder.y - rightShoulder.y| < TOL → shoulders level
  DEPTH_REACH: 0.045,      // scaled z-displacement threshold for a scored glide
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
  const nose = lm[0], le = lm[7], re = lm[8], ls = lm[11], rs = lm[12];
  if (![nose, le, re, ls, rs].every(vis)) return null;
  return { nose, leftEar: le, rightEar: re, leftShoulder: ls, rightShoulder: rs };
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
        { label: 'Facing the camera, centred',  pass: false },
        { label: 'Hold still…',                 pass: false },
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
      const shoulderW    = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const noseOffset   = Math.abs(roles.nose.x - shoulderMidX);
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
      { label: 'Facing the camera, centred',  pass: facingCentred },
      { label: 'Hold still…',                 pass: allPassed },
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

    const shoulderMidX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
    const shoulderW    = _dist2d(roles.leftShoulder, roles.rightShoulder);

    const data: Baseline = {
      noseZNeutral:         roles.nose.z || 0,
      noseXOffsetNeutral:   roles.nose.x - shoulderMidX,
      earLevelBaseline:     roles.leftEar.y - roles.rightEar.y,
      earSepXBaseline:      Math.max(0.01, Math.abs(roles.leftEar.x - roles.rightEar.x)),
      shoulderMidXBaseline: shoulderMidX,
      shoulderW:            Math.max(0.05, shoulderW),
      depthReach:           GAME.DEPTH_REACH,
      timestamp:            Date.now(),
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
