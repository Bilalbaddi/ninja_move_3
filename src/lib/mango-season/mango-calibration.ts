// mango-calibration.ts — the one calibration gate every Mango Season level uses.
//
// The same flow as Stapu Champion's, plus the source document's one extra
// step: "I stand tall for the camera check, then raise both arms once so the
// camera learns how high I can reach."
//
//   1. stand    whole body in view, room above for the mango, standing tall,
//               arms relaxed. All checks pass together for 1000 ms (a
//               HoldTracker with a 250 ms grace). The body is measured here.
//   2. reach    "Raise both arms straight up, as high as you can." Both
//               wrists high above the head, heels down, held 800 ms. If the
//               reach cannot be read in REACH_TIMEOUT_MS it is estimated from
//               the body, so calibration can never hang here.
//   3. down     "Arms down." Then a beep, onLocked(), a 3-2-1 on the canvas,
//               and onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, SPAN_OF_STATURE, ankleMidY, bodySizes, bodySpan, hipMidX, hipMidY,
  insideFrame, kneeInwardLL, kneeMidY, leftDirOf, median, shoulderMidX, shoulderMidY, vis,
  type Lm, type VisibleFrame,
} from './mango-geometry';
import { MANGO_ABOVE_REACH_LL, MANGO_RADIUS_LL } from './mango-round';
import { drawBodyLight, drawMangoCountdown } from './mango-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, playReachChime, speak } from './mango-audio';
import type { MangoCalibration, MangoFrameCallback } from './mango-types';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
export const REACH_HOLD_MS = 800;
export const REACH_TIMEOUT_MS = 20000;
/** Arms down: wait for it at most this long. */
export const DOWN_MAX_MS = 2500;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Shoulder mid-point within this share of TR sideways of the hip mid-point. */
export const TALL_TRUNK_TR = 0.2;
/** Feet apart sideways between these, LL. */
export const FEET_MIN_LL = 0.04;
export const FEET_MAX_LL = 0.5;
/** Feet level within this, LL. */
export const FEET_LEVEL_LL = 0.08;
/** Arms relaxed: each wrist below its shoulder by at least this share of TR. */
export const ARMS_DOWN_TR = 0.35;
/** Reach: each wrist above the nose by at least this, LL. */
export const REACH_ABOVE_NOSE_LL = 0.2;
/** Reach: heels down, each ankle within this of where it stood, LL. */
export const REACH_HEELS_LL = 0.05;
/** The arm, shoulder to wrist reaching straight up, is about this long, LL (used only to estimate). */
export const ARM_EST_LL = 0.62;
/** Sideways room the player needs either side of the hips, LL. */
export const SIDE_ROOM_LL = 0.45;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;
/** Minimum body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.28;

export const COUNTDOWN_LINE = 'Jump for the glowing mango';

export const MSG_NO_BODY = 'Step in front of the camera. Stand three metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_STEP_BACK = 'Step back a little, so the mango fits above you.';
export const MSG_MIDDLE = 'Step to the middle.';
export const MSG_TALL = 'Stand tall, feet under your hips.';
export const MSG_ARMS = 'Let your arms hang relaxed.';
export const MSG_HOLD = 'Hold still…';
export const MSG_RAISE = 'Now raise both arms straight up, as high as you can.';
export const MSG_HANDS_VIEW = 'Step back a little, so your raised hands stay in view.';
export const MSG_HEELS = 'Keep your heels on the floor.';
export const MSG_REACH_HOLD = 'Reach high… hold…';
export const MSG_DOWN = 'Arms down. Get ready.';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room for the mango', 'Standing tall', 'Arms relaxed', 'Arms raised high'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface MangoCalibrationCallbacks {
  onComplete: (cal: MangoCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: MangoFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface MangoCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface MangoCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. */
  countdownLine?: string;
}

/** The result of the stand checks on one (smoothed) frame. */
export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Where the top of the mango would hang for a reach line `reachY`, raw y. */
export function mangoTopY(reachY: number, LL: number): number {
  return reachY - (MANGO_ABOVE_REACH_LL + MANGO_RADIUS_LL) * LL;
}

/** Run the five stand checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame): GateResult {
  const checks = [false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: MSG_NO_BODY };

  const upper = [IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP];
  const lower = [IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE];
  const upperOk = upper.every(i => vis(lm[i]) >= CALIB_VIS);
  const lowerOk = lower.every(i => vis(lm[i]) >= CALIB_VIS);
  const inFrame = insideFrame(lm[IDX.NOSE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.L_ANKLE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.R_ANKLE], vf, FRAME_MARGIN);
  checks[0] = upperOk && lowerOk && inFrame;

  const sizes = bodySizes(lm, aspect);
  checks[1] = bodySpan(lm) >= MIN_BODY_SPAN;

  // Room above for the mango (from an estimated reach) and room either side.
  const estReach = shoulderMidY(lm) - ARM_EST_LL * sizes.LL;
  const topOk = mangoTopY(estReach, sizes.LL) >= vf.y0 + 0.005;
  const half = (SIDE_ROOM_LL * sizes.LL) / aspect;
  const hx = hipMidX(lm);
  const narrow = vf.x1 - vf.x0 < 2 * half + 0.06;
  const sideOk = hx - half >= vf.x0 + 0.03 && hx + half <= vf.x1 - 0.03;
  checks[2] = topOk && sideOk && !narrow;

  const trunkOff = Math.abs(shoulderMidX(lm) - hx) * aspect;
  const feetDx = (Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect) / sizes.LL;
  const feetDy = Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / sizes.LL;
  checks[3] = trunkOff <= TALL_TRUNK_TR * sizes.TR && feetDx >= FEET_MIN_LL && feetDx <= FEET_MAX_LL && feetDy <= FEET_LEVEL_LL;

  const shoulderY = shoulderMidY(lm);
  const wristDown = (i: number) => vis(lm[i]) < CALIB_VIS || lm[i].y >= shoulderY + ARMS_DOWN_TR * sizes.TR;
  checks[4] = wristDown(IDX.L_WRIST) && wristDown(IDX.R_WRIST);

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : MSG_NO_BODY;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = !topOk || narrow ? MSG_STEP_BACK : MSG_MIDDLE;
  else if (!checks[3]) message = MSG_TALL;
  else if (!checks[4]) message = MSG_ARMS;
  return { checks, message };
}

export interface ReachResult {
  pass: boolean;
  message: string;
}

/** The arms-up check on one (smoothed) frame. Pure. */
export function evaluateReach(
  lm: readonly Lm[] | null, LL: number, floorL: number, floorR: number, vf: VisibleFrame,
): ReachResult {
  if (!lm || lm.length < 33) return { pass: false, message: MSG_NO_BODY };
  const l = lm[IDX.L_WRIST];
  const r = lm[IDX.R_WRIST];
  const noseY = lm[IDX.NOSE].y;
  const seen = vis(l) >= CALIB_VIS && vis(r) >= CALIB_VIS;
  const high = (w: Lm) => (noseY - w.y) / LL >= REACH_ABOVE_NOSE_LL;
  if (!seen || !high(l) || !high(r)) {
    // Hands raised past the top of the picture: the camera cannot see them.
    const gone = (w: Lm) => w.y <= vf.y0 + 0.01 || vis(w) < CALIB_VIS;
    if (seen === false && gone(l) && gone(r) && vis(lm[IDX.NOSE]) >= CALIB_VIS) return { pass: false, message: MSG_HANDS_VIEW };
    return { pass: false, message: MSG_RAISE };
  }
  if (l.y <= vf.y0 + 0.01 || r.y <= vf.y0 + 0.01) return { pass: false, message: MSG_HANDS_VIEW };
  const heels = (floorL - lm[IDX.L_ANKLE].y) / LL <= REACH_HEELS_LL && (floorR - lm[IDX.R_ANKLE].y) / LL <= REACH_HEELS_LL;
  if (!heels) return { pass: false, message: MSG_HEELS };
  return { pass: true, message: MSG_REACH_HOLD };
}

export function createMangoCalibrationEngine(
  callbacks: MangoCalibrationCallbacks,
  options: MangoCalibrationOptions = {},
): MangoCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const reachHold = new HoldTracker(REACH_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'reach' | 'down' | 'countdown' = 'idle';
  let startMs = 0;
  let stageMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: MangoCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  // Stand-hold samples, for the medians.
  let s: Record<string, number[]> = {};
  let reachSamples: number[] = [];
  let body: Omit<MangoCalibration, 'reachY' | 'reachEstimated' | 'timestamp'> | null = null;

  const KEYS = ['LL', 'SW', 'HW', 'TR', 'fl', 'fr', 'hy', 'ky', 'hx', 'ny', 'span', 'ld', 'kl', 'kr', 'sy'] as const;
  function clearSamples(): void {
    s = {};
    for (const k of KEYS) s[k] = [];
  }
  clearSamples();

  function addSample(lm: readonly Lm[], aspect: number): void {
    const z = bodySizes(lm, aspect);
    s.LL.push(z.LL); s.SW.push(z.SW); s.HW.push(z.HW); s.TR.push(z.TR);
    s.fl.push(lm[IDX.L_ANKLE].y); s.fr.push(lm[IDX.R_ANKLE].y);
    s.hy.push(hipMidY(lm)); s.ky.push(kneeMidY(lm)); s.hx.push(hipMidX(lm));
    s.ny.push(lm[IDX.NOSE].y); s.span.push(ankleMidY(lm) - lm[IDX.NOSE].y);
    s.ld.push(leftDirOf(lm));
    s.kl.push(kneeInwardLL(lm, 'left', aspect, z.LL));
    s.kr.push(kneeInwardLL(lm, 'right', aspect, z.LL));
    s.sy.push(shoulderMidY(lm));
  }

  const med = (k: (typeof KEYS)[number]) => median(s[k]) as number;

  function checklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(CHECK_LABELS.map((label, i) => ({ label, pass: checks[i] ?? false })));
  }

  function emitMessage(msg: string, now: number, spoken = true): void {
    if (spoken) voice.say(msg === MSG_HOLD || msg === MSG_REACH_HOLD ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function measureBody(): void {
    const LL = med('LL');
    body = {
      LL, SW: med('SW'), HW: med('HW'), TR: med('TR'),
      floorL: med('fl'), floorR: med('fr'), ankleFloorY: (med('fl') + med('fr')) / 2,
      hipStandY: med('hy'), kneeStandY: med('ky'), centerX: med('hx'), noseY: med('ny'),
      stature: med('span') / SPAN_OF_STATURE,
      leftDir: med('ld') >= 0 ? 1 : -1,
      kneeBaseL: med('kl'), kneeBaseR: med('kr'),
    };
  }

  function toReach(now: number): void {
    measureBody();
    stage = 'reach';
    stageMs = now;
    reachHold.reset();
    reachSamples = [];
    voice.reset();
    callbacks.onProgressUpdate(0);
    playReachChime();
    emitMessage(MSG_RAISE, now);
  }

  function finishReach(now: number, estimatedFrom: number | null): void {
    const b = body as NonNullable<typeof body>;
    const reachY = estimatedFrom !== null ? estimatedFrom : (median(reachSamples) as number);
    cal = { ...b, reachY, reachEstimated: estimatedFrom !== null, timestamp: Date.now() };
    stage = 'down';
    stageMs = now;
    checklist([true, true, true, true, true, true]);
    callbacks.onProgressUpdate(1);
    emitMessage(MSG_DOWN, now);
    voice.reset();
    speak(MSG_DOWN, 'high');
  }

  function lock(now: number): void {
    playCalibrationBeep();
    callbacks.onLocked();
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: MangoFrameCallback = (raw, ctx, w, h) => {
    if (stage === 'idle') return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();
    if (lm && stage !== 'countdown') {
      try {
        drawBodyLight(ctx, lm, w, h);
      } catch {
        // Decoration only: the gate goes on.
      }
    }

    if (stage === 'countdown') {
      const secLeft = COUNTDOWN_SECS - Math.floor((now - countdownStart) / 1000);
      const cx = ((vf.x0 + vf.x1) / 2) * w;
      const cy = ((vf.y0 + vf.y1) / 2) * h;
      if (secLeft > 0) {
        try {
          drawMangoCountdown(ctx, w, h, secLeft, countdownLine, cx, cy, now - countdownStart);
        } catch {
          // Decoration only: the countdown still runs.
        }
        if (secLeft < lastTick) {
          lastTick = secLeft;
          playCountdownTick();
        }
        return;
      }
      playCountdownGo();
      stage = 'idle';
      callbacks.stopDetectionLoop();
      if (cal) callbacks.onComplete(cal);
      return;
    }

    const elapsed = now - startMs;
    const timer = Math.ceil(elapsed / 1000) + 's';
    if (timer !== lastTimer) {
      lastTimer = timer;
      callbacks.onTimerUpdate(timer);
    }

    if (stage === 'gate') {
      if (elapsed > CALIB_TIMEOUT_MS) {
        stage = 'idle';
        callbacks.stopDetectionLoop();
        callbacks.onTimeout();
        return;
      }
      const gate = evaluateGate(lm, aspect, vf);
      checklist([...gate.checks, false]);
      emitMessage(gate.message, now);
      const pass = gate.checks.every(Boolean);
      const st = hold.update(now, pass);
      if (st.broke || !hold.holding) clearSamples();
      if (pass && lm) addSample(lm, aspect);
      callbacks.onProgressUpdate(st.frac * 0.6);
      if (st.done && s.LL.length > 0) toReach(now);
      return;
    }

    if (stage === 'reach') {
      const b = body as NonNullable<typeof body>;
      const r = evaluateReach(lm, b.LL, b.floorL, b.floorR, vf);
      emitMessage(r.message, now);
      const st = reachHold.update(now, r.pass);
      if (st.broke || !reachHold.holding) reachSamples = [];
      if (r.pass && lm) reachSamples.push((lm[IDX.L_WRIST].y + lm[IDX.R_WRIST].y) / 2);
      callbacks.onProgressUpdate(0.6 + st.frac * 0.4);
      if (st.done && reachSamples.length > 0) {
        playReachChime();
        finishReach(now, null);
      } else if (now - stageMs > REACH_TIMEOUT_MS) {
        // The reach could not be read: estimate it from the body and go on.
        finishReach(now, med('sy') - ARM_EST_LL * b.LL);
      }
      return;
    }

    if (stage === 'down') {
      const shoulderY = lm ? shoulderMidY(lm) : 0;
      const down = !!lm
        && (vis(lm[IDX.L_WRIST]) < CALIB_VIS || lm[IDX.L_WRIST].y > shoulderY)
        && (vis(lm[IDX.R_WRIST]) < CALIB_VIS || lm[IDX.R_WRIST].y > shoulderY);
      if ((down && now - stageMs > 500) || now - stageMs > DOWN_MAX_MS) lock(now);
    }
  };

  return {
    start() {
      stage = 'gate';
      startMs = clock();
      stageMs = startMs;
      lastMs = 0;
      hold.reset();
      reachHold.reset();
      smoother.reset();
      voice.reset();
      clearSamples();
      reachSamples = [];
      body = null;
      cal = null;
      lastChecklist = '';
      lastMessage = '';
      lastTimer = '';
      checklist([false, false, false, false, false, false]);
      callbacks.onMessageUpdate(MSG_NO_BODY);
      lastMessage = MSG_NO_BODY;
      callbacks.onProgressUpdate(0);
      callbacks.onTimerUpdate('');
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      stage = 'idle';
      callbacks.stopDetectionLoop();
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
  };
}
