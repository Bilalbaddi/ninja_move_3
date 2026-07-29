// activity.ts — NN7 Chuvadukal Footwork game engine · LEVEL 3 (Kon Chuvadu)
//
// Policy: CSS scaleX(-1) on canvas; draw landmark raw coords (lm.x * w, lm.y * h). No JS flip.
// Both feet live throughout — no leg switch overlay.
// Time-driven window ramp: up to MAX_SIMULTANEOUS_TARGETS moving targets at once.
// Every green, red and titanium orb drifts along a 45° diagonal for its whole life.
// Hit-from-outside: feetOutsideAtSpawn guard prevents resting foot from auto-hitting.
// Direct port of activity.js — DOM coupling replaced with callbacks.

import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  GreenTarget, RedTarget, TitaniumOrb, PopEffect, TierBanner,
} from './types';
import {
  drawSkeleton, drawGreenTarget, drawRedTrap, drawTitaniumOrb, drawKalariFloorTint,
  drawBallPop, drawScoreLabel, drawCalibrationInstruction,
  drawTierBanner,
} from './ui';
import {
  sfxSpawn, sfxGreen, sfxRed, sfxMiss, sfxGo,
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

// Time-driven window ramp — replaces the old tiered ISI system.
const WINDOW_SCHEDULE: Record<number, { spawnInterval: number; maxGreen: number; redCount: number }> = {
  1: { spawnInterval: 1000,     maxGreen: 10, redCount: 2 },
  2: { spawnInterval: 500,      maxGreen: 20, redCount: 4 },
  3: { spawnInterval: 1000 / 3, maxGreen: 30, redCount: 6 },
};
const WINDOW_NAMES: readonly string[] = ['Warm-up', 'Build', 'Surge'];
const WINDOW_BANNER_TEXT: Record<number, string> = { 2: 'BUILD!', 3: 'SURGE!' };
const WINDOW_BANNER_COLORS = ['#3b82f6', '#f59e0b', '#ef4444'];

const W1_END          = 10000;
const W2_END          = 20000;
const TOTAL_GREEN     = 60;
const TOTAL_RED       = 12;
const TARGET_LIFE_MS  = 3000;   // flat across all windows — greens, reds AND orbs
const ORB_LIFE_MS     = 3000;
const RED_MIN_GAP_MS  = 700;
const DIAGONAL_SLOT_PROB = 0.80;

// SAFETY-RELEVANT — hard ceiling. Do not raise. Keeps a target's full 3s
// drift inside the calibrated reach envelope measured at calibration.
const DRIFT_DISTANCE_K = 0.55;

// SAFETY-RELEVANT — the primary density dial for this level.
const MAX_SIMULTANEOUS_TARGETS = 9;

const BASE_POINTS_PER_GREEN = 2;
const ORB_POINTS  = 5;
const ORB_TRIGGER = 5;

const POSE_LOST_MS = 3000;
const COUNTDOWN_MS = 3000;

// Four 45° diagonal unit vectors in normalised space
const DRIFT_DIRS: ReadonlyArray<{ dx: number; dy: number }> = [
  { dx:  0.7071, dy:  0.7071 },
  { dx:  0.7071, dy: -0.7071 },
  { dx: -0.7071, dy:  0.7071 },
  { dx: -0.7071, dy: -0.7071 },
];

// Slot multipliers relative to (homeX + rx * mX, homeY + ry * mY)
// diagonal: true → FRONT_RIGHT/FRONT_LEFT/BACK_RIGHT/BACK_LEFT (Kon Chuvadu weights these 80%)
const SLOT_DEFS: Array<{ mX: number; mY: number; diagonal: boolean }> = [
  { mX: +1.0,  mY:  0,     diagonal: false },  // RIGHT
  { mX: -1.0,  mY:  0,     diagonal: false },  // LEFT
  { mX: +0.7,  mY: +1.0,   diagonal: true  },  // FRONT_RIGHT
  { mX: -0.7,  mY: +1.0,   diagonal: true  },  // FRONT_LEFT
  { mX: +0.6,  mY: -0.7,   diagonal: true  },  // BACK_RIGHT
  { mX: -0.6,  mY: -0.7,   diagonal: true  },  // BACK_LEFT
  { mX:  0,    mY: +1.1,   diagonal: false },  // FRONT
  { mX:  0,    mY: -0.7,   diagonal: false },  // BACK
];

// ============================================================
// Helpers
// ============================================================
function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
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
  // State (mirrors S object from activity.js)
  // ============================================================
  let running   = false;
  let phase: 'idle' | 'countdown' | 'playing' = 'idle';
  let finished  = false;

  // Window tracking (1 | 2 | 3)
  let windowIdx: number = 1;

  // Active targets — arrays, not singletons: up to MAX_SIMULTANEOUS_TARGETS coexist
  let activeGreens: GreenTarget[] = [];
  let activeReds:   RedTarget[]   = [];
  let activeOrbs:   TitaniumOrb[] = [];

  // Spawn scheduling
  let nextGreenSpawnAt  = 0;          // absolute performance.now() timestamp
  let pendingRedSpawnAt: number[] = []; // absolute timestamps, ascending
  let totalGreenSpawned = 0;
  let totalRedSpawned   = 0;
  let idCounter         = 0;

  // Streak / orb mechanic
  let streak        = 0;
  let bestStreak     = 0;
  let orbsCollected  = 0;
  let orbsSpawned    = 0;
  let basePoints     = 0;
  let bonusPoints    = 0;

  // Scoring
  let greenBusts     = 0;
  let redBusts       = 0;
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

  // Tier (window) banner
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
      _enterWindow(1, now);
      sfxGo();
      speak('Go! Step on the moving targets before they close!', 'high');
      _updateHUD(GAME.DURATION_S);
    }
  }

  // ============================================================
  // Window (density ramp) management
  // ============================================================
  function _currentWindow(elapsedMs: number): number {
    if (elapsedMs < W1_END) return 1;
    if (elapsedMs < W2_END) return 2;
    return 3;
  }

  function _windowBounds(win: number): { start: number; end: number } {
    if (win === 1) return { start: 0, end: W1_END };
    if (win === 2) return { start: W1_END, end: W2_END };
    return { start: W2_END, end: GAME.DURATION_S * 1000 };
  }

  // Precompute this window's exact red-spawn times, spaced >= RED_MIN_GAP_MS apart.
  function _scheduleWindowReds(win: number): number[] {
    const { start, end } = _windowBounds(win);
    const count    = WINDOW_SCHEDULE[win].redCount;
    const duration = end - start;
    const usableSpan = Math.max(0, duration - (count - 1) * RED_MIN_GAP_MS);
    const raw = Array.from({ length: count }, () => Math.random() * usableSpan);
    raw.sort((a, b) => a - b);
    return raw.map((v, i) => tStart + start + v + i * RED_MIN_GAP_MS);
  }

  function _enterWindow(win: number, now: number): void {
    windowIdx = win;
    const bounds = _windowBounds(win);
    nextGreenSpawnAt  = tStart + bounds.start;
    pendingRedSpawnAt = _scheduleWindowReds(win);

    if (win > 1) {
      const text  = WINDOW_BANNER_TEXT[win];
      const color = WINDOW_BANNER_COLORS[win - 1];
      tierBanner  = { text, showUntil: now + 1500, color };
      sfxGo();
      speak(text, 'high');
    }
  }

  // ============================================================
  // Playing phase
  // ============================================================
  function _handlePlaying(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    if (finished) return;

    // Timer
    const remain = Math.max(0, GAME.DURATION_S - (now - tStart) / 1000);
    elapsed      = (now - tStart) / 1000;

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

    // ---- Window transition ----
    const win = _currentWindow(now - tStart);
    if (win !== windowIdx) {
      _enterWindow(win, now);
    }

    // ---- Green spawn ticks (time-driven, up to MAX_SIMULTANEOUS_TARGETS) ----
    const winEndAbs = tStart + _windowBounds(windowIdx).end;
    while (totalGreenSpawned < TOTAL_GREEN && now >= nextGreenSpawnAt && nextGreenSpawnAt < winEndAbs) {
      if (_totalActiveCount() < MAX_SIMULTANEOUS_TARGETS) {
        _spawnGreen(lm, now, homeX, homeY);
      }
      nextGreenSpawnAt += WINDOW_SCHEDULE[windowIdx].spawnInterval;
    }

    // ---- Red spawn ticks (exact quota, precomputed random timing) ----
    while (pendingRedSpawnAt.length > 0 && now >= pendingRedSpawnAt[0]) {
      pendingRedSpawnAt.shift();
      if (totalRedSpawned < TOTAL_RED && _totalActiveCount() < MAX_SIMULTANEOUS_TARGETS) {
        _spawnRed(lm, now, homeX, homeY);
      }
    }

    // ---- Resolve RED traps (position computed once per target, reused for draw) ----
    const redDraws: Array<{ t: RedTarget; x: number; y: number }> = [];
    for (const t of activeReds) {
      if (t.resolved) continue;
      const { x: curX, y: curY } = _currentPos(t, now);

      if (now - t.spawnT >= t.lifespan) {
        t.resolved = true; // expires silently — no counter, no sound, no streak effect
        continue;
      }

      let hit = false;
      if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (t.feetOutsideAtSpawn[side] && _footInside(side, curX, curY, lm)) {
            t.resolved = true;
            redBusts++;
            streak = 0;
            popEffects.push({ x: curX * w, y: curY * h, startTime: now, color: '#ef4444', label: 'TRAP!' });
            sfxRed();
            hit = true;
            break;
          }
        }
      }
      if (!hit) redDraws.push({ t, x: curX, y: curY });
    }
    activeReds = activeReds.filter(t => !t.resolved);

    // ---- Resolve GREEN targets ----
    const greenDraws: Array<{ t: GreenTarget; x: number; y: number }> = [];
    for (const t of activeGreens) {
      if (t.resolved) continue;
      const { x: curX, y: curY } = _currentPos(t, now);

      if (now - t.spawnT >= t.lifespan) {
        t.resolved = true;
        misses++;
        streak = 0;
        sfxMiss();
        continue;
      }

      let hit = false;
      if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (t.feetOutsideAtSpawn[side] && _footInside(side, curX, curY, lm)) {
            t.resolved = true;
            const rtMs = now - t.spawnT;
            reactionMs.push(rtMs);
            greenBusts++;
            if (totalGreenSpawned <= 30) hitsFirstHalf++; else hitsSecondHalf++;
            if (side === 'L') leftFootHits++; else rightFootHits++;
            const speedBonus = Math.max(0, Math.round(GAME.PTS_SPEED_MAX * (1 - rtMs / t.lifespan)));
            hudScore += GAME.PTS_GREEN + speedBonus;
            basePoints += BASE_POINTS_PER_GREEN;
            streak++;
            if (streak > bestStreak) bestStreak = streak;
            popEffects.push({ x: curX * w, y: curY * h, startTime: now, color: '#22C55E', label: '+' + (GAME.PTS_GREEN + speedBonus) });
            sfxGreen(speedBonus);
            if (streak % ORB_TRIGGER === 0) {
              _spawnOrb(lm, now, homeX, homeY);
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) greenDraws.push({ t, x: curX, y: curY });
    }
    activeGreens = activeGreens.filter(t => !t.resolved);

    // ---- Resolve titanium ORBS ----
    const orbDraws: Array<{ t: TitaniumOrb; x: number; y: number }> = [];
    for (const t of activeOrbs) {
      if (t.resolved) continue;
      const { x: curX, y: curY } = _currentPos(t, now);

      if (now - t.spawnT >= t.lifespan) {
        t.resolved = true; // missed orb — no penalty, no streak effect, no miss count
        continue;
      }

      let hit = false;
      if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (t.feetOutsideAtSpawn[side] && _footInside(side, curX, curY, lm)) {
            t.resolved = true;
            orbsCollected++;
            bonusPoints += ORB_POINTS;
            popEffects.push({ x: curX * w, y: curY * h, startTime: now, color: '#D8DEE4', label: '+' + ORB_POINTS });
            sfxGreen(0);
            hit = true;
            break;
          }
        }
      }
      if (!hit) orbDraws.push({ t, x: curX, y: curY });
    }
    activeOrbs = activeOrbs.filter(t => !t.resolved);

    // ---- Render ----
    // Order: floor tint → skeleton → red traps → titanium orbs → green targets → pop effects → banner → pose-lost text
    ctx.clearRect(0, 0, w, h);
    drawKalariFloorTint(ctx, w, h);
    if (lm) drawSkeleton(lm, ctx, w, h);

    for (const { t, x, y } of redDraws) {
      drawRedTrap(ctx, x * w, y * h, radiusNorm * w, t.spawnT, now);
    }
    for (const { t, x, y } of orbDraws) {
      drawTitaniumOrb(ctx, x * w, y * h, radiusNorm * w, t.spawnT, now, t.lifespan);
    }
    for (const { t, x, y } of greenDraws) {
      drawGreenTarget(ctx, x * w, y * h, radiusNorm * w, t.spawnT, now, t.lifespan);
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
  // Position — pure function of elapsed time. Called ONCE per
  // target per frame; the caller reuses the same value for both
  // the hit-test and the draw call. Never accumulate with += dt.
  // ============================================================
  function clampNorm(v: number): number {
    return Math.min(1 - radiusNorm, Math.max(radiusNorm, v));
  }

  function _currentPos(
    t: { spawnTX: number; spawnTY: number; driftDX: number; driftDY: number; spawnT: number; lifespan: number },
    now: number,
  ): { x: number; y: number } {
    const p = Math.min(1, (now - t.spawnT) / t.lifespan);
    const d = DRIFT_DISTANCE_K * base.stepReachX * p;
    return {
      x: clampNorm(t.spawnTX + t.driftDX * d),
      y: clampNorm(t.spawnTY + t.driftDY * d),
    };
  }

  // Random 45° diagonal, flipped if it would carry the target away from the
  // user's centre. Outward drift at the edge of reach is what produces a lunge.
  function _pickDrift(spawnTX: number, spawnTY: number, homeX: number, homeY: number): { dx: number; dy: number } {
    const dir = DRIFT_DIRS[Math.floor(Math.random() * DRIFT_DIRS.length)];
    const distNow   = dist({ x: spawnTX, y: spawnTY }, { x: homeX, y: homeY });
    const testPoint = { x: spawnTX + dir.dx * 0.01, y: spawnTY + dir.dy * 0.01 };
    const distAfter = dist(testPoint, { x: homeX, y: homeY });
    if (distAfter > distNow) {
      return { dx: -dir.dx, dy: -dir.dy };
    }
    return dir;
  }

  // ============================================================
  // Spawn helpers
  // ============================================================
  function _totalActiveCount(): number {
    return activeGreens.filter(t => !t.resolved).length
         + activeReds.filter(t => !t.resolved).length
         + activeOrbs.filter(t => !t.resolved).length;
  }

  // Greens, reds and orbs share one occupancy map — no two live targets share a slot.
  function _slotOccupied(slotIndex: number): boolean {
    return activeGreens.some(t => !t.resolved && t.slotIndex === slotIndex)
        || activeReds.some(t => !t.resolved && t.slotIndex === slotIndex)
        || activeOrbs.some(t => !t.resolved && t.slotIndex === slotIndex);
  }

  function _pickSlot(lm: NormalizedLandmark[] | null, homeX: number, homeY: number): { slot: typeof SLOT_DEFS[number]; slotIndex: number } | null {
    const useDiagonal = Math.random() < DIAGONAL_SLOT_PROB;
    const indexed  = SLOT_DEFS.map((s, i) => ({ s, i }));
    const preferred = indexed.filter(({ s }) => s.diagonal === useDiagonal);
    const fallback  = indexed.filter(({ s }) => s.diagonal !== useDiagonal);

    let candidates = preferred.filter(({ i }) => !_slotOccupied(i));
    if (candidates.length === 0) candidates = fallback.filter(({ i }) => !_slotOccupied(i));
    if (candidates.length === 0) return null;

    // Prefer slots where neither foot is already inside
    if (lm) {
      const free = candidates.filter(({ s }) => {
        const sx = homeX + s.mX * base.stepReachX;
        const sy = homeY + s.mY * base.stepReachY;
        return !_footInside('L', sx, sy, lm) && !_footInside('R', sx, sy, lm);
      });
      if (free.length > 0) candidates = free;
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    return { slot: picked.s, slotIndex: picked.i };
  }

  function _spawnGreen(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): void {
    if (totalGreenSpawned >= TOTAL_GREEN) return;
    if (_totalActiveCount() >= MAX_SIMULTANEOUS_TARGETS) return;

    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return;
    const { slot, slotIndex } = picked;

    const spawnTX = homeX + slot.mX * base.stepReachX;   // drift ORIGIN, not the live position
    const spawnTY = homeY + slot.mY * base.stepReachY;
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };
    const drift = _pickDrift(spawnTX, spawnTY, homeX, homeY);

    activeGreens.push({
      id: ++idCounter,
      slotIndex,
      slotMX: slot.mX,
      slotMY: slot.mY,
      spawnTX,
      spawnTY,
      driftDX: drift.dx,
      driftDY: drift.dy,
      spawnT: now,
      lifespan: TARGET_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    totalGreenSpawned++;
    sfxSpawn();
  }

  function _spawnRed(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): void {
    if (totalRedSpawned >= TOTAL_RED) return;
    if (_totalActiveCount() >= MAX_SIMULTANEOUS_TARGETS) return;

    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return;
    const { slot, slotIndex } = picked;

    const spawnTX = homeX + slot.mX * base.stepReachX;   // drift ORIGIN, not the live position
    const spawnTY = homeY + slot.mY * base.stepReachY;
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };
    const drift = _pickDrift(spawnTX, spawnTY, homeX, homeY);

    activeReds.push({
      id: ++idCounter,
      slotIndex,
      slotMX: slot.mX,
      slotMY: slot.mY,
      spawnTX,
      spawnTY,
      driftDX: drift.dx,
      driftDY: drift.dy,
      spawnT: now,
      lifespan: TARGET_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    totalRedSpawned++;
  }

  function _spawnOrb(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): void {
    if (_totalActiveCount() >= MAX_SIMULTANEOUS_TARGETS) return;

    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return;
    const { slot, slotIndex } = picked;

    const spawnTX = homeX + slot.mX * base.stepReachX;   // drift ORIGIN, not the live position
    const spawnTY = homeY + slot.mY * base.stepReachY;
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };
    const drift = _pickDrift(spawnTX, spawnTY, homeX, homeY);

    activeOrbs.push({
      id: ++idCounter,
      slotIndex,
      spawnTX,
      spawnTY,
      driftDX: drift.dx,
      driftDY: drift.dy,
      spawnT: now,
      lifespan: ORB_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    orbsSpawned++;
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
      tierIndex:     windowIdx - 1,
      tierName:      WINDOW_NAMES[windowIdx - 1],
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
      redsPresented: TOTAL_RED,
      baseCeiling:   TOTAL_GREEN * BASE_POINTS_PER_GREEN,
      bonusCeiling:  (TOTAL_GREEN / ORB_TRIGGER) * ORB_POINTS,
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
      windowIdx      = 1;

      activeGreens   = [];
      activeReds     = [];
      activeOrbs     = [];
      nextGreenSpawnAt  = 0;
      pendingRedSpawnAt = [];
      totalGreenSpawned = 0;
      totalRedSpawned   = 0;
      idCounter         = 0;

      streak        = 0;
      bestStreak    = 0;
      orbsCollected = 0;
      orbsSpawned   = 0;
      basePoints    = 0;
      bonusPoints   = 0;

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
