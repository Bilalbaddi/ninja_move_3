// calibration.ts — The Pugmark Trail: hands-and-knees quadruped calibration gate (see build spec §4.1)
//
// Player calibrates on hands and knees, full body in frame. There is no
// MediaPipe "floor" landmark, so a flat-back check (shoulders level with
// hips) plus a hands/knees-down check (wrists below shoulders, knees below
// hips) stands in for a true quadruped-posture gate, same style as the
// diamond-hand plank check used by The Ghat Akhada.

import { drawSkeleton, drawQuadrupedGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  TORSO_LEVEL_TOL: 0.12,   // |shoulderMidY - hipMidY| < TOL → flat back, hands-and-knees
  ARM_DROP_MIN: 0.06,      // wristMidY - shoulderMidY > MIN → hands down on the floor
  LEG_DROP_MIN: 0.04,      // kneeMidY - hipMidY > MIN → knees down on the floor
  MARK_RADIUS_K: 0.5,      // markRadius = shoulderWidth * K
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
  const ls = lm[11], rs = lm[12], lw = lm[15], rw = lm[16];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lw, rw, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftWrist: lw, rightWrist: rw,
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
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
    drawQuadrupedGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, down on hands and knees');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame', pass: false },
        { label: 'Flat back — hips level with shoulders', pass: false },
        { label: 'Hands and knees planted on the floor', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let flatBack = false;
    let handsKneesDown = false;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      const wristMidY     = (roles.leftWrist.y + roles.rightWrist.y) / 2;
      const kneeMidY       = (roles.leftKnee.y + roles.rightKnee.y) / 2;

      flatBack = Math.abs(shoulderMidY - hipMidY) < GAME.TORSO_LEVEL_TOL;
      handsKneesDown =
        (wristMidY - shoulderMidY) > GAME.ARM_DROP_MIN &&
        (kneeMidY - hipMidY) > GAME.LEG_DROP_MIN;
    }

    const allPassed = bodyVisible && flatBack && handsKneesDown;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, wrists, hips, knees and ankles all in frame';
    } else if (!flatBack) {
      msg = 'Keep your back flat — hips level with your shoulders';
    } else if (!handsKneesDown) {
      msg = 'Get down onto your hands and knees, flat on the floor';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',                    pass: bodyVisible },
      { label: 'Flat back — hips level with shoulders',  pass: flatBack },
      { label: 'Hands and knees planted on the floor',   pass: handsKneesDown },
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

    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const armLen = (
      _dist2d(roles.leftShoulder, roles.leftWrist) + _dist2d(roles.rightShoulder, roles.rightWrist)
    ) / 2;
    const legLength = (
      _dist2d(roles.leftHip, roles.leftAnkle) + _dist2d(roles.rightHip, roles.rightAnkle)
    ) / 2;

    const data: Baseline = {
      leftWristRest:  { ...roles.leftWrist },
      rightWristRest: { ...roles.rightWrist },
      leftAnkleRest:  { ...roles.leftAnkle },
      rightAnkleRest: { ...roles.rightAnkle },
      hipMidNeutral: {
        x: (roles.leftHip.x + roles.rightHip.x) / 2,
        y: (roles.leftHip.y + roles.rightHip.y) / 2,
      },
      shoulderMidNeutral: {
        x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
        y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
      },
      shoulderW,
      armLen,
      legLength,
      markRadius: Math.max(0.03, shoulderW * GAME.MARK_RADIUS_K),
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

      const msg = 'Get down onto hands and knees — full body in frame, back flat';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Get down onto your hands and knees, full body visible, back flat like a tabletop. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
