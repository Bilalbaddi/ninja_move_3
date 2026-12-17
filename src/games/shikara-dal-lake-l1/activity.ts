// activity.ts — Shikara on Dal Lake · Level 1 (Quiet Canals) round engine.
//
// Seated on a chair, both feet flat on the floor, the player paddles a
// shikara through three twenty-second stretches of water with a twenty-second
// rest between them. An arrow calls each stroke: both hands sweep down past
// the hip on that side and come back to the chest. The round itself is the
// shared, pure ShikaraRound; this engine owns the clock, the pause contract,
// the sound and the drawing.
//
// No clock is shown during a stretch and nothing rewards speed. Every timer
// reads the play clock (`playNow`), which a pause freezes, and which a
// tracking hold (or a stalled phone) freezes while the player is mid-task.
// Silent cap: 480 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, dist, hipMidX, round1, trackingUnsure,
  type Lm, type Side, type VisibleFrame,
} from '@/lib/shikara/shikara-geometry';
import {
  LEVEL1_SCRIPT, SHIKARA_SCORE_CEILING, ShikaraRound, type RoundEffect, type ShikaraLevelScript, type ShikaraSfx,
} from '@/lib/shikara/shikara-round';
import { shikaraHudEqual, type ShikaraHeldReason } from '@/lib/shikara/shikara-hud';
import { summarizeShikara } from '@/lib/shikara/shikara-summary';
import { rigFromCal, type RigPoints } from '@/lib/shikara/shikara-rig';
import { createShikaraFx, drawShikaraFrame, fxBasket, fxBite } from './ui';
import {
  cancelAllSpeech, sfxBasket, sfxBoat, sfxCue, sfxFinale, sfxGo, sfxKingfisher, sfxLotus, sfxRest, sfxRock, sfxSplash, sfxStand, sfxStroke,
  sfxThighs, sfxWrong, speak, startLake, stopLake,
} from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ROUND_CAP_MS: 480000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 2500,
  /** No frame at all for this long (the phone stalled): the gap is taken off the play clock. */
  STALL_MS: 700,
  /** Live shoulder width under this share of the calibrated one: moved too far back to read. */
  TOO_FAR_SW: 0.6,
  /**
   * A hold mid-stretch at least this long: a sweep made while the camera
   * could not read the player was never seen, so the stroke under way is
   * called again (with its whole window) when they are back.
   */
  RECALL_AFTER_HOLD_MS: 1000,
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
  /** Print the live stroke readings on the canvas (development only). */
  debugStroke?: boolean;
  /** The level's script (Level 1's by default). */
  script?: ShikaraLevelScript;
  /** The silent round cap, ms. */
  roundCapMs?: number;
}

/** Stages in which a hold freezes the play clock (the player is mid-task). */
const TASK_STAGES = new Set(['ready', 'stretch']);

function playSfx(name: ShikaraSfx): void {
  switch (name) {
    case 'cue': sfxCue(); break;
    case 'stroke': sfxStroke(); break;
    case 'basket': sfxBasket(); break;
    case 'lotus': sfxLotus(); break;
    case 'boat': sfxBoat(); break;
    case 'wrong': sfxWrong(); break;
    case 'rock': sfxRock(); break;
    case 'go': sfxGo(); break;
    case 'rest': sfxRest(); break;
    case 'kingfisher': sfxKingfisher(); break;
    case 'finale': sfxFinale(); break;
    case 'splash': sfxSplash(); break;
    case 'stand': sfxStand(); break;
    case 'thighs': sfxThighs(); break;
  }
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const script = options.script ?? LEVEL1_SCRIPT;
  const capMs = options.roundCapMs ?? GAME.ROUND_CAP_MS;
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createShikaraFx();

  let running = false;
  let cal: CalibrationData | null = null;
  let round: ShikaraRound | null = null;
  let vf: VisibleFrame = FULL_FRAME;
  let startPlay = 0;
  let lastClock = 0;
  let heldMs = 0;
  let playNow = 0;
  let unsureSince: number | null = null;
  let poseLost = false;
  let recallOnReturn = false;
  let heldSince: number | null = null;
  let wasHeld = false;
  let lastSent: HUDState | null = null;
  let lastLm: readonly Lm[] | null = null;
  let rig: RigPoints | null = null;
  let rigAspect = 0;
  let drawWarned = false;
  const seenKeys = { made: 0 };

  function handle(effects: RoundEffect[]): void {
    for (const e of effects) {
      if (e.kind === 'say') speak(e.text, e.priority);
      else if (e.kind === 'sfx') playSfx(e.name);
      else if (e.kind === 'done') finish();
    }
  }

  function rigFor(aspect: number): RigPoints | null {
    if (!cal) return null;
    if (!rig || Math.abs(aspect - rigAspect) > 1e-6) {
      rig = rigFromCal(cal, aspect);
      rigAspect = aspect;
    }
    return rig;
  }

  /** Trigger the canvas moments when the round's keys move. */
  function syncFx(t: number, w: number, h: number): void {
    if (!round || !lastLm) return;
    const r = rigFor(w / h);
    if (!r) return;
    const hud = round.hud;
    if (hud.madeKey !== seenKeys.made) {
      seenKeys.made = hud.madeKey;
      // The blade bites the water beside the hull on the stroke's side.
      const side = hud.cueSide ?? 'left';
      const p = { x: (r.hipX + (side === 'left' ? 1 : -1) * r.frame.leftDir * (r.beamDx + r.swX * 0.3)) * w, y: r.waterY * h };
      const scale = r.trY * h;
      fxBite(fx, p.x, p.y, scale, t);
      if (hud.cueKind === 'basket') fxBasket(fx, p.x, p.y - scale * 0.15, scale, t);
    }
  }

  function updateHud(held: boolean, reason: ShikaraHeldReason): void {
    if (!round) return;
    const hud = round.hud;
    hud.held = held;
    hud.heldReason = reason;
    if (!lastSent || !shikaraHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function buildRaw(): RawGameData {
    const r = round;
    const planned = script.plan.reduce((a, s) => a + s.length, 0);
    const bySide: Record<Side, number> = { left: 0, right: 0 };
    let baskets = 0;
    for (const s of script.plan) {
      for (const c of s) {
        bySide[c.side]++;
        if (c.kind === 'basket') baskets++;
      }
    }
    const summary = summarizeShikara(
      planned, bySide, script.plan.length, baskets, r?.records ?? [], r?.rockLog ?? [], r?.stretchLog ?? [], SHIKARA_SCORE_CEILING,
      r?.feetStats(), r?.sitStats(),
    );
    return {
      gameId: 'shikara-dal-lake-l1',
      level: 1,
      support: 'seatFeet',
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
    stopLake();
    updateHud(false, 'none');
    callbacks.onComplete(buildRaw());
  }

  function onFrame(raw: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running || !round || !cal) return;

    framingProbe.sample(performance.now(), !!raw && raw.length > 0);
    if (clock.isPaused()) return;

    const real = clock.nowMs();
    const gap = Math.max(0, real - lastClock);
    const dt = Math.min(GAME.MAX_DT_MS, gap);
    lastClock = real;
    const aspect = w / h;
    // The phone stalled mid-task: the time nothing was seen is not the player's.
    if (gap >= GAME.STALL_MS && TASK_STAGES.has(round.stage)) heldMs += gap - dt;

    // Is the player readable?
    let held = false;
    let reason: ShikaraHeldReason = 'none';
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
      const sw = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
      const hx = hipMidX(lm);
      if (sw < cal.SW * GAME.TOO_FAR_SW) {
        held = true;
        reason = 'tooFar';
      } else if (hx < vf.x0 + 0.02 || hx > vf.x1 - 0.02) {
        held = true;
        reason = 'room';
      }
    }

    if (held) {
      if (TASK_STAGES.has(round.stage)) heldMs += dt;
      // The frames either side of a hold are never read as one movement.
      if (!wasHeld) {
        round.interrupt();
        heldSince = real;
      }
    } else if (wasHeld && heldSince !== null && real - heldSince >= GAME.RECALL_AFTER_HOLD_MS) {
      // Back in view after a long hold: the stroke it cut into is called again, as after a pause.
      recallOnReturn = true;
    }
    if (!held) heldSince = null;
    wasHeld = held;
    playNow = real - heldMs;
    if (lm) lastLm = lm;

    if (!held && lm) {
      if (recallOnReturn) {
        recallOnReturn = false;
        handle(round.recall(playNow));
      }
      handle(round.step(playNow, lm, aspect));
    } else handle(round.idle(playNow));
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
      if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      const r = rigFor(aspect);
      if (r) {
        drawShikaraFrame(ctx, w, h, playNow, fx, {
          lm: held ? null : lm,
          rig: r,
          ds: round.drawState(playNow),
          mu: round.reader.hands?.mu ?? 0,
          debugPose: options.debugPose === true,
        });
      }
      if (options.debugStroke && lm) drawStrokeDebug(ctx, w, round, reason);
    } catch (e) {
      if (!drawWarned) {
        drawWarned = true;
        console.warn(`[ShikaraL${script.level}] draw failed:`, (e as Error).message);
      }
    }

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      rig = null;
      round = new ShikaraRound(script, calData);
      running = true;
      clock.start();
      framingProbe.reset();
      smoother.reset();
      startPlay = clock.nowMs();
      lastClock = startPlay;
      playNow = startPlay;
      heldMs = 0;
      unsureSince = null;
      poseLost = false;
      recallOnReturn = false;
      heldSince = null;
      wasHeld = false;
      lastSent = null;
      lastLm = null;
      seenKeys.made = 0;
      fx.parts = [];
      registerPausableActivity(engine);
      startLake();
      handle(round.start(playNow));
      updateHud(false, 'none');
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
      stopLake();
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
      stopLake();
    },

    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      lastClock = clock.nowMs();
      smoother.reset();
      startLake();
      // The stroke the pause cut into is called again, with its whole window.
      if (round) handle(round.recall(clock.nowMs() - heldMs));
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

/** Development overlay: the live readings behind a stroke, counter-mirrored. */
function drawStrokeDebug(ctx: CanvasRenderingContext2D, w: number, round: ShikaraRound, held: ShikaraHeldReason): void {
  const h = round.reader.hands;
  const tr = round.reader.trunk;
  const lines = [
    `stage ${round.stage}  cue ${round.hud.cueN} ${round.hud.cueSide ?? '-'} ${round.hud.cueState ?? '-'}  held ${held}`,
    `hands u ${(h?.mu ?? 0).toFixed(2)}  v ${(h?.mv ?? 0).toFixed(2)}  gap ${(h?.gap ?? 0).toFixed(2)}  armed ${round.reader.armed}  down ${round.reader.downSide ?? '-'}`,
    `trunk tip ${tr.tip.toFixed(1)}°  lean ${tr.lean.toFixed(1)}°  (down: u>=0.42, v>=0.68; arm: v<=0.60)`,
  ];
  const f = round.feet;
  if (f) {
    const fmt = (v: number | null) => (v === null ? '--' : v.toFixed(2));
    lines.push(`feet lift L ${fmt(f.liftL)}  R ${fmt(f.liftR)} TRv  up ${f.up}  touching ${f.touching}  armed ${f.armed}  (up>=0.10, down<=0.05)`);
  }
  const s = round.sit;
  if (s) {
    lines.push(`sit drop ${s.drop === null ? '--' : s.drop.toFixed(2)}  ${s.state}  armed ${s.armed}  hands rest ${round.handsRest?.resting ?? false}  (low>=0.30, up<=0.12)`);
  }
  ctx.save();
  ctx.translate(w / 2, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(-380, 150, 760, 22 * lines.length + 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 0, 158 + i * 22));
  ctx.restore();
}
