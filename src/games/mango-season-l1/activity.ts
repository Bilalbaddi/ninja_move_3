// activity.ts — Mango Season · Level 1 (Low Branches) round engine.
//
// Three mangoes, each one jump and one squat: jump straight up from both feet
// to touch the glowing mango with both hands, land softly and hold still for
// two seconds (a steady landing turns the mango gold), then squat, hands at
// the chest, until the hips are about level with the knees and the mango
// drops into the basket. The round itself is the shared, pure MangoRound;
// this engine owns the clock, the pause contract, the sound and the drawing.
//
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause freezes, and which a tracking hold freezes
// while the player is mid-task. Silent cap: 240 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleMidX, ankleMidY, bodySpan, round1, trackingUnsure,
  type Lm, type VisibleFrame,
} from '@/lib/mango-season/mango-geometry';
import { LEVEL1_SCRIPT, MANGO_SCORE_CEILING, MangoRound, type MangoLevelScript, type MangoSfx, type RoundEffect } from '@/lib/mango-season/mango-round';
import { mangoHudEqual, type MangoHeldReason } from '@/lib/mango-season/mango-hud';
import { summarizeMango } from '@/lib/mango-season/mango-summary';
import { createMangoFx, drawMangoFrame, fxDust, fxGolden, fxPluck, fxShower, heldMangoPos } from './ui';
import {
  cancelAllSpeech, sfxAppear, sfxBasket, sfxFinale, sfxGolden, sfxLand, sfxLower, sfxMonkey, sfxPluck, sfxRipe, sfxShake,
  sfxTakeoff, speak, startOrchard, stopOrchard,
} from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ROUND_CAP_MS: 240000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 2500,
  /** Lost this long in the air or the landing hold: that jump is taken again. */
  GAP_VOID_MS: 700,
  /** Lost this long in the squat: the squat is asked for again. */
  GAP_SQUAT_MS: 2000,
  /** Under this body span the feet are too few pixels to read a landing. */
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
  /** Print the live jump readings on the canvas (development only). */
  debugJump?: boolean;
  /** The level's script (Level 1's by default). */
  script?: MangoLevelScript;
  /** The silent round cap, ms (GAME.ROUND_CAP_MS by default; levels with more mangoes pass a longer one). */
  roundCapMs?: number;
}

/** Stages in which a hold freezes the play clock (the player is mid-task). */
const TASK_STAGES = new Set(['ready', 'pluck', 'air', 'landing', 'basket']);

function playSfx(name: MangoSfx): void {
  switch (name) {
    case 'appear': sfxAppear(); break;
    case 'takeoff': sfxTakeoff(); break;
    case 'pluck': sfxPluck(); break;
    case 'shake': sfxShake(); break;
    case 'land': sfxLand(); break;
    case 'golden': sfxGolden(); break;
    case 'ripe': sfxRipe(); break;
    case 'basket': sfxBasket(); break;
    case 'monkey': sfxMonkey(); break;
    case 'lower': sfxLower(); break;
    case 'finale': sfxFinale(); break;
  }
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const script = options.script ?? LEVEL1_SCRIPT;
  const capMs = options.roundCapMs ?? GAME.ROUND_CAP_MS;
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createMangoFx();

  let running = false;
  let cal: CalibrationData | null = null;
  let round: MangoRound | null = null;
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
  let drawWarned = false;
  const seenKeys = { pluck: 0, land: 0, golden: 0, basket: 0, ending: false };
  const dbg = { liftL: 0, liftR: 0, hip: 0, depth: 0, held: 'none' as MangoHeldReason };

  function handle(effects: RoundEffect[]): void {
    for (const e of effects) {
      if (e.kind === 'say') speak(e.text, e.priority);
      else if (e.kind === 'sfx') playSfx(e.name);
      else if (e.kind === 'done') finish();
    }
  }

  /** Trigger the canvas moments when the round's keys move. */
  function syncFx(t: number, w: number, h: number): void {
    if (!round || !cal) return;
    const hud = round.hud;
    const LLpx = cal.LL * h;
    if (hud.pluckKey !== seenKeys.pluck) {
      seenKeys.pluck = hud.pluckKey;
      const ds = round.drawState(t);
      const tgt = ds.target;
      if (tgt) fxPluck(fx, tgt.x * w, tgt.y * h, LLpx, t);
      else if (lastLm) {
        const p = heldMangoPos(lastLm, w, h, LLpx);
        fxPluck(fx, p.x, p.y, LLpx, t);
      }
    }
    if (hud.landKey !== seenKeys.land) {
      seenKeys.land = hud.landKey;
      if (lastLm) fxDust(fx, ankleMidX(lastLm) * w, ankleMidY(lastLm) * h, LLpx, t);
    }
    if (hud.goldenKey !== seenKeys.golden) {
      seenKeys.golden = hud.goldenKey;
      if (lastLm) {
        const p = heldMangoPos(lastLm, w, h, LLpx);
        fxGolden(fx, p.x, p.y, LLpx, t);
      }
    }
    if (hud.basketKey !== seenKeys.basket) {
      seenKeys.basket = hud.basketKey;
      fx.gaugeFlashAt = t;
    }
    if (hud.stage === 'ending' && hud.allGolden && !seenKeys.ending) {
      seenKeys.ending = true;
      fxShower(fx, w, h, t);
    }
  }

  function updateHud(held: boolean, reason: MangoHeldReason): void {
    if (!round) return;
    const hud = round.hud;
    hud.held = held;
    hud.heldReason = reason;
    if (!lastSent || !mangoHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function buildRaw(): RawGameData {
    const r = round;
    const c = cal;
    const summary = summarizeMango(script.reps, r?.records ?? [], r?.stumbleLog ?? [], r?.voidJumps ?? 0, MANGO_SCORE_CEILING);
    return {
      gameId: 'mango-season-l1',
      level: 1,
      ...summary,
      elapsedSec: Math.min(capMs / 1000, round1(Math.max(0, playNow - startPlay) / 1000)),
      reachEstimated: c?.reachEstimated ? 1 : 0,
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
    stopOrchard();
    updateHud(false, 'none');
    callbacks.onComplete(buildRaw());
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running || !round || !cal) return;

    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const real = clock.nowMs();
    const dt = Math.min(GAME.MAX_DT_MS, Math.max(0, real - lastClock));
    lastClock = real;
    const aspect = w / h;

    // Is the player readable?
    let held = false;
    let reason: MangoHeldReason = 'none';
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
        const feetIn = la.y <= vf.y1 - 0.005 && ra.y <= vf.y1 - 0.005;
        const hipIn = hx >= vf.x0 + 0.02 && hx <= vf.x1 - 0.02;
        if (!feetIn || !hipIn) {
          held = true;
          reason = 'room';
        }
      }
    }

    const stage = round.stage;
    const task = TASK_STAGES.has(stage);
    if (held) {
      heldSince ??= real;
      if (task) heldMs += dt;
      // Lost in the middle of something that must be seen whole.
      const lostFor = real - heldSince;
      if (!gapHandled && ((stage === 'air' || stage === 'landing') && lostFor >= GAME.GAP_VOID_MS
        || stage === 'basket' && lostFor >= GAME.GAP_SQUAT_MS)) {
        gapHandled = true;
        handle(round.interrupt(real - heldMs));
      }
    } else {
      heldSince = null;
      gapHandled = false;
    }
    playNow = real - heldMs;
    if (lm) lastLm = lm;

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

    // Draw.
    const ds = round.drawState(playNow);
    let target = ds.target;
    if (target) {
      // Keep the whole mango on screen, even for a very tall reach.
      const minY = vf.y0 + target.r * 1.35;
      if (target.y < minY) target = { ...target, y: minY };
    }
    // Drawing must never stop the round: a failure here is logged once and the frame goes on.
    try {
      // A clean slate every frame, even if an earlier frame failed half-way through a save().
      if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      drawMangoFrame(ctx, w, h, playNow, fx, {
        lm: held ? null : lm,
        LLpx: cal.LL * h,
        target,
        held: ds.held,
        holdFrac: ds.holdFrac,
        depth: ds.depth,
        standHipY: ds.standHipY,
        standKneeY: ds.standKneeY,
        leftDir: cal.leftDir,
        floorY: ds.floorY,
        topY: vf.y0,
        debugPose: options.debugPose === true,
      });
      if (options.debugJump && lm) {
        dbg.liftL = (cal.floorL - lm[IDX.L_ANKLE].y) / cal.LL;
        dbg.liftR = (cal.floorR - lm[IDX.R_ANKLE].y) / cal.LL;
        dbg.hip = (cal.hipStandY - (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2) / cal.LL;
        dbg.depth = ds.depth ?? 0;
        dbg.held = reason;
        drawJumpDebug(ctx, w, stage, dbg);
      }
    } catch (e) {
      if (!drawWarned) {
        drawWarned = true;
        console.warn(`[MangoSeasonL${script.level}] draw failed:`, (e as Error).message);
      }
    }

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      round = new MangoRound(script, calData);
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
      seenKeys.pluck = seenKeys.land = seenKeys.golden = seenKeys.basket = 0;
      seenKeys.ending = false;
      fx.parts = [];
      registerPausableActivity(engine);
      startOrchard();
      handle(round.start(playNow));
      updateHud(false, 'none');
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
      stopOrchard();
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
      stopOrchard();
    },

    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      lastClock = clock.nowMs();
      smoother.reset();
      startOrchard();
      // A jump, a landing or a squat cut by the pause is taken again.
      if (round && pausedInStage && TASK_STAGES.has(pausedInStage)) {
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

/** Development overlay: the live readings behind a jump, counter-mirrored. */
function drawJumpDebug(
  ctx: CanvasRenderingContext2D, w: number, stage: string,
  d: { liftL: number; liftR: number; hip: number; depth: number; held: MangoHeldReason },
): void {
  const lines = [
    `stage ${stage}  held ${d.held}`,
    `ankle lift L ${d.liftL.toFixed(3)}  R ${d.liftR.toFixed(3)}  (air >= 0.060)`,
    `hip rise ${d.hip.toFixed(3)} (air >= 0.035)   squat depth ${d.depth.toFixed(2)} (basket >= 0.60)`,
  ];
  ctx.save();
  ctx.translate(w / 2, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(-320, 150, 640, 22 * lines.length + 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 0, 158 + i * 22));
  ctx.restore();
}
