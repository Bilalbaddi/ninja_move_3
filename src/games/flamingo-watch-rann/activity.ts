// activity.ts — The Flamingo Watch of the Rann: sequential salt-mark reach engine.
//
// One 10-second window per leg. Four salt-marks spawn one at a time, each
// further into the hip-hinge (closer to the floor) than the last. Marks wait
// for the player — they do not auto-advance on a timer within the window; the
// window simply closes at 10 seconds regardless of progress (build spec §4.2).
//
// No fast bonus / rush mechanic by explicit design (build spec ground rule 4)
// — difficulty comes from reach depth and the cosmetic heat-shimmer distraction
// only, never from time pressure on a standing, low-base-of-support player.

import {
  drawSkeleton, drawMark, drawFeatherTally, drawLegProgressLabel, drawHeatShimmer,
} from './ui';
import { sfxMarkAppear, sfxMarkReached, sfxLegComplete, sfxFootDownFault, speak, cancelAllSpeech } from './audio';
import type {
  NormalizedLandmark, Baseline, LegResult, RawGameData,
  LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  LEG_DURATION_MS: 10000,
  MARK_POINTS: [8, 12, 18, 22],
  MARK_DEPTH_FRAC: [0.55, 0.70, 0.85, 1.00],
  HOLD_MS: 1000,
  RISE_TIMEOUT_MS: 1500,
  RISE_Y_FRAC: 0.35,
  REARM_K: 1.15,
  STANDING_SHIFT_TOL_K: 0.16,
  FOOT_DOWN_TOL: 0.035,
  FAULT_CLEAR_FRAMES: 8,
  VIS_MIN: 0.4,
  LEG_NAMES: ['right', 'left'] as const,
};

type MarkPhase = 'WAIT' | 'HOLD' | 'RISE';

function _emptyLeg(): LegResult {
  return { marksReached: 0, markPoints: 0, cleanLadder: false, footDownFaults: 0, standingFootShiftFaults: 0 };
}

export interface ActivityCallbacks {
  onLegComplete: (legIndex: 0 | 1, legResult: LegResult) => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface ActivityEngine extends PausableActivity {
  startLeg: (legIndex: 0 | 1, baseline: Baseline) => void;
  stopLeg: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let _legIdx: 0 | 1 = 0;
  let _bl: Baseline | null = null;
  let _running = false;
  let _legStartTime = 0;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let _markIdx = 0;
  let _markPositions: Vec2[] = [];
  let _phase: MarkPhase = 'WAIT';
  let _holdStartMs = 0;
  let _riseStartMs = 0;

  const _legs: [LegResult, LegResult] = [_emptyLeg(), _emptyLeg()];

  const _fault = {
    shift: { active: false, clear: 0 },
    down: { active: false, clear: 0 },
  };

  let _poseLost = false;

  // ---- helpers ----
  const _dist2d = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
    if (!_bl) return null;
    const vis = (i: number) => lm[i] && (lm[i].visibility ?? 1) >= GAME.VIS_MIN;
    if (_bl.standingSide === 'RIGHT') {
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

  function _computeMarkPositions(bl: Baseline): Vec2[] {
    return GAME.MARK_DEPTH_FRAC.map(frac => ({
      x: bl.markOriginX,
      y: bl.hipY + (bl.floorY - bl.hipY) * frac,
    }));
  }

  function _resetMarkProgress() {
    if (_phase !== 'WAIT') _phase = 'WAIT';
  }

  function _updateFault(
    key: 'shift' | 'down',
    raw: boolean,
    onRisingEdge: () => void,
  ) {
    const s = _fault[key];
    if (raw) {
      if (!s.active) {
        s.active = true;
        s.clear = 0;
        onRisingEdge();
      }
    } else {
      s.clear++;
      if (s.clear >= GAME.FAULT_CLEAR_FRAMES) s.active = false;
    }
  }

  function _markReached() {
    const leg = _legs[_legIdx];
    leg.marksReached++;
    leg.markPoints += GAME.MARK_POINTS[_markIdx];
    sfxMarkReached();
    _markIdx++;
    _phase = 'WAIT';
    if (_markIdx < 4) sfxMarkAppear();
  }

  function _processFrame(roles: LandmarkRoles, now: number, ctx: CanvasRenderingContext2D, w: number, h: number) {
    const bl = _bl!;
    const leg = _legs[_legIdx];

    const shiftTol = bl.shoulderW * GAME.STANDING_SHIFT_TOL_K;
    const standingShift = _dist2d(roles.standingAnkle, bl.standingAnkle) > shiftTol;
    const footDown = (bl.floorY - roles.liftedHeel.y) < GAME.FOOT_DOWN_TOL;

    _updateFault('shift', standingShift, () => {
      leg.standingFootShiftFaults++;
      _resetMarkProgress();
      sfxFootDownFault();
    });
    _updateFault('down', footDown, () => {
      leg.footDownFaults++;
      _resetMarkProgress();
      sfxFootDownFault();
    });

    if (_markIdx >= 4) return;

    const mark = _markPositions[_markIdx];
    const d = _dist2d(roles.reachWrist, mark);

    if (_phase === 'WAIT') {
      if (d < bl.markRadius) { _phase = 'HOLD'; _holdStartMs = now; }
    } else if (_phase === 'HOLD') {
      if (d >= bl.markRadius * GAME.REARM_K) {
        _phase = 'WAIT';
      } else if (now - _holdStartMs >= GAME.HOLD_MS) {
        _phase = 'RISE';
        _riseStartMs = now;
      }
    } else if (_phase === 'RISE') {
      const riseY = bl.hipY + (bl.floorY - bl.hipY) * GAME.RISE_Y_FRAC;
      if (roles.reachWrist.y < riseY) {
        _markReached();
      } else if (now - _riseStartMs > GAME.RISE_TIMEOUT_MS) {
        _phase = 'WAIT';
      }
    }

    const holdFrac = _phase === 'HOLD' ? Math.min(1, (now - _holdStartMs) / GAME.HOLD_MS) : 0;
    drawMark(ctx, mark, w, h, bl.markRadius, _phase, holdFrac);
  }

  function _totalFeathers(): number {
    return (_legs[0].cleanLadder ? 1 : 0) + (_legs[1].cleanLadder ? 1 : 0);
  }

  function _getRawData(): RawGameData {
    const r = _legs[0];
    const l = _legs[1];
    const bothLegsClean = r.cleanLadder && l.cleanLadder;
    const baseScore = Math.max(0, Math.min(120, r.markPoints + l.markPoints));
    const bonusScore = (r.cleanLadder ? 5 : 0) + (l.cleanLadder ? 5 : 0) + (bothLegsClean ? 20 : 0);
    const consecutiveMissedCollectibleWindows = Math.min(2, (r.cleanLadder ? 0 : 1) + (l.cleanLadder ? 0 : 1));
    return {
      rightLeg: { ...r },
      leftLeg: { ...l },
      bothLegsClean,
      baseScore,
      bonusScore,
      consecutiveMissedCollectibleWindows,
    };
  }

  function _endLeg() {
    const leg = _legs[_legIdx];
    leg.cleanLadder = leg.marksReached === 4 && leg.footDownFaults === 0 && leg.standingFootShiftFaults === 0;
    _running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    sfxLegComplete();
    callbacks.onLegComplete(_legIdx, { ...leg });
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!_running) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - _legStartTime;

    if (elapsed >= GAME.LEG_DURATION_MS) { _endLeg(); return; }

    ctx.clearRect(0, 0, w, h);
    drawHeatShimmer(ctx, w, h, now);

    if (!lm && !_poseLost) { _poseLost = true; callbacks.onPoseLost(true); }
    else if (lm && _poseLost) { _poseLost = false; callbacks.onPoseLost(false); }

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) _processFrame(roles, now, ctx, w, h);
    }

    drawFeatherTally(ctx, w, _totalFeathers(), 2);
    const legName = GAME.LEG_NAMES[_legIdx];
    drawLegProgressLabel(ctx, w, h, `${legName[0].toUpperCase()}${legName.slice(1)} leg watch · mark ${Math.min(_markIdx + 1, 4)}/4`);

    const remaining = Math.max(0, GAME.LEG_DURATION_MS - elapsed);
    callbacks.onHUDUpdate({
      timerText: Math.ceil(remaining / 1000) + 's',
      legLabel: `${legName[0].toUpperCase()}${legName.slice(1)} leg watch`,
      marksText: `${_legs[_legIdx].marksReached} / 4`,
      feathersText: `${_totalFeathers()}/2`,
      remainingMs: remaining,
      countValue: _legs[_legIdx].marksReached,
      countTotal: 4,
      streakLit: _legs[_legIdx].marksReached,
      streakSize: 4,
      bonusCount: _totalFeathers(),
    });
  }

  const engine: ActivityEngine = {
    startLeg(legIndex: 0 | 1, baseline: Baseline) {
      _legIdx = legIndex;
      _bl = baseline;
      _running = true;
      clock.start();
      framingProbe.reset();
      _legStartTime = clock.nowMs();
      registerPausableActivity(engine);
      _poseLost = false;

      _legs[legIndex] = _emptyLeg();
      _markIdx = 0;
      _phase = 'WAIT';
      _fault.shift = { active: false, clear: 0 };
      _fault.down = { active: false, clear: 0 };
      _markPositions = _computeMarkPositions(baseline);

      const legName = GAME.LEG_NAMES[legIndex];
      callbacks.onHUDUpdate({
        timerText: '10s',
        legLabel: `${legName[0].toUpperCase()}${legName.slice(1)} leg watch`,
        marksText: '0 / 4',
        feathersText: `${_totalFeathers()}/2`,
        remainingMs: GAME.LEG_DURATION_MS,
        countValue: 0,
        countTotal: 4,
        streakLit: 0,
        streakSize: 4,
        bonusCount: _totalFeathers(),
      });

      sfxMarkAppear();
      speak(
        legIndex === 0
          ? 'Reach with your left hand as each mark appears. Hold, then rise back up.'
          : 'Reach with your right hand as each mark appears. Hold, then rise back up.',
        'normal'
      );
      callbacks.startDetectionLoop(_onFrame);
    },

    stopLeg() {
      _running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },

    pause() {
      if (!_running) return;
      clock.pause();
      cancelAllSpeech();
    },

    resume() {
      if (!_running) return;
      clock.resume();
    },

    isPaused() {
      return clock.isPaused();
    },

    framing(): FramingState {
      return framingProbe.state(performance.now());
    },
  };
  return engine;
}
