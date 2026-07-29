// activity.ts — NN6 Fish Tap game engine · Level 2 "The Mangrove Roots"
// Direct port of activity.js — DOM coupling replaced with callbacks.
//
// Canvas coordinate system: CSS transform scaleX(-1) mirrors the canvas.
// Fish positions stored in CANVAS coords. Landmarks use raw lm.x * w for canvas coords.
// dir === -1 fish: spawn at canvas-right, travel toward canvas-left (appears left→right on screen).
// dir ===  1 fish: spawn at canvas-left,  travel toward canvas-right (appears right→left on screen).
//
// Window schedule (spec §NN6, Level 2):
//   W1 (0-10s):  1 fish/s  · 1.0 pt/tap · max 10
//   W2 (10-20s): 2 fish/s  · 1.5 pt/tap · max 20
//   W3 (20-30s): 3 fish/s  · 2.0 pt/tap · max 30   Total max = 100 (clinical pipeline, unchanged)
//
// Mission layer (base/bonus) is purely additive — see §4 of the build prompt.

import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  Fish, LargeFish, Pearl, MangroveRoot, PopEffect, FishColor,
} from './types';
import { drawSkeleton, drawFish, drawPearl, drawMangroveRoot, drawHandGlow, drawDeepWater } from './ui';
import { playFishPop, playWindowChime, playCompleteChime, playCountdownTick, speak, cancelAllSpeech } from './audio';

const GAME_DURATION     = 30000;
const W1_END            = 10000;
const W2_END            = 20000;
const SPAWN_TAIL_BUFFER = 2500;

void SPAWN_TAIL_BUFFER; // used in original for comment reference only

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

const FISH_COLOR_HEX: Record<FishColor, { body: string; tail: string }> = {
  yellow: { body: '#FFD84D', tail: '#D9A800' },
  green:  { body: '#4DE38A', tail: '#22A85E' },
  orange: { body: '#FF9A3D', tail: '#D96A11' },
};
const LARGE_FISH_HEX = { body: '#9AA5B1', tail: '#6B7683' };

const BASE_POINTS_PER_SMALL_FISH = 1;
const BASE_POINTS_PER_LARGE_FISH = 2;
const PEARL_POINTS               = 5;
const PEARL_TRIGGER_COLOR        = 5;
const PEARL_TRIGGER_LARGE        = 3;
const PEARL_RADIUS               = 26;
const PEARL_LIFE_MS              = 3000;
const LARGE_FISH_RADIUS          = FISH_RADIUS * 1.6;
const LARGE_CROSS_SECONDS        = 2;
const LARGE_SPAWN_INTERVAL       = 1000;
const LARGE_FISH_TOTAL           = 30;

const ROOT_COUNT: Record<number, number> = { 1: 2, 2: 4, 3: 6 };

const SWIM_HZ       = 2.6; // slightly faster than L1 — deeper water, quicker fish
const LARGE_SWIM_HZ = 1.6; // big fish beat slower
const BOB_K         = 0.22; // × radius — draw-only vertical oscillation, hit test still uses fish.cy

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

function guardNaN(val: number, fallback: number): number {
  return (isNaN(val) || !isFinite(val)) ? fallback : val;
}

function _buildColorPool(): FishColor[] {
  const pool: FishColor[] = [];
  const colors: FishColor[] = ['yellow', 'green', 'orange'];
  for (const c of colors) {
    for (let i = 0; i < 20; i++) pool.push(c);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j   = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i]   = pool[j];
    pool[j]   = tmp;
  }
  return pool;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running     = false;
  let startTime   = 0;
  let gameWindow  = 1;
  let w2Started   = false;
  let w3Started   = false;
  let forceSpawnNow = true;

  let w1Taps = 0, w2Taps = 0, w3Taps = 0;
  let w1Points = 0, w2Points = 0, w3Points = 0;
  let hits = 0, misses = 0;
  let missW1 = 0, missW2 = 0, missW3 = 0;

  let activeFish: Fish[]      = [];
  let popEffects: PopEffect[] = [];
  let nextFishId      = 0;
  let lastSpawnTime   = 0;
  let lastFrameTime   = 0;
  let spawnedW1 = 0, spawnedW2 = 0, spawnedW3 = 0;

  let colorPool: FishColor[] = [];
  let colorPoolIdx = 0;
  const colorTapCount: Record<FishColor, number> = { yellow: 0, green: 0, orange: 0 };

  let activeLargeFish: LargeFish[] = [];
  let nextLargeFishId      = 0;
  let lastLargeSpawnTime   = 0;
  let forceLargeSpawnNow   = true;
  let largeFishSpawned = 0, largeFishTapped = 0, largeFishMissed = 0;
  let largeTapCount = 0;

  let activePearls: Pearl[] = [];
  let nextPearlId      = 0;
  let pearlsSpawned    = 0;
  let pearlsCollected  = 0;

  let mangroveRoots: MangroveRoot[] = [];
  let nextRootId = 0;

  let basePoints  = 0;
  let bonusPoints = 0;

  let isPoseLost        = false;
  let lastPoseTime      = 0;
  let lastCountdownTick = -1;
  let lastWindowAlerted = 0;

  function _count(): number {
    return gameWindow === 1 ? spawnedW1 : gameWindow === 2 ? spawnedW2 : spawnedW3;
  }

  function _spawnOneFish(w: number, h: number): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const cx  = dir === -1 ? w + FISH_RADIUS : -FISH_RADIUS;
    const cy  = h * 0.18 + Math.random() * h * 0.64;
    const spd = (w + FISH_RADIUS) / CROSS_SECONDS[gameWindow];

    const color = colorPool[colorPoolIdx] ?? 'yellow';
    colorPoolIdx++;

    activeFish.push({
      id: nextFishId++, cx, cy,
      radius: FISH_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      window: gameWindow, speed: spd,
      color, dir,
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

  function _spawnOneLargeFish(w: number, h: number): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const cx  = dir === -1 ? w + LARGE_FISH_RADIUS : -LARGE_FISH_RADIUS;
    const cy  = h * 0.18 + Math.random() * h * 0.64;
    const spd = (w + LARGE_FISH_RADIUS) / LARGE_CROSS_SECONDS;

    activeLargeFish.push({
      id: nextLargeFishId++, cx, cy,
      radius: LARGE_FISH_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      speed: spd, dir,
    });
    largeFishSpawned++;
  }

  function _spawnLargeFish(now: number, w: number, h: number): void {
    if (forceLargeSpawnNow) {
      forceLargeSpawnNow = false;
      if (largeFishSpawned >= LARGE_FISH_TOTAL) return;
      lastLargeSpawnTime = now;
      _spawnOneLargeFish(w, h);
    }

    while (largeFishSpawned < LARGE_FISH_TOTAL && (now - lastLargeSpawnTime) >= LARGE_SPAWN_INTERVAL) {
      lastLargeSpawnTime += LARGE_SPAWN_INTERVAL;
      _spawnOneLargeFish(w, h);
    }
  }

  function _spawnPearl(now: number, w: number, h: number): void {
    type Edge = 'top' | 'right' | 'bottom' | 'left';
    const edges: Edge[] = ['top', 'right', 'bottom', 'left'];

    const entryEdge = edges[Math.floor(Math.random() * edges.length)];
    let exitEdge = edges[Math.floor(Math.random() * edges.length)];
    while (exitEdge === entryEdge) {
      exitEdge = edges[Math.floor(Math.random() * edges.length)];
    }

    const pointOnEdge = (edge: Edge): { x: number; y: number } => {
      if (edge === 'top')    return { x: Math.random() * w, y: -PEARL_RADIUS };
      if (edge === 'bottom') return { x: Math.random() * w, y: h + PEARL_RADIUS };
      if (edge === 'left')   return { x: -PEARL_RADIUS, y: Math.random() * h };
      return { x: w + PEARL_RADIUS, y: Math.random() * h };
    };

    const p0   = pointOnEdge(entryEdge);
    const p1   = pointOnEdge(exitEdge);
    const ctrl = { x: Math.random() * w, y: Math.random() * h };

    activePearls.push({
      id: nextPearlId++,
      x0: p0.x, y0: p0.y,
      cxCtrl: ctrl.x, cyCtrl: ctrl.y,
      x1: p1.x, y1: p1.y,
      spawnTime: now,
      radius: PEARL_RADIUS,
      tapped: false, alpha: 1, fadeStart: 0,
      cx: p0.x, cy: p0.y,
    });
    pearlsSpawned++;
  }

  function _ensureRoots(w: number, h: number): void {
    const desired = ROOT_COUNT[gameWindow];
    while (mangroveRoots.length < desired) {
      mangroveRoots.push({
        id: nextRootId++,
        x: Math.random() * w,
        y: Math.random() * h * 0.18,
        scale: 0.7 + Math.random() * 0.6,
        speed: 8 + Math.random() * 6,
      });
    }
    if (mangroveRoots.length > desired) {
      mangroveRoots.length = desired;
    }
  }

  function _updateRoots(dt: number, w: number, h: number): void {
    for (const root of mangroveRoots) {
      root.x += root.speed * dt;
      if (root.x > w + 40) {
        root.x = -40;
        root.y = Math.random() * h * 0.18;
      }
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

  function _registerTap(win: number, pts: number): void {
    hits++;
    if (win === 1) { w1Taps++; w1Points = guardNaN(w1Points + pts, w1Points); }
    else if (win === 2) { w2Taps++; w2Points = guardNaN(w2Points + pts, w2Points); }
    else { w3Taps++; w3Points = guardNaN(w3Points + pts, w3Points); }
  }

  function _registerLargeTap(now: number, w: number, h: number): void {
    largeFishTapped++;
    basePoints += BASE_POINTS_PER_LARGE_FISH;
    largeTapCount++;
    if (largeTapCount % PEARL_TRIGGER_LARGE === 0) {
      _spawnPearl(now, w, h);
    }
  }

  function _updateFish(now: number, dt: number, w: number, h: number, handPoints: Array<{ x: number; y: number; active: boolean }>): void {
    const toRemove: number[] = [];

    for (const fish of activeFish) {
      if (fish.tapped) {
        const age  = now - fish.fadeStart;
        fish.alpha = Math.max(0, 1 - age / 350);
        if (fish.alpha <= 0) toRemove.push(fish.id);
        continue;
      }

      fish.cx += fish.dir * fish.speed * dt;

      const offLeft  = fish.cx < -(fish.radius * 2);
      const offRight = fish.cx > w + fish.radius * 2;
      if ((fish.dir === -1 && offLeft) || (fish.dir === 1 && offRight)) {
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
            _spawnPearl(now, w, h);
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

  function _updateLargeFish(now: number, dt: number, w: number, h: number, handPoints: Array<{ x: number; y: number; active: boolean }>): void {
    const toRemove: number[] = [];

    for (const fish of activeLargeFish) {
      if (fish.tapped) {
        const age  = now - fish.fadeStart;
        fish.alpha = Math.max(0, 1 - age / 350);
        if (fish.alpha <= 0) toRemove.push(fish.id);
        continue;
      }

      fish.cx += fish.dir * fish.speed * dt;

      const offLeft  = fish.cx < -(fish.radius * 2);
      const offRight = fish.cx > w + fish.radius * 2;
      if ((fish.dir === -1 && offLeft) || (fish.dir === 1 && offRight)) {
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

          _registerLargeTap(now, w, h);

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
      if (age >= PEARL_LIFE_MS) { toRemove.push(pearl.id); continue; }

      const t  = Math.min(1, age / PEARL_LIFE_MS);
      const mt = 1 - t;
      pearl.cx = mt * mt * pearl.x0 + 2 * mt * t * pearl.cxCtrl + t * t * pearl.x1;
      pearl.cy = mt * mt * pearl.y0 + 2 * mt * t * pearl.cyCtrl + t * t * pearl.y1;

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
      basePoints:  Math.round(basePoints),
      bonusPoints: Math.round(bonusPoints),
      pearlsCollected,
      pearlsSpawned,
      largeFishSpawned,
      largeFishTapped,
      largeFishMissed,
      baseCeiling:  120,
      bonusCeiling: 110,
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

    if (elapsed >= GAME_DURATION) { _endGame(elapsed); return; }

    const secsLeft = Math.ceil(remaining / 1000);
    if (secsLeft <= 5 && secsLeft !== lastCountdownTick && secsLeft > 0) {
      lastCountdownTick = secsLeft;
      playCountdownTick();
    }

    let dt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;
    if (dt < 0) dt = 0;

    if (!isPoseLost) {
      _spawnFish(now, w, h);
      _spawnLargeFish(now, w, h);
    }
    _ensureRoots(w, h);
    _updateRoots(dt, w, h);

    const handPoints = _getHandPoints(landmarks, w, h);
    _updateFish(now, dt, w, h, handPoints);
    _updateLargeFish(now, dt, w, h, handPoints);
    _updatePearls(now, handPoints);

    ctx.clearRect(0, 0, w, h);
    drawDeepWater(ctx, w, h, now);
    for (const root of mangroveRoots) drawMangroveRoot(ctx, root.x, root.y, root.scale, 1);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);
    for (const fish of activeLargeFish) {
      if (fish.alpha > 0) {
        const largePhase = (now / 1000) * LARGE_SWIM_HZ * Math.PI * 2 + fish.id * 0.7;
        const drawY       = fish.cy + Math.sin(largePhase * 0.5) * fish.radius * BOB_K;
        drawFish(ctx, fish.cx, drawY, fish.radius, fish.alpha, LARGE_FISH_HEX.body, LARGE_FISH_HEX.tail, fish.dir, largePhase);
      }
    }
    for (const fish of activeFish) {
      if (fish.alpha > 0) {
        const hex   = FISH_COLOR_HEX[fish.color];
        const phase = (now / 1000) * SWIM_HZ * Math.PI * 2 + fish.id * 0.7;
        const drawY = fish.cy + Math.sin(phase * 0.5) * fish.radius * BOB_K;
        drawFish(ctx, fish.cx, drawY, fish.radius, fish.alpha, hex.body, hex.tail, fish.dir, phase);
      }
    }
    for (const pearl of activePearls) {
      if (pearl.alpha > 0) drawPearl(ctx, pearl.cx, pearl.cy, pearl.radius, pearl.alpha);
    }
    _drawPopEffects(ctx, now);
    for (const pt of handPoints) drawHandGlow(ctx, pt.x, pt.y, pt.active);

    callbacks.onHUDUpdate({
      totalPoints: _computeTotalPoints(),
      remaining:   remaining / 1000,
      gameWindow,
      hits,
      pearls: pearlsCollected,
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
      lastFrameTime   = performance.now();
      spawnedW1 = spawnedW2 = spawnedW3 = 0;

      colorPool = _buildColorPool();
      colorPoolIdx = 0;
      colorTapCount.yellow = 0; colorTapCount.green = 0; colorTapCount.orange = 0;

      activeLargeFish = [];
      nextLargeFishId = 0;
      lastLargeSpawnTime = performance.now();
      forceLargeSpawnNow = true;
      largeFishSpawned = largeFishTapped = largeFishMissed = 0;
      largeTapCount = 0;

      activePearls = [];
      nextPearlId = 0;
      pearlsSpawned = 0;
      pearlsCollected = 0;

      mangroveRoots = [];
      nextRootId = 0;

      basePoints = 0;
      bonusPoints = 0;

      isPoseLost = false; lastPoseTime = performance.now();
      lastCountdownTick = -1; lastWindowAlerted = 0;

      speak('Go! Tap the fish with your hands!', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      running = false;
      callbacks.stopDetectionLoop();
    },
  };
}
