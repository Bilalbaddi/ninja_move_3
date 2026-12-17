// monsoon-crossing-engine.ts — the round engine of the Monsoon Lane levels
// played as crossings (Level 2, the Flooded Lane, and Level 3, High Tide; it
// was Level 1's too before Level 1 became a march on the spot, which is
// src/games/monsoon-lane-l1/activity.ts).
//
// Twelve crossings of an on-screen puddle, six to the left and six to the
// right, over the level's bar: lift the near foot over the bar, step sideways
// across, bring the other foot over too, then stand still for two seconds.
// The round itself is the shared, pure MonsoonRound, run with the level's
// script; this engine owns the clock, the pause contract, the sound and the
// drawing. A level wraps it and relabels its raw data.
//
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause freezes, and which a tracking hold freezes
// while the player is mid-task. Silent cap: 480 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleMidX, bodySpan, laneU, round1, trackingUnsure,
  type Lm, type Side, type VisibleFrame,
} from './monsoon-geometry';
import { LEVEL2_SCRIPT, MONSOON_SCORE_CEILING, MonsoonRound, type MonsoonLevelScript, type MonsoonSfx, type RoundEffect } from './monsoon-round';
import { monsoonHudEqual, type MonsoonHeldReason, type MonsoonHudState as HUDState } from './monsoon-hud';
import { summarizeMonsoon, type MonsoonSummary } from './monsoon-summary';
import { createMonsoonFx, drawMonsoonFrame, fxClear, fxDry, fxLand, fxSplash } from './monsoon-fx';
import {
  cancelAllSpeech, sfxAppear, sfxClear, sfxDry, sfxFinale, sfxLamp, sfxLand, sfxLate, sfxLift, sfxPassed, sfxSplash, sfxWave, speak, startLane, stopLane,
} from './monsoon-audio';
import type { MonsoonCalibration as CalibrationData, MonsoonFrameCallback as FrameCallback } from './monsoon-types';

/**
 * A crossing level's raw data: the shared Monsoon Lane summary plus the
 * level's header. The level relabels `gameId` and `level` as its own.
 */
export interface MonsoonCrossingRaw extends MonsoonSummary {
  gameId: string;
  level: 1 | 2 | 3;
  /** The bar's height, % of leg length above the resting ankle. */
  barPct: number;
  /** Seconds on the play clock (pauses and tracking holds excluded), one decimal, never above the cap. */
  elapsedSec: number;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}

type RawGameData = MonsoonCrossingRaw;

export const GAME = {
  ROUND_CAP_MS: 480000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 2500,
  /**
   * Lost this long in the middle of a crossing or its stillness, or no frame
   * at all for this long (the phone stalled): that crossing is taken again.
   */
  GAP_VOID_MS: 700,
  /** Under this body span the feet are too few pixels to read a lift. */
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
  /** Draw the pose skeleton (development only). */
  debugPose?: boolean;
  /** Print the live crossing readings on the canvas (development only). */
  debugCross?: boolean;
  /** The level's script (Level 2's by default). */
  script?: MonsoonLevelScript;
  /** The silent round cap, ms. */
  roundCapMs?: number;
}

/** Stages in which a hold freezes the play clock (the player is mid-task). `wait` is Level 3's only. */
const TASK_STAGES = new Set(['move', 'ready', 'wait', 'cross', 'settle']);
/** Stages in which a long loss throws the crossing away. */
const VOID_STAGES = new Set(['wait', 'cross', 'settle']);

function playSfx(name: MonsoonSfx): void {
  switch (name) {
    case 'appear': sfxAppear(); break;
    case 'lift': sfxLift(); break;
    case 'clear': sfxClear(); break;
    case 'land': sfxLand(); break;
    case 'dry': sfxDry(); break;
    case 'late': sfxLate(); break;
    case 'splash': sfxSplash(); break;
    case 'lamp': sfxLamp(); break;
    case 'finale': sfxFinale(); break;
    case 'wave': sfxWave(); break;
    case 'passed': sfxPassed(); break;
  }
}

export function createCrossingEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const script = options.script ?? LEVEL2_SCRIPT;
  const capMs = options.roundCapMs ?? GAME.ROUND_CAP_MS;
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createMonsoonFx();

  let running = false;
  let cal: CalibrationData | null = null;
  let round: MonsoonRound | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let heldSince: number | null = null;
  let unsureSince: number | null = null;
  let gapHandled = false;
  let poseLost = false;
  let pausedInStage: string | null = null;
  let lastSent: HUDState | null = null;
  let lastLm: readonly Lm[] | null = null;
  let lastAspect = 1;
  let drawWarned = false;
  const seenKeys = { clear: 0, splash: 0, land: 0, dry: 0 };

  function handle(effects: RoundEffect[]): void {
    for (const e of effects) {
      if (e.kind === 'say') speak(e.text, e.priority);
      else if (e.kind === 'sfx') playSfx(e.name);
      else if (e.kind === 'done') finish();
    }
  }

  /** Each ankle's lane position along the crossing under way, LL. */
  function footU(lm: readonly Lm[], side: Side): number {
    if (!round || !cal) return 0;
    const i = side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
    return laneU(lm[i].x, cal.centerX, round.signOf(round.hud.dir), lastAspect, cal.LL);
  }

  /** Trigger the canvas moments when the round's keys move. */
  function syncFx(t: number, w: number, h: number): void {
    if (!round || !cal) return;
    const hud = round.hud;
    const LLpx = cal.LL * h;
    const lm = lastLm;
    const ds = round.drawState(t);
    const sole = ds.floorY * h + LLpx * 0.05;
    const ankleX = (side: Side) => (lm ? lm[side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE].x * w : 0);
    if (hud.clearKey !== seenKeys.clear) {
      seenKeys.clear = hud.clearKey;
      if (lm) {
        const side: Side = ds.feet?.left.above ? 'left' : ds.feet?.right.above ? 'right' : (ds.feet && ds.feet.left.lift >= ds.feet.right.lift ? 'left' : 'right');
        const i = side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
        fxClear(fx, lm[i].x * w, lm[i].y * h, LLpx, t);
      }
    }
    if (hud.splashKey !== seenKeys.splash) {
      seenKeys.splash = hud.splashKey;
      if (lm) {
        const uL = footU(lm, 'left');
        const uR = footU(lm, 'right');
        let x = ankleMidX(lm) * w;
        // A clipped leading foot, or (Level 3) the lifted foot put down before the wave passed: the foot nearer the water.
        if (hud.lastSplash === 'clipLead' || hud.lastSplash === 'footDown') x = ankleX(uL >= uR ? 'left' : 'right');
        else if (hud.lastSplash === 'clipTrail') x = ankleX(uL < uR ? 'left' : 'right');
        else if (hud.lastSplash === 'puddle') x = ankleX(Math.abs(uL) <= Math.abs(uR) ? 'left' : 'right');
        if (hud.lastSplash === 'clipLead' || hud.lastSplash === 'clipTrail') fx.clipAt = t;
        fxSplash(fx, x, sole - LLpx * 0.02, sole, LLpx, t);
      }
    }
    if (hud.landKey !== seenKeys.land) {
      seenKeys.land = hud.landKey;
      if (lm) fxLand(fx, ankleMidX(lm) * w, sole, LLpx, t);
    }
    if (hud.dryKey !== seenKeys.dry) {
      seenKeys.dry = hud.dryKey;
      if (lm) fxDry(fx, ankleMidX(lm) * w, sole, LLpx, t);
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
    const summary = summarizeMonsoon(
      script.perSide * 2, r?.records ?? [], r?.splashLog ?? [], r?.voidCrossings ?? 0, r?.hud.dry ?? 100, MONSOON_SCORE_CEILING,
      script.holdMs !== undefined,
    );
    return {
      gameId: `monsoon-lane-l${script.level}`,
      level: script.level,
      ...summary,
      barPct: Math.round(script.barLL * 100),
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
    lastAspect = aspect;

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
      // Lost in the middle of something that must be seen whole.
      if (!gapHandled && VOID_STAGES.has(stage) && real - heldSince >= GAME.GAP_VOID_MS) {
        gapHandled = true;
        handle(round.interrupt(real - heldMs));
      }
    } else {
      heldSince = null;
      gapHandled = false;
    }
    playNow = real - heldMs;
    if (lm) lastLm = lm;

    // A stall in the middle of a crossing: it is taken again, never judged from the frames either side of the gap.
    if (stalled && !held && !gapHandled && VOID_STAGES.has(round.stage)) handle(round.interrupt(playNow));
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
      drawMonsoonFrame(ctx, w, h, playNow, fx, {
        lm: held ? null : lm,
        LLpx: cal.LL * h,
        ds: round.drawState(playNow),
        debugPose: options.debugPose === true,
      });
      if (options.debugCross && lm) drawCrossDebug(ctx, w, round, lm, aspect, reason);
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
      round = new MonsoonRound(script, calData);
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
      pausedInStage = null;
      lastSent = null;
      lastLm = null;
      seenKeys.clear = seenKeys.splash = seenKeys.land = seenKeys.dry = 0;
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
      pausedInStage = round?.stage ?? null;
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
      // A crossing (or its stillness) cut by the pause is taken again.
      if (round && pausedInStage && VOID_STAGES.has(pausedInStage)) {
        handle(round.interrupt(clock.nowMs() - heldMs));
      }
      pausedInStage = null;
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

/** Development overlay: the live readings behind a crossing, counter-mirrored. */
function drawCrossDebug(
  ctx: CanvasRenderingContext2D, w: number, round: MonsoonRound, lm: readonly Lm[], aspect: number, held: MonsoonHeldReason,
): void {
  const ds = round.drawState(0);
  const sign = round.signOf(round.hud.dir);
  const u = (i: number) => laneU(lm[i].x, round.cal.centerX, sign, aspect, round.cal.LL);
  const f = ds.feet;
  const lines = [
    `stage ${round.stage}  dir ${round.hud.dir}  held ${held}`,
    `lift L ${(f?.left.lift ?? 0).toFixed(3)}  R ${(f?.right.lift ?? 0).toFixed(3)}  (bar ${ds.barLL.toFixed(2)}, clear >= ${(ds.barLL * 0.8).toFixed(3)})`,
    `u L ${u(IDX.L_ANKLE).toFixed(2)}  R ${u(IDX.R_ANKLE).toFixed(2)}  (across > 0.12, puddle |u| <= 0.06)`,
  ];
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
