// calibration.ts — The Flamingo Watch of the Rann: standing + single-leg calibration
//
// Stages: A1 → A2 → B → C (lock baseline) → countdown
// Leg 0 (right leg watch): runs full A1→A2→B→C — captures shared base measurements.
// Leg 1 (left leg watch): skips A (reuses base data), runs B→C — a fresh single-leg
// stance lock on the other side, per the build spec's "recalibrate" between watches.

import {
  drawSkeleton, drawStandingGhost, drawSingleLegGhost,
  drawCalibrationInstruction, drawCountdown,
} from './ui';
import { playCalibrationBeep, playRisingTone, playCountdownTick, sfxGo, speak } from './audio';
import type {
  NormalizedLandmark, CalibrationBaseData, Baseline,
  CheckItem, FrameCallback, LandmarkRoles,
} from './types';

const GAME = {
  CALIB_STABLE_FRAMES: 25,
  CALIB_EMA: 0.1,
  VIS_MIN: 0.5,
  ROLE_VIS_MIN: 0.4,
  LIFT_MIN: 0.05,
  PLANT_TOL: 0.045,
  MARK_RADIUS_K: 0.55,
};

const TIMEOUT_MS = 40000;
const COUNTDOWN_SECS = 3;

export interface CalibrationCallbacks {
  onComplete: (legIndex: 0 | 1, baseline: Baseline) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface CalibrationEngine {
  start: (legIndex: 0 | 1) => void;
  stop: () => void;
  getBaseData: () => CalibrationBaseData;
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks): CalibrationEngine {
  // ---- mutable state (closure) ----
  let _legIndex: 0 | 1 = 0;
  let _standingSide: 'RIGHT' | 'LEFT' = 'RIGHT';
  let _stage = 'A1';
  let _stableCount = 0;
  let _calibStartTime = 0;
  let _risingPlayed = false;

  let _countdownStartMs = 0;
  let _lastCountdownTick = 4;

  let _ewmaShoulderW = 0;
  let _ewmaLegLength = 0;
  let _ewmaTorso = 0;
  let _ewmaFloorY = 0;

  let _baseData: CalibrationBaseData = {
    shoulderW: 0.12, legLength: 0.45, torso: 0.22, floorY: 0.92, captured: false,
  };

  let _baseline: Baseline | null = null;
  let _isRunning = false;

  // ---- helpers ----
  const _ema = (v: number, p: number, a: number) => (p === 0 ? v : a * v + (1 - a) * p);
  const _dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  const _copyLm = (p: NormalizedLandmark): NormalizedLandmark => ({
    x: p.x, y: p.y, z: p.z || 0, visibility: p.visibility,
  });

  function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
    const vis = (i: number) => lm[i] && (lm[i].visibility ?? 1) >= GAME.ROLE_VIS_MIN;
    if (_standingSide === 'RIGHT') {
      if (!vis(28) || !vis(26) || !vis(24) || !vis(27) || !vis(25) || !vis(23) || !vis(29) || !vis(15)) return null;
      return {
        standingAnkle: lm[28], standingKnee: lm[26], standingHip: lm[24],
        liftedAnkle: lm[27], liftedKnee: lm[25], liftedHip: lm[23],
        liftedHeel: lm[29], reachWrist: lm[15],
      };
    } else {
      if (!vis(27) || !vis(25) || !vis(23) || !vis(28) || !vis(26) || !vis(24) || !vis(30) || !vis(16)) return null;
      return {
        standingAnkle: lm[27], standingKnee: lm[25], standingHip: lm[23],
        liftedAnkle: lm[28], liftedKnee: lm[26], liftedHip: lm[24],
        liftedHeel: lm[30], reachWrist: lm[16],
      };
    }
  }

  function _resetStable() {
    _stableCount = 0;
    _risingPlayed = false;
    callbacks.onProgressUpdate(0);
  }

  // ---- Stage A1 — full body visible ----
  function _A1ok(lm: NormalizedLandmark[]): boolean {
    const key = [0, 11, 12, 23, 24, 25, 26, 27, 28, 31, 32];
    const allVis = key.every(i => lm[i] && (lm[i].visibility ?? 1) >= GAME.VIS_MIN);
    const hipY = (lm[23].y + lm[24].y) / 2;
    const shW = Math.abs(lm[12].x - lm[11].x);
    return allVis && hipY < 0.85 && shW > 0.06;
  }

  function _A1msg(lm: NormalizedLandmark[]): string {
    const key = [0, 11, 12, 23, 24, 27, 28];
    if (!key.every(i => lm[i] && (lm[i].visibility ?? 1) >= GAME.VIS_MIN))
      return 'Make sure your full body is visible from head to feet';
    const hipY = (lm[23].y + lm[24].y) / 2;
    if (hipY >= 0.85) return 'Step back — your lower body is cut off';
    const shW = Math.abs(lm[12].x - lm[11].x);
    if (shW <= 0.06) return 'Step back a little further';
    return 'Hold still…';
  }

  function _handleA1(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    const ok = lm && _A1ok(lm);
    const msg = !lm ? 'Step closer — camera cannot see you'
      : !_A1ok(lm) ? _A1msg(lm) : 'Hold still…';

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame', pass: !!ok },
      { label: 'Room to balance', pass: !!ok },
      { label: 'Step back far enough', pass: !!ok },
    ]);

    if (ok) {
      _stableCount++;
      const frac = Math.min(1, _stableCount / GAME.CALIB_STABLE_FRAMES);
      callbacks.onProgressUpdate(frac);
      if (!_risingPlayed) { playRisingTone(800); _risingPlayed = true; }
      if (_stableCount >= GAME.CALIB_STABLE_FRAMES) {
        _stableCount = 0;
        _risingPlayed = false;
        _stage = 'A2';
        speak('Good. Now stand tall with both feet together.', 'high');
      }
    } else {
      _stableCount = 0;
      _risingPlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  // ---- Stage A2 — stand tall, feet together, capture base measurements ----
  function _handleA2(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    const la = lm && lm[27], ra = lm && lm[28];
    const ls = lm && lm[11], rs = lm && lm[12];
    const lh = lm && lm[23], rh = lm && lm[24];

    const feetTog = la && ra && Math.abs(la.y - ra.y) < 0.06
      && Math.abs(la.x - ra.x) < (ls && rs ? Math.abs(rs.x - ls.x) * 1.4 : 0.25);
    const upright = lh && rh && ls && rs &&
      ((lh.y + rh.y) / 2) < ((ls.y + rs.y) / 2) - 0.10;
    const ok = !!lm && _A1ok(lm) && !!feetTog && !!upright;

    const msg = !lm ? 'Step back into frame'
      : !feetTog ? 'Bring your feet together, flat on the floor'
      : !upright ? 'Stand tall and upright'
      : 'Hold still — measuring…';

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body visible', pass: !!lm && _A1ok(lm) },
      { label: 'Feet together', pass: !!feetTog },
      { label: 'Standing upright', pass: !!upright },
    ]);

    if (ok && lm) {
      const shW = Math.abs(lm[12].x - lm[11].x);
      const shMid = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
      const hiMid = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
      const ankMid = { x: (lm[27].x + lm[28].x) / 2, y: (lm[27].y + lm[28].y) / 2 };
      const legLen = _dist(hiMid, ankMid);
      const torso = _dist(shMid, hiMid);
      const floorY = Math.max(lm[27].y, lm[28].y);

      _ewmaShoulderW = _ema(shW, _ewmaShoulderW, GAME.CALIB_EMA);
      _ewmaLegLength = _ema(legLen, _ewmaLegLength, GAME.CALIB_EMA);
      _ewmaTorso = _ema(torso, _ewmaTorso, GAME.CALIB_EMA);
      _ewmaFloorY = _ema(floorY, _ewmaFloorY, GAME.CALIB_EMA);

      _stableCount++;
      const frac = Math.min(1, _stableCount / GAME.CALIB_STABLE_FRAMES);
      callbacks.onProgressUpdate(frac);
      if (!_risingPlayed) { playRisingTone(1000); _risingPlayed = true; }

      if (_stableCount >= GAME.CALIB_STABLE_FRAMES) {
        _baseData = {
          shoulderW: Math.max(0.05, _ewmaShoulderW),
          legLength: Math.max(0.15, _ewmaLegLength),
          torso: Math.max(0.10, _ewmaTorso),
          floorY: _ewmaFloorY,
          captured: true,
        };
        playCalibrationBeep();
        _stableCount = 0;
        _risingPlayed = false;
        _stage = 'B';
        callbacks.onMessageUpdate('Lift your LEFT foot and balance on your right leg.');
        speak(
          'Now lift your left foot off the ground and balance on your right leg. ' +
          'Keep the standing foot still.',
          'high'
        );
      }
    } else {
      _stableCount = 0;
      _risingPlayed = false;
      callbacks.onProgressUpdate(0);
    }
  }

  // ---- Stage B — single-leg stance check ----
  function _handleB(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!lm) {
      drawCalibrationInstruction(ctx, w, h, 'Step back into frame');
      _resetStable();
      return;
    }

    const roles = _getRoles(lm);
    if (!roles) { _resetStable(); return; }

    const flY = _baseData.floorY;
    const heelLift = flY - roles.liftedHeel.y;
    const liftedOff = heelLift > GAME.LIFT_MIN;
    const standingPlanted = Math.abs(roles.standingAnkle.y - flY) < GAME.PLANT_TOL;

    const allB = liftedOff && standingPlanted;
    const otherSideName = _standingSide === 'RIGHT' ? 'left' : 'right';
    const standName = _standingSide === 'RIGHT' ? 'right' : 'left';

    let msg: string;
    if (!standingPlanted) {
      msg = `Keep your ${standName} foot planted flat on the floor`;
    } else if (!liftedOff) {
      msg = `Lift your ${otherSideName} foot clear of the floor`;
    } else {
      msg = 'Hold your balance…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Standing leg planted', pass: standingPlanted },
      { label: 'Other foot lifted clear', pass: liftedOff },
      { label: 'Holding balance steady', pass: allB },
    ]);

    if (allB) {
      _stableCount++;
      const frac = Math.min(1, _stableCount / GAME.CALIB_STABLE_FRAMES);
      callbacks.onProgressUpdate(frac);
      if (!_risingPlayed) { playRisingTone(1200); _risingPlayed = true; }

      if (_stableCount >= GAME.CALIB_STABLE_FRAMES) {
        playCalibrationBeep();
        _stableCount = 0;
        _risingPlayed = false;
        _stage = 'C';
      }
    } else {
      _resetStable();
    }
  }

  // ---- Stage C — lock baseline ----
  function _lockC(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    if (!lm) { _stage = 'B'; _resetStable(); return; }

    const roles = _getRoles(lm);
    if (!roles) { _stage = 'B'; _resetStable(); return; }

    const hipY = roles.standingHip.y;
    const markOriginX = (lm[23].x + lm[24].x) / 2;

    const baseline: Baseline = {
      standingAnkle: _copyLm(roles.standingAnkle),
      standingHip: _copyLm(roles.standingHip),
      liftedAnkleRestY: roles.liftedAnkle.y,
      shoulderW: _baseData.shoulderW,
      legLength: _baseData.legLength,
      torso: _baseData.torso,
      floorY: _baseData.floorY,
      markRadius: _baseData.shoulderW * GAME.MARK_RADIUS_K,
      markOriginX,
      hipY,
      standingSide: _standingSide,
      legIndex: _legIndex as 0 | 1,
    };

    _baseline = baseline;
    _startCountdown(now);
  }

  // ---- Countdown ----
  function _startCountdown(now: number) {
    _stage = 'countdown';
    _countdownStartMs = now;
    _lastCountdownTick = COUNTDOWN_SECS + 1;
    callbacks.onProgressUpdate(0);
    callbacks.onMessageUpdate('Get ready…');
  }

  function _handleCountdown(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    if (lm) drawSkeleton(lm, ctx, w, h);

    const elapsed = now - _countdownStartMs;
    const secLeft = COUNTDOWN_SECS - Math.floor(elapsed / 1000);

    if (secLeft > 0) {
      drawCountdown(ctx, w, h, secLeft);
      if (secLeft < _lastCountdownTick) {
        _lastCountdownTick = secLeft;
        playCountdownTick();
      }
    } else {
      drawCountdown(ctx, w, h, 0);
      sfxGo();
      _isRunning = false;
      callbacks.stopDetectionLoop();
      if (_baseline) {
        callbacks.onComplete(_legIndex, _baseline);
      }
    }
  }

  // ---- Main per-frame callback ----
  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!_isRunning) return;

    const now = performance.now();
    const elapsed = now - _calibStartTime;

    if (elapsed > TIMEOUT_MS) {
      _isRunning = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      return;
    }

    callbacks.onTimerUpdate(Math.ceil(elapsed / 1000) + 's');

    ctx.clearRect(0, 0, w, h);

    if (_stage === 'A1' || _stage === 'A2') {
      drawStandingGhost(ctx, w, h);
    } else if (_stage === 'B' || _stage === 'C') {
      drawSingleLegGhost(ctx, w, h, _standingSide === 'RIGHT');
    }
    if (lm) drawSkeleton(lm, ctx, w, h);

    switch (_stage) {
      case 'A1': _handleA1(lm, ctx, w, h); break;
      case 'A2': _handleA2(lm, ctx, w, h); break;
      case 'B': _handleB(lm, ctx, w, h); break;
      case 'C': _lockC(lm, ctx, w, h, now); break;
      case 'countdown': _handleCountdown(lm, ctx, w, h, now); break;
    }
  }

  // ---- Public API ----
  return {
    start(legIndex: 0 | 1) {
      _legIndex = legIndex;
      _standingSide = legIndex === 0 ? 'RIGHT' : 'LEFT';
      _isRunning = true;

      _stableCount = 0;
      _risingPlayed = false;
      _calibStartTime = performance.now();
      _lastCountdownTick = COUNTDOWN_SECS + 1;

      _stage = legIndex === 0 ? 'A1' : 'B';

      if (legIndex === 0) {
        _ewmaShoulderW = _ewmaLegLength = _ewmaTorso = _ewmaFloorY = 0;
      }

      callbacks.onMessageUpdate(
        legIndex === 0
          ? 'Stand so your full body is visible — arms relaxed, feet level'
          : 'Now lift your RIGHT foot and balance on your left leg'
      );
      callbacks.onChecklistUpdate(
        legIndex === 0
          ? [
              { label: 'Full body in frame', pass: false },
              { label: 'Room to balance', pass: false },
              { label: 'Distance OK', pass: false },
            ]
          : [
              { label: 'Standing leg planted', pass: false },
              { label: 'Other foot lifted clear', pass: false },
              { label: 'Holding balance steady', pass: false },
            ]
      );
      callbacks.onProgressUpdate(0);

      speak(
        legIndex === 0
          ? 'Stand back so your full body is visible from head to feet.'
          : 'Now lift your right foot and balance on your left leg.',
        'high'
      );

      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      _isRunning = false;
      callbacks.stopDetectionLoop();
    },

    getBaseData() {
      return { ..._baseData };
    },
  };
}
