// calibration.ts — The Hojagiri Dance: standing, front-facing calibration gate.
//
// Tracks LEFT/RIGHT SHOULDER, HIP, KNEE, ANKLE (8 landmarks) per the build
// prompt's landmark list (§4.1) — shoulders included beyond the doc's
// literal "hips and legs" so the standing leg and upper body can be
// confirmed stable while the working leg circles.
//
// "Standing, front-facing" is confirmed by: full body in frame, torso
// upright (hips clearly below shoulders), and both feet roughly level and
// grounded — the same class of upright check cat-stance's Stage A2 uses.
//
// Which leg is tested is collected by game-layer.tsx BEFORE this engine
// starts (build prompt §4.6's leg-choice-at-calibration resolution) and is
// passed in via start(legTested). The standing/tested ankle-knee-hip
// baselines and the ring's centre/radius are all derived here, once, from
// real landmark position at lock-in.

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type {
  NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles, Vec2, LegSide,
} from './types';

const GAME = {
  VIS_MIN: 0.5,
  UPRIGHT_GAP_MIN: 0.10,   // hipMidY must sit below shoulderMidY by at least this fraction of frame height
  FEET_LEVEL_TOL: 0.06,    // |leftAnkle.y - rightAnkle.y| must stay under this to read as "grounded on both feet"
  HOLD_MS: 900,
  RING_OFFSET_K: 1.3,      // ringCenter.x = testedAnkleRest.x + outwardSign * ringRadius * K
  RING_RADIUS_K: 0.22,     // ringRadius = legLength * K
  RING_LIFT_K: 0.16,       // ringCenter sits legLength * K above the tested ankle's rest height
  STANDING_TOL_K: 1.1,     // standingStabilityTol = shoulderW * K
};

const TIMEOUT_MS = 30000;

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
  start: (legTested: LegSide) => void;
  stop: () => void;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating = false;
  let legTested: LegSide = 'left';
  let calibStartTime = 0;
  let holdStartTime = 0;
  let isHolding = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawStandingGhost(ctx, w, h);

    if (elapsed > TIMEOUT_MS) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your shoulders, hips, knees and ankles in frame, standing tall');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame', pass: false },
        { label: 'Standing tall, upright', pass: false },
        { label: 'Both feet grounded', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let upright = false;
    let grounded = false;

    if (roles) {
      const shMid = _midpt(roles.leftShoulder, roles.rightShoulder);
      const hiMid = _midpt(roles.leftHip, roles.rightHip);
      upright = hiMid.y < shMid.y - GAME.UPRIGHT_GAP_MIN;
      grounded = Math.abs(roles.leftAnkle.y - roles.rightAnkle.y) < GAME.FEET_LEVEL_TOL;
    }

    const allPassed = bodyVisible && upright && grounded;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, hips, knees and ankles all in frame';
    } else if (!upright) {
      msg = 'Stand up tall — full height, upright';
    } else if (!grounded) {
      msg = 'Stand evenly on both feet, level on the floor';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame', pass: bodyVisible },
      { label: 'Standing tall, upright', pass: upright },
      { label: 'Both feet grounded', pass: grounded },
    ]);

    if (allPassed && roles) {
      if (!isHolding) {
        holdStartTime = now;
        isHolding = true;
        risingTonePlayed = false;
      }
      if (!risingTonePlayed) {
        playRisingTone(GAME.HOLD_MS);
        risingTonePlayed = true;
      }
      const frac = Math.min(1, (now - holdStartTime) / GAME.HOLD_MS);
      callbacks.onProgressUpdate(frac);
      if (now - holdStartTime >= GAME.HOLD_MS) {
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

    const shMid = _midpt(roles.leftShoulder, roles.rightShoulder);
    const hiMid = _midpt(roles.leftHip, roles.rightHip);
    const shoulderW = Math.max(0.05, Math.abs(roles.rightShoulder.x - roles.leftShoulder.x));

    const testedHip = legTested === 'left' ? roles.leftHip : roles.rightHip;
    const testedKnee = legTested === 'left' ? roles.leftKnee : roles.rightKnee;
    const testedAnkle = legTested === 'left' ? roles.leftAnkle : roles.rightAnkle;
    const standingHip = legTested === 'left' ? roles.rightHip : roles.leftHip;
    const standingKnee = legTested === 'left' ? roles.rightKnee : roles.leftKnee;
    const standingAnkle = legTested === 'left' ? roles.rightAnkle : roles.leftAnkle;

    const legLength = Math.max(0.15, _dist2d(testedHip, testedAnkle));
    const floorY = Math.max(roles.leftAnkle.y, roles.rightAnkle.y);

    const outwardSign: 1 | -1 = testedAnkle.x >= hiMid.x ? 1 : -1;
    const ringRadius = legLength * GAME.RING_RADIUS_K;
    const ringCenter: Vec2 = {
      x: testedAnkle.x + outwardSign * ringRadius * GAME.RING_OFFSET_K,
      y: testedAnkle.y - legLength * GAME.RING_LIFT_K,
    };

    const data: CalibrationData = {
      legTested,
      shoulderMid: shMid,
      hipMid: hiMid,
      shoulderW,
      legLength,
      floorY,
      testedHipRest: { x: testedHip.x, y: testedHip.y },
      testedKneeRest: { x: testedKnee.x, y: testedKnee.y },
      testedAnkleRest: { x: testedAnkle.x, y: testedAnkle.y },
      standingHipRest: { x: standingHip.x, y: standingHip.y },
      standingKneeRest: { x: standingKnee.x, y: standingKnee.y },
      standingAnkleRest: { x: standingAnkle.x, y: standingAnkle.y },
      ringCenter,
      ringRadius,
      standingStabilityTol: shoulderW * GAME.STANDING_TOL_K,
      outwardSign,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(chosenLeg: LegSide): void {
      calibrating = true;
      legTested = chosenLeg;
      calibStartTime = performance.now();
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;

      const msg = `Stand tall, full body in frame — you'll be circling your ${chosenLeg} leg`;
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak(`Stand tall with your full body in frame. You will be circling your ${chosenLeg} leg. Hold still to begin.`, 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
