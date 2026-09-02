// calibration.ts — The Coral Divers of Lakshadweep: side-lying calibration gate.
//
// Camera angle (build prompt §4.1 — not specified by the source doc, resolved
// here): positioned in front of the player's body, roughly at floor level —
// that view shows the top leg lifting away from the bottom leg most clearly,
// unlike a true side-on shot which would look down the length of the body.
//
// Tracks LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE, LEFT_ANKLE, RIGHT_ANKLE
// only, per the build prompt's landmark list. Since there is no reliable
// shoulder reading required, "lying down" is inferred from the hip/knee/ankle
// bounding box being wider than it is tall (legs laid out horizontally),
// distinct from a standing pose's tall/narrow box.
//
// "Top leg" vs "bottom leg" is camera-relative, not fixed to LEFT/RIGHT
// (build prompt §4.1): whichever leg's landmarks read higher in the frame
// (lower y) once the player is settled is locked in as the top leg for the
// whole session — determined once here, not re-evaluated during play, since
// the legs cross in y during the lift itself. The player's own left/right
// self-report (collected by game-layer.tsx before this engine starts, per
// §4.6) is carried through separately as `sideTested` for RawGameData/report
// purposes only — it does not drive which landmark set gets tracked.

import { drawSkeleton, drawLyingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  LYING_ASPECT_MIN: 1.3,     // (horizontal span / vertical span) of the 6 landmarks must exceed this to read as "lying down"
  LIFT_K: 0.20,               // liftThreshold = topLegLength * K
  RETURN_K: 0.35,             // returnThreshold = liftThreshold * K
  MAX_LOWER_RATE_K: 1.4,      // maxLowerRate = topLegLength * K, per second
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
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lh, rh, lk, rk, la, ra].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra };
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating      = false;
  let calibStartTime   = 0;
  let holdStartTime    = 0;
  let isHolding         = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawLyingGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your hips, knees and ankles in frame, lying on your side');
      callbacks.onChecklistUpdate([
        { label: 'Legs fully in frame',   pass: false },
        { label: 'Lying on your side',    pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const legsVisible = !!roles;

    let lyingDown = false;

    if (roles) {
      const xs = [roles.leftHip.x, roles.rightHip.x, roles.leftKnee.x, roles.rightKnee.x, roles.leftAnkle.x, roles.rightAnkle.x];
      const ys = [roles.leftHip.y, roles.rightHip.y, roles.leftKnee.y, roles.rightKnee.y, roles.leftAnkle.y, roles.rightAnkle.y];
      const hSpan = Math.max(...xs) - Math.min(...xs);
      const vSpan = Math.max(...ys) - Math.min(...ys);
      lyingDown = vSpan > 0.001 ? (hSpan / vSpan) >= GAME.LYING_ASPECT_MIN : hSpan > 0.15;
    }

    const allPassed = legsVisible && lyingDown;

    let msg: string;
    if (!legsVisible) {
      msg = 'Get your hips, knees and ankles all in frame';
    } else if (!lyingDown) {
      msg = 'Lie down on your side, front of your body facing the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Legs fully in frame', pass: legsVisible },
      { label: 'Lying on your side',  pass: lyingDown },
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

    const leftAvgY = (roles.leftHip.y + roles.leftKnee.y + roles.leftAnkle.y) / 3;
    const rightAvgY = (roles.rightHip.y + roles.rightKnee.y + roles.rightAnkle.y) / 3;
    const topIsLeftLandmark = leftAvgY < rightAvgY;

    const topHip   = topIsLeftLandmark ? roles.leftHip   : roles.rightHip;
    const topAnkle = topIsLeftLandmark ? roles.leftAnkle : roles.rightAnkle;

    const topLegLength = Math.max(0.05, _dist2d(topHip, topAnkle));
    const liftThreshold = Math.max(0.02, topLegLength * GAME.LIFT_K);

    const data: CalibrationData = {
      topIsLeftLandmark,
      topHipRest: { x: topHip.x, y: topHip.y },
      topAnkleRest: { x: topAnkle.x, y: topAnkle.y },
      topLegLength,
      liftThreshold,
      returnThreshold: liftThreshold * GAME.RETURN_K,
      maxLowerRate: topLegLength * GAME.MAX_LOWER_RATE_K,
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

      const msg = 'Lie on your side on the floor, front of your body facing the camera, hips knees and ankles in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Lie down on your side on the floor, with the front of your body facing the camera at floor level. Keep your hips, knees and ankles visible, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
