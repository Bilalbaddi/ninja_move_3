// calibration.ts — The Yak Trail of Sikkim: seated-or-standing-with-support,
// front-facing calibration gate.
//
// Tracks LEFT/RIGHT ANKLE, HEEL, FOOT_INDEX (6 landmarks) per the build
// prompt's landmark list (§4.1) — no shoulder/hip/knee data is required, so
// this game does not gate on "standing tall": it works seated or standing
// with support, exactly as the build prompt specifies (§0.3).
//
// Which foot is tested is collected by game-layer.tsx BEFORE this engine
// starts (build prompt §4.6's foot-choice-at-calibration resolution) and is
// passed in via start(footTested). The tested foot's ankle/heel/toe rest
// positions and the ring's centre/radius are all derived here, once, from
// real landmark position at lock-in.

import { drawSkeleton, drawCalibGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type {
  NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles, Vec2, FootSide,
} from './types';

const GAME = {
  VIS_MIN: 0.5,
  FEET_NOT_CUT_MAX_Y: 0.97,
  MOTION_STILL: 0.012,
  HOLD_MS: 1200,
  RING_RADIUS_K: 1.4,   // ringRadius = footSpan * K
  RING_OFFSET_K: 1.6,   // ringCenter.x = testedAnkleRest.x + outwardSign * ringRadius * K
  RING_LIFT_K: 0.9,     // ringCenter sits ringRadius * K above testedFootRest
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
  start: (footTested: FootSide) => void;
  stop: () => void;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function _centroid3(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const la = lm[27], ra = lm[28], lh = lm[29], rh = lm[30], lf = lm[31], rf = lm[32];
  if (![la, ra, lh, rh, lf, rf].every(vis)) return null;
  return {
    leftAnkle: la, rightAnkle: ra,
    leftHeel: lh, rightHeel: rh,
    leftFootIndex: lf, rightFootIndex: rf,
  };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating = false;
  let footTested: FootSide = 'left';
  let calibStartTime = 0;
  let holdStartTime = 0;
  let isHolding = false;
  let risingTonePlayed = false;
  let prevFootMid: Vec2 | null = null;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawCalibGhost(ctx, w, h);

    if (elapsed > TIMEOUT_MS) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see your feet');
      callbacks.onMessageUpdate('Get your ankles and feet in frame, seated or standing with support');
      callbacks.onChecklistUpdate([
        { label: 'Feet and ankles in frame', pass: false },
        { label: 'Feet not cut off', pass: false },
        { label: 'Holding still', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false; prevFootMid = null;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let feetNotCut = false;
    let chkStill = false;
    let testedFootMid: Vec2 = { x: 0, y: 0 };

    if (roles) {
      feetNotCut = Math.max(roles.leftFootIndex.y, roles.rightFootIndex.y) < GAME.FEET_NOT_CUT_MAX_Y;

      const testedAnkle = footTested === 'left' ? roles.leftAnkle : roles.rightAnkle;
      const testedHeel = footTested === 'left' ? roles.leftHeel : roles.rightHeel;
      const testedToe = footTested === 'left' ? roles.leftFootIndex : roles.rightFootIndex;
      testedFootMid = _centroid3(testedAnkle, testedHeel, testedToe);

      let motionOk = true;
      if (prevFootMid) {
        const motion = _dist2d(testedFootMid, prevFootMid);
        motionOk = motion < GAME.MOTION_STILL;
      }
      prevFootMid = testedFootMid;

      chkStill = feetNotCut && motionOk;
    } else {
      prevFootMid = null;
    }

    const allPassed = bodyVisible && feetNotCut && chkStill;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get both ankles and feet clearly in frame';
    } else if (!feetNotCut) {
      msg = 'Move back a little so your feet are not cut off';
    } else if (!chkStill) {
      msg = 'Hold your foot still for a moment';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Feet and ankles in frame', pass: bodyVisible },
      { label: 'Feet not cut off', pass: feetNotCut },
      { label: 'Holding still', pass: chkStill },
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

    const testedAnkle = footTested === 'left' ? roles.leftAnkle : roles.rightAnkle;
    const testedHeel = footTested === 'left' ? roles.leftHeel : roles.rightHeel;
    const testedToe = footTested === 'left' ? roles.leftFootIndex : roles.rightFootIndex;
    const otherAnkle = footTested === 'left' ? roles.rightAnkle : roles.leftAnkle;

    const footSpan = Math.max(0.03, _dist2d(testedAnkle, testedToe));
    const floorY = Math.max(roles.leftHeel.y, roles.rightHeel.y, roles.leftFootIndex.y, roles.rightFootIndex.y);
    const testedFootRest = _centroid3(testedAnkle, testedHeel, testedToe);

    const outwardSign: 1 | -1 = testedAnkle.x >= otherAnkle.x ? 1 : -1;
    const ringRadius = footSpan * GAME.RING_RADIUS_K;
    const ringCenter: Vec2 = {
      x: testedAnkle.x + outwardSign * ringRadius * GAME.RING_OFFSET_K,
      y: testedFootRest.y - ringRadius * GAME.RING_LIFT_K,
    };

    const data: CalibrationData = {
      footTested,
      footSpan,
      floorY,
      testedAnkleRest: { x: testedAnkle.x, y: testedAnkle.y },
      testedHeelRest: { x: testedHeel.x, y: testedHeel.y },
      testedToeRest: { x: testedToe.x, y: testedToe.y },
      testedFootRest,
      ringCenter,
      ringRadius,
      outwardSign,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(chosenFoot: FootSide): void {
      calibrating = true;
      footTested = chosenFoot;
      calibStartTime = performance.now();
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;
      prevFootMid = null;

      const msg = `Get comfortable, seated or standing with support — you'll be circling your ${chosenFoot} foot`;
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak(`Get comfortable, seated or standing with support. You will be circling your ${chosenFoot} foot. Hold still to begin.`, 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
