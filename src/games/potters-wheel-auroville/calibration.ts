// calibration.ts — The Potter's Wheel of Auroville: standard seated,
// front-facing calibration gate (see build spec §4.1).
//
// Player calibrates seated, hips/knees/ankles tracked. No special
// camera-angle handling — same shape as The Kadai Stir of Chandni Chowk's
// standing-or-seated gate, but this game REQUIRES the seated posture itself
// (knees bent, feet resting near the floor) since the movement is a seated
// hip-flexion knee lift, not a standing gait.

import { drawSkeleton, drawSeatedGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  HIP_LEVEL_TOL: 0.05,             // |leftHip.y - rightHip.y| < TOL → hips level
  KNEE_BELOW_HIP_MIN: 0.03,        // knee.y - hip.y must exceed this → knee visibly below hip (seated)
  ANKLE_BELOW_KNEE_MIN: 0.02,      // ankle.y - knee.y must exceed this → shank hangs down, feet near floor
  LIFT_REACH_K: 0.55,              // liftReach = thighLength * K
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
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra,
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
    drawSeatedGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Sit facing the camera — hips, knees and ankles visible');
      callbacks.onMessageUpdate('Sit on a stable chair with your hips, knees and ankles in frame');
      callbacks.onChecklistUpdate([
        { label: 'Hips, knees and ankles in frame', pass: false },
        { label: 'Seated, hips level',              pass: false },
        { label: 'Knees bent, feet near the floor',  pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let hipsLevel  = false;
    let seatedPose = false;

    if (roles) {
      hipsLevel = Math.abs(roles.leftHip.y - roles.rightHip.y) < GAME.HIP_LEVEL_TOL;
      const leftBent  = (roles.leftKnee.y - roles.leftHip.y) > GAME.KNEE_BELOW_HIP_MIN
        && (roles.leftAnkle.y - roles.leftKnee.y) > GAME.ANKLE_BELOW_KNEE_MIN;
      const rightBent = (roles.rightKnee.y - roles.rightHip.y) > GAME.KNEE_BELOW_HIP_MIN
        && (roles.rightAnkle.y - roles.rightKnee.y) > GAME.ANKLE_BELOW_KNEE_MIN;
      seatedPose = leftBent && rightBent;
    }

    const allPassed = bodyVisible && hipsLevel && seatedPose;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your hips, knees and ankles all in frame';
    } else if (!hipsLevel) {
      msg = 'Face the camera squarely, hips level';
    } else if (!seatedPose) {
      msg = 'Sit with your knees bent, feet resting near the floor';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Hips, knees and ankles in frame', pass: bodyVisible },
      { label: 'Seated, hips level',              pass: hipsLevel },
      { label: 'Knees bent, feet near the floor',  pass: seatedPose },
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

    const leftThighLength  = Math.max(0.05, _dist2d(roles.leftHip, roles.leftKnee));
    const rightThighLength = Math.max(0.05, _dist2d(roles.rightHip, roles.rightKnee));

    const data: Baseline = {
      leftHipKneeOffsetX:  roles.leftKnee.x - roles.leftHip.x,
      leftHipKneeOffsetY:  roles.leftKnee.y - roles.leftHip.y,
      rightHipKneeOffsetX: roles.rightKnee.x - roles.rightHip.x,
      rightHipKneeOffsetY: roles.rightKnee.y - roles.rightHip.y,
      leftThighLength,
      rightThighLength,
      leftLiftReachY:  Math.max(0.03, leftThighLength * GAME.LIFT_REACH_K),
      rightLiftReachY: Math.max(0.03, rightThighLength * GAME.LIFT_REACH_K),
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

      const msg = 'Sit facing the camera on a stable chair — hips, knees and ankles in frame, then hold still';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Sit facing the camera on a stable chair, with your hips, knees and ankles in frame. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
