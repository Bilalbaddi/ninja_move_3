// calibration.ts — The Net Menders of Goa: side-lying, forearm-propped calibration gate.
//
// Camera angle (build prompt §4.1): positioned in front of the player's
// body, roughly at floor level — that view shows the hip rising away from
// the floor line most clearly, same resolution as coral-divers-lakshadweep's
// front-facing floor-level framing (a true side-on shot would look down the
// length of the body instead of showing the lift).
//
// Tracks LEFT/RIGHT SHOULDER, ELBOW, HIP, KNEE, ANKLE (10 landmarks) per the
// build prompt's landmark list. "Lying down, propped on the forearm" is
// inferred from two checks: (1) the bounding box of all 10 landmarks reading
// wider than tall (body laid out horizontally, same aspect check
// coral-divers-lakshadweep uses), and (2) the top elbow sitting roughly
// under the top shoulder rather than stretched flat out to the side — a
// simple proxy for "propped on the forearm" rather than lying fully flat.
// This second check is an inferred placeholder (the source doc never
// specifies a numeric propped-forearm test) — flag to Govind.
//
// "Top side" is camera-relative, not fixed to LEFT/RIGHT (build prompt
// §4.1): whichever landmark set reads higher in the frame (lower y) once the
// player is settled is locked in as the top side for the whole session —
// determined once here, not re-evaluated during play, since the two sides
// cross in y during the lift itself. The player's own left/right self-report
// (collected by game-layer.tsx before this engine starts, per §4.6) is
// carried through separately as `sideTested` for RawGameData/report
// purposes only — it does not drive which landmark set gets tracked.

import { drawSkeleton, drawLyingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles } from './types';

const GAME = {
  VIS_MIN: 0.4,
  LYING_ASPECT_MIN: 1.3,      // (horizontal span / vertical span) of the 10 landmarks must exceed this to read as "lying down"
  ELBOW_UNDER_SHOULDER_K: 0.55, // |topElbow.x - topShoulder.x| must stay under topTorsoLen * K to read as "propped on the forearm"
  LIFT_K: 0.20,                // liftThreshold = topTorsoLen * K
  RETURN_K: 0.35,              // returnThreshold = liftThreshold * K
  MAX_LOWER_RATE_K: 1.4,       // maxLowerRate = topTorsoLen * K, per second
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
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, le, re, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re,
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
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
      callbacks.onMessageUpdate('Get your shoulders, elbows, hips, knees and ankles in frame, lying on your side');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',         pass: false },
        { label: 'Lying on your side, propped', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;

    let propped = false;

    if (roles) {
      const xs = [
        roles.leftShoulder.x, roles.rightShoulder.x, roles.leftElbow.x, roles.rightElbow.x,
        roles.leftHip.x, roles.rightHip.x, roles.leftKnee.x, roles.rightKnee.x,
        roles.leftAnkle.x, roles.rightAnkle.x,
      ];
      const ys = [
        roles.leftShoulder.y, roles.rightShoulder.y, roles.leftElbow.y, roles.rightElbow.y,
        roles.leftHip.y, roles.rightHip.y, roles.leftKnee.y, roles.rightKnee.y,
        roles.leftAnkle.y, roles.rightAnkle.y,
      ];
      const hSpan = Math.max(...xs) - Math.min(...xs);
      const vSpan = Math.max(...ys) - Math.min(...ys);
      const lyingDown = vSpan > 0.001 ? (hSpan / vSpan) >= GAME.LYING_ASPECT_MIN : hSpan > 0.15;

      const leftAvgY = (roles.leftShoulder.y + roles.leftHip.y + roles.leftKnee.y + roles.leftAnkle.y) / 4;
      const rightAvgY = (roles.rightShoulder.y + roles.rightHip.y + roles.rightKnee.y + roles.rightAnkle.y) / 4;
      const topIsLeftLandmark = leftAvgY < rightAvgY;
      const topShoulder = topIsLeftLandmark ? roles.leftShoulder : roles.rightShoulder;
      const topElbow = topIsLeftLandmark ? roles.leftElbow : roles.rightElbow;
      const topHip = topIsLeftLandmark ? roles.leftHip : roles.rightHip;
      const topTorsoLen = Math.max(0.05, _dist2d(topShoulder, topHip));
      const elbowUnderShoulder = Math.abs(topElbow.x - topShoulder.x) <= topTorsoLen * GAME.ELBOW_UNDER_SHOULDER_K;

      propped = lyingDown && elbowUnderShoulder;
    }

    const allPassed = bodyVisible && propped;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, hips, knees and ankles all in frame';
    } else if (!propped) {
      msg = 'Lie on your side, propped on your forearm, front of your body facing the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',          pass: bodyVisible },
      { label: 'Lying on your side, propped', pass: propped },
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

    const leftAvgY = (roles.leftShoulder.y + roles.leftHip.y + roles.leftKnee.y + roles.leftAnkle.y) / 4;
    const rightAvgY = (roles.rightShoulder.y + roles.rightHip.y + roles.rightKnee.y + roles.rightAnkle.y) / 4;
    const topIsLeftLandmark = leftAvgY < rightAvgY;

    const topShoulder = topIsLeftLandmark ? roles.leftShoulder : roles.rightShoulder;
    const topHip       = topIsLeftLandmark ? roles.leftHip     : roles.rightHip;

    const topTorsoLen = Math.max(0.05, _dist2d(topShoulder, topHip));
    const liftThreshold = Math.max(0.02, topTorsoLen * GAME.LIFT_K);

    const data: CalibrationData = {
      topIsLeftLandmark,
      topHipRest: { x: topHip.x, y: topHip.y },
      topTorsoLen,
      liftThreshold,
      returnThreshold: liftThreshold * GAME.RETURN_K,
      maxLowerRate: topTorsoLen * GAME.MAX_LOWER_RATE_K,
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

      const msg = 'Lie on your side on the floor, propped on your forearm, front of your body facing the camera, full body in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Lie down on your side on the floor, propped on your forearm, with the front of your body facing the camera at floor level. Keep your shoulders, hips, knees and ankles visible, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
