// activity.ts — Kathak Chakkar · Level 1 (First Lesson): the round engine.
//
// Six half turns on the spot, alternating and starting to the left, each
// finished in a held stillness when the tabla falls silent, then a cued
// return to the front. The round's logic lives in the shared, level-agnostic
// state machine (src/lib/kathak/kathak-round.ts); this engine feeds it the
// smoothed landmarks on the PausableClock, performs its sounds and lines,
// draws the floor and the body, and reports the HUD.

import {
  bellsJangle, bellsRingClean, bellsStep, cancelAllSpeech, lampLight, applauseSoft, speak, startTablaRhythm,
  stopTablaRhythm, stumbleKnock, tablaClosingStroke, tablaStroke,
} from './audio';
import {
  drawAlpana, drawAnkleBells, drawBodyLight, drawDizzyWash, drawHoldRing, drawStumbleTint, drawTurnTrail,
} from './ui';
import type { CalibrationData, FrameCallback, HUDState, NormalizedLandmark, RawGameData, FirstStumbleAt } from './types';
import { FULL_FRAME, LandmarkSmoother, hipMidX, hipMidY, type VisibleFrame } from '@/lib/kathak/kathak-geometry';
import { kathakHudEqual } from '@/lib/kathak/kathak-hud';
import { KathakRound, LEVEL1_PLAN, LEVEL1_SCRIPT, type RoundEffect } from '@/lib/kathak/kathak-round';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

export const GAME_ID = 'kathak-chakkar-l1' as const;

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

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let cal: CalibrationData | null = null;
  let round: KathakRound | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let lastMs = 0;
  let lastHud: HUDState | null = null;
  let poseLost = false;
  let completed = false;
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
        case 'rhythm-start': startTablaRhythm(); break;
        case 'rhythm-stop': stopTablaRhythm(); break;
        case 'closing-stroke': tablaClosingStroke(); break;
        case 'bells-clean': bellsRingClean(); break;
        case 'bells-jangle': bellsJangle(); break;
        case 'bell-step': bellsStep(); break;
        case 'lamp': lampLight(); break;
        case 'applause': applauseSoft(); break;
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
      gameId: GAME_ID, level: 1, turnSize: 'half', elapsedSec: 0, turnsPlanned: LEVEL1_PLAN.length,
      turnsStarted: 0, turnsFinished: 0, steadyFinishes: 0, leftSteady: 0, rightSteady: 0, settledLate: 0, notSteady: 0,
      stumbles: 0, stumbleExtraSteps: 0, stumbleSideStep: 0, stumbleStoppedMidTurn: 0, stumbleSupport: 0,
      returnSupportTouches: 0, wrongWayTurns: 0, voidTurns: 0, dizzinessPauses: 0, safetyPauses: 0, cleanRun: 0,
      pauseCount: clock.pauseCount(), pausedTotalMs: Math.round(clock.pausedTotalMs()),
      baseScore: 0, bonusScore: 0, turnLog: [], stumbleLog: [],
    };
  }

  function getRawData(): RawGameData {
    if (!round) return emptyRaw();
    const s = round.summary();
    const { firstStumbleAt, ...rest } = s;
    const raw: RawGameData = {
      gameId: GAME_ID,
      level: 1,
      turnSize: 'half',
      ...rest,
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
    stopTablaRhythm();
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
    drawAlpana(ctx, cx, cy, LLpx, view.alpana);
    if (view.holdRing) drawHoldRing(ctx, cx, cy, LLpx, view.holdRing.frac, view.holdRing.mode, view.holdRing.fade);
    drawStumbleTint(ctx, cx, cy, LLpx, view.stumbleTint);
    if (lm) {
      if (view.trail) drawTurnTrail(ctx, hipMidX(lm) * w, hipMidY(lm) * h, LLpx, view.trail.progress, view.trail.dirSign, now);
      drawBodyLight(ctx, lm, w, h, LLpx);
      drawAnkleBells(ctx, lm, w, h, LLpx, now, view.bells);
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
      round = new KathakRound({ plan: LEVEL1_PLAN, script: LEVEL1_SCRIPT, cal, aspect: w / h });
      round.setVisibleFrame(vf);
      perform(round.start(now));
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
      smoother.reset();
      clock.start();
      framingProbe.reset();
      registerPausableActivity(engine);
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      stopTablaRhythm();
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
      stopTablaRhythm();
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
