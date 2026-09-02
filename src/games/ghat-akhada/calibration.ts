// calibration.ts — The Ghat Akhada: diamond-hand plank calibration gate (see build spec §4.1)
//
// Player calibrates in a diamond-hand plank — hands close together beneath the
// chest, forming a diamond with thumbs and index fingers, hips level with the
// shoulders (straight-body plank, not piked or sagging). There is no MediaPipe
// "chest" landmark, so the midpoint of LEFT_SHOULDER/RIGHT_SHOULDER stands in
// as the chest-position proxy, same as the depth detection used in activity.ts.

import { drawSkeleton, drawDiamondPlankGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  DIAMOND_HAND_K: 0.55,   // wrist-to-wrist distance < shoulderWidth * K → diamond shape
  HIP_LEVEL_TOL: 0.18,    // |shoulderMidY - hipMidY| < TOL → straight-body plank
  DEPTH_K: 1.05,          // depthY = chestNeutralY + armLen * DEPTH_K
  DECOY_FRAC: 0.55,       // decoyY = chestNeutralY + armLen*DEPTH_K*DECOY_FRAC
  RISE_FRAC: 0.25,        // riseY  = chestNeutralY + armLen*DEPTH_K*RISE_FRAC
  MARK_RADIUS_K: 0.6,     // markRadius = shoulderWidth * K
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
  let isHolding        = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawDiamondPlankGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, in a diamond-hand plank');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',       pass: false },
        { label: 'Hands in a diamond shape', pass: false },
        { label: 'Hips level with shoulders', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let diamond = false;
    let straightBody = false;

    if (roles) {
      const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const wristDist = _dist2d(roles.leftWrist, roles.rightWrist);
      diamond = wristDist < shoulderW * GAME.DIAMOND_HAND_K;

      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      straightBody = Math.abs(shoulderMidY - hipMidY) < GAME.HIP_LEVEL_TOL;
    }

    const allPassed = bodyVisible && diamond && straightBody;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!diamond) {
      msg = 'Bring your hands together into a diamond shape under your chest';
    } else if (!straightBody) {
      msg = 'Keep your hips level with your shoulders — no sagging or piking';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',        pass: bodyVisible },
      { label: 'Hands in a diamond shape',  pass: diamond },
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

    const chestNeutral = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const armLen = (
      _dist2d(roles.leftShoulder, roles.leftElbow) + _dist2d(roles.rightShoulder, roles.rightElbow)
    ) / 2;

    const depthOffset = armLen * GAME.DEPTH_K;
    const data: CalibrationData = {
      chestNeutral,
      depthY: chestNeutral.y + depthOffset,
      decoyY: chestNeutral.y + depthOffset * GAME.DECOY_FRAC,
      riseY:  chestNeutral.y + depthOffset * GAME.RISE_FRAC,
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

      const msg = 'Get into a diamond-hand plank — full body in frame, hands under your chest';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Get into a plank with your hands together in a diamond under your chest, full body visible. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
