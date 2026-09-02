// activity.ts — The Yak Trail of Sikkim: circle scheduler, full-path
// foot-circle trace detection, streak tracking, and the unconditional
// Weather Window.
//
// 30-second round. A hard counter of 24 base-layer circles is scheduled
// across [0, 20s) — the cadence numbers in the build spec §4.5 (1.3s, then
// 1s) are pacing flavour only, not a formula to derive the count from (same
// class of gap already handled throughout this program — see
// hojagiri-dance/activity.ts and net-menders-goa/activity.ts).
//
// A circle is a four-phase rep — FORWARD, UP, BACK, DOWN — resolved in
// strict order within one scheduled window (build spec §4.2's "a
// start-to-end path completion around the full circle, not just a wiggle").
// The tracked point is the centroid of the tested foot's ankle, heel and
// toe (build spec §4.1's "the circular path a foot traces is measured more
// reliably from the combined ankle-heel-toe relationship than the ankle
// point alone").
//
// At exactly 0:20 the Weather Window begins UNCONDITIONALLY (build spec
// §4.4, same unconditional-trigger pattern as hojagiri-dance's Pitcher
// Turn) — 11 rapid circles over 8 seconds. Weather Window circles don't
// feed the streak (only base-layer circles do), matching that precedent.

import {
  drawSkeleton, drawCircleTarget, drawTrailBellTally, drawWeatherCloudCue, drawProgressLabel,
} from './ui';
import {
  sfxRingAppear, sfxCircleScored, sfxIncompletePathFault, sfxBellCollected,
  sfxWeatherWindowStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2, CirclePhase,
} from './types';

const GAME = {
  DURATION_MS:              30000,
  WEATHER_START_MS:         20000,
  WEATHER_END_MS:           28000,
  BASE_CIRCLE_COUNT:            24,
  STREAK_WINDOW:                 5,
  MAX_BELLS:                     4,
  WEATHER_CIRCLE_COUNT:         11,
  PTS_BASE:                      5,
  PTS_BELL:                      5,
  PTS_WEATHER:                   8,
  VIS_MIN:                     0.4,
  WINDOW_MS_FIRST:             1700,
  WINDOW_MS_LAST:              1150,
  WEATHER_WINDOW_MS_FIRST:      750,
  WEATHER_WINDOW_MS_LAST:       520,
  EMA_FOOT:                   0.45,
  FORWARD_BACK_K:              0.55,
  UP_K:                        0.55,
  LATERAL_TOL_K:               0.85,
  RETURN_K:                    0.65,
};

interface ScheduledCircle { timeMs: number; windowMs: number; }
interface ActiveCircle {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: CirclePhase;
  resolved: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function _centroid3(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
}

function _buildBaseSchedule(): ScheduledCircle[] {
  const n = GAME.BASE_CIRCLE_COUNT;
  const start = 500;
  // Last circle resolves well before the 0:20 checkpoint, leaving room for
  // the Weather Window's own lead-in.
  const end = GAME.WEATHER_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledCircle[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildWeatherSchedule(): ScheduledCircle[] {
  const n = GAME.WEATHER_CIRCLE_COUNT;
  const span = GAME.WEATHER_END_MS - GAME.WEATHER_START_MS;
  const out: ScheduledCircle[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.WEATHER_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.WEATHER_WINDOW_MS_FIRST + (GAME.WEATHER_WINDOW_MS_LAST - GAME.WEATHER_WINDOW_MS_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const la = lm[27], ra = lm[28], lh = lm[29], rh = lm[30], lf = lm[31], rf = lm[32];
  if (![la, ra, lh, rh, lf, rf].every(vis)) return null;
  return {
    leftAnkle: la, rightAnkle: ra,
    leftHeel: lh, rightHeel: rh,
    leftFootIndex: lf, rightFootIndex: rf,
  };
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const testedFootEma = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledCircle[] = [];
  let baseIdx = 0;
  let activeBase: ActiveCircle | null = null;

  let weatherSchedule: ScheduledCircle[] = [];
  let weatherIdx = 0;
  let activeWeather: ActiveCircle | null = null;
  let mode: 'base' | 'weather' | 'idle' = 'base';
  let weatherChecked = false;
  let weatherStartMs = 0;
  const WEATHER_CUE_MS = 8500;

  let cleanCirclesCompleted = 0;
  let circlesIncompletePath = 0;
  let trailBellsCollected = 0;
  let weatherWindowCirclesCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    testedFootEma.x = 0; testedFootEma.y = 0; testedFootEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    weatherSchedule = _buildWeatherSchedule();
    baseIdx = 0; activeBase = null;
    weatherIdx = 0; activeWeather = null;
    weatherChecked = false;
    mode = 'base';
    weatherStartMs = 0;

    cleanCirclesCompleted = 0; circlesIncompletePath = 0;
    trailBellsCollected = 0; weatherWindowCirclesCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanBaseCircle() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (trailBellsCollected < GAME.MAX_BELLS) {
        trailBellsCollected++;
        sfxBellCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    activeBase = { idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs, phase: 'FORWARD', resolved: false };
    sfxRingAppear();
  }

  function _resolveBaseHit(a: ActiveCircle) {
    cleanCirclesCompleted++;
    _onCleanBaseCircle();
    sfxCircleScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveCircle) {
    circlesIncompletePath++;
    _breakStreak();
    sfxIncompletePathFault();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveCircle | null,
    testedFootPos: Vec2,
    now: number,
    onHit: (a: ActiveCircle) => void,
    onFault: (a: ActiveCircle) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    const dx = testedFootPos.x - cal.ringCenter.x;
    const dy = testedFootPos.y - cal.ringCenter.y;
    const r  = cal.ringRadius;

    switch (a.phase) {
      case 'FORWARD':
        if (dx * cal.outwardSign > r * GAME.FORWARD_BACK_K && Math.abs(dy) < r * GAME.LATERAL_TOL_K) {
          a.phase = 'UP';
          return;
        }
        break;
      case 'UP':
        if (dy < -r * GAME.UP_K && Math.abs(dx) < r * GAME.LATERAL_TOL_K) {
          a.phase = 'BACK';
          return;
        }
        break;
      case 'BACK':
        if (dx * cal.outwardSign < -r * GAME.FORWARD_BACK_K && Math.abs(dy) < r * GAME.LATERAL_TOL_K) {
          a.phase = 'DOWN';
          return;
        }
        break;
      case 'DOWN':
        if (_dist2d(testedFootPos, cal.testedFootRest) < r * GAME.RETURN_K) {
          onHit(a);
          return;
        }
        break;
    }

    if (now >= a.deadlineMs) { onFault(a); return; }
  }

  function _processBase(testedFootPos: Vec2, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, testedFootPos, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activateWeather(idx: number, now: number) {
    activeWeather = { idx, startMs: now, deadlineMs: now + weatherSchedule[idx].windowMs, phase: 'FORWARD', resolved: false };
    sfxRingAppear();
  }

  function _resolveWeatherHit(a: ActiveCircle) {
    weatherWindowCirclesCompleted++;
    sfxCircleScored();
    a.resolved = true;
  }

  function _resolveWeatherFault(a: ActiveCircle) {
    sfxIncompletePathFault();
    a.resolved = true;
  }

  function _processWeather(testedFootPos: Vec2, now: number, elapsed: number) {
    if (mode !== 'weather') return;
    while (weatherIdx < weatherSchedule.length && weatherSchedule[weatherIdx].timeMs <= elapsed) {
      if (activeWeather && !activeWeather.resolved) { activeWeather.resolved = true; }
      _activateWeather(weatherIdx, now);
      weatherIdx++;
    }
    _processRep(activeWeather, testedFootPos, now, _resolveWeatherHit, _resolveWeatherFault);

    if (weatherIdx >= weatherSchedule.length && (!activeWeather || activeWeather.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanCirclesCompleted * GAME.PTS_BASE));
    const bonusScore = trailBellsCollected * GAME.PTS_BELL + weatherWindowCirclesCompleted * GAME.PTS_WEATHER;
    return {
      footTested: cal ? cal.footTested : 'left',
      cleanCirclesCompleted, circlesIncompletePath,
      trailBellsCollected, weatherWindowCirclesCompleted,
      longestCleanStreak, consecutiveMissedBellWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeWeather && !activeWeather.resolved) { activeWeather.resolved = true; }
    playCompleteChime();
    speak('The trail is done. Your ankles are getting stronger for the next climb.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !cal) return;

    const now = performance.now();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    let roles: LandmarkRoles | null = null;
    let testedFootPos: Vec2 = testedFootEma.primed
      ? { x: testedFootEma.x, y: testedFootEma.y }
      : { x: cal.testedFootRest.x, y: cal.testedFootRest.y };

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const testedAnkle = cal.footTested === 'left' ? roles.leftAnkle : roles.rightAnkle;
        const testedHeel = cal.footTested === 'left' ? roles.leftHeel : roles.rightHeel;
        const testedToe = cal.footTested === 'left' ? roles.leftFootIndex : roles.rightFootIndex;
        const testedFootRaw = _centroid3(testedAnkle, testedHeel, testedToe);

        if (!testedFootEma.primed) {
          testedFootEma.x = testedFootRaw.x; testedFootEma.y = testedFootRaw.y;
          testedFootEma.primed = true;
        } else {
          testedFootEma.x = GAME.EMA_FOOT * testedFootRaw.x + (1 - GAME.EMA_FOOT) * testedFootEma.x;
          testedFootEma.y = GAME.EMA_FOOT * testedFootRaw.y + (1 - GAME.EMA_FOOT) * testedFootEma.y;
        }
        testedFootPos = { x: testedFootEma.x, y: testedFootEma.y };
      }
    }

    // Weather Window trigger — unconditional, evaluated exactly once at 0:20.
    if (!weatherChecked && elapsed >= GAME.WEATHER_START_MS) {
      weatherChecked = true;
      mode = 'weather';
      weatherStartMs = now;
      sfxWeatherWindowStart();
      speak('Cloud cover — the Weather Window. Circle fast before it closes.', 'high');
    }

    const active = mode === 'weather' ? activeWeather : activeBase;

    if (mode === 'base') {
      _processBase(testedFootPos, now, elapsed);
    } else if (mode === 'weather') {
      _processWeather(testedFootPos, now, elapsed);
    }

    if (active && !active.resolved) {
      const windowFrac = Math.max(0, 1 - (now - active.startMs) / (active.deadlineMs - active.startMs));
      drawCircleTarget(ctx, w, h, cal.ringCenter, cal.ringRadius, cal.outwardSign, active.phase, windowFrac);
    }

    const cueFade = weatherStartMs > 0 ? Math.max(0, 1 - (now - weatherStartMs) / WEATHER_CUE_MS) : 0;
    drawWeatherCloudCue(ctx, w, h, mode === 'weather' || cueFade > 0);

    drawTrailBellTally(ctx, w, trailBellsCollected, GAME.MAX_BELLS);
    const circleLabel = mode === 'weather' || (mode === 'idle' && elapsed < GAME.WEATHER_END_MS)
      ? `Weather Window · ${weatherWindowCirclesCompleted}/${GAME.WEATHER_CIRCLE_COUNT}`
      : `Circle ${Math.min(cleanCirclesCompleted + circlesIncompletePath, GAME.BASE_CIRCLE_COUNT)}/${GAME.BASE_CIRCLE_COUNT}`;
    drawProgressLabel(ctx, w, h, circleLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      circlesText: `${cleanCirclesCompleted}/${GAME.BASE_CIRCLE_COUNT}`,
      streakText: `${cleanStreak}`,
      bellsText: `${trailBellsCollected}/${GAME.MAX_BELLS}`,
      weatherWindowActive: mode === 'weather',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', circlesText: `0/${GAME.BASE_CIRCLE_COUNT}`,
        streakText: '0', bellsText: `0/${GAME.MAX_BELLS}`, weatherWindowActive: false,
      });

      speak('Trace your foot forward, up, back and down through the glowing ring.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      running = false;
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },
  };
}
