// calibration.ts — The Living Root Bridge: standing, full-body, feet-visible calibration
// (build spec §4.1). Locks a per-foot heel/toe rest height and ankle rest position for
// both feet — the heel-plant + toe-lift check in activity.ts compares against these.

import { drawSkeleton, drawStandingGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback } from './types';

const GAME = {
  CALIB_STABLE_FRAMES: 25,
  CALIB_EMA: 0.1,
  VIS_MIN: 0.5,
  MOTION_STILL: 0.012,
  MARK_RADIUS_K: 0.5,
};

const TIMEOUT_MS = 40000;

export interface CalibrationCallbacks {
  onComplete: (data: CalibrationData) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop: () => void;
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  let _calibrating = false;
  let _calibStartTime = 0;
  let _stableCount = 0;
  let _risingPlayed = false;
  let _prevAnkleMid: { x: number; y: number } | null = null;

  let _ewmaLeftHeelY = 0;
  let _ewmaRightHeelY = 0;
  let _ewmaLeftToeY = 0;
  let _ewmaRightToeY = 0;
  let _ewmaLeftAnkle = { x: 0, y: 0 };
  let _ewmaRightAnkle = { x: 0, y: 0 };
  let _ewmaShoulderW = 0;
  let _ewmaLegLength = 0;
  let _ewmaFloorY = 0;
  let _ewmaLeftFootLen = 0;
  let _ewmaRightFootLen = 0;

  const _ema = (v: number, p: number, a: number) => (p === 0 ? v : a * v + (1 - a) * p);
  const _dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  function _resetStable() {
    _stableCount = 0;
    _risingPlayed = false;
    _prevAnkleMid = null;
    callbacks.onProgressUpdate(0);
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!_calibrating) return;

    const now = performance.now();
    const elapsed = now - _calibStartTime;
    callbacks.onTimerUpdate(Math.ceil(elapsed / 1000) + 's');

    if (elapsed > TIMEOUT_MS) {
      _calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    ctx.clearRect(0, 0, w, h);
    drawStandingGhost(ctx, w, h);
    if (lm) drawSkeleton(lm, ctx, w, h);

    if (!lm) {
      drawCalibrationInstruction(ctx, w, h, 'Step back so your full body — down to your feet — is visible');
      callbacks.onMessageUpdate('Step back so your full body is visible, down to your feet.');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame', pass: false },
        { label: 'Standing upright', pass: false },
        { label: 'Holding still', pass: false },
      ]);
      _resetStable();
      return;
    }

    const ls = lm[11], rs = lm[12];
    const lh = lm[23], rh = lm[24];
    const lk = lm[25], rk = lm[26];
    const la = lm[27], ra = lm[28];
    const lHeel = lm[29], rHeel = lm[30];
    const lToe = lm[31], rToe = lm[32];

    const vis = (v: NormalizedLandmark | undefined) => !!v && (v.visibility ?? 0) >= GAME.VIS_MIN;
    const bodyVisible = vis(ls) && vis(rs) && vis(lh) && vis(rh) && vis(lk) && vis(rk)
      && vis(la) && vis(ra) && vis(lHeel) && vis(rHeel) && vis(lToe) && vis(rToe);
    const feetNotCut = !!(lToe && rToe && Math.max(lToe.y, rToe.y) < 0.97);
    const fullBody = bodyVisible && feetNotCut;

    let upright = false;
    let stillOk = false;
    let hipMid = { x: 0, y: 0 };

    if (fullBody && ls && rs && lh && rh && lk && rk && la && ra && lHeel && rHeel && lToe && rToe) {
      hipMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
      const kneeMid = { x: (lk.x + rk.x) / 2, y: (lk.y + rk.y) / 2 };
      const ankleMid = { x: (la.x + ra.x) / 2, y: (la.y + ra.y) / 2 };
      upright = hipMid.y < kneeMid.y - 0.10;

      let motionOk = true;
      if (_prevAnkleMid) {
        motionOk = _dist(ankleMid, _prevAnkleMid) < GAME.MOTION_STILL;
      }
      _prevAnkleMid = ankleMid;
      stillOk = motionOk;

      if (upright && motionOk) {
        const shW = Math.hypot(rs.x - ls.x, rs.y - ls.y);
        const legLen = _dist(hipMid, ankleMid);
        const floorY = Math.max(lHeel.y, rHeel.y, lToe.y, rToe.y);
        const lFootLen = _dist(lToe, lHeel);
        const rFootLen = _dist(rToe, rHeel);

        _ewmaLeftHeelY = _ema(lHeel.y, _ewmaLeftHeelY, GAME.CALIB_EMA);
        _ewmaRightHeelY = _ema(rHeel.y, _ewmaRightHeelY, GAME.CALIB_EMA);
        _ewmaLeftToeY = _ema(lToe.y, _ewmaLeftToeY, GAME.CALIB_EMA);
        _ewmaRightToeY = _ema(rToe.y, _ewmaRightToeY, GAME.CALIB_EMA);
        _ewmaLeftAnkle = {
          x: _ema(la.x, _ewmaLeftAnkle.x, GAME.CALIB_EMA),
          y: _ema(la.y, _ewmaLeftAnkle.y, GAME.CALIB_EMA),
        };
        _ewmaRightAnkle = {
          x: _ema(ra.x, _ewmaRightAnkle.x, GAME.CALIB_EMA),
          y: _ema(ra.y, _ewmaRightAnkle.y, GAME.CALIB_EMA),
        };
        _ewmaShoulderW = _ema(shW, _ewmaShoulderW, GAME.CALIB_EMA);
        _ewmaLegLength = _ema(legLen, _ewmaLegLength, GAME.CALIB_EMA);
        _ewmaFloorY = _ema(floorY, _ewmaFloorY, GAME.CALIB_EMA);
        _ewmaLeftFootLen = _ema(lFootLen, _ewmaLeftFootLen, GAME.CALIB_EMA);
        _ewmaRightFootLen = _ema(rFootLen, _ewmaRightFootLen, GAME.CALIB_EMA);
      }
    } else {
      _prevAnkleMid = null;
    }

    const allPassed = fullBody && upright && stillOk;

    let msg: string;
    if (!fullBody) msg = 'Step back so your full body — down to your feet — is visible';
    else if (!upright) msg = 'Stand up tall';
    else if (!stillOk) msg = 'Hold still, feet flat on the floor';
    else msg = 'Hold still…';

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame', pass: fullBody },
      { label: 'Standing upright', pass: upright },
      { label: 'Holding still', pass: stillOk },
    ]);

    if (allPassed) {
      _stableCount++;
      const frac = Math.min(1, _stableCount / GAME.CALIB_STABLE_FRAMES);
      callbacks.onProgressUpdate(frac);
      if (!_risingPlayed) { playRisingTone(900); _risingPlayed = true; }
      if (_stableCount >= GAME.CALIB_STABLE_FRAMES) {
        _lock();
      }
    } else {
      _resetStable();
    }
  }

  function _lock() {
    _calibrating = false;
    callbacks.stopDetectionLoop();

    const data: CalibrationData = {
      leftHeelRestY: _ewmaLeftHeelY,
      rightHeelRestY: _ewmaRightHeelY,
      leftToeRestY: _ewmaLeftToeY,
      rightToeRestY: _ewmaRightToeY,
      leftAnkleRest: { ..._ewmaLeftAnkle },
      rightAnkleRest: { ..._ewmaRightAnkle },
      markOriginX: (_ewmaLeftAnkle.x + _ewmaRightAnkle.x) / 2,
      shoulderW: Math.max(0.05, _ewmaShoulderW),
      legLength: Math.max(0.15, _ewmaLegLength),
      floorY: _ewmaFloorY,
      markRadius: Math.max(0.03, _ewmaShoulderW * GAME.MARK_RADIUS_K),
      // On-screen foot length, used to scale the toe-lift / heel-stay gates so
      // they mean the same thing regardless of how far back the player stands.
      footLen: Math.max(0.02, (_ewmaLeftFootLen + _ewmaRightFootLen) / 2),
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    speak('Locked in. Heel down, toes up, and hold — the bridge is waiting.', 'high');
    callbacks.onComplete(data);
  }

  return {
    start() {
      _calibrating = true;
      _calibStartTime = performance.now();
      _stableCount = 0;
      _risingPlayed = false;
      _prevAnkleMid = null;
      _ewmaLeftHeelY = _ewmaRightHeelY = _ewmaLeftToeY = _ewmaRightToeY = 0;
      _ewmaLeftAnkle = { x: 0, y: 0 };
      _ewmaRightAnkle = { x: 0, y: 0 };
      _ewmaShoulderW = _ewmaLegLength = _ewmaFloorY = 0;
      _ewmaLeftFootLen = _ewmaRightFootLen = 0;

      callbacks.onMessageUpdate('Step back so your full body is visible, down to your feet.');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame', pass: false },
        { label: 'Standing upright', pass: false },
        { label: 'Holding still', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');

      speak('Step back so I can see your full body, down to your feet. Stand tall and hold still.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      _calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
