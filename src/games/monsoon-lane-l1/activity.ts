// activity.ts — Monsoon Lane · Level 1 (First Showers) round engine.
//
// Two minutes of marching on the spot, lifting each knee above a water line
// drawn across the legs a quarter of the way from the kneecap to the hip.
// Every clean step carries the player a little further down the lane toward
// home. The round itself is the pure MarchRound; this engine owns the clock,
// the pause contract, the sound and the drawing.
//
// The two minutes run on the play clock (`playNow`), which a pause freezes,
// and which a tracking hold freezes while the player is mid-task: only
// marching the camera saw counts. No clock is shown and nothing rewards
// speed. Silent cap: 300 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleMidX, bodySpan, round1, trackingUnsure,
  type Lm, type VisibleFrame,
} from '@/lib/monsoon-lane/monsoon-geometry';
import { MARCH_LEVEL1_SCRIPT, MARCH_SCORE_CEILING, MarchRound, type MarchEffect, type MarchSfx, type MonsoonMarchScript } from '@/lib/monsoon-lane/monsoon-march-round';
import { summarizeMarch } from '@/lib/monsoon-lane/monsoon-march-summary';
import { monsoonHudEqual, type MonsoonHeldReason } from '@/lib/monsoon-lane/monsoon-hud';
import { drawMarchFrame, anklePx, kneePx } from '@/lib/monsoon-lane/monsoon-march-fx';
import { createMonsoonFx, fxClear, fxDry, fxLand, fxSplash } from './ui';
import {
  cancelAllSpeech, sfxAppear, sfxDrum, sfxDry, sfxFinale, sfxLamp, sfxPassed, sfxSplash, sfxStep, sfxWave, speak, startLane, stopLane,
} from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ROUND_CAP_MS: 300000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 2500,
  /**
   * Lost this long while marching, or no frame at all for this long (the
   * phone stalled): a step half seen is dropped, never judged across the gap.
   */
  GAP_VOID_MS: 700,
  /** Under this body span the knees are too few pixels to read a lift. */
  MIN_BODY_SPAN: 0.24,
};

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

export interface ActivityOptions {
  /** Real-clock override for tests. */
  now?: NowFn;
  /** Print the live knee readings on the canvas (development only). */
  debugCross?: boolean;
  /** The level's script (Level 1's by default). */
  script?: MonsoonMarchScript;
  /** The silent round cap, ms. */
  roundCapMs?: number;
}

/** Stages in which a hold freezes the play clock (the player is mid-task). */
const TASK_STAGES = new Set(['ready', 'march']);

function playSfx(name: MarchSfx): void {
  switch (name) {
    case 'appear': sfxAppear(); break;
    case 'drum': sfxDrum(); break;
    case 'step': sfxStep(); break;
    case 'splash': sfxSplash(); break;
    case 'lamp': sfxLamp(); break;
    case 'dry': sfxDry(); break;
    case 'finale': sfxFinale(); break;
    case 'wave': sfxWave(); break;
    case 'passed': sfxPassed(); break;
  }
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const script = options.script ?? MARCH_LEVEL1_SCRIPT;
  const capMs = options.roundCapMs ?? GAME.ROUND_CAP_MS;
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createMonsoonFx();

  let running = false;
  let cal: CalibrationData | null = null;
  let round: MarchRound | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let heldSince: number | null = null;
  let unsureSince: number | null = null;
  let gapHandled = false;
  let poseLost = false;
  let lastSent: HUDState | null = null;
  let lastLm: readonly Lm[] | null = null;
  let drawWarned = false;
  const seenKeys = { step: 0, over: 0, splash: 0, dry: 0 };

  function handle(effects: MarchEffect[]): void {
    for (const e of effects) {
      if (e.kind === 'say') speak(e.text, e.priority);
      else if (e.kind === 'sfx') playSfx(e.name);
      else if (e.kind === 'done') finish();
    }
  }

  /** Trigger the canvas moments when the round's keys move. */
  function syncFx(t: number, w: number, h: number): void {
    if (!round || !cal) return;
    const lm = lastLm;
    if (!lm) return;
    const LLpx = cal.LL * h;
    const sole = round.drawState(t).floorY * h + LLpx * 0.05;
    const foot = round.lastStepFoot;
    if (round.overKey !== seenKeys.over) {
      seenKeys.over = round.overKey;
      const k = kneePx(lm, foot, w, h);
      fxClear(fx, k.x, k.y, LLpx, t);
    }
    if (round.stepKey !== seenKeys.step) {
      seenKeys.step = round.stepKey;
      // Ripples spread round the foot as it comes down.
      fxLand(fx, anklePx(lm, foot, w, h).x, sole, LLpx * 0.7, t);
    }
    const hud = round.hud;
    if (hud.splashKey !== seenKeys.splash) {
      seenKeys.splash = hud.splashKey;
      // A low knee, or a wave not waited out, splashes round that foot; a lurch or a wander round both.
      const x = hud.lastSplash === 'lowKnee' || hud.lastSplash === 'footDown' ? anklePx(lm, hud.leadFoot, w, h).x : ankleMidX(lm) * w;
      fxSplash(fx, x, sole - LLpx * 0.02, sole, LLpx, t);
    }
    if (hud.dryKey !== seenKeys.dry) {
      seenKeys.dry = hud.dryKey;
      fxDry(fx, ankleMidX(lm) * w, sole, LLpx, t);
    }
  }

  function updateHud(held: boolean, reason: MonsoonHeldReason): void {
    if (!round) return;
    const hud = round.hud;
    hud.held = held;
    hud.heldReason = reason;
    if (!lastSent || !monsoonHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function buildRaw(): RawGameData {
    const r = round;
    const summary = summarizeMarch({
      script,
      marchAt: r?.marchAt ?? null,
      marchedMs: r?.marchedMs ?? 0,
      steps: r?.steps ?? [],
      stretches: r?.stretches ?? [],
      splashLog: r?.splashLog ?? [],
      maxDrift: r?.tracker ? r.tracker.maxDrift : null,
      driftSum: r?.driftSum ?? 0,
      driftFrames: r?.driftFrames ?? 0,
      dryMeter: r?.hud.dry ?? 100,
      ceiling: MARCH_SCORE_CEILING,
      waves: r?.waves ?? [],
      waveSpans: r?.waveSpans ?? [],
    });
    return {
      gameId: 'monsoon-lane-l1',
      level: 1,
      ...summary,
      elapsedSec: Math.min(capMs / 1000, round1(Math.max(0, playNow - startPlay) / 1000)),
      heldMs: Math.round(heldMs),
      pauseCount: clock.pauseCount(),
      pausedTotalMs: Math.round(clock.pausedTotalMs()),
      bonusScore: 0,
    };
  }

  function finish(): void {
    if (!running) return;
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    stopLane();
    updateHud(false, 'none');
    callbacks.onComplete(buildRaw());
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running || !round || !cal) return;

    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const real = clock.nowMs();
    // No frame at all for this long (the phone stalled): whatever happened in between was never seen.
    const stalled = real - lastClock >= GAME.GAP_VOID_MS;
    const dt = Math.min(GAME.MAX_DT_MS, Math.max(0, real - lastClock));
    lastClock = real;
    const aspect = w / h;

    // Is the player readable?
    let held = false;
    let reason: MonsoonHeldReason = 'none';
    let lm: readonly Lm[] | null = null;
    if (trackingUnsure(raw)) {
      smoother.reset();
      held = true;
      reason = 'tracking';
      unsureSince ??= real;
      if (!poseLost && real - unsureSince >= GAME.POSE_LOST_MS) {
        poseLost = true;
        callbacks.onPoseLost(true);
      }
    } else {
      unsureSince = null;
      if (poseLost) {
        poseLost = false;
        callbacks.onPoseLost(false);
      }
      lm = smoother.smooth(raw as Lm[], dt);
      if (bodySpan(lm) < GAME.MIN_BODY_SPAN) {
        held = true;
        reason = 'tooFar';
      } else {
        const la = lm[IDX.L_ANKLE];
        const ra = lm[IDX.R_ANKLE];
        const hx = (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2;
        const feetIn = la.y <= vf.y1 - 0.005 && ra.y <= vf.y1 - 0.005
          && la.x >= vf.x0 && la.x <= vf.x1 && ra.x >= vf.x0 && ra.x <= vf.x1;
        const hipIn = hx >= vf.x0 + 0.02 && hx <= vf.x1 - 0.02;
        if (!feetIn || !hipIn) {
          held = true;
          reason = 'room';
        }
      }
    }

    const stage = round.stage;
    if (held) {
      heldSince ??= real;
      if (TASK_STAGES.has(stage)) heldMs += dt;
      // Lost long enough that a step under way cannot be judged: it is dropped.
      if (!gapHandled && TASK_STAGES.has(stage) && real - heldSince >= GAME.GAP_VOID_MS) {
        gapHandled = true;
        handle(round.interrupt());
      }
    } else {
      heldSince = null;
      gapHandled = false;
    }
    playNow = real - heldMs;
    if (lm) lastLm = lm;

    if (stalled && !held && TASK_STAGES.has(round.stage)) handle(round.interrupt());
    if (!held && lm) handle(round.step(playNow, lm, aspect));
    else handle(round.idle(playNow));
    if (!running) return;

    if (playNow - startPlay >= capMs) {
      round.forceEnd(playNow);
      finish();
      return;
    }

    try {
      syncFx(playNow, w, h);
    } catch {
      // Effects are decoration only.
    }

    // Drawing must never stop the round: a failure here is logged once and the frame goes on.
    try {
      // A clean slate every frame, even if an earlier frame failed half-way through a save().
      if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      drawMarchFrame(ctx, w, h, playNow, fx, { lm: held ? null : lm, LLpx: cal.LL * h, ds: round.drawState(playNow) });
      if (options.debugCross && lm) drawKneeDebug(ctx, w, round, reason);
    } catch (e) {
      if (!drawWarned) {
        drawWarned = true;
        console.warn(`[MonsoonLaneL${script.level}] draw failed:`, (e as Error).message);
      }
    }

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      round = new MarchRound(script, calData);
      running = true;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      startPlay = clock.nowMs();
      lastClock = startPlay;
      playNow = startPlay;
      heldMs = 0;
      heldSince = null;
      unsureSince = null;
      gapHandled = false;
      poseLost = false;
      lastSent = null;
      lastLm = null;
      seenKeys.step = seenKeys.over = seenKeys.splash = seenKeys.dry = 0;
      fx.parts = [];
      registerPausableActivity(engine);
      startLane();
      handle(round.start(playNow));
      updateHud(false, 'none');
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
      stopLane();
    },

    getRawData() {
      return buildRaw();
    },

    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },

    pause() {
      if (!running || clock.isPaused()) return;
      clock.pause();
      cancelAllSpeech();
      stopLane();
    },

    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      lastClock = clock.nowMs();
      smoother.reset();
      startLane();
      // A step cut by the pause is dropped, never judged across it.
      if (round) handle(round.interrupt());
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

/** Development overlay: the live readings behind each step, counter-mirrored. */
function drawKneeDebug(ctx: CanvasRenderingContext2D, w: number, round: MarchRound, held: MonsoonHeldReason): void {
  const tr = round.tracker;
  const lines = [`stage ${round.stage}  held ${held}  steps ${round.steps.length}`];
  if (tr) {
    const l = tr.legs.left;
    const r = tr.legs.right;
    lines.push(`knee L ${l.frac.toFixed(2)}${l.up ? ' up' : ''}  R ${r.frac.toFixed(2)}${r.up ? ' up' : ''}  (line ${tr.base.lineFrac.toFixed(2)}, counts >= ${tr.clearAt.toFixed(3)})`);
    lines.push(`ankle L ${l.ankle.toFixed(3)}  R ${r.ankle.toFixed(3)}  drift ${tr.drift.toFixed(2)} LL  scale ${tr.scale.toFixed(2)}`);
  }
  const wave = round.drawState(0).wave;
  if (wave) lines.push(`wave ${round.waves.length + 1}: ${wave.foot} knee  ${wave.phase}`);
  ctx.save();
  ctx.translate(w / 2, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(-340, 150, 680, 22 * lines.length + 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 0, 158 + i * 22));
  ctx.restore();
}
