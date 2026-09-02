// calibration.ts — The Nagada Duel: plank calibration gate (see build spec §4.1)
//
// Player calibrates in a plank position, full body in frame. Gates on the 8
// tracked landmarks (shoulders, elbows, wrists, hips) being visible, a
// straight body line (camera sees the plank extending away, so shoulders sit
// lower/closer in frame than hips), and the player demonstrating the HANDS
// (straight-arm) position — the duel always opens on the champion's high beat.

import { drawSkeleton, drawPlankGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback } from './types';

const CONFIRM_DURATION = 600;
const TIMEOUT_DURATION = 30000;
const VIS_MIN           = 0.4;
const STRAIGHT_LINE_MIN = 0.04;
const HAND_ANGLE_MIN    = 150;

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
    drawPlankGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, in a plank position');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',      pass: false },
        { label: 'Straight body line',      pass: false },
        { label: 'Starting in HANDS position', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const ls = landmarks[11], rs = landmarks[12];
    const le = landmarks[13], re = landmarks[14];
    const lw = landmarks[15], rw = landmarks[16];
    const lh = landmarks[23], rh = landmarks[24];

    const vis = (lm: NormalizedLandmark | undefined) => (lm?.visibility ?? 0) >= VIS_MIN;
    const bodyVisible = [ls, rs, le, re, lw, rw, lh, rh].every(vis);

    let straightLine = false;
    let handsHeld = false;

    if (bodyVisible) {
      const shoulderMidY = (ls.y + rs.y) / 2;
      const hipMidY       = (lh.y + rh.y) / 2;
      straightLine = (shoulderMidY - hipMidY) > STRAIGHT_LINE_MIN;

      const leftAngle  = _angleDeg(ls, le, lw);
      const rightAngle = _angleDeg(rs, re, rw);
      handsHeld = leftAngle >= HAND_ANGLE_MIN && rightAngle >= HAND_ANGLE_MIN;
    }

    const allPassed = bodyVisible && straightLine && handsHeld;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!straightLine) {
      msg = 'Line your body up so the camera sees the full plank, head to feet';
    } else if (!handsHeld) {
      msg = 'Start in the HANDS position — arms straight, wrists under shoulders';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',         pass: bodyVisible },
      { label: 'Straight body line',         pass: straightLine },
      { label: 'Starting in HANDS position', pass: handsHeld },
    ]);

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
      if (now - holdStartTime >= CONFIRM_DURATION) {
        _calibSuccess(landmarks);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(landmarks: NormalizedLandmark[]): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const ls = landmarks[11], rs = landmarks[12];
    const lh = landmarks[23], rh = landmarks[24];

    const data: CalibrationData = {
      shoulderWidth: Math.abs(ls.x - rs.x),
      hipY:          (lh.y + rh.y) / 2,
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

      const msg = 'Get into a plank — full body in frame, arms straight';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Get into a plank position with your full body visible, starting on straight arms. Then hold still to begin the duel.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
