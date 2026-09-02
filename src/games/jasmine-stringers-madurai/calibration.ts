// calibration.ts — The Jasmine Stringers of Madurai: hand-visibility calibration gate
// (see build spec §4.1 and §7)
//
// Unlike every other game in this repo, there is no body baseline to derive
// here — HandLandmarker's 21-point output is self-normalising (see
// activity.ts's use of the wrist→MIDDLE_FINGER_MCP distance as a per-frame
// hand-size reference), so calibration only needs to confirm one or both
// hands are clearly visible and close enough to track before the round
// starts. The player may sit or stand — this is a hand game, not a body one.

import { drawHandGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { HandLandmark, CalibrationData, CheckItem, HandFrameCallback } from './types';

const GAME = {
  MIN_HAND_SIZE: 0.045, // wrist→MIDDLE_FINGER_MCP normalized distance — hand must be close enough
};

const CONFIRM_DURATION = 700;
const TIMEOUT_DURATION = 30000;

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: HandFrameCallback) => void;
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

function _handSize(hand: HandLandmark[]): number {
  const wrist = hand[0];
  const middleMcp = hand[9];
  if (!wrist || !middleMcp) return 0;
  return Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y);
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let calibrating = false;
  let calibStartTime = 0;
  let holdStartTime = 0;
  let isHolding = false;
  let risingTonePlayed = false;

  function _onFrame(hands: HandLandmark[][] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawHandGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!hands || hands.length === 0) {
      drawCalibrationInstruction(ctx, w, h, 'Show one or both hands to the camera');
      callbacks.onMessageUpdate('Hold one or both hands up, clearly lit and in frame');
      callbacks.onChecklistUpdate([
        { label: 'One or both hands visible', pass: false },
        { label: 'Hand close enough to track', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    const handsVisible = hands.length >= 1;
    const closeEnough = hands.some(hand => _handSize(hand) >= GAME.MIN_HAND_SIZE);

    const allPassed = handsVisible && closeEnough;

    let msg: string;
    if (!handsVisible) {
      msg = 'Show one or both hands to the camera';
    } else if (!closeEnough) {
      msg = 'Move your hand a little closer to the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'One or both hands visible', pass: handsVisible },
      { label: 'Hand close enough to track', pass: closeEnough },
    ]);

    if (allPassed) {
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
        _calibSuccess(hands.length >= 2 ? 2 : 1);
      }
    } else {
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(handsDetected: 1 | 2): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const data: CalibrationData = {
      handsDetected,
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

      const msg = 'Hold one or both hands up, clearly lit and in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Hold one or both hands up where the camera can see them clearly. You can sit or stand. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
