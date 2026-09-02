// calibration.ts — The Sonmarg Snow Signal: standing calibration gate, arms free overhead
// (see build spec §4.1)
//
// Player calibrates standing, facing the camera, arms relaxed at the sides, with enough
// headroom in frame to sweep both arms overhead. There is no single-shot "arms overhead"
// requirement during calibration itself — the overhead threshold is derived from measured
// arm length once the relaxed stance locks, exactly the way the diamond-plank calibration in
// The Ghat Akhada derives its depth threshold from measured arm length.

import { drawSkeleton, drawSnowAngelGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  REST_TOL_K: 0.5, // |wristY - hipMidY| < shoulderW * K → arms relaxed at sides
  HEADROOM_MIN: 0.16, // nose.y must exceed this → enough headroom above to sweep overhead
  OVERHEAD_K: 1.05, // overheadY = shoulderMidY - armLen * K
  HALF_FRAC: 0.5, // halfY = midpoint between wristRestY and overheadY
  LOW_TOL_K: 0.22, // lowReturnY = wristRestY + armLen * K (slack for "back near the hips")
  MARK_RADIUS_K: 0.6,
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
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16], lh = lm[23], rh = lm[24];
  if (![ls, rs, le, re, lw, rw, lh, rh].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re,
    leftWrist: lw, rightWrist: rw, leftHip: lh, rightHip: rh,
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
    drawSnowAngelGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, arms relaxed at your sides');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame', pass: false },
        { label: 'Arms relaxed at your sides', pass: false },
        { label: 'Headroom to sweep overhead', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let armsRelaxed = false;
    let headroomOk = false;

    if (roles) {
      const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
      const hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
      const wristRestY = (roles.leftWrist.y + roles.rightWrist.y) / 2;
      armsRelaxed = Math.abs(wristRestY - hipMidY) < shoulderW * GAME.REST_TOL_K;

      const nose = landmarks[0];
      headroomOk = !!nose && (nose.visibility ?? 1) >= GAME.VIS_MIN && nose.y > GAME.HEADROOM_MIN;
    }

    const allPassed = bodyVisible && armsRelaxed && headroomOk;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!headroomOk) {
      msg = 'Step back — you need room above your head to sweep overhead';
    } else if (!armsRelaxed) {
      msg = 'Let your arms hang relaxed at your sides';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame', pass: bodyVisible },
      { label: 'Arms relaxed at your sides', pass: armsRelaxed },
      { label: 'Headroom to sweep overhead', pass: headroomOk },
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
    const hipMid = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const shoulderW = _dist2d(roles.leftShoulder, roles.rightShoulder);
    const armLen = (
      _dist2d(roles.leftShoulder, roles.leftWrist) + _dist2d(roles.rightShoulder, roles.rightWrist)
    ) / 2;
    const wristRestY = (roles.leftWrist.y + roles.rightWrist.y) / 2;
    const overheadY = shoulderMid.y - armLen * GAME.OVERHEAD_K;
    const halfY = wristRestY - (wristRestY - overheadY) * GAME.HALF_FRAC;
    const lowReturnY = wristRestY + armLen * GAME.LOW_TOL_K;

    const data: CalibrationData = {
      shoulderMid,
      hipMid,
      wristRestY,
      overheadY,
      halfY,
      lowReturnY,
      shoulderW,
      armLen,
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

      const msg = 'Stand facing the camera, full body in frame, arms relaxed at your sides';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Stand facing the camera with your full body visible and your arms relaxed at your sides. Leave room above your head to sweep overhead. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
