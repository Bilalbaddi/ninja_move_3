// calibration.ts — The Cheraw Bamboo Dance: supported seated-or-kneeling calibration gate.
//
// Camera angle (build prompt §0.2): standard front-facing, straight-on
// camera. Unlike this program's lying-flat Balance games (Zanskar Ice
// Crossing, Net Menders of Goa), the player stays upright here, so a
// straight-on view already shows the knee-hover height clearly — no side-on
// framing needed.
//
// Tracks LEFT/RIGHT SHOULDER, HIP, KNEE, ANKLE (8 landmarks) per the build
// prompt's landmark list.
//
// "Supported seated or kneeling" is inferred from the ratio of leg span
// (hip-to-ankle) to torso length (shoulder-to-hip): a standing player's legs
// read roughly 1.6-2x their torso length, while a seated-or-kneeling
// player's folded legs read close to or under 1x. The source doc never
// gives a numeric test for this posture — this ratio gate is an inferred
// placeholder (flag to Govind), same class of gap as
// net-menders-goa/calibration.ts's LYING_ASPECT_MIN.

import { drawSkeleton, drawSeatedGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  SHOULDER_W_MIN: 0.06,
  SEATED_LEG_TORSO_RATIO_MAX: 1.25, // legSpan / torsoLen must stay under this to read as "seated or kneeling"
  LIFT_K: 0.16,                     // liftThreshold = torsoLen * K
  RETURN_K: 0.35,                   // returnThreshold = liftThreshold * K
  MAX_LOWER_RATE_K: 1.4,            // maxLowerRate = torsoLen * K, per second
  EVEN_TOL_K: 0.5,                  // evennessTolerance = liftThreshold * K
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
  const ls = lm[11], rs = lm[12];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs,
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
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
    drawSeatedGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your shoulders, hips, knees and ankles in frame, seated or kneeling');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',        pass: false },
        { label: 'Seated or kneeling posture', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;
    const shW = roles ? Math.abs(roles.rightShoulder.x - roles.leftShoulder.x) : 0;

    let seated = false;

    if (roles && shW > GAME.SHOULDER_W_MIN) {
      const torsoLen = Math.max(0.05, (
        _dist2d(roles.leftShoulder, roles.leftHip) + _dist2d(roles.rightShoulder, roles.rightHip)
      ) / 2);
      const legSpan = (
        _dist2d(roles.leftHip, roles.leftAnkle) + _dist2d(roles.rightHip, roles.rightAnkle)
      ) / 2;
      seated = (legSpan / torsoLen) <= GAME.SEATED_LEG_TORSO_RATIO_MAX;
    }

    const allPassed = bodyVisible && shW > GAME.SHOULDER_W_MIN && seated;

    let msg: string;
    if (!bodyVisible || shW <= GAME.SHOULDER_W_MIN) {
      msg = 'Get your shoulders, hips, knees and ankles all in frame, facing the camera';
    } else if (!seated) {
      msg = 'Settle into a seated or kneeling position, facing the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',        pass: bodyVisible && shW > GAME.SHOULDER_W_MIN },
      { label: 'Seated or kneeling posture', pass: seated },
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

    const torsoLen = Math.max(0.05, (
      _dist2d(roles.leftShoulder, roles.leftHip) + _dist2d(roles.rightShoulder, roles.rightHip)
    ) / 2);
    const liftThreshold = Math.max(0.015, torsoLen * GAME.LIFT_K);

    const data: CalibrationData = {
      leftKneeRestY: roles.leftKnee.y,
      rightKneeRestY: roles.rightKnee.y,
      leftKneeRestX: roles.leftKnee.x,
      rightKneeRestX: roles.rightKnee.x,
      torsoLen,
      liftThreshold,
      returnThreshold: liftThreshold * GAME.RETURN_K,
      maxLowerRate: torsoLen * GAME.MAX_LOWER_RATE_K,
      evennessTolerance: liftThreshold * GAME.EVEN_TOL_K,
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

      const msg = 'Sit or kneel on the floor, facing the camera, full body in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Settle into a seated or kneeling position on the floor, facing the camera. Keep your shoulders, hips, knees and ankles visible, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
