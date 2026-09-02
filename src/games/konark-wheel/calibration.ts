// calibration.ts — The Konark Wheel: grounded chauka-stance calibration gate (see build spec §4.1)
//
// Player calibrates in a grounded, knees-bent chauka stance, facing the
// camera. There is no MediaPipe "floor" landmark, so a bent-knee check (hip-
// knee-ankle angle) plus a level-shoulders check stands in for a true
// square-stance gate, same style as the flat-back check used by The Pugmark
// Trail and the diamond-hand plank check used by The Ghat Akhada.

import { drawSkeleton, drawChaukaGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  KNEE_BEND_MAX: 165,      // hip-knee-ankle angle < MAX → knees bent, grounded
  SHOULDER_LEVEL_TOL: 0.05, // |leftShoulderY - rightShoulderY| < TOL → shoulders level
  STANCE_WIDTH_MIN_K: 0.9, // ankle-to-ankle distance >= shoulderWidth * K → square stance
  MARK_RADIUS_K: 0.5,      // markRadius = shoulderWidth * K
  MARK_OFFSET_K: 0.5,      // markOffsetX = legLength * K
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

function _angleDeg(
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number },
): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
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
    drawChaukaGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, in a grounded chauka stance');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',        pass: false },
        { label: 'Knees bent — grounded',     pass: false },
        { label: 'Feet apart, shoulders level', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let kneesBent = false;
    let squareStance = false;

    if (roles) {
      const leftKneeAngle  = _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle);
      const rightKneeAngle = _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle);
      kneesBent = leftKneeAngle < GAME.KNEE_BEND_MAX && rightKneeAngle < GAME.KNEE_BEND_MAX;

      const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const ankleW    = _dist2d(roles.leftAnkle, roles.rightAnkle);
      const shoulderLevel = Math.abs(roles.leftShoulder.y - roles.rightShoulder.y) < GAME.SHOULDER_LEVEL_TOL;
      squareStance = shoulderLevel && ankleW >= shoulderW * GAME.STANCE_WIDTH_MIN_K;
    }

    const allPassed = bodyVisible && kneesBent && squareStance;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, hips, knees and ankles all in frame';
    } else if (!kneesBent) {
      msg = 'Bend your knees — sink down into a grounded stance';
    } else if (!squareStance) {
      msg = 'Feet apart, facing the camera, shoulders level';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',          pass: bodyVisible },
      { label: 'Knees bent — grounded',       pass: kneesBent },
      { label: 'Feet apart, shoulders level', pass: squareStance },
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

    const kneeMidNeutral = {
      x: (roles.leftKnee.x + roles.rightKnee.x) / 2,
      y: (roles.leftKnee.y + roles.rightKnee.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const legLength = (
      _dist2d(roles.leftHip, roles.leftAnkle) + _dist2d(roles.rightHip, roles.rightAnkle)
    ) / 2;
    const floorY = (roles.leftAnkle.y + roles.rightAnkle.y) / 2;

    const data: Baseline = {
      kneeMidNeutral,
      shoulderTiltBaseline: roles.leftShoulder.y - roles.rightShoulder.y,
      shoulderW,
      legLength,
      floorY,
      markRadius: Math.max(0.03, shoulderW * GAME.MARK_RADIUS_K),
      markOffsetX: Math.max(0.05, legLength * GAME.MARK_OFFSET_K),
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

      const msg = 'Sink into a grounded chauka stance — full body in frame, knees bent, feet apart';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Sink into a grounded square stance, knees bent, feet apart, facing the camera. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
