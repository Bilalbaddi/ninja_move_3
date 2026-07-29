// activity.ts — NN7 Chuvadukal Footwork game engine · Level 2 (Neeta Chuvadu)
//
// Policy: CSS scaleX(-1) on canvas; draw landmark raw coords (lm.x * w, lm.y * h). No JS flip.
// Both feet live throughout — no leg switch overlay.
// Time-driven window ramp: up to MAX_SIMULTANEOUS_TARGETS greens/reds/orbs coexist,
// each with a flat TARGET_LIFE_MS lifespan. No ISI, no gap-sequenced single target.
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
  BALL_RADIUS_K:  0.60,
  STEP_REACH_X_K: 1.8,
  STEP_REACH_Y_K: 0.5,
  PERSP_K:        0.5,
  STEP_HIT_K:     1.35,
  PTS_GREEN:      5,
  PTS_SPEED_MAX:  3,
} as const;

const DURATION_S    = 30;
const POSE_LOST_MS  = 3000;
const COUNTDOWN_MS  = 3000;

// Window ramp — §2.2 of the spec. Windows are 10s each, spawn intervals rise 1/s → 2/s → 3/s.
const W1_END           = 10000;
const W2_END           = 20000;
const WINDOW_DUR_MS    = 10000;
const WINDOW_SCHEDULE: Record<number, { spawnInterval: number; maxGreen: number; redCount: number }> = {
  1: { spawnInterval: 1000,     maxGreen: 10, redCount: 2 },
  2: { spawnInterval: 500,      maxGreen: 20, redCount: 4 },
  3: { spawnInterval: 1000 / 3, maxGreen: 30, redCount: 6 },
};
const WINDOW_NAMES  = ['Warm-up', 'Build', 'Surge'] as const;
const WINDOW_COLORS = ['#3b82f6', '#f59e0b', '#ef4444'] as const;

const TARGET_LIFE_MS = 3000;   // flat across all windows, greens AND reds
const ORB_LIFE_MS    = 3000;
const TOTAL_GREEN    = 60;
const TOTAL_RED      = 12;
const RED_MIN_GAP_MS = 700;    // minimum spacing between two reds' scheduled spawn times, within a window

const CARDINAL_SLOT_PROB = 0.80;
// SAFETY-RELEVANT — the hard ceiling for how far a cardinal-slot target reaches beyond the
// calibrated step envelope. Do not raise past 1.25 without an explicit instruction; see spec §5.
const NEETA_REACH_K      = 1.25;

const BASE_POINTS_PER_GREEN = 2;
const ORB_POINTS            = 5;
const ORB_TRIGGER           = 5;   // every 5th consecutive clean green pop spawns an orb
const BASE_CEILING          = 120; // 60 greens × 2
const BONUS_CEILING         = 60;  // 12 orbs × 5

// SAFETY-RELEVANT — the dial to turn down if playtesting shows nine floor targets is too dense.
const MAX_SIMULTANEOUS_TARGETS = 9;

// Slot multipliers relative to (homeX + rx * mX, homeY + ry * mY).
// `cardinal` marks RIGHT/LEFT/FRONT/BACK — the straight-line slots Neeta Chuvadu weights and
// extends reach on. Diagonals (FRONT_RIGHT/FRONT_LEFT/BACK_RIGHT/BACK_LEFT) keep base reach.
const SLOT_DEFS: Array<{ mX: number; mY: number; cardinal: boolean }> = [
  { mX: +1.0,  mY:  0,     cardinal: true  },  // RIGHT
  { mX: -1.0,  mY:  0,     cardinal: true  },  // LEFT
  { mX:  0,    mY: +1.1,   cardinal: true  },  // FRONT
  { mX:  0,    mY: -0.7,   cardinal: true  },  // BACK
  { mX: +0.7,  mY: +1.0,   cardinal: false },  // FRONT_RIGHT
  { mX: -0.7,  mY: +1.0,   cardinal: false },  // FRONT_LEFT
  { mX: +0.6,  mY: -0.7,   cardinal: false },  // BACK_RIGHT
  { mX: -0.6,  mY: -0.7,   cardinal: false },  // BACK_LEFT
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

  // Window tracking — 0 = not yet entered any window; 1|2|3 during play
  let currentWindowIdx = 0;

  // Active targets — arrays, up to MAX_SIMULTANEOUS_TARGETS live across all three
  let activeGreens: GreenTarget[]  = [];
  let activeReds:   RedTarget[]    = [];
  let activeOrbs:   TitaniumOrb[]  = [];

  // Spawn bookkeeping
  let totalPresented   = 0;   // greens spawned so far (also each green's own id, minus 1)
  let nextGreenId       = 1;
  let nextRedId         = 1;
  let nextOrbId         = 1;
  let redSchedule: number[] = [];   // absolute elapsed-ms spawn times, generated per window at window entry
  let redSpawnedIdx     = 0;
  let orbsPending        = 0;   // orbs queued by a streak trigger, spawned as soon as a slot is free

  // Streak / mission-layer scoring
  let streak            = 0;
  let bestStreak         = 0;
  let orbsCollected      = 0;
  let orbsSpawnedTotal   = 0;
  let basePoints          = 0;
  let bonusPoints         = 0;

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

  // Window banner (repurposed tier banner — 'BUILD!' / 'SURGE!' at 10s / 20s)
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
      _updateHUD(DURATION_S);
    }
  }

  // ============================================================
  // Playing phase
  // ============================================================
  function _handlePlaying(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    if (finished) return;

    // Timer
    const remain = Math.max(0, DURATION_S - (now - tStart) / 1000);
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
    const elapsedMs = now - tStart;

    // ---- Window transition (10s / 20s) ----
    const windowIdx = _windowIndexForElapsed(elapsedMs);
    if (windowIdx !== currentWindowIdx) {
      _enterWindow(windowIdx, now);
    }

    // ---- Spawn: greens (time-driven ramp, catches up if a slot was unavailable) ----
    const dueGreens = _greensDueByTime(elapsedMs);
    while (totalPresented < dueGreens && _liveCount() < MAX_SIMULTANEOUS_TARGETS) {
      if (!_spawnGreen(lm, now, homeX, homeY)) break;
    }

    // ---- Spawn: reds (exact quota per window, random timing, catches up if blocked) ----
    while (
      redSpawnedIdx < redSchedule.length &&
      elapsedMs >= redSchedule[redSpawnedIdx] &&
      _liveCount() < MAX_SIMULTANEOUS_TARGETS
    ) {
      if (!_spawnRed(lm, now, homeX, homeY)) break;
      redSpawnedIdx++;
    }

    // ---- Spawn: titanium orbs (queued by streak trigger) ----
    while (orbsPending > 0 && _liveCount() < MAX_SIMULTANEOUS_TARGETS) {
      if (!_spawnOrb(lm, now, homeX, homeY)) break;
      orbsPending--;
    }

    // ---- Resolve active GREENS ----
    for (const t of activeGreens) {
      if (t.resolved) continue;
      const tx = t.spawnTX;    // use frozen spawn position — target stays where it appeared
      const ty = t.spawnTY;

      if (now - t.spawnT >= t.lifespan) {
        // Missed chance — breaks the streak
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
            if (t.id <= TOTAL_GREEN / 2) hitsFirstHalf++; else hitsSecondHalf++;
            if (side === 'L') leftFootHits++; else rightFootHits++;
            const speedBonus = Math.max(0, Math.round(GAME.PTS_SPEED_MAX * (1 - rtMs / t.lifespan)));
            hudScore    += GAME.PTS_GREEN + speedBonus;
            basePoints  += BASE_POINTS_PER_GREEN;
            streak++;
            bestStreak = Math.max(bestStreak, streak);
            if (streak % ORB_TRIGGER === 0) orbsPending++;
            popEffects.push({ x: tx * w, y: ty * h, startTime: now, color: '#22C55E', label: '+' + (GAME.PTS_GREEN + speedBonus) });
            sfxGreen(speedBonus);
            break;
          }
        }
      }
    }
    activeGreens = activeGreens.filter(t => !t.resolved);

    // ---- Resolve active REDS ----
    for (const rt of activeReds) {
      if (rt.resolved) continue;
      const rtx = rt.spawnTX;    // frozen
      const rty = rt.spawnTY;

      if (now - rt.spawnT >= rt.lifespan) {
        rt.resolved = true; // expires silently — no counter, no sound, no streak effect
      } else if (lm && !isPoseLost) {
        for (const side of ['L', 'R'] as const) {
          if (rt.feetOutsideAtSpawn[side] && _footInside(side, rtx, rty, lm)) {
            rt.resolved = true;
            redBusts++;
            streak = 0;   // no score deduction — breaking the streak is the real cost
            popEffects.push({ x: rtx * w, y: rty * h, startTime: now, color: '#ef4444', label: 'TRAP!' });
            sfxRed();
            break;
          }
        }
      }
    }
    activeReds = activeReds.filter(rt => !rt.resolved);

    // ---- Resolve active TITANIUM ORBS ----
    for (const o of activeOrbs) {
      if (o.resolved) continue;
      const ox = o.spawnTX;    // frozen
      const oy = o.spawnTY;

      if (now - o.spawnT >= o.lifespan) {
        o.resolved = true; // missed orb — never breaks the streak, never counts as a miss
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
    // Draw order: floor tint → skeleton → red traps → titanium orbs → green targets →
    // pop effects → banner → pose-lost text. Greens draw last so a green is never buried under a red.
    ctx.clearRect(0, 0, w, h);
    drawKalariFloorTint(ctx, w, h);
    if (lm) drawSkeleton(lm, ctx, w, h);

    for (const rt of activeReds) {
      drawRedTrap(ctx, rt.spawnTX * w, rt.spawnTY * h, radiusNorm * w, rt.spawnT, now);
    }
    for (const o of activeOrbs) {
      drawTitaniumOrb(ctx, o.spawnTX * w, o.spawnTY * h, radiusNorm * w, o.spawnT, now, o.lifespan);
    }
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
  // Window schedule helpers
  // ============================================================
  function _windowIndexForElapsed(tMs: number): 1 | 2 | 3 {
    if (tMs < W1_END) return 1;
    if (tMs < W2_END) return 2;
    return 3;
  }

  // Cumulative greens that should have spawned by tMs, given the per-window spawn intervals.
  function _greensDueByTime(tMs: number): number {
    if (tMs < 0) return 0;
    if (tMs <= W1_END) {
      return Math.min(WINDOW_SCHEDULE[1].maxGreen, Math.floor(tMs / WINDOW_SCHEDULE[1].spawnInterval));
    }
    if (tMs <= W2_END) {
      const w1Count = WINDOW_SCHEDULE[1].maxGreen;
      const tInW2   = tMs - W1_END;
      return w1Count + Math.min(WINDOW_SCHEDULE[2].maxGreen, Math.floor(tInW2 / WINDOW_SCHEDULE[2].spawnInterval));
    }
    const w1Count = WINDOW_SCHEDULE[1].maxGreen;
    const w2Count = WINDOW_SCHEDULE[2].maxGreen;
    const tInW3   = Math.min(tMs, DURATION_S * 1000) - W2_END;
    return Math.min(TOTAL_GREEN, w1Count + w2Count + Math.floor(tInW3 / WINDOW_SCHEDULE[3].spawnInterval));
  }

  // Random spawn times within a window, spaced at least RED_MIN_GAP_MS apart (window-relative → absolute ms).
  function _generateRedTimes(windowStartMs: number, windowDurMs: number, count: number): number[] {
    if (count <= 0) return [];
    for (let attempt = 0; attempt < 50; attempt++) {
      const times: number[] = [];
      for (let i = 0; i < count; i++) times.push(Math.random() * windowDurMs);
      times.sort((a, b) => a - b);
      let ok = true;
      for (let i = 1; i < times.length; i++) {
        if (times[i] - times[i - 1] < RED_MIN_GAP_MS) { ok = false; break; }
      }
      if (ok) return times.map(t => windowStartMs + t);
    }
    // Fallback: even spacing if random sampling couldn't satisfy the minimum gap
    const gap = windowDurMs / count;
    return Array.from({ length: count }, (_, i) => windowStartMs + i * gap);
  }

  function _enterWindow(windowIdx: 1 | 2 | 3, now: number): void {
    const windowStartMs = windowIdx === 1 ? 0 : windowIdx === 2 ? W1_END : W2_END;
    const schedule = WINDOW_SCHEDULE[windowIdx];
    const times = _generateRedTimes(windowStartMs, WINDOW_DUR_MS, schedule.redCount);
    redSchedule = redSchedule.concat(times);

    if (windowIdx > 1) {
      const label = windowIdx === 2 ? 'BUILD!' : 'SURGE!';
      tierBanner  = { text: label, showUntil: now + 1500, color: WINDOW_COLORS[windowIdx - 1] };
      sfxGo();
      speak(label, 'high');
    }

    currentWindowIdx = windowIdx;
  }

  // ============================================================
  // Spawn helpers
  // ============================================================
  function _isSlotFree(slotIndex: number): boolean {
    return !activeGreens.some(g => !g.resolved && g.slotIndex === slotIndex)
        && !activeReds.some(r => !r.resolved && r.slotIndex === slotIndex)
        && !activeOrbs.some(o => !o.resolved && o.slotIndex === slotIndex);
  }

  function _liveCount(): number {
    return activeGreens.filter(g => !g.resolved).length
         + activeReds.filter(r => !r.resolved).length
         + activeOrbs.filter(o => !o.resolved).length;
  }

  function _reachK(cardinal: boolean): number {
    return cardinal ? NEETA_REACH_K : 1;
  }

  // Absolute spawn position for a slot — clamped to the visible canvas AFTER the reach multiplier.
  function _slotPosition(homeX: number, homeY: number, slot: typeof SLOT_DEFS[number]): { x: number; y: number } {
    const k    = _reachK(slot.cardinal);
    const rawX = homeX + slot.mX * k * base.stepReachX;
    const rawY = homeY + slot.mY * k * base.stepReachY;
    return {
      x: Math.min(1 - radiusNorm, Math.max(radiusNorm, rawX)),
      y: Math.min(1 - radiusNorm, Math.max(radiusNorm, rawY)),
    };
  }

  function _pickSlot(lm: NormalizedLandmark[] | null, homeX: number, homeY: number): { index: number; def: typeof SLOT_DEFS[number] } | null {
    const useCardinal = Math.random() < CARDINAL_SLOT_PROB;
    const preferredGroup = SLOT_DEFS.map((_, i) => i).filter(i => SLOT_DEFS[i].cardinal === useCardinal);
    const otherGroup     = SLOT_DEFS.map((_, i) => i).filter(i => SLOT_DEFS[i].cardinal !== useCardinal);

    // Never stack two live targets on the same slot — greens, reds, orbs share one occupancy map
    let candidates = preferredGroup.filter(_isSlotFree);
    if (candidates.length === 0) candidates = otherGroup.filter(_isSlotFree);
    if (candidates.length === 0) return null;

    // Prefer slots where neither foot is already inside
    if (lm) {
      const free = candidates.filter(i => {
        const pos = _slotPosition(homeX, homeY, SLOT_DEFS[i]);
        return !_footInside('L', pos.x, pos.y, lm) && !_footInside('R', pos.x, pos.y, lm);
      });
      if (free.length > 0) candidates = free;
    }

    const idx = candidates[Math.floor(Math.random() * candidates.length)];
    return { index: idx, def: SLOT_DEFS[idx] };
  }

  function _spawnGreen(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): boolean {
    if (_liveCount() >= MAX_SIMULTANEOUS_TARGETS) return false;
    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return false;

    const { x: spawnTX, y: spawnTY } = _slotPosition(homeX, homeY, picked.def);
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };

    activeGreens.push({
      id: nextGreenId++,
      slotIndex: picked.index,
      slotMX: picked.def.mX,
      slotMY: picked.def.mY,
      spawnTX, spawnTY,
      spawnT: now,
      lifespan: TARGET_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    totalPresented++;
    sfxSpawn();
    return true;
  }

  function _spawnRed(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): boolean {
    if (_liveCount() >= MAX_SIMULTANEOUS_TARGETS) return false;
    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return false;

    const { x: spawnTX, y: spawnTY } = _slotPosition(homeX, homeY, picked.def);
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };

    activeReds.push({
      id: nextRedId++,
      slotIndex: picked.index,
      slotMX: picked.def.mX,
      slotMY: picked.def.mY,
      spawnTX, spawnTY,
      spawnT: now,
      lifespan: TARGET_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    return true;
  }

  function _spawnOrb(lm: NormalizedLandmark[] | null, now: number, homeX: number, homeY: number): boolean {
    if (_liveCount() >= MAX_SIMULTANEOUS_TARGETS) return false;
    const picked = _pickSlot(lm, homeX, homeY);
    if (!picked) return false;

    const { x: spawnTX, y: spawnTY } = _slotPosition(homeX, homeY, picked.def);
    const feetOutsideAtSpawn = {
      L: !_footInside('L', spawnTX, spawnTY, lm),
      R: !_footInside('R', spawnTX, spawnTY, lm),
    };

    activeOrbs.push({
      id: nextOrbId++,
      slotIndex: picked.index,
      spawnTX, spawnTY,
      spawnT: now,
      lifespan: ORB_LIFE_MS,
      feetOutsideAtSpawn,
      resolved: false,
    });

    orbsSpawnedTotal++;
    sfxSpawn();
    return true;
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
    const wIdx = currentWindowIdx > 0 ? currentWindowIdx - 1 : 0;
    callbacks.onHUDUpdate({
      hudScore,
      tierIndex:     wIdx,
      tierName:      WINDOW_NAMES[wIdx],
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
      orbsSpawned:      orbsSpawnedTotal,
      bestStreak,
      redsPresented:    TOTAL_RED,
      baseCeiling:      BASE_CEILING,
      bonusCeiling:     BONUS_CEILING,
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

      running          = true;
      finished         = false;
      phase            = 'countdown';

      currentWindowIdx = 0;
      activeGreens     = [];
      activeReds       = [];
      activeOrbs       = [];
      totalPresented   = 0;
      nextGreenId      = 1;
      nextRedId        = 1;
      nextOrbId        = 1;
      redSchedule      = [];
      redSpawnedIdx    = 0;
      orbsPending      = 0;

      streak           = 0;
      bestStreak       = 0;
      orbsCollected    = 0;
      orbsSpawnedTotal = 0;
      basePoints       = 0;
      bonusPoints      = 0;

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
