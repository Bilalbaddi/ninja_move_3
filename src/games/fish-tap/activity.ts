// activity.ts — NN6 Fish Tap game engine · Level 3 · The Sangam Rush
// Direct port of activity.js — DOM coupling replaced with callbacks.
//
// Canvas coordinate system: CSS transform scaleX(-1) mirrors the canvas.
// Fish positions stored in CANVAS coords. Landmarks use raw lm.x * w for canvas coords.
// Level 3 fish enter from any of the four edges and exit through a different edge;
// vx/vy are computed once at spawn (see _computeVelocity). A fish entering the
// canvas-right edge and exiting the canvas-left edge at the same y reproduces the
// pre-L3 behaviour exactly: vx < 0, vy = 0.
//
// Window schedule (spec §NN6 / Sangam Rush):
//   W1 (0-10s):  1 fish/s  · 1.0 pt/tap · max 10  · 4s crossing
//   W2 (10-20s): 2 fish/s  · 1.5 pt/tap · max 20  · 2s crossing
//   W3 (20-30s): 3 fish/s  · 2.0 pt/tap · max 30  · 1s crossing   Total max = 100 (clinical pipeline, unchanged)
//
// THE SCORING FIREWALL: the clinical pipeline (w1/w2/w3 Points & Taps, totalPoints,
// spawnedW1/2/3, hits, misses, missW1/2/3) is fed ONLY by small-fish taps, exactly as
// before. Large fish, black fish, and pearls are tracked in separate, purely additive
// counters (basePoints, bonusPoints, pearlsCollected, largeFish*, blackFishSpawned,
// headPops) that never touch the clinical counters. See build report for details.

import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  Fish, PopEffect, LargeFish, BlackFish, Pearl, FishColor, Edge,
} from './types';
import { drawSkeleton, drawFish, drawHandGlow, drawPearl, drawBlackFish, drawSangamTint, drawSangamWater } from './ui';
import { playFishPop, playWindowChime, playCompleteChime, playCountdownTick, playSangamSwell, speak, cancelAllSpeech } from './audio';

const GAME_DURATION     = 30000;
const W1_END            = 10000;
const W2_END            = 20000;

const WINDOW_SCHEDULE: Record<number, { spawnInterval: number; pointsPerTap: number; maxFish: number }> = {
  1: { spawnInterval: 1000,     pointsPerTap: 1.0, maxFish: 10 },
  2: { spawnInterval: 500,      pointsPerTap: 1.5, maxFish: 20 },
  3: { spawnInterval: 1000 / 3, pointsPerTap: 2.0, maxFish: 30 },
};

const FISH_RADIUS    = 36;
const CROSS_SECONDS: Record<number, number> = { 1: 4, 2: 2, 3: 1 };
const MAX_FRAME_DT   = 0.25;
const TAP_RADIUS     = 50;
const POSE_LOST_MS   = 3000;

// ── Mission layer constants (additive — see scoring firewall note above) ──────────
const BASE_POINTS_PER_SMALL_FISH = 1;
const BASE_POINTS_PER_LARGE_FISH = 2;
const PEARL_POINTS               = 5;
const PEARL_TRIGGER_COLOR        = 5;
const PEARL_TRIGGER_LARGE        = 3;
const PEARL_RADIUS               = 26;
const PEARL_LIFE_MS              = 2000;   // Level 3 only — L1/L2 use 3000
const LARGE_FISH_RADIUS          = FISH_RADIUS * 1.6;
const LARGE_CROSS_SECONDS        = 2;
const LARGE_SPAWN_INTERVAL       = 1000;
const LARGE_FISH_TOTAL           = 30;
const BLACK_FISH_RADIUS          = FISH_RADIUS * 2.2;
const BLACK_CROSS_SECONDS        = 4;
const BLACK_FISH_SPAWN_MS        = [15000, 18000, 21000] as const;
const HEAD_TAP_RADIUS            = 45;
const HEADPOP_PEARL_COUNT        = 10;
const HEADPOP_PEARL_POINTS       = 10;   // FLAGGED — see build report. Owner may reduce to 5 (one-character change).
const SANGAM_ALERT_MS            = 15000;
const SANGAM_ALERT_HOLD_MS       = 2500;
const SANGAM_TINT_RAMP_MS        = 1500;
const SANGAM_TINT_MAX_ALPHA      = 0.28;
const HEADPOP_BURST_MS           = 600;

const BASE_CEILING  = 120;
const BONUS_CEILING = 410;

const FISH_COLORS: FishColor[] = ['yellow', 'green', 'purple', 'pink', 'red', 'orange'];
const COLOR_POOL_PER_COLOR = 10;

const FISH_COLOR_HEX: Record<FishColor, { body: string; tail: string }> = {
  yellow: { body: '#FFD84D', tail: '#D9A800' },
  green:  { body: '#4DE38A', tail: '#22A85E' },
  purple: { body: '#B07CFF', tail: '#7B4FCC' },
  pink:   { body: '#FF7FBF', tail: '#CC5090' },
  red:    { body: '#FF5C5C', tail: '#CC3838' },
  orange: { body: '#FF9A3D', tail: '#D96A11' },
};
const LARGE_FISH_HEX = { body: '#9AA5B1', tail: '#6B7683' };

// ── Visual layer constants (draw-time only — no effect on mechanics) ─────────────
const SWIM_HZ       = 3.0;
const LARGE_SWIM_HZ = 1.8;
const BLACK_SWIM_HZ = 1.1;
const BOB_K         = 0.20;

const EDGES: Edge[] = ['top', 'right', 'bottom', 'left'];
const BLACK_EDGES: Array<'left' | 'right'> = ['left', 'right'];
const BLACK_FISH_VERTICAL_MIN = 0.25;
const BLACK_FISH_VERTICAL_MAX = 0.75;

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate:   (state: HUDState) => void;
  onPoseLost:    (lost: boolean) => void;
  onComplete:    (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
}

interface HeadPopBurstParticle {
  id: number;
  startTime: number;
  x0: number; y0: number;
  cxCtrl: number; cyCtrl: number;
  x1: number; y1: number;
}

function guardNaN(val: number, fallback: number): number {
  return (isNaN(val) || !isFinite(val)) ? fallback : val;
}

function _edgePoint(edge: Edge, w: number, h: number, radius: number): { x: number; y: number } {
  switch (edge) {
    case 'top':    return { x: Math.random() * w, y: -radius };
    case 'bottom': return { x: Math.random() * w, y: h + radius };
    case 'left':   return { x: -radius, y: Math.random() * h };
    case 'right':  return { x: w + radius, y: Math.random() * h };
  }
}

function _blackEdgePoint(edge: 'left' | 'right', w: number, h: number, radius: number): { x: number; y: number } {
  const y = (BLACK_FISH_VERTICAL_MIN + Math.random() * (BLACK_FISH_VERTICAL_MAX - BLACK_FISH_VERTICAL_MIN)) * h;
  return edge === 'left' ? { x: -radius, y } : { x: w + radius, y };
}

function _pickEntryExitEdges(): [Edge, Edge] {
  const entry = EDGES[Math.floor(Math.random() * EDGES.length)];
  let exit: Edge;
  do { exit = EDGES[Math.floor(Math.random() * EDGES.length)]; } while (exit === entry);
  return [entry, exit];
}

function _computeVelocity(x0: number, y0: number, x1: number, y1: number, crossSeconds: number): { vx: number; vy: number } {
  return { vx: (x1 - x0) / crossSeconds, vy: (y1 - y0) / crossSeconds };
}

function _isOffCanvas(cx: number, cy: number, radius: number, w: number, h: number): boolean {
  return (cx + radius < 0) || (cx - radius > w) || (cy + radius < 0) || (cy - radius > h);
}

function _buildColorPool(): FishColor[] {
  const pool: FishColor[] = [];
  for (const c of FISH_COLORS) {
    for (let i = 0; i < COLOR_POOL_PER_COLOR; i++) pool.push(c);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function _bezierPoint(x0: number, y0: number, cxCtrl: number, cyCtrl: number, x1: number, y1: number, t: number): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cxCtrl + t * t * x1,
    y: u * u * y0 + 2 * u * t * cyCtrl + t * t * y1,
  };
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running     = false;
  let startTime   = 0;
  let gameWindow  = 1;
  let w2Started   = false;
  let w3Started   = false;
  let forceSpawnNow = true;

  // ── Clinical pipeline state (frozen semantics — small fish only) ────────────────
  let w1Taps = 0, w2Taps = 0, w3Taps = 0;
  let w1Points = 0, w2Points = 0, w3Points = 0;
  let hits = 0, misses = 0;
  let missW1 = 0, missW2 = 0, missW3 = 0;

  let activeFish: Fish[]      = [];
  let popEffects: PopEffect[] = [];
  let nextFishId      = 0;
  let lastSpawnTime   = 0;
  let lastFishUpdate  = 0;
  let spawnedW1 = 0, spawnedW2 = 0, spawnedW3 = 0;

  let isPoseLost        = false;
  let lastPoseTime      = 0;
  let lastCountdownTick = -1;
  let lastWindowAlerted = 0;

  // ── Mission layer state (additive only) ──────────────────────────────────────────
  let colorPool: FishColor[] = [];
  const colorTapCount: Record<FishColor, number> = { yellow: 0, green: 0, purple: 0, pink: 0, red: 0, orange: 0 };
  let largeTapCount = 0;

  let activeLargeFish: LargeFish[] = [];
  let nextLargeId = 0;
  let lastLargeSpawnTime = 0;
  let forceSpawnLargeNow = true;
  let largeFishSpawnedCount = 0;
  let largeFishTapped = 0;
  let largeFishMissed = 0;

  let activeBlackFish: BlackFish[] = [];
  let nextBlackId = 0;
  let blackSpawnIndex = 0;
  let blackFishSpawned = 0;
  let headPops = 0;

  let activePearls: Pearl[] = [];
  let nextPearlId = 0;
  let pearlsSpawned = 0;
  let pearlsCollected = 0;

  let headPopBursts: HeadPopBurstParticle[] = [];
  let nextBurstId = 0;

  let basePoints  = 0;
  let bonusPoints = 0;

  let sangamAlerted      = false;
  let sangamBannerUntil  = 0;
  let sangamTintStartTime = 0;

  function _count(): number {
    return gameWindow === 1 ? spawnedW1 : gameWindow === 2 ? spawnedW2 : spawnedW3;
  }

  // ── Small fish ────────────────────────────────────────────────────────────────
  function _spawnOneFish(w: number, h: number): void {
    const [entryEdge, exitEdge] = _pickEntryExitEdges();
    const entry = _edgePoint(entryEdge, w, h, FISH_RADIUS);
    const exit  = _edgePoint(exitEdge,  w, h, FISH_RADIUS);
    const { vx, vy } = _computeVelocity(entry.x, entry.y, exit.x, exit.y, CROSS_SECONDS[gameWindow]);
    const color = colorPool.pop() ?? FISH_COLORS[Math.floor(Math.random() * FISH_COLORS.length)];

    activeFish.push({
      id: nextFishId++, cx: entry.x, cy: entry.y,
      radius: FISH_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      window: gameWindow, vx, vy, color,
    });

    if (gameWindow === 1) spawnedW1++;
    else if (gameWindow === 2) spawnedW2++;
    else spawnedW3++;
  }

  function _spawnFish(now: number, w: number, h: number): void {
    const sched = WINDOW_SCHEDULE[gameWindow];

    if (forceSpawnNow) {
      forceSpawnNow = false;
      if (_count() >= sched.maxFish) return;
      lastSpawnTime = now;
      _spawnOneFish(w, h);
    }

    while (_count() < sched.maxFish && (now - lastSpawnTime) >= sched.spawnInterval) {
      lastSpawnTime += sched.spawnInterval;
      _spawnOneFish(w, h);
    }
  }

  function _getHandPoints(landmarks: NormalizedLandmark[] | null, w: number, h: number): Array<{ x: number; y: number; active: boolean }> {
    if (!landmarks) return [];
    const pts: Array<{ x: number; y: number; active: boolean }> = [];
    for (const idx of [15, 16, 19, 20]) {
      const lm = landmarks[idx];
      if (lm && (lm.visibility ?? 0) >= 0.15) {
        pts.push({ x: lm.x * w, y: lm.y * h, active: false });
      }
    }
    return pts;
  }

  function _getNosePoint(landmarks: NormalizedLandmark[] | null, w: number, h: number): { x: number; y: number } | null {
    if (!landmarks) return null;
    const lm = landmarks[0];
    if (!lm || (lm.visibility ?? 0) < 0.30) return null;
    return { x: lm.x * w, y: lm.y * h };
  }

  function _maybeSpawnPearl(w: number, h: number, now: number): void {
    const [entryEdge, exitEdge] = _pickEntryExitEdges();
    const entry = _edgePoint(entryEdge, w, h, PEARL_RADIUS);
    const exit  = _edgePoint(exitEdge,  w, h, PEARL_RADIUS);
    const cxCtrl = Math.random() * w;
    const cyCtrl = Math.random() * h;

    activePearls.push({
      id: nextPearlId++,
      x0: entry.x, y0: entry.y,
      cxCtrl, cyCtrl,
      x1: exit.x, y1: exit.y,
      spawnTime: now,
      radius: PEARL_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      cx: entry.x, cy: entry.y,
    });
    pearlsSpawned++;
  }

  function _updateFish(now: number, w: number, h: number, handPoints: Array<{ x: number; y: number; active: boolean }>): void {
    let dt = (now - lastFishUpdate) / 1000;
    lastFishUpdate = now;
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;
    if (dt < 0) dt = 0;

    const toRemove: number[] = [];

    for (const fish of activeFish) {
      if (fish.tapped) {
        const age  = now - fish.fadeStart;
        fish.alpha = Math.max(0, 1 - age / 350);
        if (fish.alpha <= 0) toRemove.push(fish.id);
        continue;
      }

      fish.cx += fish.vx * dt;
      fish.cy += fish.vy * dt;

      if (_isOffCanvas(fish.cx, fish.cy, fish.radius, w, h)) {
        misses++;
        if (fish.window === 1) missW1++;
        else if (fish.window === 2) missW2++;
        else missW3++;
        toRemove.push(fish.id);
        continue;
      }

      for (const pt of handPoints) {
        const dx   = pt.x - fish.cx;
        const dy   = pt.y - fish.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < fish.radius + TAP_RADIUS) {
          fish.tapped    = true;
          fish.fadeStart = now;
          pt.active      = true;

          const pts = WINDOW_SCHEDULE[fish.window].pointsPerTap;
          _registerTap(fish.window, pts);
          basePoints += BASE_POINTS_PER_SMALL_FISH;

          colorTapCount[fish.color]++;
          if (colorTapCount[fish.color] % PEARL_TRIGGER_COLOR === 0) {
            _maybeSpawnPearl(w, h, now);
          }

          popEffects.push({ cx: fish.cx, cy: fish.cy, radius: fish.radius, startTime: now });
          playFishPop();
          break;
        }
      }
    }

    if (toRemove.length > 0) {
      const rm = new Set(toRemove);
      activeFish = activeFish.filter(f => !rm.has(f.id));
    }
  }

  // ── Large grey fish ──────────────────────────────────────────────────────────
  function _spawnOneLargeFish(w: number, h: number): void {
    const [entryEdge, exitEdge] = _pickEntryExitEdges();
    const entry = _edgePoint(entryEdge, w, h, LARGE_FISH_RADIUS);
    const exit  = _edgePoint(exitEdge,  w, h, LARGE_FISH_RADIUS);
    const { vx, vy } = _computeVelocity(entry.x, entry.y, exit.x, exit.y, LARGE_CROSS_SECONDS);

    activeLargeFish.push({
      id: nextLargeId++, cx: entry.x, cy: entry.y,
      radius: LARGE_FISH_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      vx, vy,
    });
    largeFishSpawnedCount++;
  }

  function _spawnLargeFish(now: number, w: number, h: number): void {
    if (largeFishSpawnedCount >= LARGE_FISH_TOTAL) return;

    if (forceSpawnLargeNow) {
      forceSpawnLargeNow = false;
      lastLargeSpawnTime = now;
      _spawnOneLargeFish(w, h);
      return;
    }

    while (largeFishSpawnedCount < LARGE_FISH_TOTAL && (now - lastLargeSpawnTime) >= LARGE_SPAWN_INTERVAL) {
      lastLargeSpawnTime += LARGE_SPAWN_INTERVAL;
      _spawnOneLargeFish(w, h);
    }
  }

  function _updateLargeFish(now: number, w: number, h: number, dt: number, handPoints: Array<{ x: number; y: number; active: boolean }>): void {
    const toRemove: number[] = [];

    for (const fish of activeLargeFish) {
      if (fish.tapped) {
        const age  = now - fish.fadeStart;
        fish.alpha = Math.max(0, 1 - age / 350);
        if (fish.alpha <= 0) toRemove.push(fish.id);
        continue;
      }

      fish.cx += fish.vx * dt;
      fish.cy += fish.vy * dt;

      if (_isOffCanvas(fish.cx, fish.cy, fish.radius, w, h)) {
        largeFishMissed++;
        toRemove.push(fish.id);
        continue;
      }

      for (const pt of handPoints) {
        const dx   = pt.x - fish.cx;
        const dy   = pt.y - fish.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < fish.radius + TAP_RADIUS) {
          fish.tapped    = true;
          fish.fadeStart = now;
          pt.active      = true;

          largeFishTapped++;
          basePoints += BASE_POINTS_PER_LARGE_FISH;
          largeTapCount++;
          if (largeTapCount % PEARL_TRIGGER_LARGE === 0) {
            _maybeSpawnPearl(w, h, now);
          }

          popEffects.push({ cx: fish.cx, cy: fish.cy, radius: fish.radius, startTime: now });
          playFishPop();
          break;
        }
      }
    }

    if (toRemove.length > 0) {
      const rm = new Set(toRemove);
      activeLargeFish = activeLargeFish.filter(f => !rm.has(f.id));
    }
  }

  // ── Black fish — head-pop only. Structurally isolated: never receives handPoints. ──
  function _spawnBlackFishIfDue(elapsed: number, w: number, h: number): void {
    while (blackSpawnIndex < BLACK_FISH_SPAWN_MS.length && elapsed >= BLACK_FISH_SPAWN_MS[blackSpawnIndex]) {
      const [entryEdge, exitEdge] = ((): ['left' | 'right', 'left' | 'right'] => {
        const entry = BLACK_EDGES[Math.floor(Math.random() * BLACK_EDGES.length)];
        const exit  = entry === 'left' ? 'right' : 'left';
        return [entry, exit];
      })();
      const entry = _blackEdgePoint(entryEdge, w, h, BLACK_FISH_RADIUS);
      const exit  = _blackEdgePoint(exitEdge,  w, h, BLACK_FISH_RADIUS);
      const { vx, vy } = _computeVelocity(entry.x, entry.y, exit.x, exit.y, BLACK_CROSS_SECONDS);

      activeBlackFish.push({
        id: nextBlackId++, cx: entry.x, cy: entry.y,
        radius: BLACK_FISH_RADIUS,
        popped: false, alpha: 1, fadeStart: 0,
        vx, vy,
      });
      blackFishSpawned++;
      blackSpawnIndex++;
    }
  }

  function _spawnHeadPopBurst(now: number, x: number, y: number, w: number, h: number): void {
    // Decorative only — burst pearls arc toward the Kosha chip (screen top-right).
    // Canvas is CSS-mirrored (scaleX(-1)), so the on-screen top-right corresponds
    // to canvas-coordinate top-left.
    const targetX = Math.max(20, w * 0.06);
    const targetY = Math.max(20, h * 0.06);
    for (let i = 0; i < HEADPOP_PEARL_COUNT; i++) {
      const angle = (i / HEADPOP_PEARL_COUNT) * Math.PI * 2;
      const cxCtrl = x + Math.cos(angle) * 60;
      const cyCtrl = y + Math.sin(angle) * 60;
      headPopBursts.push({
        id: nextBurstId++,
        startTime: now,
        x0: x, y0: y,
        cxCtrl, cyCtrl,
        x1: targetX, y1: targetY,
      });
    }
  }

  function _updateBlackFish(now: number, dt: number, w: number, h: number, nosePoint: { x: number; y: number } | null): void {
    const toRemove: number[] = [];

    for (const fish of activeBlackFish) {
      if (fish.popped) {
        const age  = now - fish.fadeStart;
        fish.alpha = Math.max(0, 1 - age / 350);
        if (fish.alpha <= 0) toRemove.push(fish.id);
        continue;
      }

      fish.cx += fish.vx * dt;
      fish.cy += fish.vy * dt;

      if (_isOffCanvas(fish.cx, fish.cy, fish.radius, w, h)) {
        // Untapped black fish: no miss, no counter, no penalty.
        toRemove.push(fish.id);
        continue;
      }

      if (nosePoint) {
        const dx   = nosePoint.x - fish.cx;
        const dy   = nosePoint.y - fish.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < fish.radius + HEAD_TAP_RADIUS) {
          fish.popped    = true;
          fish.fadeStart = now;

          headPops++;
          pearlsCollected += HEADPOP_PEARL_COUNT;
          bonusPoints += HEADPOP_PEARL_COUNT * HEADPOP_PEARL_POINTS;

          _spawnHeadPopBurst(now, fish.cx, fish.cy, w, h);
          popEffects.push({ cx: fish.cx, cy: fish.cy, radius: fish.radius, startTime: now });
          playFishPop();
        }
      }
    }

    if (toRemove.length > 0) {
      const rm = new Set(toRemove);
      activeBlackFish = activeBlackFish.filter(f => !rm.has(f.id));
    }
  }

  // ── Pearls ───────────────────────────────────────────────────────────────────
  function _updatePearls(now: number, handPoints: Array<{ x: number; y: number; active: boolean }>): void {
    const toRemove: number[] = [];

    for (const pearl of activePearls) {
      if (pearl.tapped) {
        const age   = now - pearl.fadeStart;
        pearl.alpha = Math.max(0, 1 - age / 350);
        if (pearl.alpha <= 0) toRemove.push(pearl.id);
        continue;
      }

      const age = now - pearl.spawnTime;
      const t   = age / PEARL_LIFE_MS;

      if (t >= 1) {
        // Untapped expired pearl: removed silently — no miss, no counter.
        toRemove.push(pearl.id);
        continue;
      }

      const pos = _bezierPoint(pearl.x0, pearl.y0, pearl.cxCtrl, pearl.cyCtrl, pearl.x1, pearl.y1, t);
      pearl.cx = pos.x;
      pearl.cy = pos.y;

      for (const pt of handPoints) {
        const dx   = pt.x - pearl.cx;
        const dy   = pt.y - pearl.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < pearl.radius + TAP_RADIUS) {
          pearl.tapped    = true;
          pearl.fadeStart = now;
          pt.active       = true;

          pearlsCollected++;
          bonusPoints += PEARL_POINTS;

          popEffects.push({ cx: pearl.cx, cy: pearl.cy, radius: pearl.radius, startTime: now });
          playFishPop();
          break;
        }
      }
    }

    if (toRemove.length > 0) {
      const rm = new Set(toRemove);
      activePearls = activePearls.filter(p => !rm.has(p.id));
    }
  }

  function _registerTap(win: number, pts: number): void {
    hits++;
    if (win === 1) { w1Taps++; w1Points = guardNaN(w1Points + pts, w1Points); }
    else if (win === 2) { w2Taps++; w2Points = guardNaN(w2Points + pts, w2Points); }
    else { w3Taps++; w3Points = guardNaN(w3Points + pts, w3Points); }
  }

  function _computeTotalPoints(): number {
    const raw = w1Points + w2Points + w3Points;
    return guardNaN(Math.max(0, Math.min(100, raw)), 0);
  }

  function _drawPopEffects(ctx: CanvasRenderingContext2D, now: number): void {
    const alive: PopEffect[] = [];
    for (const pop of popEffects) {
      const age      = now - pop.startTime;
      const duration = 450;
      if (age >= duration) continue;

      const progress = age / duration;
      const r        = pop.radius + progress * pop.radius * 1.8;
      const alpha    = (1 - progress) * 0.9;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#00E5CC';
      ctx.lineWidth   = 3;
      ctx.beginPath();
      ctx.arc(pop.cx, pop.cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      alive.push(pop);
    }
    popEffects = alive;
  }

  function _drawHeadPopBursts(ctx: CanvasRenderingContext2D, now: number): void {
    const alive: HeadPopBurstParticle[] = [];
    for (const p of headPopBursts) {
      const age = now - p.startTime;
      if (age >= HEADPOP_BURST_MS) continue;

      const t   = age / HEADPOP_BURST_MS;
      const pos = _bezierPoint(p.x0, p.y0, p.cxCtrl, p.cyCtrl, p.x1, p.y1, t);
      const alpha = 1 - t;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      const grd = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 6);
      grd.addColorStop(0, '#FFFFFF');
      grd.addColorStop(1, '#CFE9FF');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      alive.push(p);
    }
    headPopBursts = alive;
  }

  function _endGame(elapsed: number): void {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();

    const totalPoints = _computeTotalPoints();

    for (const fish of activeFish) {
      if (!fish.tapped) {
        misses++;
        if (fish.window === 1) missW1++;
        else if (fish.window === 2) missW2++;
        else missW3++;
      }
    }
    activeFish = [];

    for (const fish of activeLargeFish) {
      if (!fish.tapped) largeFishMissed++;
    }
    activeLargeFish = [];

    // Untapped black fish and unexpired pearls at game end: no miss, no counter.
    activeBlackFish = [];
    activePearls    = [];

    const rawData: RawGameData = {
      testId: 'NN6',
      level: 1,
      w1Taps, w2Taps, w3Taps,
      spawnedW1, spawnedW2, spawnedW3,
      w1Points:  guardNaN(Math.round(w1Points * 10) / 10, 0),
      w2Points:  guardNaN(Math.round(w2Points * 10) / 10, 0),
      w3Points:  guardNaN(Math.round(w3Points * 10) / 10, 0),
      sharkPenalties: 0,
      totalPoints: guardNaN(Math.round(totalPoints * 10) / 10, 0),
      hits, misses, missW1, missW2, missW3,
      elapsed: Math.round(elapsed),
      basePoints,
      bonusPoints,
      pearlsCollected,
      pearlsSpawned,
      largeFishSpawned: largeFishSpawnedCount,
      largeFishTapped,
      largeFishMissed,
      blackFishSpawned,
      headPops,
      baseCeiling:  BASE_CEILING,
      bonusCeiling: BONUS_CEILING,
    };

    speak('Well done! Your results are ready.');
    callbacks.onComplete(rawData);
  }

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;

    const now       = performance.now();
    const elapsed   = now - startTime;
    const remaining = Math.max(0, GAME_DURATION - elapsed);

    if (landmarks) {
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

    if (elapsed >= W1_END && !w2Started) {
      w2Started = true; gameWindow = 2; lastSpawnTime = now; forceSpawnNow = true;
      if (lastWindowAlerted !== 2) {
        lastWindowAlerted = 2; playWindowChime(); speak('Level 2 — fish are faster!');
      }
    }
    if (elapsed >= W2_END && !w3Started) {
      w3Started = true; gameWindow = 3; lastSpawnTime = now; forceSpawnNow = true;
      if (lastWindowAlerted !== 3) {
        lastWindowAlerted = 3; playWindowChime(); speak('Final level — give it everything!');
      }
    }

    if (elapsed >= SANGAM_ALERT_MS && !sangamAlerted) {
      sangamAlerted       = true;
      sangamBannerUntil   = now + SANGAM_ALERT_HOLD_MS;
      sangamTintStartTime = now;
      playSangamSwell();
      speak('The Sangam! Pop the black fish with your head — not your hands!', 'high');
    }

    if (elapsed >= GAME_DURATION) { _endGame(elapsed); return; }

    const secsLeft = Math.ceil(remaining / 1000);
    if (secsLeft <= 5 && secsLeft !== lastCountdownTick && secsLeft > 0) {
      lastCountdownTick = secsLeft;
      playCountdownTick();
    }

    if (!isPoseLost) _spawnFish(now, w, h);
    _spawnLargeFish(now, w, h);
    _spawnBlackFishIfDue(elapsed, w, h);

    const handPoints = _getHandPoints(landmarks, w, h);
    const nosePoint  = _getNosePoint(landmarks, w, h);

    let dt = (now - lastFishUpdate) / 1000;
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;
    if (dt < 0) dt = 0;

    _updateFish(now, w, h, handPoints);
    _updateLargeFish(now, w, h, dt, handPoints);
    _updateBlackFish(now, dt, w, h, nosePoint);
    _updatePearls(now, handPoints);

    let sangamTintAlpha = 0;
    if (sangamTintStartTime > 0) {
      const age = now - sangamTintStartTime;
      sangamTintAlpha = Math.min(SANGAM_TINT_MAX_ALPHA, (age / SANGAM_TINT_RAMP_MS) * SANGAM_TINT_MAX_ALPHA);
    }

    ctx.clearRect(0, 0, w, h);
    drawSangamWater(ctx, w, h, now, sangamAlerted);
    drawSangamTint(ctx, w, h, sangamTintAlpha);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);
    for (const fish of activeLargeFish) {
      if (fish.alpha > 0) {
        const heading = Math.atan2(fish.vy, fish.vx);
        const phase   = (now / 1000) * LARGE_SWIM_HZ * Math.PI * 2 + fish.id * 0.7;
        const sway    = Math.sin(phase * 0.5) * fish.radius * BOB_K;
        const drawX   = fish.cx + Math.cos(heading + Math.PI / 2) * sway;
        const drawY   = fish.cy + Math.sin(heading + Math.PI / 2) * sway;
        drawFish(ctx, drawX, drawY, fish.radius, fish.alpha, LARGE_FISH_HEX.body, LARGE_FISH_HEX.tail, heading, phase);
      }
    }
    for (const fish of activeBlackFish) {
      if (fish.alpha > 0) {
        const heading = Math.atan2(fish.vy, fish.vx);
        const phase   = (now / 1000) * BLACK_SWIM_HZ * Math.PI * 2 + fish.id * 0.7;
        drawBlackFish(ctx, fish.cx, fish.cy, fish.radius, fish.alpha, heading, phase);
      }
    }
    for (const fish of activeFish) {
      if (fish.alpha > 0) {
        const hex     = FISH_COLOR_HEX[fish.color];
        const heading = Math.atan2(fish.vy, fish.vx);
        const phase   = (now / 1000) * SWIM_HZ * Math.PI * 2 + fish.id * 0.7;
        const sway    = Math.sin(phase * 0.5) * fish.radius * BOB_K;
        const drawX   = fish.cx + Math.cos(heading + Math.PI / 2) * sway;
        const drawY   = fish.cy + Math.sin(heading + Math.PI / 2) * sway;
        drawFish(ctx, drawX, drawY, fish.radius, fish.alpha, hex.body, hex.tail, heading, phase);
      }
    }
    for (const pearl of activePearls) {
      if (pearl.alpha > 0) drawPearl(ctx, pearl.cx, pearl.cy, pearl.radius, pearl.alpha);
    }
    _drawPopEffects(ctx, now);
    _drawHeadPopBursts(ctx, now);
    for (const pt of handPoints) drawHandGlow(ctx, pt.x, pt.y, pt.active);

    callbacks.onHUDUpdate({
      totalPoints: _computeTotalPoints(),
      remaining:   remaining / 1000,
      gameWindow,
      hits,
      pearls: pearlsCollected,
      sangamActive: now < sangamBannerUntil,
    });
  }

  return {
    startGame(calData: CalibrationData): void {
      void calData;
      running     = true;
      startTime   = performance.now();
      gameWindow  = 1;
      w2Started   = false; w3Started = false; forceSpawnNow = true;
      w1Taps = w2Taps = w3Taps = 0;
      w1Points = w2Points = w3Points = 0;
      hits = misses = 0; missW1 = missW2 = missW3 = 0;
      activeFish = []; popEffects = [];
      nextFishId = 0;
      lastSpawnTime   = performance.now();
      lastFishUpdate  = performance.now();
      spawnedW1 = spawnedW2 = spawnedW3 = 0;
      isPoseLost = false; lastPoseTime = performance.now();
      lastCountdownTick = -1; lastWindowAlerted = 0;

      colorPool = _buildColorPool();
      colorTapCount.yellow = colorTapCount.green = colorTapCount.purple = 0;
      colorTapCount.pink = colorTapCount.red = colorTapCount.orange = 0;
      largeTapCount = 0;

      activeLargeFish = []; nextLargeId = 0;
      lastLargeSpawnTime = performance.now(); forceSpawnLargeNow = true;
      largeFishSpawnedCount = 0; largeFishTapped = 0; largeFishMissed = 0;

      activeBlackFish = []; nextBlackId = 0; blackSpawnIndex = 0; blackFishSpawned = 0; headPops = 0;

      activePearls = []; nextPearlId = 0; pearlsSpawned = 0; pearlsCollected = 0;

      headPopBursts = []; nextBurstId = 0;

      basePoints = 0; bonusPoints = 0;

      sangamAlerted = false; sangamBannerUntil = 0; sangamTintStartTime = 0;

      speak('Go! Tap the fish with your hands!', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      running = false;
      callbacks.stopDetectionLoop();
    },
  };
}
