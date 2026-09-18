// calibration.ts — The Zanskar Ice Crossing: supine bridge calibration gate (see build spec §4.1)
//
// Player calibrates lying on their back, hips already lifted into a bridge —
// unlike a seated-to-table game, the calibration pose IS the sustained hold
// this game plays from, since the hip-height gate runs continuously through
// every march (build spec §4.2), not per-rep. The key measurement — hip
// height relative to the shoulder-ankle line — reads far more reliably from
// a side-on camera view than a front-facing one (build spec §4.1's
// camera-angle note), so the instruction copy explicitly asks for a side-on,
// lying-down framing.

import { drawSkeleton, drawBridgeGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles, JointCheckItem } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

const GAME = {
  VIS_MIN: 0.4,
  HIP_ABOVE_LINE_K: 0.08,  // hipMidY must sit meaningfully above the shoulder-ankle line (bridge lifted, not flat on the floor)
  LYING_FLAT_TOL_K: 0.35,  // |shoulderY - ankleY| must be small relative to torsoLen — roughly horizontal, side-on
  LINE_TOL_K: 0.12,        // lineTol = torsoLen * K
  KNEE_LIFT_THRESHOLD_K: 0.16, // kneeLiftThreshold = torsoLen * K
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
  /** Read-only, additive (Section 4's Joint Focus calibration checklist):
   *  per-joint visibility, alongside the existing aggregate `onChecklistUpdate`.
   *  Optional so this stays backward-compatible with any caller that
   *  doesn't supply it. Never affects whether calibration passes. */
  onJointChecklistUpdate?: (items: JointCheckItem[]) => void;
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
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}

// Read-only, additive (Section 4's Joint Focus calibration checklist):
// per-joint visibility computed straight from raw landmarks, independent of
// `_getRoles`'s all-or-nothing aggregate — so the UI can say WHICH joint is
// hidden even while `_getRoles` returns null for everyone. Never read by
// `_onFrame`'s own pass/fail decision.
const JOINT_LABELS: [number, string][] = [
  [11, 'Left shoulder'], [12, 'Right shoulder'],
  [23, 'Left hip'], [24, 'Right hip'],
  [25, 'Left knee'], [26, 'Right knee'],
  [27, 'Left ankle'], [28, 'Right ankle'],
];

function _jointChecklist(lm: NormalizedLandmark[] | null): JointCheckItem[] {
  return JOINT_LABELS.map(([idx, jointLabel]) => ({
    jointLabel,
    pass: !!lm && (lm[idx]?.visibility ?? 0) >= GAME.VIS_MIN,
  }));
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks, eventBus?: GameEventBus): CalibrationEngine {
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
    drawBridgeGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you, side-on');
      callbacks.onMessageUpdate('Lie on your back facing sideways to the camera, full body in frame');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame, side-on',       pass: false },
        { label: 'Lying down, hips lifted into a bridge', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onJointChecklistUpdate?.(_jointChecklist(null));
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let bridged = false;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      const ankleMidY     = (roles.leftAnkle.y + roles.rightAnkle.y) / 2;
      const torsoLen      = _dist2d(
        { x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2, y: shoulderMidY },
        { x: (roles.leftHip.x + roles.rightHip.x) / 2, y: hipMidY },
      );
      const lyingFlat = Math.abs(shoulderMidY - ankleMidY) < torsoLen * GAME.LYING_FLAT_TOL_K;
      const groundLineY = (shoulderMidY + ankleMidY) / 2;
      const hipsLifted = (groundLineY - hipMidY) > torsoLen * GAME.HIP_ABOVE_LINE_K;
      bridged = lyingFlat && hipsLifted;
    }

    const allPassed = bodyVisible && bridged;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, hips, knees and ankles all in frame, side-on';
    } else if (!bridged) {
      msg = 'Lie on your back, knees bent, feet planted, and lift your hips into a bridge';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame, side-on',           pass: bodyVisible },
      { label: 'Lying down, hips lifted into a bridge',  pass: bridged },
    ]);
    callbacks.onJointChecklistUpdate?.(_jointChecklist(landmarks));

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
      eventBus?.emit('calibrationProgress', { fraction: frac });
      if (now - holdStartTime >= CONFIRM_DURATION) {
        _calibSuccess(roles);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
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
    const torsoLen  = _dist2d(shoulderMid, hipMid);

    const data: CalibrationData = {
      targetHipY: hipMid.y,
      lineTol: Math.max(0.02, torsoLen * GAME.LINE_TOL_K),
      leftKneeBaseY: roles.leftKnee.y,
      rightKneeBaseY: roles.rightKnee.y,
      kneeLiftThreshold: Math.max(0.02, torsoLen * GAME.KNEE_LIFT_THRESHOLD_K),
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

      const msg = 'Lie on your back facing sideways to the camera, knees bent, feet planted, full body in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onTimerUpdate('');
      speak('Lie on your back, side-on to the camera. Bend your knees, plant your feet, and lift your hips into a bridge. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
