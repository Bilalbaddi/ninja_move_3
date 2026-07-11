// activity.ts — KS5-L4 Wave Sweep (Compass) wave engine
//
// 4 waves × 5 zones = 20 green ceiling (Option A — the single sanctioned exception
// to the 3-wave/15-ceiling family; see master spec §4 and the L4 prompt's decision gate).
// Composes the vertical ladder (KNEE→HIP→CHEST→SHOULDER→OVERHEAD, from L1/L3) with the
// horizontal ladder (LEFT-FAR→LEFT→CENTER→RIGHT→RIGHT-FAR, from L2) into a per-wave
// axis + direction schedule — the exact four manager-listed directions, in order:
//   Wave 1 — top→bottom    (axis V, dir -1: OVERHEAD→KNEE)
//   Wave 2 — left→right    (axis H, dir +1: LEFT-FAR→RIGHT-FAR)
//   Wave 3 — bottom→top    (axis V, dir +1: KNEE→OVERHEAD)
//   Wave 4 — right→left    (axis H, dir -1: RIGHT-FAR→LEFT-FAR)
// Policy: CSS scaleX(-1) on canvas; draw raw lm.x * w (no JS flip).
// Cloned from meipayattu-bodywave/activity.ts, composed with wave-sweep-l2's horizontal
// ladder — only the per-wave axis switch and the axis-aware zone/gate logic are new.
// Green/red/miss/smoothness mechanics, EMA alphas, and the both-wrists-together test
// (identical across every Wave Sweep level) are unchanged.

import type { NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback, ZonePos, PopEffect } from './types';
import {
  drawSkeleton, drawZoneDisc, drawZoneLabel, drawWristMarker,
  drawBallPop, drawScoreLabel,
  drawSmoothnessFlourish, drawCountdown,
  RED, GREEN,
} from './ui';
import {
  playGreen, playRed, playGo, playChime,
  playCompleteChime, playCountdownTick, speak, cancelAllSpeech,
} from './audio';

// ============================================================
// Landmark indices
// ============================================================
const LM = {
  NOSE:0, L_SH:11, R_SH:12, L_EL:13, R_EL:14, L_WR:15, R_WR:16,
  L_HIP:23, R_HIP:24, L_KN:25, R_KN:26, L_ANK:27, R_ANK:28,
};
void LM.L_EL; void LM.R_EL; void LM.L_ANK; void LM.R_ANK;

// ============================================================
// Constants
// ============================================================
const GAME = {
  WAVES:           4,
  ZONES:           5,
  DURATION_S:      120,
  BALL_RADIUS_K:   0.55,
  OVERHEAD_RISE_K: 0.9,
  ACT_HIT_K:       1.15,
  WAVE_MAX_MS:     5000,
  TOGETHER_K:      0.9,
  PTS_GREEN:       5,
  PTS_RED:         -5,
  PTS_SMOOTH_MAX:  5,
  EMA_WRIST:       0.4,
  EMA_CALIB:       0.1,
};
void GAME.PTS_SMOOTH_MAX; void GAME.EMA_CALIB;

const MAX_GREEN = 20;
void MAX_GREEN;

type Axis = 'V' | 'H';

const ZONE_NAMES_V = ['KNEE', 'HIP', 'CHEST', 'SHOULDER', 'OVERHEAD'];
const ZONE_NAMES_H = ['LEFT-FAR', 'LEFT', 'CENTER', 'RIGHT', 'RIGHT-FAR'];

// Per-wave axis + direction schedule (Option A — the four manager-listed directions, in order).
const WAVE_AXES: Axis[]     = ['V', 'H', 'V', 'H'];
const WAVE_DIRS: (1 | -1)[] = [-1,  1,  1, -1];

const POSE_LOST_MS = 3000;
const WAVE_BANNER_MS  = 2000;   // banner shown for at least this long
const COUNTDOWN_TOTAL = 3;      // 3-2-1 countdown before first wave

// ============================================================
// Math helpers
// ============================================================
const ema   = (val: number, prev: number | null, alpha: number): number =>
  (prev == null ? val : alpha * val + (1 - alpha) * prev);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const midY  = (a: NormalizedLandmark, b: NormalizedLandmark): number => (a.y + b.y) / 2;
const midX  = (a: NormalizedLandmark, b: NormalizedLandmark): number => (a.x + b.x) / 2;

// Zone visiting order for a given sweep direction: +1 runs 0→4, -1 runs 4→0.
// Physical zone layout (indices 0..4, fixed per axis) never changes — only which
// index counts as "next" in the green/red sequence logic below.
function _zoneOrderFor(dir: 1 | -1): number[] {
  return dir === 1 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0];
}

// Spoken description of a wave's motion, keyed by axis + direction.
function _waveSpeech(axis: Axis, dir: 1 | -1): string {
  if (axis === 'V' && dir === 1)  return 'Sweep up from knee to overhead';
  if (axis === 'V' && dir === -1) return 'Sweep down from overhead to knee';
  if (axis === 'H' && dir === 1)  return 'Sweep left to right across your body';
  return 'Sweep right to left across your body';
}

// ============================================================
// Public interfaces
// ============================================================
export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate:        (state: HUDState) => void;
  onPoseLost:         (lost: boolean) => void;
  onWaveBanner:       (visible: boolean, waveNum: number) => void;
  onComplete:         (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  start: (calData: CalibrationData) => void;
  stop:  () => void;
}

interface BodyScale {
  shoulderW:    number;
  cx:           number;
  hipMidY:      number;
  shoulderMidY: number;
  kneeMidY:     number;
  noseY:        number;
  chestY:       number;
}

interface ZoneResult {
  zones:  ZonePos[];
  radius: number;
  sc:     BodyScale;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  // Phase machine state
  let running  = false;
  let phase: 'countdown' | 'playing' | 'inter_wave' | 'complete' = 'countdown';

  // Wave state
  let wave        = 0;
  let axis: Axis        = WAVE_AXES[0];
  let sweepDir: 1 | -1   = WAVE_DIRS[0];
  let nextZone    = 0;
  let zoneDone: boolean[]             = [false, false, false, false, false];
  let zoneT: (number | null)[]        = [null, null, null, null, null];
  let waveStartT: number | null       = null;
  let breakArmed  = true;

  // Scores
  let greenBusts = 0;
  let redBusts   = 0;
  let misses     = 0;
  let hudScore   = 0;

  // Smoothness
  let smoothnessByWave: number[]  = [];
  let overheadReached             = 0;
  let lastWaveSmoothness          = 0;

  // Wrist EMA — both axes tracked every frame; only the active wave's axis is read.
  let wristEMAy: number | null = null;
  let wristEMAx: number | null = null;

  // Timer
  let tStart: number | null = null;

  // Inter-wave gate
  let waveGateReached = false;
  let waveBannerStartT   = 0;

  // Countdown
  let countdownStart = 0;
  let lastCountTick  = -1;

  // Pose lost
  let isPoseLost   = false;
  let lastPoseTime = 0;

  // Pop effects
  let popEffects: PopEffect[] = [];

  // Last frame zones (for render / gate checks)
  let lastZones: ZonePos[] | null = null;
  let lastCx     = 0.5;
  let lastHipY   = 0.6;
  let lastChestY = 0.45;
  void lastHipY;

  // Canvas dimensions cache (set from onFrame)
  let _w = 0;
  let _h = 0;

  // ============================================================
  // Per-frame callback
  // ============================================================
  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!running) return;
    _w = w; _h = h;

    const now = performance.now();

    // Pose-lost tracking (only during playing/inter_wave)
    if (phase === 'playing' || phase === 'inter_wave') {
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
    }

    switch (phase) {
      case 'countdown':  _handleCountdown(landmarks, ctx, w, h, now); break;
      case 'playing':    _handlePlaying(landmarks, ctx, w, h, now);   break;
      case 'inter_wave': _handleInterWave(landmarks, ctx, w, h, now); break;
      case 'complete':   _endGame(); break;
    }
  }

  // ============================================================
  // Countdown phase (3-2-1 → Go)
  // ============================================================
  function _handleCountdown(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    ctx.clearRect(0, 0, w, h);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    const elapsed   = (now - countdownStart) / 1000;
    const remaining = COUNTDOWN_TOTAL - elapsed;

    if (remaining > 0) {
      const dispNum = Math.ceil(remaining);
      // Tick sound once per integer second
      if (dispNum !== lastCountTick) {
        lastCountTick = dispNum;
        playCountdownTick();
      }
      drawCountdown(ctx, w, h, dispNum);
    } else {
      // Countdown done — start playing
      phase  = 'playing';
      tStart = now;
      playGo();
      speak('Go! ' + _waveSpeech(axis, sweepDir) + '!', 'high');
      _emitHUD(now);
    }
  }

  // ============================================================
  // Body scale (live per-frame)
  // ============================================================
  function _bodyScale(lm: NormalizedLandmark[]): BodyScale {
    const ls   = lm[LM.L_SH], rs = lm[LM.R_SH];
    const lh   = lm[LM.L_HIP], rh = lm[LM.R_HIP];
    const lk   = lm[LM.L_KN],  rk = lm[LM.R_KN];
    const nose = lm[LM.NOSE];
    const shoulderW    = Math.abs(rs.x - ls.x);
    const cx           = midX(ls, rs);
    const hipMidY      = midY(lh, rh);
    const shoulderMidY = midY(ls, rs);
    const kneeMidY     = midY(lk, rk);
    const noseY        = nose.y;
    const chestY       = (shoulderMidY + hipMidY) / 2;
    return { shoulderW, cx, hipMidY, shoulderMidY, kneeMidY, noseY, chestY };
  }

  // Zone positions (normalized, recomputed every frame from live landmarks).
  // Physical ladder depends only on `axis` — layout is fixed regardless of sweep direction:
  // V ladder KNEE(0)..OVERHEAD(4) identical to L1/L3; H ladder LEFT-FAR(0)..RIGHT-FAR(4)
  // identical to L2.
  function _computeZones(lm: NormalizedLandmark[], forAxis: Axis): ZoneResult {
    const sc     = _bodyScale(lm);
    const radius = sc.shoulderW * GAME.BALL_RADIUS_K;

    if (forAxis === 'V') {
      const riseAbove = sc.shoulderW * GAME.OVERHEAD_RISE_K;
      const zones: ZonePos[] = [
        { i:0, name:'KNEE',     x:sc.cx, y:sc.kneeMidY },
        { i:1, name:'HIP',      x:sc.cx, y:sc.hipMidY },
        { i:2, name:'CHEST',    x:sc.cx, y:sc.chestY },
        { i:3, name:'SHOULDER', x:sc.cx, y:sc.shoulderMidY },
        { i:4, name:'OVERHEAD', x:sc.cx, y:sc.noseY - riseAbove },
      ];
      return { zones, radius, sc };
    }

    const zones: ZonePos[] = [
      { i:0, name:'LEFT-FAR',  x: sc.cx - sc.shoulderW * 0.90, y: sc.chestY },
      { i:1, name:'LEFT',      x: sc.cx - sc.shoulderW * 0.45, y: sc.chestY },
      { i:2, name:'CENTER',    x: sc.cx,                       y: sc.chestY },
      { i:3, name:'RIGHT',     x: sc.cx + sc.shoulderW * 0.45, y: sc.chestY },
      { i:4, name:'RIGHT-FAR', x: sc.cx + sc.shoulderW * 0.90, y: sc.chestY },
    ];
    return { zones, radius, sc };
  }

  // ============================================================
  // Playing phase
  // ============================================================
  function _handlePlaying(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    const remain = Math.max(0, GAME.DURATION_S - (now - (tStart ?? now)) / 1000);
    if (remain <= 0 && !running) return;
    if (remain <= 0) { _endGame(); return; }

    let Z: ZoneResult | null = null;

    if (landmarks && !isPoseLost) {
      const ls   = landmarks[LM.L_SH], rs = landmarks[LM.R_SH];
      const lh   = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];
      const lk   = landmarks[LM.L_KN],  rk = landmarks[LM.R_KN];
      const lw   = landmarks[LM.L_WR],  rw = landmarks[LM.R_WR];
      const nose = landmarks[LM.NOSE];

      if (ls && rs && lh && rh && lk && rk && lw && rw && nose &&
          (ls.visibility ?? 0) >= 0.2 && (rs.visibility ?? 0) >= 0.2) {

        Z = _computeZones(landmarks, axis);
        lastZones  = Z.zones;
        lastCx     = Z.sc.cx;
        lastHipY   = Z.sc.hipMidY;
        lastChestY = Z.sc.chestY;

        // Wrist EMA — both axes updated every frame; the active wave reads one of them.
        const wristMeanY = (lw.y + rw.y) / 2;
        const wristMeanX = (lw.x + rw.x) / 2;
        wristEMAy = ema(wristMeanY, wristEMAy, GAME.EMA_WRIST);
        wristEMAx = ema(wristMeanX, wristEMAx, GAME.EMA_WRIST);

        // bothWristsTogether: height-aligned test — identical across every Wave Sweep level.
        const bothTogether = Math.abs(lw.y - rw.y) < Z.sc.shoulderW * GAME.TOGETHER_K;

        // Wave window timeout check
        if (waveStartT !== null && (now - waveStartT) > GAME.WAVE_MAX_MS) {
          const remaining = GAME.ZONES - nextZone;
          misses += remaining;
          _finalizeWave(now);
        } else {
          _evalActivation(Z.zones, Z.radius, bothTogether, now);
        }
      }
    }

    // Render
    ctx.clearRect(0, 0, w, h);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    if (Z) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 300);
      const order = _zoneOrderFor(sweepDir);
      const zoneNames = axis === 'V' ? ZONE_NAMES_V : ZONE_NAMES_H;

      // Smoothness flourish (done zones only, if last wave was smooth)
      if (lastWaveSmoothness >= 0.6) {
        const doneZones = Z.zones.filter(z => zoneDone[order.indexOf(z.i)]);
        drawSmoothnessFlourish(ctx, doneZones, w, h, lastWaveSmoothness, Z.radius);
      }

      // Zone discs (fixed physical render order; done/next resolved via sweep order)
      for (const zone of Z.zones) {
        const seqPos = order.indexOf(zone.i);
        const done   = zoneDone[seqPos];
        const isNext = seqPos === nextZone && !done;
        drawZoneDisc(ctx, zone.x * w, zone.y * h, Z.radius * w, zone.i, done, isNext, pulse);
        drawZoneLabel(ctx, zone.x * w, zone.y * h, Z.radius * w, zoneNames[zone.i], done, isNext, w);
      }

      // Wrist marker — axis-appropriate position
      if (axis === 'V' && wristEMAy !== null) {
        drawWristMarker(ctx, Z.sc.cx, wristEMAy, w, h, Z.radius);
      } else if (axis === 'H' && wristEMAx !== null) {
        drawWristMarker(ctx, wristEMAx, Z.sc.chestY, w, h, Z.radius);
      }
    }

    // Pop effects
    _renderPops(ctx, now);
    _emitHUD(now);
  }

  // ============================================================
  // Zone activation logic
  // ============================================================
  function _evalActivation(zones: ZonePos[], radius: number, bothTogether: boolean, now: number): void {
    const order = _zoneOrderFor(sweepDir);
    const trackedCoord = axis === 'V' ? wristEMAy : wristEMAx;

    // Determine which physical zone the wrists currently occupy
    let curPhysZone: number | null = null;
    if (trackedCoord !== null) {
      for (const zone of zones) {
        const zoneCoord = axis === 'V' ? zone.y : zone.x;
        if (Math.abs(trackedCoord - zoneCoord) < radius * GAME.ACT_HIT_K) {
          curPhysZone = zone.i;
          break;   // zones are ordered; first match = lowest matching zone
        }
      }
    }

    // Only activate if both hands are together
    if (!bothTogether) curPhysZone = null;

    // Translate the physical zone into this wave's sweep-sequence position
    const curSeq = curPhysZone !== null ? order.indexOf(curPhysZone) : null;

    // Step 2: in-order activation
    if (curSeq === nextZone && !zoneDone[nextZone]) {
      zoneDone[nextZone] = true;
      zoneT[nextZone]    = now;
      if (nextZone === 0) waveStartT = now;
      greenBusts++;
      hudScore += GAME.PTS_GREEN;
      const seqIdx  = nextZone;
      const physIdx = order[seqIdx];
      nextZone++;
      _registerGreen(physIdx, now);
      if (nextZone >= GAME.ZONES) {
        overheadReached++;
        playChime();
        _finalizeWave(now);
      }
      return;
    }

    // Step 3: sequence break (wrists jumped past an un-done zone)
    if (curSeq !== null && curSeq > nextZone && breakArmed) {
      redBusts++;
      hudScore    = Math.max(0, hudScore + GAME.PTS_RED);
      breakArmed  = false;
      _registerRed(now);
    }
    // Re-arm once wrists return to a valid (≤ nextZone) position
    if (curSeq !== null && curSeq <= nextZone) {
      breakArmed = true;
    }
  }

  // ============================================================
  // finalizeWave
  // ============================================================
  function _finalizeWave(now: number): void {
    // Compute smoothness for this wave
    const gaps: number[] = [];
    for (let i = 1; i < GAME.ZONES; i++) {
      const a = zoneT[i - 1], b = zoneT[i];
      if (a !== null && b !== null && b > a) gaps.push(b - a);
    }
    let smoothness = 0;
    if (gaps.length >= 2) {
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const sd   = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length);
      smoothness = clamp(1 - sd / Math.max(mean, 1), 0, 1);
    }
    smoothnessByWave.push(smoothness);
    lastWaveSmoothness = smoothness;

    wave++;

    if (wave >= GAME.WAVES) {
      phase = 'complete';
      return;
    }

    // Reset wave state
    zoneDone   = [false, false, false, false, false];
    zoneT      = [null, null, null, null, null];
    nextZone   = 0;
    waveStartT = null;
    breakArmed = true;
    waveGateReached  = false;
    waveBannerStartT = now;

    axis     = WAVE_AXES[wave];
    sweepDir = WAVE_DIRS[wave];

    callbacks.onWaveBanner(true, wave + 1);
    playGo();
    speak('Wave ' + (wave + 1) + '! ' + _waveSpeech(axis, sweepDir) + '.', 'high');

    phase = 'inter_wave';
  }

  // ============================================================
  // Inter-wave phase (axis+direction-aware reset gate + banner time)
  //
  // `axis`/`sweepDir` already reflect the UPCOMING wave (set in _finalizeWave above).
  // V waves generalise the L3 gate (wrists low before a ↑ start, wrists high near
  // shoulder before a ↓ start); H waves generalise the L2 gate (wrists at the far
  // side matching the upcoming sweep's starting side).
  // ============================================================
  function _handleInterWave(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    ctx.clearRect(0, 0, w, h);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    // Draw the upcoming wave's zone ladder (dimmed) to preview it
    if (landmarks) {
      try {
        const Z = _computeZones(landmarks, axis);
        lastZones  = Z.zones;
        lastCx     = Z.sc.cx;
        lastHipY   = Z.sc.hipMidY;
        lastChestY = Z.sc.chestY;
        for (const zone of Z.zones) {
          drawZoneDisc(ctx, zone.x * w, zone.y * h, Z.radius * w, zone.i, false, false, 0);
        }
      } catch { }
    }

    _renderPops(ctx, now);
    _emitHUD(now);

    // Check if wrists reached the upcoming wave's start position AND banner has shown long enough
    const bannerDone = (now - waveBannerStartT) >= WAVE_BANNER_MS;

    if (landmarks) {
      const lw = landmarks[LM.L_WR], rw = landmarks[LM.R_WR];
      const lh = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];
      const ls = landmarks[LM.L_SH], rs = landmarks[LM.R_SH];
      if (lw && rw && lh && rh && ls && rs) {
        const wristMeanY = (lw.y + rw.y) / 2;
        const wristMeanX = (lw.x + rw.x) / 2;
        wristEMAy = ema(wristMeanY, wristEMAy, GAME.EMA_WRIST);
        wristEMAx = ema(wristMeanX, wristEMAx, GAME.EMA_WRIST);

        if (axis === 'V') {
          const hipMidY      = (lh.y + rh.y) / 2;
          const shoulderMidY = (ls.y + rs.y) / 2;
          if (sweepDir === 1  && wristEMAy > hipMidY)      waveGateReached = true;
          if (sweepDir === -1 && wristEMAy < shoulderMidY) waveGateReached = true;
        } else if (lastZones) {
          const leftThresh  = lastZones[1].x;   // LEFT
          const rightThresh = lastZones[3].x;   // RIGHT
          if (sweepDir === 1  && wristEMAx < leftThresh)  waveGateReached = true;
          if (sweepDir === -1 && wristEMAx > rightThresh) waveGateReached = true;
        }
      }
    }

    if (bannerDone && waveGateReached) {
      callbacks.onWaveBanner(false, wave + 1);
      phase = 'playing';
    }
  }

  // ============================================================
  // Pop effects
  // ============================================================
  function _registerGreen(physIdx: number, now: number): void {
    if (lastZones && lastZones[physIdx]) {
      const z = lastZones[physIdx];
      popEffects.push({ x: z.x * _w, y: z.y * _h, startTime: now, color: GREEN, label: '+' + GAME.PTS_GREEN });
    }
    playGreen(physIdx);
  }

  function _registerRed(now: number): void {
    let x: number, y: number;
    if (axis === 'V') {
      x = lastCx * _w;
      y = (wristEMAy !== null ? wristEMAy : lastHipY) * _h;
    } else {
      x = (wristEMAx !== null ? wristEMAx : lastCx) * _w;
      y = lastChestY * _h;
    }
    popEffects.push({ x, y, startTime: now, color: RED, label: 'BREAK!' });
    playRed();
  }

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
  function _emitHUD(now: number): void {
    const remaining = tStart !== null
      ? Math.max(0, GAME.DURATION_S - (now - tStart) / 1000)
      : 0;
    callbacks.onHUDUpdate({ wave, greenBusts, redBusts, hudScore, remaining });
  }

  // ============================================================
  // Game end
  // ============================================================
  function _endGame(): void {
    if (!running) return;
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();

    const elapsed = tStart ? (performance.now() - tStart) / 1000 : 0;
    speak('Well done! Your compass sweep results are ready.');

    const byw = smoothnessByWave;
    const avg = byw.length > 0 ? byw.reduce((a, b) => a + b, 0) / byw.length : 0;

    const rawData: RawGameData = {
      testId:           'KS5-L4',
      greenBusts,
      redBusts,
      misses,
      waves:            4,
      avgSmoothness:    avg,
      smoothnessByWave: [...byw],
      overheadReached,
      elapsed:          elapsed || 0,
    };

    callbacks.onComplete(rawData);
  }

  return {
    start(calData: CalibrationData): void {
      void calData;

      running  = true;
      phase    = 'countdown';

      wave        = 0;
      axis        = WAVE_AXES[0];
      sweepDir    = WAVE_DIRS[0];
      nextZone    = 0;
      zoneDone    = [false, false, false, false, false];
      zoneT       = [null, null, null, null, null];
      waveStartT  = null;
      breakArmed  = true;

      greenBusts  = 0;
      redBusts    = 0;
      misses      = 0;
      hudScore    = 0;

      smoothnessByWave   = [];
      overheadReached    = 0;
      lastWaveSmoothness = 0;

      wristEMAy = null;
      wristEMAx = null;
      tStart    = null;   // set when countdown ends

      waveGateReached  = false;
      waveBannerStartT = 0;

      countdownStart = performance.now();
      lastCountTick  = -1;

      isPoseLost   = false;
      lastPoseTime = performance.now();
      popEffects   = [];
      lastZones    = null;
      lastChestY   = 0.45;
      _w = 0; _h = 0;

      speak('Get ready! Raise both arms overhead. You will sweep down, then across, then up, then across again — four directions, five points each, in order.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      running = false;
      callbacks.stopDetectionLoop();
    },
  };
}
