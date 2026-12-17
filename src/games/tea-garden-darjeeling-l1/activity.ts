// activity.ts — Tea Garden of Darjeeling · Level 1 (Lower Slope) round engine.
//
// Standing with both feet together on the lower slope, the player plucks ten
// sprigs of tea, five from the bush on each side: reach out with the near
// hand to the glowing leaves, pluck them, turn to look over the same
// shoulder and drop them into the basket on the back, and face the front
// again. The round itself is the shared, pure TeaRound; this engine owns the
// clock, the pause contract, the sound and the drawing.
//
// No clock is shown and nothing rewards speed. Every timer reads the play
// clock (`playNow`), which a pause freezes, and which a tracking hold (or a
// stalled phone) freezes while the player is mid-task. Silent cap: 420 s.

import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type NowFn, type PausableActivity,
} from '@/lib/game/pause-contract';
import {
  FULL_FRAME, IDX, LandmarkSmoother, dist, hipMidX, round1, sideSign, trackingUnsure,
  type Lm, type Side, type VisibleFrame,
} from '@/lib/tea-garden/tea-geometry';
import {
  LEVEL1_SCRIPT, TEA_SCORE_CEILING, TeaRound, type RoundEffect, type TeaLevelScript, type TeaSfx,
} from '@/lib/tea-garden/tea-round';
import { teaHudEqual, type TeaHeldReason } from '@/lib/tea-garden/tea-hud';
import { summarizeTea } from '@/lib/tea-garden/tea-summary';
import { leafOf, rigFromCal, type RigPoints } from '@/lib/tea-garden/tea-rig';
import { createTeaFx, drawTeaFrame, fxDrop, fxDust, fxFall, fxLift, fxPluck } from './ui';
import {
  cancelAllSpeech, sfxCall, sfxDrop, sfxFade, sfxFell, sfxFinale, sfxGo, sfxHint, sfxLift, sfxPluck, sfxRest, sfxSlip, sfxTouchDown, speak,
  startGarden, stopGarden,
} from './audio';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

export const GAME = {
  ROUND_CAP_MS: 420000,
  MAX_DT_MS: 250,
  POSE_LOST_MS: 2500,
  /** No frame at all for this long (the phone stalled): the gap is taken off the play clock. */
  STALL_MS: 700,
  /** Live shoulder width under this share of the calibrated one: moved too far back to read. */
  TOO_FAR_SW: 0.55,
  /** A hold mid-pluck at least this long: the stage under way starts its clocks again when the player is back. */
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
  /** Draw the pose points (development only). */
  debugPose?: boolean;
  /** Print the live readings on the canvas (development only). */
  debugPluck?: boolean;
  /** The level's script (Level 1's by default). */
  script?: TeaLevelScript;
  /** The silent round cap, ms. */
  roundCapMs?: number;
}

/** Stages in which a hold freezes the play clock (the player is mid-task). */
const TASK_STAGES = new Set(['ready', 'lift', 'reach', 'turn', 'back']);

function playSfx(name: TeaSfx): void {
  switch (name) {
    case 'call': sfxCall(); break;
    case 'pluck': sfxPluck(); break;
    case 'drop': sfxDrop(); break;
    case 'fell': sfxFell(); break;
    case 'slip': sfxSlip(); break;
    case 'fade': sfxFade(); break;
    case 'go': sfxGo(); break;
    case 'rest': sfxRest(); break;
    case 'finale': sfxFinale(); break;
    case 'hint': sfxHint(); break;
    case 'lift': sfxLift(); break;
    case 'down': sfxTouchDown(); break;
  }
}

export function createActivityEngine(callbacks: ActivityCallbacks, options: ActivityOptions = {}): ActivityEngine {
  const script = options.script ?? LEVEL1_SCRIPT;
  const capMs = options.roundCapMs ?? GAME.ROUND_CAP_MS;
  const clock = new PausableClock(options.now);
  const framingProbe = new FramingProbe();
  const smoother = new LandmarkSmoother();
  const fx = createTeaFx();

  let running = false;
  let cal: CalibrationData | null = null;
  let round: TeaRound | null = null;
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
  const seenKeys = { pluck: 0, drop: 0, fall: 0, slip: 0 };
  /** Where the sprig was last held (raw px), so a drop or a fall starts from the hand. */
  let heldAt: { x: number; y: number } | null = null;
  /** The lifted foot was up last frame (on one leg). */
  let footWasUp = false;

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
    const scale = r.trY * h;
    const ds = round.drawState();
    if (ds.hand) {
      const wr = lastLm[ds.hand === 'left' ? IDX.L_WRIST : IDX.R_WRIST];
      heldAt = { x: wr.x * w, y: wr.y * h };
    }
    if (hud.pluckKey !== seenKeys.pluck) {
      seenKeys.pluck = hud.pluckKey;
      const side: Side = hud.side ?? 'left';
      const leaf = leafOf(r, side);
      fxPluck(fx, leaf.x * w, leaf.y * h, scale, t);
    }
    if (hud.dropKey !== seenKeys.drop) {
      seenKeys.drop = hud.dropKey;
      // Up over the shoulder on that side, and down behind it into the basket.
      const side: Side = hud.side ?? 'left';
      const sh = lastLm[side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER];
      const dir = sideSign(side) * r.frame.leftDir;
      const from = heldAt ?? { x: sh.x * w, y: sh.y * h };
      fxDrop(fx, from.x, from.y, sh.x * w + dir * scale * 0.15, sh.y * h - scale * 0.75, sh.x * w - dir * scale * 0.08, sh.y * h - scale * 0.05, scale, t);
    }
    if (hud.fallKey !== seenKeys.fall) {
      seenKeys.fall = hud.fallKey;
      const side: Side = hud.side ?? 'left';
      const sh = lastLm[side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER];
      const from = heldAt ?? { x: sh.x * w, y: sh.y * h };
      fxFall(fx, from.x, from.y, r.ankleY * h, scale, t);
    }
    if (hud.slipKey !== seenKeys.slip) {
      seenKeys.slip = hud.slipKey;
      // On one leg the dust kicks up under the foot that came down (or the standing one that moved).
      const foot = hud.liftFoot && (hud.stage === 'reach' || hud.stage === 'turn') && !hud.footUp ? hud.liftFoot : null;
      const ax = foot ? lastLm[foot === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE].x * w : ((lastLm[IDX.L_ANKLE].x + lastLm[IDX.R_ANKLE].x) / 2) * w;
      fxDust(fx, ax, r.ankleY * h, scale, t);
    }
    if (hud.footUp && !footWasUp && hud.liftFoot) {
      // The foot leaves the slope: a little lift of light under it.
      const a = lastLm[hud.liftFoot === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
      fxLift(fx, a.x * w, a.y * h, scale, t);
    }
    footWasUp = hud.footUp;
  }

  function updateHud(held: boolean, reason: TeaHeldReason): void {
    if (!round) return;
    const hud = round.hud;
    hud.held = held;
    hud.heldReason = reason;
    if (!lastSent || !teaHudEqual(hud, lastSent)) {
      lastSent = { ...hud };
      callbacks.onHUDUpdate({ ...hud });
    }
  }

  function buildRaw(): RawGameData {
    const r = round;
    const bySide: Record<Side, number> = { left: 0, right: 0 };
    for (const s of script.plan) bySide[s]++;
    const summary = summarizeTea(script.plan.length, bySide, r?.records ?? [], r?.slipLog ?? [], TEA_SCORE_CEILING, { oneLeg: script.stance !== 'twoFeet', throughTurn: script.stance === 'oneLeg' });
    return {
      gameId: 'tea-garden-darjeeling-l1',
      level: 1,
      stance: 'twoFeet',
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
    stopGarden();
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
    let reason: TeaHeldReason = 'none';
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
      // Turned to the basket the shoulders narrow on purpose: only a body far smaller than at the check is too far.
      if (sw < cal.SW * GAME.TOO_FAR_SW && round.stage !== 'turn' && round.stage !== 'back') {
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
        drawTeaFrame(ctx, w, h, playNow, fx, {
          lm: held ? null : lm,
          rig: r,
          ds: round.drawState(),
          debugPose: options.debugPose === true,
        });
      }
      if (options.debugPluck && lm) drawPluckDebug(ctx, w, round, reason);
    } catch (e) {
      if (!drawWarned) {
        drawWarned = true;
        console.warn(`[TeaGardenL${script.level}] draw failed:`, (e as Error).message);
      }
    }

    updateHud(held, reason);
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      cal = calData;
      rig = null;
      round = new TeaRound(script, calData);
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
      heldAt = null;
      footWasUp = false;
      seenKeys.pluck = 0;
      seenKeys.drop = 0;
      seenKeys.fall = 0;
      seenKeys.slip = 0;
      fx.parts = [];
      registerPausableActivity(engine);
      startGarden();
      handle(round.start(playNow));
      updateHud(false, 'none');
      callbacks.startDetectionLoop(onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
      stopGarden();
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
      stopGarden();
    },

    resume() {
      if (!running || !clock.isPaused()) return;
      clock.resume();
      lastClock = clock.nowMs();
      smoother.reset();
      startGarden();
      // The stage the pause cut into starts its clocks again (the leaves are called again if they were waiting).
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

/** Development overlay: the live readings behind a pluck, counter-mirrored. */
function drawPluckDebug(ctx: CanvasRenderingContext2D, w: number, round: TeaRound, held: TeaHeldReason): void {
  const reach = round.reach.last;
  const tr = round.turnNow;
  const f = round.feet;
  const fmt = (v: number | null) => (v === null ? '--' : v.toFixed(2));
  const lines = [
    `stage ${round.stage}  pluck ${round.hud.n} ${round.hud.side ?? '-'} ${round.hud.leafState ?? '-'}  held ${held}`,
    `reach r ${(reach?.r ?? 0).toFixed(2)} arm  v ${(reach?.v ?? 0).toFixed(2)}  hand ${reach?.hand ?? '-'}  peak ${round.reach.peak.toFixed(2)}  (need r>=0.85)`,
    `turn q ${tr.q.toFixed(2)}  head ${tr.head.toFixed(2)} SW  ref ${round.turn.reference.toFixed(2)}  (turned q<=0.88; front q>=0.93)`,
    `feet shift L ${fmt(f.shiftL)} R ${fmt(f.shiftR)} HW  lift L ${fmt(f.liftL)} R ${fmt(f.liftR)} leg  (slip 0.5 HW / 0.1 leg)`,
    `sway ${round.sway.offset.toFixed(2)} HW  speed ${round.sway.speed.toFixed(2)} HW/s  ${round.sway.level()}`,
  ];
  if (round.liftsFoot) {
    lines.push(`one leg ${round.hud.liftFoot ?? '-'} up  lift ${round.oneLeg.lift.toFixed(2)} leg  ${round.oneLeg.up ? 'UP' : 'down'}  standing-only ${round.feet.standing ?? '-'}  (up>=0.08, down<=0.035)`);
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
