// calibration.ts — The Yakshagana Count: single-hand-visibility calibration gate
// (see build spec §4.1 and §7)
//
// Unlike every other game in this repo, there is no body baseline to derive
// here — HandLandmarker's 21-point output is self-normalising (see
// activity.ts's use of the wrist→MIDDLE_FINGER_MCP distance as a per-frame
// hand-size reference), so calibration only needs to confirm one hand is
// clearly visible and close enough to track before the round starts. The
// player may sit or stand — this is a one-hand game, not a body one.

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
      drawCalibrationInstruction(ctx, w, h, 'Show one hand to the camera');
      callbacks.onMessageUpdate('Hold one hand up, clearly lit and in frame');
      callbacks.onChecklistUpdate([
        { label: 'One hand visible', pass: false },
        { label: 'Hand close enough to track', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    const hand = hands[0];
    const handVisible = !!hand;
    const closeEnough = handVisible && _handSize(hand) >= GAME.MIN_HAND_SIZE;

    const allPassed = handVisible && closeEnough;

    let msg: string;
    if (!handVisible) {
      msg = 'Show one hand to the camera';
    } else if (!closeEnough) {
      msg = 'Move your hand a little closer to the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'One hand visible', pass: handVisible },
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
        _calibSuccess();
      }
    } else {
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  function _calibSuccess(): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const data: CalibrationData = {
      handDetected: true,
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

      const msg = 'Hold one hand up, clearly lit and in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      speak('Hold one hand up where the camera can see it clearly. You can sit or stand. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
