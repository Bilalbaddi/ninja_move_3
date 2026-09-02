// calibration.ts — The Slate Roofers of Naggar: straight-arm plank calibration gate
// (see build spec §4.1)
//
// Player calibrates in a STRAIGHT-ARM plank — elbows locked extended, hips level
// with the shoulders (straight-body plank, not piked or sagging). This is the key
// difference from The Ghat Akhada's diamond-hand calibration: there is no hand-shape
// check here, but there IS an elbow-lock check, because this game's entire rep
// detection in activity.ts depends on knowing what "straight" means for THIS player's
// arm proportions (see build spec §0 ground rule 1 — this is a scapular push, not a
// push-up). There is no MediaPipe "chest" landmark, so the midpoint of
// LEFT_SHOULDER/RIGHT_SHOULDER stands in as the chest-position proxy, same convention
// used across every plank-based game in this program.

import { drawSkeleton, drawStraightArmPlankGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  ELBOW_STRAIGHT_MIN_DEG: 160, // both elbows must read at/above this to count as "locked straight"
  HIP_LEVEL_TOL: 0.18,         // |shoulderMidY - hipMidY| < TOL → straight-body plank
  DEPTH_K: 0.16,               // depthY offset — deliberately SMALL: a scapular push's
                                // range of motion is a fraction of a push-up's elbow-flexion
                                // depth (see build spec §4.2), scaled off shoulder width.
  RISE_FRAC: 0.35,             // riseY sits this fraction of the way back toward neutral —
                                // "returned essentially to start", not literally to zero.
  BAND_THICKNESS_K: 0.05,      // visual thickness of the glowing chest-height band.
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
  let isHolding        = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawStraightArmPlankGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, in a straight-arm plank');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',        pass: false },
        { label: 'Elbows locked straight',    pass: false },
        { label: 'Hips level with shoulders', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let elbowsLocked = false;
    let straightBody = false;
    let leftElbowAngle = 180;
    let rightElbowAngle = 180;

    if (roles) {
      leftElbowAngle  = _angleDeg(roles.leftShoulder,  roles.leftElbow,  roles.leftWrist);
      rightElbowAngle = _angleDeg(roles.rightShoulder, roles.rightElbow, roles.rightWrist);
      elbowsLocked = leftElbowAngle >= GAME.ELBOW_STRAIGHT_MIN_DEG && rightElbowAngle >= GAME.ELBOW_STRAIGHT_MIN_DEG;

      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      straightBody = Math.abs(shoulderMidY - hipMidY) < GAME.HIP_LEVEL_TOL;
    }

    const allPassed = bodyVisible && elbowsLocked && straightBody;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!elbowsLocked) {
      msg = 'Lock your elbows straight — this is a straight-arm plank';
    } else if (!straightBody) {
      msg = 'Keep your hips level with your shoulders — no sagging or piking';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',        pass: bodyVisible },
      { label: 'Elbows locked straight',    pass: elbowsLocked },
      { label: 'Hips level with shoulders', pass: straightBody },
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
        _calibSuccess(roles, leftElbowAngle, rightElbowAngle);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(roles: LandmarkRoles, leftElbowAngle: number, rightElbowAngle: number): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const chestNeutral = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const baselineElbowAngle = (leftElbowAngle + rightElbowAngle) / 2;

    const depthOffset = shoulderW * GAME.DEPTH_K;
    const data: CalibrationData = {
      chestNeutral,
      depthY: chestNeutral.y + depthOffset,
      riseY:  chestNeutral.y + depthOffset * GAME.RISE_FRAC,
      bandThickness: Math.max(0.004, shoulderW * GAME.BAND_THICKNESS_K),
      baselineElbowAngle,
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

      const msg = 'Get into a straight-arm plank — elbows locked, full body in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Get into a straight-arm plank, elbows locked, full body visible. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
