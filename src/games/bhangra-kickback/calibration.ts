// calibration.ts — The Bhangra Kickback: standing, front-facing calibration
// gate (see build spec §1 — "The user calibrates standing with support,
// hips, knees and belly tracked.")
//
// Only hips and knees are raw MediaPipe landmarks, per the build spec's own
// landmark list — no ankles or shoulders. "Belly" is the derived hip
// midpoint (see types.ts CalibrationData note), so it is satisfied by the
// same hip visibility check rather than a separate landmark. "Standing
// upright" is checked via the hip-to-knee vertical gap rather than a
// shoulder-hip line; "level" is checked at the knees rather than the
// ankles, for the same reason.

import { drawSkeleton, drawStandingKickbackGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  KNEE_LEVEL_TOL: 0.06,
  MIN_HIP_KNEE_GAP: 0.10,
  KICK_REACH_K: 0.35,
  LOWER_TOL_K: 0.12,
  MARK_RADIUS_K: 0.5,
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
  onComplete: (data: CalibrationData) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop: () => void;
}

function _dist2d(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  if (![lh, rh, lk, rk].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk };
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
    drawStandingKickbackGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Stand so your hips, knees and belly are all in frame');
      callbacks.onChecklistUpdate([
        { label: 'Hips, knees and belly in frame', pass: false },
        { label: 'Knees level with each other', pass: false },
        { label: 'Standing tall and upright', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let kneesLevel = false;
    let upright = false;

    if (roles) {
      kneesLevel = Math.abs(roles.leftKnee.y - roles.rightKnee.y) < GAME.KNEE_LEVEL_TOL;
      const hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
      const kneeMidY = (roles.leftKnee.y + roles.rightKnee.y) / 2;
      // Standard image convention: y grows downward, so an upright standing
      // body has knees visibly below (larger y than) the hips.
      upright = (kneeMidY - hipMidY) > GAME.MIN_HIP_KNEE_GAP;
    }

    const allPassed = bodyVisible && kneesLevel && upright;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your hips, knees and belly all in frame';
    } else if (!kneesLevel) {
      msg = 'Stand with both knees level';
    } else if (!upright) {
      msg = 'Stand up tall, facing the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Hips, knees and belly in frame', pass: bodyVisible },
      { label: 'Knees level with each other', pass: kneesLevel },
      { label: 'Standing tall and upright', pass: upright },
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

    const hipMid = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const hipWidth = _dist2d(roles.leftHip, roles.rightHip);
    const thighLen = (
      _dist2d(roles.leftHip, roles.leftKnee) + _dist2d(roles.rightHip, roles.rightKnee)
    ) / 2;

    const leftKneeRest = { x: roles.leftKnee.x, y: roles.leftKnee.y };
    const rightKneeRest = { x: roles.rightKnee.x, y: roles.rightKnee.y };

    const data: CalibrationData = {
      hipMid,
      hipWidth: Math.max(0.05, hipWidth),
      thighLen: Math.max(0.12, thighLen),
      leftKneeRest,
      rightKneeRest,
      kickReachY: Math.max(0.04, thighLen * GAME.KICK_REACH_K),
      lowerToleranceY: Math.max(0.025, thighLen * GAME.LOWER_TOL_K),
      markRadius: Math.max(0.03, hipWidth * GAME.MARK_RADIUS_K),
      bellyNeutral: hipMid,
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

      const msg = 'Stand facing the camera, with support like a wall or chair nearby — hips, knees and belly in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand facing the camera, with a wall or chair nearby for support. Keep your hips, knees and belly clearly visible. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
