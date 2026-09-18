// calibration.ts — The Bihu Boat Race: prone, side-viewed calibration gate.
//
// Every other game in this repo assumes a player standing or seated FACING
// the camera. This game calibrates lying face down (prone), miming a rowing
// pull — a front-facing camera can't see that arm cycle usefully, so this
// screen explicitly tells the player to prop their camera low, to their
// SIDE, rather than reusing the standard "stand facing your camera" copy.
//
// Tracked landmarks are wrists, elbows and shoulders only (no hips — see
// build spec §4.1). "Side view" is approximated by the shoulders reading as
// foreshortened in x (a front-on camera would see them spread wide apart;
// a side-on camera sees them nearly stacked). The ready pose is elbows bent
// in close to the body — the resting point of the reach-and-pull cycle.

import { drawSkeleton, drawProneGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, JointCheckItem } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

const CONFIRM_DURATION       = 700;
const TIMEOUT_DURATION       = 30000;
const VIS_MIN                = 0.4;
const SHOULDER_FORESHORTEN_MAX = 0.10; // shoulders read close together in x from the side
const ELBOW_BENT_MAX         = 110;    // resting/pulled elbow angle — the cycle's ready point

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onMessageUpdate:    (msg: string) => void;
  onChecklistUpdate:  (items: CheckItem[]) => void;
  onProgressUpdate:   (frac: number) => void;
  onTimerUpdate:      (text: string) => void;
  onTimeout:          () => void;
  onComplete:         (data: CalibrationData) => void;
  /** Read-only, additive (the Joint Focus calibration checklist): per-joint
   *  visibility, alongside the existing aggregate `onChecklistUpdate`.
   *  Optional so this stays backward-compatible with any caller that doesn't
   *  supply it. Never affects whether calibration passes. */
  onJointChecklistUpdate?: (items: JointCheckItem[]) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop:  () => void;
}

// Read-only, additive (the Joint Focus calibration checklist): per-joint
// visibility, in plain names, independent of the aggregate armsVisible check
// below — so the UI can say WHICH joint is hidden.
const JOINT_LABELS: [number, string][] = [
  [11, 'Left shoulder'], [12, 'Right shoulder'],
  [13, 'Left elbow'], [14, 'Right elbow'],
  [15, 'Left wrist'], [16, 'Right wrist'],
];

function _jointChecklist(lm: NormalizedLandmark[] | null): JointCheckItem[] {
  return JOINT_LABELS.map(([idx, jointLabel]) => ({
    jointLabel,
    pass: !!lm && (lm[idx]?.visibility ?? 0) >= VIS_MIN,
  }));
}

function _missingJointNames(lm: NormalizedLandmark[] | null): string[] {
  return _jointChecklist(lm).filter((j) => !j.pass).map((j) => j.jointLabel);
}

function _angleDeg(
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number },
): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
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
    drawProneGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Camera cannot see you — lie face down, camera to your side');
      callbacks.onMessageUpdate('Lie face down on a mat, and prop your camera low, to your side — not facing you');
      callbacks.onChecklistUpdate([
        { label: 'Wrists, elbows and shoulders in frame', pass: false },
        { label: 'Camera positioned to the side, near floor level', pass: false },
        { label: 'Resting position — elbows bent in', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onJointChecklistUpdate?.(_jointChecklist(null));
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const ls = landmarks[11], rs = landmarks[12];
    const le = landmarks[13], re = landmarks[14];
    const lw = landmarks[15], rw = landmarks[16];

    const vis = (lm: NormalizedLandmark | undefined) => (lm?.visibility ?? 0) >= VIS_MIN;
    const armsVisible = [ls, rs, le, re, lw, rw].every(vis);

    let sideView = false;
    let restingPose = false;

    if (armsVisible) {
      sideView = Math.abs(ls.x - rs.x) < SHOULDER_FORESHORTEN_MAX;

      const leftAngle  = _angleDeg(ls, le, lw);
      const rightAngle = _angleDeg(rs, re, rw);
      const avgAngle   = (leftAngle + rightAngle) / 2;
      restingPose = avgAngle <= ELBOW_BENT_MAX;
    }

    const allPassed = armsVisible && sideView && restingPose;

    let msg: string;
    if (!armsVisible) {
      // Name the body part the camera can't see, rather than a generic
      // "get in frame" — plain names, no left/right jargon.
      const missing = _missingJointNames(landmarks);
      msg = missing.length > 0
        ? `Can't see your ${missing.join(', ').toLowerCase()} — shift so your whole arm is in frame`
        : 'Get your wrists, elbows and shoulders all in frame';
    } else if (!sideView) {
      msg = 'Reposition your camera to see you from the SIDE, not head-on';
    } else if (!restingPose) {
      msg = 'Rest with your elbows bent in close, ready to reach';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Wrists, elbows and shoulders in frame',            pass: armsVisible },
      { label: 'Camera positioned to the side, near floor level',  pass: sideView },
      { label: 'Resting position — elbows bent in',                pass: restingPose },
    ]);
    callbacks.onJointChecklistUpdate?.(_jointChecklist(landmarks));

    if (allPassed) {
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
        _calibSuccess(landmarks);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
    }
  }

  function _calibSuccess(landmarks: NormalizedLandmark[]): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const ls = landmarks[11], rs = landmarks[12];

    const data: CalibrationData = {
      shoulderWidth: Math.abs(ls.x - rs.x),
      timestamp:     Date.now(),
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

      const msg = 'Lie face down on a mat, camera propped low to your side';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onTimerUpdate('');
      speak('Lie face down on a mat, and position your camera to the side, near the floor, so it can see your arm pull. Rest with your elbows bent in, then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
