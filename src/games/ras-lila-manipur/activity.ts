// activity.ts — The Ras Lila of Manipur: glide scheduler, nose-depth +
// ear-tilt/turn detection, streak tracking, and the unconditional Ras Lila
// Finale.
//
// 30-second round. A hard counter of 20 non-finale glides is scheduled
// across [0, ~20s) — the cadence numbers in the build spec §4.5 are pacing
// flavour only, not a formula to derive the count from (the finale eats 8 of
// the last 10 seconds, so cadence math alone would undershoot 20).
//
// At exactly 0:20, UNCONDITIONALLY, the ensemble music swells and the Ras
// Lila Finale begins: a lamp target alternates every ~0.8s with the
// tilt/turn tolerance at its tightest, for up to 10 rapid glides.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus (§4.3) reconciles
// exactly against 20 base glides (20/5 = 4 complete streaks) — no cap needed.

import {
  drawSkeleton, drawGlideGauge, drawChinLampIcon, drawTiltTurnFaultLight,
  drawLampTally, drawBackgroundDancers, drawFinalePulse, drawGlideProgressLabel,
} from './ui';
import {
  sfxLampAppear, sfxGlideScored, sfxTiltTurnFault, sfxLampCollected,
  sfxFinaleStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData,
  LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:            30000,
  GLIDE_COUNT:                20,
  STREAK_FOR_LAMP:             5,
  MAX_LAMPS:                   4,
  FINALE_START_MS:         20000,
  FINALE_END_MS:            28000,
  FINALE_GLIDE_COUNT:         10,
  PTS_GLIDE:                   6,
  PTS_LAMP:                    5,
  PTS_FINALE_GLIDE:            9,
  VIS_MIN:                   0.4,
  CENTRED_TOL_K:             0.35, // lateral (off-centre) tolerance, fraction of shoulderW
  TILT_TOL_K:                0.16, // fraction of shoulderW
  TURN_SHRINK_TOL:           0.16, // fraction ear-separation shrink
  FINALE_TILT_TOL_K:         0.09, // tighter — "tolerance at its tightest" (§4.4)
  FINALE_TURN_SHRINK_TOL:    0.09,
  WINDOW_MS_PHASE1:          2100,
  WINDOW_MS_PHASE2:          1700,
  WINDOW_MS_PHASE3:          1300,
  PHASE1_END_MS:             10000,
  PHASE2_END_MS:             20000,
  FINALE_WINDOW_FIRST:        750,
  FINALE_WINDOW_LAST:         550,
  EMA_NOSE:                   0.5,
};

type Target = 'near' | 'far';

interface ScheduledGlide { timeMs: number; windowMs: number; target: Target; }

interface ActiveGlide {
  idx: number;
  target: Target;
  startMs: number;
  deadlineMs: number;
  resolved: boolean;
  wobbled: boolean;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const nose = lm[0], le = lm[7], re = lm[8], ls = lm[11], rs = lm[12];
  if (![nose, le, re, ls, rs].every(vis)) return null;
  return { nose, leftEar: le, rightEar: re, leftShoulder: ls, rightShoulder: rs };
}

function _phaseWindow(t: number): number {
  if (t < GAME.PHASE1_END_MS) return GAME.WINDOW_MS_PHASE1;
  if (t < GAME.PHASE2_END_MS) return GAME.WINDOW_MS_PHASE2;
  return GAME.WINDOW_MS_PHASE3;
}

function _buildBaseSchedule(): ScheduledGlide[] {
  const n = GAME.GLIDE_COUNT;
  const start = 500;
  const end = GAME.FINALE_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledGlide[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_PHASE1 + 200;
    const gap = nextT - times[i];
    const windowMs = Math.max(300, Math.min(_phaseWindow(times[i]), Math.round(gap * 0.6)));
    const target: Target = i % 2 === 0 ? 'far' : 'near';
    out.push({ timeMs: times[i], windowMs, target });
  }
  return out;
}

function _buildFinaleSchedule(): ScheduledGlide[] {
  const n = GAME.FINALE_GLIDE_COUNT;
  const span = GAME.FINALE_END_MS - GAME.FINALE_START_MS;
  const out: ScheduledGlide[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FINALE_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.FINALE_WINDOW_FIRST + (GAME.FINALE_WINDOW_LAST - GAME.FINALE_WINDOW_FIRST) * frac);
    const target: Target = i % 2 === 0 ? 'far' : 'near';
    out.push({ timeMs: t, windowMs, target });
  }
  return out;
}

function _targetReached(target: Target, noseZDelta: number, bl: Baseline): boolean {
  // MediaPipe Pose z: smaller = closer to camera. 'far' = chin-back (moves
  // away from camera, z increases). 'near' = chin-forward (moves toward
  // camera, z decreases).
  return target === 'far' ? noseZDelta > bl.depthReach : noseZDelta < -bl.depthReach;
}

export interface ActivityCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (baseline: Baseline) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let bl: Baseline | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let mode: 'base' | 'finale' | 'idle' = 'base';
  let finaleChecked = false;

  let baseSchedule: ScheduledGlide[] = [];
  let baseIdx = 0;
  let activeGlide: ActiveGlide | null = null;

  let finaleSchedule: ScheduledGlide[] = [];
  let finaleIdx = 0;
  let activeFinale: ActiveGlide | null = null;

  const noseZEma = { z: 0, primed: false };

  let cleanGlidesCompleted = 0;
  let glidesMissedOrOffCentre = 0;
  let tiltOrTurnFaults = 0;
  let fireflyLampsCollected = 0;
  let finaleGlidesCompleted = 0;
  let earlyGlides = 0;
  let lateGlides = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    mode = 'base';
    finaleChecked = false;

    baseSchedule = _buildBaseSchedule();
    baseIdx = 0;
    activeGlide = null;

    finaleSchedule = _buildFinaleSchedule();
    finaleIdx = 0;
    activeFinale = null;

    noseZEma.z = 0; noseZEma.primed = false;

    cleanGlidesCompleted = 0;
    glidesMissedOrOffCentre = 0;
    tiltOrTurnFaults = 0;
    fireflyLampsCollected = 0;
    finaleGlidesCompleted = 0;
    earlyGlides = 0;
    lateGlides = 0;

    cleanStreak = 0;
    longestCleanStreak = 0;
    segmentCount = 0;
    windowMissRun = 0;
    longestWindowMissRun = 0;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanGlide() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_FOR_LAMP) {
      if (fireflyLampsCollected < GAME.MAX_LAMPS) {
        fireflyLampsCollected++;
        sfxLampCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _resolveGlideClean(a: ActiveGlide) {
    cleanGlidesCompleted++;
    if (a.idx < 10) earlyGlides++; else lateGlides++;
    _onCleanGlide();
    sfxGlideScored();
    a.resolved = true;
  }

  function _resolveGlideMiss(a: ActiveGlide) {
    glidesMissedOrOffCentre++;
    _breakStreak();
    a.resolved = true;
  }

  function _activateGlide(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeGlide = {
      idx, target: s.target, startMs: now, deadlineMs: now + s.windowMs, resolved: false, wobbled: false,
    };
    sfxLampAppear();
  }

  function _processBase(noseZDelta: number, centreOk: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeGlide && !activeGlide.resolved) _resolveGlideMiss(activeGlide);
      _activateGlide(baseIdx, now);
      baseIdx++;
    }
    const a = activeGlide;
    if (!a || a.resolved) return;

    const reached = _targetReached(a.target, noseZDelta, bl);
    if (reached && centreOk) {
      _resolveGlideClean(a);
      return;
    }
    if (reached && !centreOk && !a.wobbled) {
      a.wobbled = true;
      tiltOrTurnFaults++;
      sfxTiltTurnFault();
    }
    if (now >= a.deadlineMs) {
      _resolveGlideMiss(a);
    }
  }

  function _activateFinale(idx: number, now: number) {
    const s = finaleSchedule[idx];
    activeFinale = {
      idx, target: s.target, startMs: now, deadlineMs: now + s.windowMs, resolved: false, wobbled: false,
    };
    sfxLampAppear();
  }

  function _processFinale(noseZDelta: number, centreOkTight: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (finaleIdx < finaleSchedule.length && finaleSchedule[finaleIdx].timeMs <= elapsed) {
      if (activeFinale && !activeFinale.resolved) activeFinale.resolved = true;
      _activateFinale(finaleIdx, now);
      finaleIdx++;
    }
    const u = activeFinale;
    if (!u || u.resolved) return;

    const reached = _targetReached(u.target, noseZDelta, bl);
    if (reached && centreOkTight) {
      finaleGlidesCompleted++;
      sfxGlideScored();
      u.resolved = true;
      return;
    }
    if (reached && !centreOkTight && !u.wobbled) {
      u.wobbled = true;
      tiltOrTurnFaults++;
      sfxTiltTurnFault();
    }
    if (now >= u.deadlineMs) {
      u.resolved = true;
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanGlidesCompleted * GAME.PTS_GLIDE));
    const bonusScore = fireflyLampsCollected * GAME.PTS_LAMP + finaleGlidesCompleted * GAME.PTS_FINALE_GLIDE;
    return {
      cleanGlidesCompleted, glidesMissedOrOffCentre, tiltOrTurnFaults, fireflyLampsCollected,
      finaleGlidesCompleted, longestCleanStreak, consecutiveMissedLampWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyGlides, lateGlides,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The lamps hold steady. A quiet, precise line, all the way to the festival night.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);
    drawBackgroundDancers(ctx, w, h, now);

    let noseZDelta = 0;
    let centreOk = true;
    let tiltOrTurnActive = false;
    let roles: LandmarkRoles | null = null;
    let nosePos: Vec2 = { x: 0.5, y: 0.5 };

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        nosePos = { x: roles.nose.x, y: roles.nose.y };
        const rawZ = roles.nose.z || 0;
        if (!noseZEma.primed) { noseZEma.z = rawZ; noseZEma.primed = true; }
        else { noseZEma.z = GAME.EMA_NOSE * rawZ + (1 - GAME.EMA_NOSE) * noseZEma.z; }
        noseZDelta = noseZEma.z - bl.noseZNeutral;

        const shoulderMidX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
        const noseOffset = roles.nose.x - shoulderMidX;
        const lateralDrift = Math.abs(noseOffset - bl.noseXOffsetNeutral) > bl.shoulderW * GAME.CENTRED_TOL_K;

        const earLevel = roles.leftEar.y - roles.rightEar.y;
        const tiltTolK = mode === 'finale' ? GAME.FINALE_TILT_TOL_K : GAME.TILT_TOL_K;
        const tiltFault = Math.abs(earLevel - bl.earLevelBaseline) > bl.shoulderW * tiltTolK;

        const earSepX = Math.abs(roles.leftEar.x - roles.rightEar.x);
        const turnShrink = (bl.earSepXBaseline - earSepX) / bl.earSepXBaseline;
        const turnTolK = mode === 'finale' ? GAME.FINALE_TURN_SHRINK_TOL : GAME.TURN_SHRINK_TOL;
        const turnFault = turnShrink > turnTolK;

        tiltOrTurnActive = tiltFault || turnFault;
        centreOk = !lateralDrift && !tiltFault && !turnFault;
      }
    }

    // The Ras Lila Finale — evaluated exactly once, unconditionally, at 0:20.
    if (!finaleChecked && elapsed >= GAME.FINALE_START_MS) {
      finaleChecked = true;
      if (activeGlide && !activeGlide.resolved) _resolveGlideMiss(activeGlide);
      mode = 'finale';
      sfxFinaleStart();
      speak('The ensemble swells. Hold the line, quick and precise.', 'high');
    }

    if (mode === 'base' && roles) {
      _processBase(noseZDelta, centreOk, now, elapsed);
    } else if (mode === 'finale' && roles) {
      _processFinale(noseZDelta, centreOk, now, elapsed);
      if (finaleIdx >= finaleSchedule.length && (!activeFinale || activeFinale.resolved)) {
        mode = 'idle';
      }
    }

    if (mode === 'finale') drawFinalePulse(ctx, w, h, now);

    const activeTarget = mode === 'finale' ? activeFinale : mode === 'base' ? activeGlide : null;
    if (activeTarget && !activeTarget.resolved) {
      const needleFrac = Math.max(-1, Math.min(1, -noseZDelta / (bl.depthReach * 2)));
      drawGlideGauge(
        ctx, w, h, needleFrac, activeTarget.target,
        now - activeTarget.startMs, activeTarget.deadlineMs - activeTarget.startMs, false,
      );
      if (roles) drawChinLampIcon(ctx, nosePos, w, h, true);
    }

    drawTiltTurnFaultLight(ctx, w * 0.5, h * 0.9, !!roles && tiltOrTurnActive);
    drawLampTally(ctx, w, fireflyLampsCollected, GAME.MAX_LAMPS);

    const label = mode === 'finale'
      ? `Ras Lila Finale · ${finaleGlidesCompleted}/${GAME.FINALE_GLIDE_COUNT}`
      : `The Ras Lila of Manipur · glide ${Math.min(cleanGlidesCompleted + glidesMissedOrOffCentre, GAME.GLIDE_COUNT)}/${GAME.GLIDE_COUNT}`;
    drawGlideProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      glidesText: `${cleanGlidesCompleted}/${GAME.GLIDE_COUNT}`,
      streakText: `${cleanStreak}`,
      lampsText: `${fireflyLampsCollected}/${GAME.MAX_LAMPS}`,
      finaleActive: mode === 'finale',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanGlidesCompleted,
      countTotal: GAME.GLIDE_COUNT,
      streakLit: cleanStreak % GAME.STREAK_FOR_LAMP,
      streakSize: GAME.STREAK_FOR_LAMP,
      bonusCount: fireflyLampsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(baseline: Baseline) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      bl = baseline;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', glidesText: `0/${GAME.GLIDE_COUNT}`, streakText: '0',
        lampsText: `0/${GAME.MAX_LAMPS}`, finaleActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.GLIDE_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_FOR_LAMP,
        bonusCount: 0,
      });

      speak('Glide your chin straight back and straight forward, on the centre line, head still.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
    },

    resume() {
      if (!running) return;
      clock.resume();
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
