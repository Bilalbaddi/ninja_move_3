// calibration.ts — The Baisakhi Harvest: standing calibration gate.
//
// Player calibrates standing tall and upright, facing the camera, full body
// visible. Unlike The Konark Wheel's grounded chauka-stance gate, this game's
// movement (a lateral squat, side to side) STARTS from standing, so the gate
// checks knees relatively straight and shoulders level and square — not bent.
// Shoulders are tracked in addition to hips/knees/ankles so the calibrated
// baseline can also anchor the shoulder-level fault check used mid-round to
// stop the upper body collapsing forward during the squat (an addition
// beyond the literal hip/knee/ankle landmarks, consistent with this Ten
// Worlds set's other robustness gates — see The Konark Wheel, The Pugmark
// Trail, The Ghat Akhada).

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, Baseline, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  KNEE_STRAIGHT_MIN: 160,   // hip-knee-ankle angle > MIN → standing tall, not squatting
  SHOULDER_LEVEL_TOL: 0.05, // |leftShoulderY - rightShoulderY| < TOL → shoulders level
  STANCE_WIDTH_MIN_K: 0.7,  // ankle-to-ankle distance >= shoulderWidth * K → feet apart
  MARK_RADIUS_K: 0.5,       // markRadius = shoulderWidth * K
  MARK_OFFSET_K: 0.55,      // markOffsetX = legLength * K
  SQUAT_DROP_K: 0.30,       // squatDropY = legLength * K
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
        { label: 'Full body in frame',   pass: false },
        { label: 'Standing tall',        pass: false },
        { label: 'Feet apart, shoulders level', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let standingTall = false;
    let squareStance = false;

    if (roles) {
      const leftKneeAngle  = _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle);
      const rightKneeAngle = _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle);
      standingTall = leftKneeAngle > GAME.KNEE_STRAIGHT_MIN && rightKneeAngle > GAME.KNEE_STRAIGHT_MIN;

      const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const ankleW    = _dist2d(roles.leftAnkle, roles.rightAnkle);
      const shoulderLevel = Math.abs(roles.leftShoulder.y - roles.rightShoulder.y) < GAME.SHOULDER_LEVEL_TOL;
      squareStance = shoulderLevel && ankleW >= shoulderW * GAME.STANCE_WIDTH_MIN_K;
    }

    const allPassed = bodyVisible && standingTall && squareStance;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, hips, knees and ankles all in frame';
    } else if (!standingTall) {
      msg = 'Stand up tall — straighten both knees';
    } else if (!squareStance) {
      msg = 'Feet apart, facing the camera, shoulders level';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',          pass: bodyVisible },
      { label: 'Standing tall',               pass: standingTall },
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

    const hipMidNeutral = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const legLength = (
      _dist2d(roles.leftHip, roles.leftAnkle) + _dist2d(roles.rightHip, roles.rightAnkle)
    ) / 2;
    const floorY = (roles.leftAnkle.y + roles.rightAnkle.y) / 2;
    const standingKneeAngle = (
      _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle) +
      _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle)
    ) / 2;

    const data: Baseline = {
      hipMidNeutral,
      standingKneeAngle,
      shoulderTiltBaseline: roles.leftShoulder.y - roles.rightShoulder.y,
      shoulderW,
      legLength,
      floorY,
      markRadius: Math.max(0.03, shoulderW * GAME.MARK_RADIUS_K),
      markOffsetX: Math.max(0.06, legLength * GAME.MARK_OFFSET_K),
      squatDropY: Math.max(0.04, legLength * GAME.SQUAT_DROP_K),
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

      const msg = 'Stand tall — full body in frame, feet apart, facing the camera';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand up tall, feet apart, facing the camera. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
