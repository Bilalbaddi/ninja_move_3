// activity.ts — Kathak Chakkar · Level 2 (Dress Rehearsal): the round engine.
//
// Six full turns on the spot, alternating and starting to the left, each
// finished facing the camera in a held stillness when the tabla falls silent.
// No return half turn. The round's logic lives in the shared, level-agnostic
// state machine (src/lib/kathak/kathak-round.ts); this engine feeds it the
// smoothed landmarks on the PausableClock, performs its sounds and lines with
// the full ghungroo and the harmonium, draws the performance floor and the
// body, and reports the HUD. The hands at the finish are recorded, never scored.

import {
  applauseWarm, bellsTyingOn, cancelAllSpeech, ghungrooJangle, ghungrooRingClean, ghungrooStep, lampLight, speak,
  startHarmoniumDrone, startTablaRhythm, stopHarmoniumDrone, stopTablaRhythm, stumbleKnock, tablaClosingStroke,
  tablaStroke,
} from './audio';
import {
  drawBodyLight, drawDizzyWash, drawGhungroo, drawHoldRing, drawPerformanceAlpana, drawStumbleTint, drawTurnTrail,
} from './ui';
import type { CalibrationData, FrameCallback, HUDState, NormalizedLandmark, RawGameData, FirstStumbleAt } from './types';
import { FULL_FRAME, LandmarkSmoother, hipMidX, hipMidY, type VisibleFrame } from '@/lib/kathak/kathak-geometry';
import { kathakHudEqual } from '@/lib/kathak/kathak-hud';
import {
  FULL_TURN_TIMEOUT_MS, KathakRound, LEVEL2_PLAN, LEVEL2_SCRIPT, type RoundEffect,
} from '@/lib/kathak/kathak-round';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

export const GAME_ID = 'kathak-chakkar-l2' as const;

/** The bells are tied on one by one over this long, at the start of the opening beat. */
export const BELLS_TIE_MS = 2000;

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

function cloneHud(h: HUDState): HUDState {
  return {
    ...h,
    caption: h.caption ? { ...h.caption } : null,
    rest: h.rest ? { ...h.rest } : null,
  };
}

function stopMusic(): void {
  stopTablaRhythm();
  stopHarmoniumDrone();
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let cal: CalibrationData | null = null;
  let round: KathakRound | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let lastMs = 0;
  let lastHud: HUDState | null = null;
  let poseLost = false;
  let completed = false;
  let introAt = 0;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();

  function perform(effects: readonly RoundEffect[]): void {
    for (const e of effects) {
      switch (e.kind) {
        case 'speak': speak(e.text, e.high ? 'high' : 'normal'); break;
        case 'cancel-speech': cancelAllSpeech(); break;
        case 'count': tablaStroke('Na', 0.7); break;
        case 'go': tablaStroke('Dha', 1.2); break;
        case 'rhythm-start': startTablaRhythm(); startHarmoniumDrone(); break;
        case 'rhythm-stop': stopMusic(); break;
        case 'closing-stroke': tablaClosingStroke(); stopHarmoniumDrone(); break;
        case 'bells-clean': ghungrooRingClean(); break;
        case 'bells-jangle': ghungrooJangle(); break;
        case 'bell-step': ghungrooStep(); break;
        case 'lamp': lampLight(); break;
        case 'applause': applauseWarm(); break;
        case 'stumble': stumbleKnock(); break;
        case 'complete': finish(); break;
      }
    }
  }

  function emitHud(): void {
    if (!round) return;
    const h = round.hud();
    if (lastHud && kathakHudEqual(lastHud, h)) return;
    lastHud = cloneHud(h);
    callbacks.onHUDUpdate(cloneHud(h));
  }

  function emptyRaw(): RawGameData {
    return {
      gameId: GAME_ID, level: 2, turnSize: 'full', elapsedSec: 0, turnsPlanned: LEVEL2_PLAN.length,
      turnsStarted: 0, turnsFinished: 0, steadyFinishes: 0, leftSteady: 0, rightSteady: 0, settledLate: 0, notSteady: 0,
      stumbles: 0, stumbleExtraSteps: 0, stumbleSideStep: 0, stumbleStoppedMidTurn: 0, stumbleSupport: 0,
      handsJoined: 0, handsNotJoined: 0, handsNotChecked: 0,
      wrongWayTurns: 0, voidTurns: 0, dizzinessPauses: 0, safetyPauses: 0, cleanRun: 0,
      pauseCount: clock.pauseCount(), pausedTotalMs: Math.round(clock.pausedTotalMs()),
      baseScore: 0, bonusScore: 0, turnLog: [], stumbleLog: [],
    };
  }

  function getRawData(): RawGameData {
    if (!round) return emptyRaw();
    const s = round.summary();
    // There is no return half turn in this level, so no return touches to report.
    const { firstStumbleAt, returnSupportTouches: _noReturn, handsJoined, handsNotJoined, handsNotChecked, ...rest } = s;
    void _noReturn;
    const raw: RawGameData = {
      gameId: GAME_ID,
      level: 2,
      turnSize: 'full',
      ...rest,
      handsJoined: handsJoined ?? 0,
      handsNotJoined: handsNotJoined ?? 0,
      handsNotChecked: handsNotChecked ?? 0,
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
    };
    if (firstStumbleAt) raw.firstStumbleAt = firstStumbleAt as FirstStumbleAt;
    return raw;
  }

  function finish(): void {
    if (completed) return;
    completed = true;
    running = false;
    stopMusic();
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    callbacks.onComplete(getRawData());
  }

  function draw(ctx: CanvasRenderingContext2D, w: number, h: number, lm: readonly NormalizedLandmark[] | null, now: number): void {
    if (!round || !cal) return;
    const view = round.fx(now);
    const LLpx = cal.LL * h;
    const cx = view.circleX * w;
    const cy = view.circleY * h;
    ctx.clearRect(0, 0, w, h);
    drawPerformanceAlpana(ctx, cx, cy, LLpx, view.alpana);
    if (view.holdRing) drawHoldRing(ctx, cx, cy, LLpx, view.holdRing.frac, view.holdRing.mode, view.holdRing.fade);
    drawStumbleTint(ctx, cx, cy, LLpx, view.stumbleTint);
    if (lm) {
      // Over a full turn the trail completes its circle, one quarter of the ribbon per quarter turn.
      if (view.trail) drawTurnTrail(ctx, hipMidX(lm) * w, hipMidY(lm) * h, LLpx, view.trail.progress, view.trail.dirSign, now);
      drawBodyLight(ctx, lm, w, h, LLpx);
      drawGhungroo(ctx, lm, w, h, LLpx, now, view.bells, (now - introAt) / BELLS_TIE_MS);
    }
    if (view.dizzy) drawDizzyWash(ctx, w, h);
  }

  function onFrame(raw: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;

    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    if (!cal) return;
    if (!round) {
      round = new KathakRound({
        plan: LEVEL2_PLAN, script: LEVEL2_SCRIPT, cal, aspect: w / h,
        turnTimeoutMs: FULL_TURN_TIMEOUT_MS, recordHands: true,
      });
      round.setVisibleFrame(vf);
      introAt = now;
      perform(round.start(now));
      bellsTyingOn(8, BELLS_TIE_MS / 1000);
    }

    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    let lm: readonly NormalizedLandmark[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();

    const lost = lm === null;
    if (lost !== poseLost) {
      poseLost = lost;
      callbacks.onPoseLost(lost);
    }

    perform(round.step(now, lm));
    if (!running) return;
    draw(ctx, w, h, lm, now);
    emitHud();
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      running = true;
      completed = false;
      cal = calData;
      round = null;
      lastMs = 0;
      lastHud = null;
      poseLost = false;
      introAt = 0;
      smoother.reset();
      clock.start();
      framingProbe.reset();
      registerPausableActivity(engine);
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      stopMusic();
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData,

    setVisibleFrame(next: VisibleFrame) {
      vf = next;
      round?.setVisibleFrame(next);
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
      stopMusic();
      if (round) perform(round.shellPause());
    },

    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      if (round) perform(round.shellResume(clock.nowMs()));
      emitHud();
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
