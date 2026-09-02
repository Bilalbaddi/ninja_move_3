// calibration.ts — The Net-Haulers of Neil Island: standing-or-seated calibration gate
// (see build spec §4.1)
//
// Player calibrates standing or seated, facing the camera, arms relaxed —
// a standard front-facing setup, no special camera-angle handling needed
// (unlike this game's side-on or prone Volume 2 siblings). Only wrists,
// elbows and shoulders are tracked; hips/knees/ankles are never read, so
// posture (standing vs seated) is never itself verified — the player is
// simply asked to keep shoulders and arms clearly in frame.

import { drawSkeleton, drawHaulerGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  REST_TOL_K: 0.6, // |wristY - shoulderMidY| within shoulderW*K of resting arm position
  ELBOW_PULL_MARGIN_K: 0.55, // pullElbowOffsetX = elbowRestOffsetX + shoulderW * K
  EXTEND_WRIST_K: 0.65, // extendWristDist = armLen * K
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
  const lw = lm[15], rw = lm[16], le = lm[13], re = lm[14], ls = lm[11], rs = lm[12];
  if (![lw, rw, le, re, ls, rs].every(vis)) return null;
  return {
    leftWrist: lw, rightWrist: rw, leftElbow: le, rightElbow: re,
    leftShoulder: ls, rightShoulder: rs,
  };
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
    drawHaulerGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your shoulders, elbows and wrists in frame, arms relaxed');
      callbacks.onChecklistUpdate([
        { label: 'Shoulders, elbows, wrists in frame', pass: false },
        { label: 'Arms relaxed at rest', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let armsRelaxed = false;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const wristMidY = (roles.leftWrist.y + roles.rightWrist.y) / 2;
      armsRelaxed = Math.abs(wristMidY - shoulderMidY) < shoulderW * GAME.REST_TOL_K;
    }

    const allPassed = bodyVisible && armsRelaxed;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows and wrists all in frame';
    } else if (!armsRelaxed) {
      msg = 'Let your arms rest naturally in front of you';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Shoulders, elbows, wrists in frame', pass: bodyVisible },
      { label: 'Arms relaxed at rest', pass: armsRelaxed },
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

    const shoulderMid = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const armLen = (
      _dist2d(roles.leftShoulder, roles.leftWrist) + _dist2d(roles.rightShoulder, roles.rightWrist)
    ) / 2;
    const elbowRestOffsetX = (
      Math.abs(roles.leftElbow.x - shoulderMid.x) + Math.abs(roles.rightElbow.x - shoulderMid.x)
    ) / 2;

    const data: CalibrationData = {
      shoulderMid,
      shoulderW: Math.max(0.05, shoulderW),
      armLen: Math.max(0.10, armLen),
      elbowRestOffsetX,
      pullElbowOffsetX: elbowRestOffsetX + shoulderW * GAME.ELBOW_PULL_MARGIN_K,
      extendWristDist: armLen * GAME.EXTEND_WRIST_K,
      targetPos: { x: shoulderMid.x, y: shoulderMid.y + shoulderW * 0.9 },
      markRadius: Math.max(0.03, shoulderW * GAME.MARK_RADIUS_K),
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

      const msg = 'Stand or sit facing the camera, shoulders and arms in frame, arms relaxed';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand or sit facing the camera, with your shoulders and arms clearly visible, arms relaxed. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
