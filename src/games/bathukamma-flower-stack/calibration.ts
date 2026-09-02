// calibration.ts — The Bathukamma Flower Stack: standing, front-facing
// calibration gate.
//
// Standard calibration — no special camera-angle handling (build prompt
// §0.2, unlike The Kabaddi Raiders of Haryana's side-on framing or The Net
// Menders of Goa's floor-level framing). Tracks hips, knees, ankles, heels
// and foot-index on both sides (10 landmarks, build prompt §4.1) — heel and
// foot-index together let the activity engine read the heel lifting away
// from the floor while the toes stay planted, which the ankle alone can't
// distinguish from a whole-body rise. Knees are tracked so the activity
// engine can gate on them staying in a roughly constant, softly-bent angle
// throughout each rep rather than straightening to assist the rise.

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  HEEL_TOE_LEVEL_MAX_K: 0.6,  // |heel-toe gap| must stay under footLen * K at rest to read as "feet flat, heels down"
  KNEE_LOCK_MAX_DEG: 179,     // knee angle must stay under this at rest — guards against calibrating with knees hyperextended
  LIFT_K: 0.6,                // liftThreshold = footLen * K
  RETURN_K: 0.4,              // returnThreshold = liftThreshold * K
  KNEE_TOLERANCE_DEG: 14,     // max knee-angle drift from rest allowed during a rep before it reads as knee-locking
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
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  const la = lm[27], ra = lm[28], lhe = lm[29], rhe = lm[30], lfi = lm[31], rfi = lm[32];
  if (![lh, rh, lk, rk, la, ra, lhe, rhe, lfi, rfi].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra, leftHeel: lhe, rightHeel: rhe,
    leftFootIndex: lfi, rightFootIndex: rfi,
  };
}

function _kneeAngle(roles: LandmarkRoles): number {
  const l = _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle);
  const r = _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle);
  return (l + r) / 2;
}

function _footLen(roles: LandmarkRoles): number {
  return Math.max(
    0.02,
    (_dist2d(roles.leftAnkle, roles.leftFootIndex) + _dist2d(roles.rightAnkle, roles.rightFootIndex)) / 2,
  );
}

function _heelToeGap(roles: LandmarkRoles): number {
  const l = roles.leftFootIndex.y - roles.leftHeel.y;
  const r = roles.rightFootIndex.y - roles.rightHeel.y;
  return (l + r) / 2;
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
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see your legs and feet');
      callbacks.onMessageUpdate('Get your hips, knees, ankles and feet in frame, standing tall');
      callbacks.onChecklistUpdate([
        { label: 'Full lower body in frame', pass: false },
        { label: 'Standing still, feet flat', pass: false },
        { label: 'Knees soft, not locked',    pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let feetFlat = false;
    let kneesOk  = false;

    if (roles) {
      const footLen = _footLen(roles);
      const gap = Math.abs(_heelToeGap(roles));
      feetFlat = gap <= footLen * GAME.HEEL_TOE_LEVEL_MAX_K;
      kneesOk  = _kneeAngle(roles) <= GAME.KNEE_LOCK_MAX_DEG;
    }

    const allPassed = bodyVisible && feetFlat && kneesOk;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your hips, knees, ankles and feet all in frame';
    } else if (!feetFlat) {
      msg = 'Stand still with both feet flat on the floor';
    } else if (!kneesOk) {
      msg = "Soften your knees slightly — don't lock them straight";
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full lower body in frame', pass: bodyVisible },
      { label: 'Standing still, feet flat', pass: feetFlat },
      { label: 'Knees soft, not locked',    pass: kneesOk },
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

    const footLen = _footLen(roles);
    const heelToeRestGap = _heelToeGap(roles);
    const kneeRestAngle = _kneeAngle(roles);
    const liftThreshold = Math.max(0.012, footLen * GAME.LIFT_K);
    const heelRestPos = {
      x: (roles.leftHeel.x + roles.rightHeel.x) / 2,
      y: (roles.leftHeel.y + roles.rightHeel.y) / 2,
    };

    const data: CalibrationData = {
      heelRestPos,
      heelToeRestGap,
      footLen,
      kneeRestAngle,
      liftThreshold,
      returnThreshold: liftThreshold * GAME.RETURN_K,
      kneeAngleTolerance: GAME.KNEE_TOLERANCE_DEG,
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

      const msg = 'Stand facing the camera, full body in frame, knees soft, feet flat on the floor';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand facing the camera with your hips, knees, ankles and feet visible. Keep your knees soft, not locked, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
