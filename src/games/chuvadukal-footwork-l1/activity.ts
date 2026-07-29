// activity.ts — NN7 Chuvadukal Footwork · Boots on Ground · Level 1 (Vatta Chuvadu)
//
// Policy: CSS scaleX(-1) on canvas; draw landmark raw coords (lm.x * w, lm.y * h). No JS flip.
// Both feet live throughout — no leg switch overlay.
// Time-driven window ramp: up to MAX_SIMULTANEOUS_TARGETS greens/orbs coexist, each resolves independently.
// No red traps in Level 1 (introduced in Level 2). redBusts stays pinned at 0 for the shared RawGameData shape.
// Hit-from-outside: feetOutsideAtSpawn guard prevents resting foot from auto-hitting.
// Direct port of activity.js — DOM coupling replaced with callbacks.

import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  GreenTarget, TitaniumOrb, PopEffect, TierBanner,
} from './types';
import {
  drawSkeleton, drawGreenTarget, drawTitaniumOrb, drawKalariFloorTint,
  drawBallPop, drawScoreLabel, drawCalibrationInstruction,
  drawTierBanner,
} from './ui';
import {
  sfxSpawn, sfxGreen, sfxMiss, sfxGo,
  sfxTick, playCompleteChime, speak, cancelAllSpeech,
} from './audio';

// ============================================================
// Constants
// ============================================================
const LM = {
  NOSE:0, L_SH:11, R_SH:12, L_HIP:23, R_HIP:24,
  L_ANK:27, R_ANK:28, L_FOOT:31, R_FOOT:32,
} as const;

const GAME = {
  DURATION_S:       30,
  BALL_RADIUS_K:    0.60,
  STEP_REACH_X_K:   1.8,
  STEP_REACH_Y_K:   0.5,
  PERSP_K:          0.5,
  STEP_HIT_K:       1.35,
  PTS_GREEN:        5,
  PTS_SPEED_MAX:    3,
} as const;

const POSE_LOST_MS = 3000;
const COUNTDOWN_MS = 3000;

// Time-driven density ramp — 1/2/3 balls per second across three 10-second windows.
const WINDOW_SCHEDULE: Record<number, { spawnInterval: number; maxGreen: number }> = {
  1: { spawnInterval: 1000,     maxGreen: 10 },
  2: { spawnInterval: 500,      maxGreen: 20 },
  3: { spawnInterval: 1000 / 3, maxGreen: 30 },
};

const W1_END         = 10000;
const W2_END         = 20000;
const TOTAL_GREEN    = 60;
const TARGET_LIFE_MS = 3000;

const WINDOW_NAMES       = ['Warm-up', 'Build', 'Surge'] as const;
const WINDOW_BANNER_TEXT = ['', 'BUILD!', 'SURGE!'] as const;
const WINDOW_COLORS      = ['#3b82f6', '#f59e0b', '#ef4444'] as const;

// Scoring — two-layer model (see §2.6/§3 of the build spec)
const BASE_POINTS_PER_GREEN = 2;
// FLAGGED for product owner: the spec also states a titanium ball is "worth 7 in
// total — 2 for the action, 5 for the metal", which conflicts with its own stated
// base ceiling of 120 (60 × 2). Built here as an extra object worth 5, all bonus —
// preserves both stated ceilings (120 base / 60 bonus). See final build report.
const ORB_POINTS     = 5;
const ORB_TRIGGER    = 5;
const ORB_LIFE_MS    = 3000;
const BASE_CEILING   = 120; // 60 greens × 2
const BONUS_CEILING  = 60;  // 12 orbs × 5

// Safety — hard simultaneity cap (also naturally bounded by the 8 ring slots)
const MAX_SIMULTANEOUS_TARGETS = 9;

// Slot multipliers relative to (homeX + rx * mX, homeY + ry * mY), ordered in a
// steady ring around the user: RIGHT → FRONT_RIGHT → FRONT → FRONT_LEFT → LEFT →
// BACK_LEFT → BACK → BACK_RIGHT. Values unchanged from the calibrated reach envelope.
const SLOT_DEFS: Array<{ mX: number; mY: number }> = [
  { mX: +1.0,  mY:  0     },  // RIGHT
  { mX: +0.7,  mY: +1.0   },  // FRONT_RIGHT
  { mX:  0,    mY: +1.1   },  // FRONT
  { mX: -0.7,  mY: +1.0   },  // FRONT_LEFT
  { mX: -1.0,  mY:  0     },  // LEFT
  { mX: -0.6,  mY: -0.7   },  // BACK_LEFT
  { mX:  0,    mY: -0.7   },  // BACK
  { mX: +0.6,  mY: -0.7   },  // BACK_RIGHT
];

// ============================================================
// Helpers
// ============================================================
function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

// ============================================================
// Callback interfaces
// ============================================================
export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate:        (state: HUDState) => void;
  onPoseLost:         (lost: boolean) => void;
  onComplete:         (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  start: (calData: CalibrationData) => void;
  stop:  () => void;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  // ============================================================
  // State
  // ============================================================
  let running   = false;
  let phase: 'idle' | 'countdown' | 'playing' = 'idle';
  let finished  = false;

  // Window tracking (reuses tierIndex/tierName HUD fields as window index/name)
  let windowIndex    = 0;
  let totalPresented = 0;

  // Active targets — arrays, not singletons; each resolves independently
  let activeGreens: GreenTarget[] = [];
  let activeOrbs:   TitaniumOrb[] = [];

  // Ring-walk slot state
  let ringPos = 0;

  // Time-driven spawn scheduling
  let nextSpawnAt     = 0;
  let orbSpawnPending = false;

  // Streak / orb mechanic
  let streak        = 0;
  let bestStreak    = 0;
  let orbsCollected = 0;
  let orbsSpawned   = 0;
  let basePoints    = 0;
  let bonusPoints   = 0;

  // Scoring
  let greenBusts     = 0;
  let redBusts       = 0;   // pinned at 0 — Level 1 has no red traps
  let misses         = 0;
  let hudScore       = 0;
  const reactionMs: number[] = [];
  let hitsFirstHalf  = 0;
  let hitsSecondHalf = 0;
  let leftFootHits   = 0;
  let rightFootHits  = 0;

  // Locked baseline (from calibration)
  const base = {
    shoulderW:  0.10,
    homeX:      0.50,
    floorY:     0.85,
    legLength:  0.30,
    stepReachX: 0.18,
    stepReachY: 0.075,
  };

  // Derived
  let radiusNorm = 0.06;

  // Live home base (updated every frame when landmarks visible)
  let liveHomeX = 0.50;
  let liveHomeY = 0.85;

  // Timer
  let tStart  = 0;
  let elapsed = 0;

  // Countdown
  let countdownStart = 0;
  let countdownTick  = -1;

  // Pop effects
  let popEffects: PopEffect[] = [];

  // Window banner
  let tierBanner: TierBanner | null = null;

  // Pose lost
  let isPoseLost   = false;
  let lastPoseTime = 0;

  // ============================================================
  // Per-frame callback
  // ============================================================
  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;

    const now = performance.now();

    // Pose-lost tracking
    if (lm) {
      lastPoseTime = now;
      if (isPoseLost) {
        isPoseLost = false;
        callbacks.onPoseLost(false);
      }
    } else {
      if (!isPoseLost && (now - lastPoseTime) >= POSE_LOST_MS) {
        isPoseLost = true;
        callbacks.onPoseLost(true);
      }
    }

    if (phase === 'countdown') {
      _handleCountdown(lm, ctx, w, h, now);
    } else if (phase === 'playing') {
      _handlePlaying(lm, ctx, w, h, now);
    }
  }

  // ============================================================
  // Countdown (3-2-1 on canvas)
  // ============================================================
  function _handleCountdown(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    ctx.clearRect(0, 0, w, h);
    if (lm) drawSkeleton(lm, ctx, w, h);

    const cdElapsed   = now - countdownStart;
    const remaining   = Math.max(0, COUNTDOWN_MS - cdElapsed);
    const val         = Math.ceil(remaining / 1000);

    if (val > 0 && val !== countdownTick) {
      countdownTick = val;
      sfxTick();
    }

    // Draw countdown text (counter-mirror so it reads correctly)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.translate(-w, 0);
    const fontSize = Math.round(h * 0.22);
    ctx.font         = `bold ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = val > 0 ? 'rgba(0,229,204,0.9)' : 'rgba(34,197,94,0.95)';
    ctx.shadowColor  = 'rgba(0,229,204,0.6)';
    ctx.shadowBlur   = 32;
    ctx.fillText(val > 0 ? String(val) : 'GO!', w / 2, h / 2);
    ctx.restore();

    if (cdElapsed >= COUNTDOWN_MS) {
      phase  = 'playing';
      tStart = now;
      sfxGo();
      speak('Go! Step on the green targets before they close!', 'high');
      _updateHUD(GAME.DURATION_S);
    }
  }

  // ============================================================
  // Playing phase
  // ============================================================
  function _handlePlaying(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    if (finished) return;

    // Timer
    const remain    = Math.max(0, GAME.DURATION_S - (now - tStart) / 1000);
    elapsed         = (now - tStart) / 1000;
    const elapsedMs = now - tStart;

    if (remain <= 0) {
      _endGame();
      return;
    }

    // Update live home base from current landmarks
    if (lm && !isPoseLost) {
      const la = lm[LM.L_ANK], ra = lm[LM.R_ANK];
      if (la && ra && (la.visibility ?? 0) >= 0.2 && (ra.visibility ?? 0) >= 0.2) {
        liveHomeX = (la.x + ra.x) / 2;
        liveHomeY = Math.max(la.y, ra.y);
      }
    }

    const homeX = liveHomeX;
    const homeY = liveHomeY;

    // ---- Window banner transitions (10s → BUILD!, 20s → SURGE!) ----
    const win = _currentWindow(elapsedMs);
    if (win - 1 !== windowIndex) {
      windowIndex = win - 1;
      if (windowIndex > 0) {
        tierBanner = { text: WINDOW_BANNER_TEXT[windowIndex], showUntil: now + 1500, color: WINDOW_COLORS[windowIndex] };
        sfxGo();
        speak(WINDOW_NAMES[windowIndex] + '!', 'high');
      }
    }

    // ---- Spawn logic: time-driven window ramp ----
    if (totalPresented < TOTAL_GREEN && now >= nextSpawnAt) {
      const spawnedOk = _spawnGreen(lm, now, homeX, homeY);
      if (spawnedOk) {
        nextSpawnAt = now + WINDOW_SCHEDULE[win].spawnInterval;
      }
      // else: slot/cap exhausted — retry next frame, do not advance the schedule
    }

    // Orb spawn — streak-triggered, independent of the green spawn schedule
    if (orbSpawnPending) {
      const spawnedOk = _spawnOrb(lm, now, homeX, homeY);
      if (spawnedOk) orbSpawnPending = false;
    }

    // ---- Resolve active GREENS ----
    for (const t of activeGreens) {
      if (t.resolved) continue;
      const tx = t.spawnTX;    // use frozen spawn position — target stays where it appeared
      const ty = t.spawnTY;

      if (now - t.spawnT >= t.lifespan) {
        // Missed chance — breaks the streak, costs points only
        t.resolved = true;
        misses++;
        streak = 0;
        sfxMiss();
      } else if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (t.feetOutsideAtSpawn[side] && _footInside(side, tx, ty, lm)) {
            t.resolved = true;
            const rtMs = now - t.spawnT;
            reactionMs.push(rtMs);
            greenBusts++;
            basePoints += BASE_POINTS_PER_GREEN;
            if (t.id <= TOTAL_GREEN / 2) hitsFirstHalf++; else hitsSecondHalf++;
            if (side === 'L') leftFootHits++; else rightFootHits++;
            streak++;
            bestStreak = Math.max(bestStreak, streak);
            if (streak % ORB_TRIGGER === 0) orbSpawnPending = true;
            const speedBonus = Math.max(0, Math.round(GAME.PTS_SPEED_MAX * (1 - rtMs / t.lifespan)));
            hudScore += GAME.PTS_GREEN + speedBonus;
            popEffects.push({ x: tx * w, y: ty * h, startTime: now, color: '#22C55E', label: '+' + (GAME.PTS_GREEN + speedBonus) });
            sfxGreen(speedBonus);
            break;
          }
        }
      }
    }
    activeGreens = activeGreens.filter(t => !t.resolved);

    // ---- Resolve active TITANIUM ORBS ----
    for (const o of activeOrbs) {
      if (o.resolved) continue;
      const ox = o.spawnTX;    // frozen
      const oy = o.spawnTY;

      if (now - o.spawnT >= o.lifespan) {
        // Missed bonus — no penalty, does not touch misses or streak
        o.resolved = true;
      } else if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (o.feetOutsideAtSpawn[side] && _footInside(side, ox, oy, lm)) {
            o.resolved = true;
            orbsCollected++;
            bonusPoints += ORB_POINTS;
            popEffects.push({ x: ox * w, y: oy * h, startTime: now, color: '#D8DEE4', label: '+' + ORB_POINTS });
            sfxGreen(0);
            break;
          }
        }
      }
    }
    activeOrbs = activeOrbs.filter(o => !o.resolved);

    // ---- Render ----
    ctx.clearRect(0, 0, w, h);
    drawKalariFloorTint(ctx, w, h);
    if (lm) drawSkeleton(lm, ctx, w, h);

    // Titanium orbs (beneath greens)
    for (const o of activeOrbs) {
      drawTitaniumOrb(ctx, o.spawnTX * w, o.spawnTY * h, radiusNorm * w, o.spawnT, now, o.lifespan);
    }

    // Green targets
    for (const t of activeGreens) {
      drawGreenTarget(ctx, t.spawnTX * w, t.spawnTY * h, radiusNorm * w, t.spawnT, now, t.lifespan);
    }

    // Pop effects
    _renderPops(ctx, now);

    // Window banner
    if (tierBanner && now < tierBanner.showUntil) {
      const fraction = (tierBanner.showUntil - now) / 1500;
      drawTierBanner(ctx, w, h, tierBanner.text, tierBanner.color, fraction);
    }

    // Pose-lost instruction
    if (isPoseLost) {
      drawCalibrationInstruction(ctx, w, h, 'Get back in frame!');
    }

    _updateHUD(remain);
  }

  // ============================================================
  // Window helper
  // ============================================================
  function _currentWindow(elapsedMs: number): 1 | 2 | 3 {
    if (elapsedMs < W1_END) return 1;
    if (elapsedMs < W2_END) return 2;
    return 3;
  }

  // ============================================================
  // Spawn helpers
  // ============================================================
  function _spawnGreen(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): boolean {
    if (totalPresented >= TOTAL_GREEN) return false;
    if (activeGreens.length + activeOrbs.length >= MAX_SIMULTANEOUS_TARGETS) return false;

    const slotIndex = _pickSlotIndex(lm, homeX, homeY);
    if (slotIndex === null) return false;
    const slot = SLOT_DEFS[slotIndex];

    const spawnTX = clamp(homeX + slot.mX * base.stepReachX, radiusNorm, 1 - radiusNorm);
    const spawnTY = clamp(homeY + slot.mY * base.stepReachY, radiusNorm, 1 - radiusNorm);
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };

    totalPresented++;
    activeGreens.push({
      id: totalPresented,
      slotIndex,
      slotMX: slot.mX,
      slotMY: slot.mY,
      spawnTX,
      spawnTY,
      spawnT: now,
      lifespan: TARGET_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    ringPos = (slotIndex + 1) % SLOT_DEFS.length;
    sfxSpawn();
    return true;
  }

  function _spawnOrb(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): boolean {
    if (activeGreens.length + activeOrbs.length >= MAX_SIMULTANEOUS_TARGETS) return false;

    const slotIndex = _pickSlotIndex(lm, homeX, homeY);
    if (slotIndex === null) return false;
    const slot = SLOT_DEFS[slotIndex];

    const spawnTX = clamp(homeX + slot.mX * base.stepReachX, radiusNorm, 1 - radiusNorm);
    const spawnTY = clamp(homeY + slot.mY * base.stepReachY, radiusNorm, 1 - radiusNorm);
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };

    orbsSpawned++;
    activeOrbs.push({
      id: orbsSpawned,
      slotIndex,
      spawnTX,
      spawnTY,
      spawnT: now,
      lifespan: ORB_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    ringPos = (slotIndex + 1) % SLOT_DEFS.length;
    sfxSpawn();
    return true;
  }

  // Deterministic ring walk: start from ringPos, advance to the next free slot;
  // among free slots prefer ones where neither foot already rests (secondary filter).
  function _isSlotOccupied(slotIndex: number): boolean {
    return activeGreens.some(t => !t.resolved && t.slotIndex === slotIndex)
        || activeOrbs.some(o => !o.resolved && o.slotIndex === slotIndex);
  }

  function _pickSlotIndex(lm: NormalizedLandmark[] | null, homeX: number, homeY: number): number | null {
    const freeIdx: number[] = [];
    for (let i = 0; i < SLOT_DEFS.length; i++) {
      const idx = (ringPos + i) % SLOT_DEFS.length;
      if (!_isSlotOccupied(idx)) freeIdx.push(idx);
    }
    if (freeIdx.length === 0) return null;

    if (lm) {
      const feetClear = freeIdx.filter(idx => {
        const s  = SLOT_DEFS[idx];
        const sx = homeX + s.mX * base.stepReachX;
        const sy = homeY + s.mY * base.stepReachY;
        return !_footInside('L', sx, sy, lm) && !_footInside('R', sx, sy, lm);
      });
      if (feetClear.length > 0) return feetClear[0];
    }

    return freeIdx[0];
  }

  // ============================================================
  // Hit detection — all math in raw normalized space
  // ============================================================
  function _footInside(side: 'L' | 'R', tx: number, ty: number, lm: NormalizedLandmark[] | null): boolean {
    if (!lm) return false;
    let foot: NormalizedLandmark | undefined = lm[side === 'L' ? LM.L_FOOT : LM.R_FOOT];
    if (!foot || (foot.visibility ?? 1) < 0.5) {
      foot = lm[side === 'L' ? LM.L_ANK : LM.R_ANK];
    }
    if (!foot) return false;
    return dist(foot, { x: tx, y: ty }) < (radiusNorm * GAME.STEP_HIT_K);
  }

  // ============================================================
  // Pop effects
  // ============================================================
  function _renderPops(ctx: CanvasRenderingContext2D, now: number): void {
    const POP_DURATION = 600;
    const alive: PopEffect[] = [];
    for (const pop of popEffects) {
      const age = now - pop.startTime;
      if (age >= POP_DURATION) continue;
      const progress = age / POP_DURATION;
      drawBallPop(ctx, pop.x, pop.y, progress, pop.color);
      drawScoreLabel(ctx, pop.x, pop.y, progress, pop.label, pop.color);
      alive.push(pop);
    }
    popEffects = alive;
  }

  // ============================================================
  // HUD update
  // ============================================================
  function _updateHUD(remain: number): void {
    callbacks.onHUDUpdate({
      hudScore,
      tierIndex:     windowIndex,
      tierName:      WINDOW_NAMES[windowIndex],
      remainSeconds: remain,
      greenBusts,
      redBusts,
      orbs: orbsCollected,
    });
  }

  // ============================================================
  // Game end
  // ============================================================
  function _endGame(): void {
    if (finished) return;
    finished = true;
    running  = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();

    const avg = reactionMs.length
      ? Math.round(reactionMs.reduce((a, b) => a + b, 0) / reactionMs.length)
      : null;

    const rawData: RawGameData = {
      testId:           'NN7',
      greenBusts,
      redBusts,
      misses,
      targetsPresented: TOTAL_GREEN,
      hitsFirstHalf,
      hitsSecondHalf,
      avgReactionMs:    avg,
      leftFootHits,
      rightFootHits,
      elapsed,
      basePoints,
      bonusPoints,
      orbsCollected,
      orbsSpawned,
      bestStreak,
      baseCeiling:  BASE_CEILING,
      bonusCeiling: BONUS_CEILING,
    };

    speak('Well done! Your footwork results are ready.');
    callbacks.onComplete(rawData);
  }

  // ============================================================
  // Public API
  // ============================================================
  return {
    start(calData: CalibrationData): void {
      void calData;

      // Lock baseline from calibration
      base.shoulderW  = calData.baseShoulderW  || 0.10;
      base.homeX      = calData.baseHomeX      || 0.50;
      base.floorY     = calData.baseFloorY     || 0.85;
      base.legLength  = calData.baseLegLength  || 0.30;
      base.stepReachX = calData.baseStepReachX || base.shoulderW * GAME.STEP_REACH_X_K;
      base.stepReachY = calData.baseStepReachY || base.legLength * GAME.STEP_REACH_Y_K * GAME.PERSP_K;
      radiusNorm = base.shoulderW * GAME.BALL_RADIUS_K;

      liveHomeX = base.homeX;
      liveHomeY = base.floorY;

      running        = true;
      finished       = false;
      phase          = 'countdown';
      windowIndex    = 0;
      totalPresented = 0;
      activeGreens   = [];
      activeOrbs     = [];
      ringPos        = Math.floor(Math.random() * SLOT_DEFS.length);
      nextSpawnAt     = 0;
      orbSpawnPending = false;

      streak         = 0;
      bestStreak     = 0;
      orbsCollected  = 0;
      orbsSpawned    = 0;
      basePoints     = 0;
      bonusPoints    = 0;

      greenBusts     = 0;
      redBusts       = 0;
      misses         = 0;
      hudScore       = 0;
      reactionMs.length = 0;
      hitsFirstHalf  = 0;
      hitsSecondHalf = 0;
      leftFootHits   = 0;
      rightFootHits  = 0;

      tStart         = 0;
      elapsed        = 0;
      popEffects     = [];
      tierBanner     = null;
      isPoseLost     = false;
      lastPoseTime   = performance.now();
      countdownStart = performance.now();
      countdownTick  = -1;

      speak('Get ready!', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      running = false;
      callbacks.stopDetectionLoop();
    },
  };
}
