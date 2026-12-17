// monsoon-calibration.ts — the one calibration gate every Monsoon Lane level uses.
//
// The same flow as Stapu Champion's: standing on both feet, facing the camera,
// the whole body in the visible frame with room to step to either side. All
// checks must pass together for 1000 ms (a HoldTracker with a 250 ms grace,
// so one noisy frame does not reset the hold). The body is measured over the
// hold: the leg length sets the bar's height and the puddle's width fairly for
// the player's size. On lock: a beep, onLocked(), a 3-2-1 on the canvas, then
// onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LANE, LandmarkSmoother, SPAN_OF_STATURE, ankleMidY, bodySizes, bodySpan, hipMidX, hipMidY,
  insideFrame, leftDirOf, median, shoulderMidX, vis,
  type Lm, type VisibleFrame,
} from './monsoon-geometry';
import { drawBodyLight, drawMonsoonCountdown } from './monsoon-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './monsoon-audio';
import type { MonsoonCalibration, MonsoonFrameCallback } from './monsoon-types';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Shoulder mid-point within this share of TR sideways of the hip mid-point. */
export const TALL_TRUNK_TR = 0.2;
/** Feet apart sideways between these, LL. */
export const FEET_MIN_LL = 0.03;
export const FEET_MAX_LL = 0.45;
/** Feet level within this, LL. */
export const FEET_LEVEL_LL = 0.08;
/**
 * Facing the camera: shoulder width at least this share of leg length. Facing
 * the phone it reads about 0.35 to 0.5; side-on about 0.1. Kept low so narrow
 * shoulders always pass.
 */
export const FACING_SW_LL = 0.25;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;
/** Minimum body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.28;

export const COUNTDOWN_LINE = 'Step over the puddles';

export const MSG_NO_BODY = 'Step in front of the camera. Stand two metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_ROOM = 'Step back a little, so there is room to step to either side.';
export const MSG_MIDDLE = 'Step to the middle.';
export const MSG_FACE = 'Turn to face the camera.';
export const MSG_TALL = 'Stand tall, feet together under your hips.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room to step either side', 'Facing the camera', 'Standing tall'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface MonsoonCalibrationCallbacks {
  onComplete: (cal: MonsoonCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: MonsoonFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface MonsoonCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What a level may change in the gate: its words, and how much room either side it needs. */
export interface MonsoonGateOptions {
  /** Sideways room either side of the hips, LL (LANE.ROOM_U, for stepping across, when left out). */
  roomU?: number;
  /** "Step in front of the camera ..." (MSG_NO_BODY when left out). */
  noBodyMessage?: string;
  /** "Step back a little ..." when there is no room (MSG_ROOM when left out). */
  roomMessage?: string;
  /** "Stand tall ..." (MSG_TALL when left out). */
  tallMessage?: string;
  /** The checklist's labels (CHECK_LABELS when left out). */
  labels?: readonly string[];
}

export interface MonsoonCalibrationOptions extends MonsoonGateOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. */
  countdownLine?: string;
}

/** The result of the checks on one (smoothed) frame. */
export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the five checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, opts: MonsoonGateOptions = {}): GateResult {
  const checks = [false, false, false, false, false];
  const noBody = opts.noBodyMessage ?? MSG_NO_BODY;
  if (!lm || lm.length < 33) return { checks, message: noBody };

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

  // Room either side for the steps and the puddle between them.
  const half = ((opts.roomU ?? LANE.ROOM_U) * sizes.LL) / aspect;
  const hx = hipMidX(lm);
  const narrow = vf.x1 - vf.x0 < 2 * half + 0.04;
  const sideOk = hx - half >= vf.x0 + 0.02 && hx + half <= vf.x1 - 0.02;
  checks[2] = sideOk && !narrow;

  checks[3] = sizes.LL > 0 && sizes.SW / sizes.LL >= FACING_SW_LL;

  const trunkOff = Math.abs(shoulderMidX(lm) - hx) * aspect;
  const feetDx = (Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect) / sizes.LL;
  const feetDy = Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / sizes.LL;
  checks[4] = trunkOff <= TALL_TRUNK_TR * sizes.TR && feetDx >= FEET_MIN_LL && feetDx <= FEET_MAX_LL && feetDy <= FEET_LEVEL_LL;

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : noBody;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = narrow ? opts.roomMessage ?? MSG_ROOM : MSG_MIDDLE;
  else if (!checks[3]) message = MSG_FACE;
  else if (!checks[4]) message = opts.tallMessage ?? MSG_TALL;
  return { checks, message };
}

export function createMonsoonCalibrationEngine(
  callbacks: MonsoonCalibrationCallbacks,
  options: MonsoonCalibrationOptions = {},
): MonsoonCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const labels = options.labels ?? CHECK_LABELS;
  const noBody = options.noBodyMessage ?? MSG_NO_BODY;
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'countdown' = 'idle';
  let startMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: MonsoonCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  // Hold samples, for the medians.
  let s: Record<string, number[]> = {};
  const KEYS = ['LL', 'SW', 'HW', 'TR', 'fl', 'fr', 'hy', 'hx', 'ny', 'span', 'ld'] as const;
  function clearSamples(): void {
    s = {};
    for (const k of KEYS) s[k] = [];
  }
  clearSamples();

  function addSample(lm: readonly Lm[], aspect: number): void {
    const z = bodySizes(lm, aspect);
    s.LL.push(z.LL); s.SW.push(z.SW); s.HW.push(z.HW); s.TR.push(z.TR);
    s.fl.push(lm[IDX.L_ANKLE].y); s.fr.push(lm[IDX.R_ANKLE].y);
    s.hy.push(hipMidY(lm)); s.hx.push(hipMidX(lm));
    s.ny.push(lm[IDX.NOSE].y); s.span.push(ankleMidY(lm) - lm[IDX.NOSE].y);
    s.ld.push(leftDirOf(lm));
  }

  const med = (k: (typeof KEYS)[number]) => median(s[k]) as number;

  function checklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(labels.map((label, i) => ({ label, pass: checks[i] ?? false })));
  }

  function emitMessage(msg: string, now: number): void {
    voice.say(msg === MSG_HOLD ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function lock(now: number): void {
    cal = {
      LL: med('LL'), SW: med('SW'), HW: med('HW'), TR: med('TR'),
      floorL: med('fl'), floorR: med('fr'), ankleFloorY: (med('fl') + med('fr')) / 2,
      hipStandY: med('hy'), centerX: med('hx'), noseY: med('ny'),
      stature: med('span') / SPAN_OF_STATURE,
      leftDir: med('ld') >= 0 ? 1 : -1,
      timestamp: Date.now(),
    };
    checklist([true, true, true, true, true]);
    callbacks.onProgressUpdate(1);
    playCalibrationBeep();
    callbacks.onLocked();
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: MonsoonFrameCallback = (raw, ctx, w, h) => {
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
          drawMonsoonCountdown(ctx, w, h, secLeft, countdownLine, cx, cy, now - countdownStart);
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
    if (elapsed > CALIB_TIMEOUT_MS) {
      stage = 'idle';
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      return;
    }
    const gate = evaluateGate(lm, aspect, vf, options);
    checklist(gate.checks);
    emitMessage(gate.message, now);
    const pass = gate.checks.every(Boolean);
    const st = hold.update(now, pass);
    if (st.broke || !hold.holding) clearSamples();
    if (pass && lm) addSample(lm, aspect);
    callbacks.onProgressUpdate(st.frac);
    if (st.done && s.LL.length > 0) lock(now);
  };

  return {
    start() {
      stage = 'gate';
      startMs = clock();
      lastMs = 0;
      hold.reset();
      smoother.reset();
      voice.reset();
      clearSamples();
      cal = null;
      lastChecklist = '';
      lastMessage = '';
      lastTimer = '';
      checklist([false, false, false, false, false]);
      callbacks.onMessageUpdate(noBody);
      lastMessage = noBody;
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
