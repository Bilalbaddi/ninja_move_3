// calibration.ts — The Mallakhamb Pole: seated-to-table calibration gate (see build spec §4.1)
//
// Player calibrates seated, hands and feet planted, ready to lift into a table
// (reverse-plank) position. The key measurement — hip height relative to the
// shoulder-ankle line — reads far more reliably from a side-on camera view
// than a front-facing one (build spec §4.1's camera-angle note), so the
// instruction copy explicitly asks for a side-on framing, same as a
// plank-position game would be shot.

import { drawSkeleton, drawSeatedGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  SEATED_HIP_BELOW_SHOULDER_K: 0.10, // hipMidY must sit meaningfully below shoulderMidY (seated, not lying flat)
  LINE_TOL_K: 0.15,                  // lineTol = torsoLen * K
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
  const lw = lm[15], rw = lm[16], le = lm[13], re = lm[14];
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lw, rw, le, re, ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftWrist: lw, rightWrist: rw, leftElbow: le, rightElbow: re,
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
    drawSeatedGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you, side-on');
      callbacks.onMessageUpdate('Sit facing sideways to the camera, hands and feet planted, full body in frame');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame, side-on',   pass: false },
        { label: 'Seated, hands and feet planted', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let seated = false;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      const torsoLen      = _dist2d(
        { x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2, y: shoulderMidY },
        { x: (roles.leftHip.x + roles.rightHip.x) / 2, y: hipMidY },
      );
      seated = (hipMidY - shoulderMidY) > torsoLen * GAME.SEATED_HIP_BELOW_SHOULDER_K;
    }

    const allPassed = bodyVisible && seated;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your wrists, elbows, shoulders, hips, knees and ankles all in frame, side-on';
    } else if (!seated) {
      msg = 'Sit down with your hips below your shoulders, hands and feet planted';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame, side-on',    pass: bodyVisible },
      { label: 'Seated, hands and feet planted', pass: seated },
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

    const shoulderMid = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const hipMid = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const ankleMidY = (roles.leftAnkle.y + roles.rightAnkle.y) / 2;
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const torsoLen  = _dist2d(shoulderMid, hipMid);

    const targetHipY = shoulderMid.y + (ankleMidY - shoulderMid.y) * 0.5;

    const data: CalibrationData = {
      targetHipY,
      lineTol: Math.max(0.02, torsoLen * GAME.LINE_TOL_K),
      shoulderMidX: shoulderMid.x,
      shoulderW: Math.max(0.05, shoulderW),
      torsoLen: Math.max(0.05, torsoLen),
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

      const msg = 'Sit facing sideways to the camera, hands and feet planted on the floor, full body in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Sit down side-on to the camera, hands and feet planted, full body visible. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
