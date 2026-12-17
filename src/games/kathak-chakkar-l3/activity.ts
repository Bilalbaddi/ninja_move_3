// activity.ts — Kathak Chakkar · Level 3 (Stage Night): the round engine.
//
// Six stage turns, alternating and starting to the left. Each is a full turn
// the called way; as the body comes round to face the camera, the tabla calls
// the change with a short rising roll and "And back.", and the player goes
// straight into a full turn the other way. The closing stroke sounds only when
// the turn back has come round; then the held stillness. The round's logic
// lives in the shared, level-agnostic state machine
// (src/lib/kathak/kathak-round.ts); this engine feeds it the smoothed
// landmarks on the PausableClock, performs its sounds and lines in the hall,
// draws the stage floor and the body, and reports the HUD. The hands at the
// finish are recorded, never scored.

import {
  applauseHall, applauseOvation, applauseRipple, cancelAllSpeech, ghungrooJangle, ghungrooRingClean, ghungrooStep,
  hallMurmurFade, lampLight, setHallEcho, speak, startHarmoniumDrone, startTablaRhythm, stopHarmoniumDrone,
  stopTablaRhythm, stumbleKnock, tablaChangeRoll, tablaClosingStroke, tablaStroke,
} from './audio';
import {
  drawBodyLight, drawChangeRing, drawDizzyWash, drawGhungroo, drawHoldRing, drawStageAlpana, drawStageTurnTrail,
  drawStumbleTint, drawTurnTrail,
} from './ui';
import type { CalibrationData, FrameCallback, HUDState, NormalizedLandmark, RawGameData, FirstStumbleAt } from './types';
import { FULL_FRAME, LandmarkSmoother, hipMidX, hipMidY, type VisibleFrame } from '@/lib/kathak/kathak-geometry';
import { kathakHudEqual } from '@/lib/kathak/kathak-hud';
import {
  INTRO_MS, KathakRound, LEVEL3_PLAN, LEVEL3_ROUND_CAP_MS, LEVEL3_SCRIPT, STAGE_ENDING_MS, STAGE_TURN_TIMEOUT_MS,
  type RoundEffect,
} from '@/lib/kathak/kathak-round';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

export const GAME_ID = 'kathak-chakkar-l3' as const;

/** The hall's murmur falls silent over most of "curtain up". */
export const MURMUR_FADE_S = (INTRO_MS - 500) / 1000;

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
        case 'change-roll': tablaChangeRoll(); break;
        case 'closing-stroke': tablaClosingStroke(); stopHarmoniumDrone(); break;
        case 'bells-clean': ghungrooRingClean(); break;
        case 'bells-jangle': ghungrooJangle(); break;
        case 'bell-step': ghungrooStep(); break;
        case 'lamp':
          lampLight();
          // The first lamp on the stage: a ripple of applause through the hall.
          if (round?.hud().lampsLit === 1) applauseRipple();
          break;
        case 'applause':
          if ((round?.hud().lampsLit ?? 0) >= LEVEL3_PLAN.length) applauseOvation();
          else applauseHall();
          break;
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
      gameId: GAME_ID, level: 3, turnSize: 'double', elapsedSec: 0, turnsPlanned: LEVEL3_PLAN.length,
      turnsStarted: 0, turnsFinished: 0, steadyFinishes: 0, leftSteady: 0, rightSteady: 0, settledLate: 0, notSteady: 0,
      stumbles: 0, stumbleExtraSteps: 0, stumbleSideStep: 0, stumbleStoppedMidTurn: 0, stumbleSupport: 0,
      handsJoined: 0, handsNotJoined: 0, handsNotChecked: 0, turningPoints: 0, changedTurns: 0, noChangeTurns: 0,
      wrongWayTurns: 0, voidTurns: 0, dizzinessPauses: 0, safetyPauses: 0, cleanRun: 0,
      pauseCount: clock.pauseCount(), pausedTotalMs: Math.round(clock.pausedTotalMs()),
      baseScore: 0, bonusScore: 0, turnLog: [], stumbleLog: [],
    };
  }

  function getRawData(): RawGameData {
    if (!round) return emptyRaw();
    const s = round.summary();
    // There is no return half turn in this level, so no return touches to report.
    const {
      firstStumbleAt, returnSupportTouches: _noReturn, handsJoined, handsNotJoined, handsNotChecked,
      turningPoints, changedTurns, noChangeTurns, ...rest
    } = s;
    void _noReturn;
    const raw: RawGameData = {
      gameId: GAME_ID,
      level: 3,
      turnSize: 'double',
      ...rest,
      handsJoined: handsJoined ?? 0,
      handsNotJoined: handsNotJoined ?? 0,
      handsNotChecked: handsNotChecked ?? 0,
      turningPoints: turningPoints ?? 0,
      changedTurns: changedTurns ?? 0,
      noChangeTurns: noChangeTurns ?? 0,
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
    setHallEcho(false);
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
    drawStageAlpana(ctx, cx, cy, LLpx, view.alpana);
    if (view.changePulse !== undefined) drawChangeRing(ctx, cx, cy, LLpx, view.changePulse);
    if (view.holdRing) drawHoldRing(ctx, cx, cy, LLpx, view.holdRing.frac, view.holdRing.mode, view.holdRing.fade);
    drawStumbleTint(ctx, cx, cy, LLpx, view.stumbleTint);
    if (lm) {
      // Lamp gold for the first full turn, rose for the turn back.
      const tr = view.trail;
      if (tr) {
        const hx = hipMidX(lm) * w;
        const hy = hipMidY(lm) * h;
        if (tr.segment) drawStageTurnTrail(ctx, hx, hy, LLpx, tr.progress, tr.dirSign, now, tr.segment);
        else drawTurnTrail(ctx, hx, hy, LLpx, tr.progress, tr.dirSign, now);
      }
      drawBodyLight(ctx, lm, w, h, LLpx);
      // The ghungroo were tied on at the dress rehearsal: fully on from the start.
      drawGhungroo(ctx, lm, w, h, LLpx, now, view.bells, 1);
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
        plan: LEVEL3_PLAN, script: LEVEL3_SCRIPT, cal, aspect: w / h,
        turnTimeoutMs: STAGE_TURN_TIMEOUT_MS, recordHands: true,
        roundCapMs: LEVEL3_ROUND_CAP_MS, endingMs: STAGE_ENDING_MS,
      });
      round.setVisibleFrame(vf);
      setHallEcho(true);
      perform(round.start(now));
      hallMurmurFade(MURMUR_FADE_S);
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
      stopMusic();
      setHallEcho(false);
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
