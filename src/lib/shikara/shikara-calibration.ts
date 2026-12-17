// shikara-calibration.ts — the one calibration gate every Shikara on Dal Lake
// level uses.
//
// The same flow as Stapu Champion's and Monsoon Lane's: the checks must pass
// together for 1000 ms (a HoldTracker with a 250 ms grace, so one noisy frame
// does not reset the hold), and the body is measured over the hold. Here the
// player sits facing the camera, the whole body in view, both hands together
// at the chest as if gripping a paddle (the source: "I take the position for
// the level and hold both hands together in front of my chest ... The camera
// checks that my whole body is in view."). The shoulder width and the trunk
// set how far a stroke must sweep, fairly for the player's size; the trunk's
// tilt at rest is the upright every stroke is read against. On lock: a
// santoor note, onLocked(), a 3-2-1 on the canvas, then onComplete(cal).
//
// Level 3 (the Floating Market) has no chair, so its camera check is taken
// standing tall (posture 'standing'): the gap from the hips down to the knees
// there is the standing thigh the held sit is read against, and the player
// sinks into the sit only when each stretch is called, so the check never
// makes anyone hold it.

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleMidY, finiteLm, handsReading, hipMidX, hipMidY, insideFrame, kneeMidY, leftDirOf,
  median, seatedSizes, shoulderMidY, trunkLeanDeg, trunkTipDeg, vis,
  type Lm, type VisibleFrame,
} from './shikara-geometry';
import { drawBodyLight, drawShikaraCountdown } from './shikara-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './shikara-audio';
import type { ShikaraCalibration, ShikaraFrameCallback } from './shikara-types';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Minimum seated body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.22;
/**
 * Facing the camera: shoulder width at least this share of the trunk. Facing
 * the phone it reads about 0.7 to 0.9; side-on about 0.2.
 */
export const FACING_SW_TR = 0.45;
/** Sitting: the knees no lower than this many trunk heights under the hips (standing reads about 0.9). */
export const SEATED_KNEE_TRV = 0.62;
/** Standing tall (Level 3): the knees at least this many trunk heights under the hips. */
export const STANDING_KNEE_TRV = 0.7;
/** The shins hang down: the ankles at least this far under the knees, trunk heights. */
export const SHIN_MIN_TRV = 0.3;
/** Feet level within this, trunk heights. */
export const FEET_LEVEL_TRV = 0.14;
/** Sideways room the paddle needs either side of the hips, shoulder widths. */
export const ROOM_SW = 1.3;
/** Hands at the chest: the wrists' mid-point within these (body frame), wrists no further apart than this. */
export const CHEST_U = 0.55;
export const CHEST_V_MIN = -0.25;
export const CHEST_V_MAX = 0.72;
export const CHEST_GAP_SW = 0.95;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;

export const COUNTDOWN_LINE = 'Paddle where the arrow shows';

export const MSG_NO_BODY = 'Sit facing the camera, two to three metres back, your whole body in view.';
export const MSG_FEET = 'Move back a little until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_ROOM = 'Move the chair a little toward the middle, so there is room to paddle either side.';
export const MSG_FACE = 'Turn to face the camera.';
export const MSG_SIT = 'Sit on the chair, both feet flat on the floor.';
export const MSG_HANDS = 'Hold both hands together in front of your chest, like gripping a paddle.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'Room to paddle either side', 'Facing the camera', 'Sitting, feet on the floor', 'Hands at your chest'] as const;

/** Level 3: the camera check taken standing tall, no chair. */
export const MSG_NO_BODY_STANDING = 'Stand facing the camera, two to three metres back, your whole body in view.';
export const MSG_ROOM_STANDING = 'Step a little toward the middle, so there is room to paddle either side.';
export const MSG_STAND = 'Stand tall, feet hip-width apart, both feet on the floor.';
export const CHECK_LABELS_STANDING = ['Whole body in view', 'Distance OK', 'Room to paddle either side', 'Facing the camera', 'Standing tall, feet on the floor', 'Hands at your chest'] as const;

/** How the camera check is taken: seated on the chair (Levels 1 and 2) or standing tall (Level 3). */
export type ShikaraCalibPosture = 'seated' | 'standing';

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface ShikaraCalibrationCallbacks {
  onComplete: (cal: ShikaraCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  /** The gate has locked: the body is measured (the countdown follows). */
  onLocked: (cal: ShikaraCalibration) => void;
  startDetectionLoop: (cb: ShikaraFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface ShikaraCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface ShikaraCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. */
  countdownLine?: string;
  /** Seated on the chair (the default) or standing tall (Level 3). */
  posture?: ShikaraCalibPosture;
}

export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the six checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, posture: ShikaraCalibPosture = 'seated'): GateResult {
  const standing = posture === 'standing';
  const noBody = standing ? MSG_NO_BODY_STANDING : MSG_NO_BODY;
  const checks = [false, false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: noBody };

  const upper = [IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP, IDX.L_WRIST, IDX.R_WRIST];
  const lower = [IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE];
  const finite = [...upper, ...lower].every(i => finiteLm(lm[i]));
  if (!finite) return { checks, message: noBody };
  const upperOk = upper.every(i => vis(lm[i]) >= CALIB_VIS);
  const lowerOk = lower.every(i => vis(lm[i]) >= CALIB_VIS);
  const inFrame = insideFrame(lm[IDX.NOSE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.L_ANKLE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.R_ANKLE], vf, FRAME_MARGIN);
  checks[0] = upperOk && lowerOk && inFrame;

  const z = seatedSizes(lm, aspect);
  checks[1] = ankleMidY(lm) - lm[IDX.NOSE].y >= MIN_BODY_SPAN;

  // Room either side for the paddle's sweep.
  const half = (ROOM_SW * z.SW) / Math.max(1e-6, aspect);
  const hx = hipMidX(lm);
  const narrow = vf.x1 - vf.x0 < 2 * half + 0.04;
  checks[2] = !narrow && hx - half >= vf.x0 + 0.01 && hx + half <= vf.x1 - 0.01;

  checks[3] = z.TR > 0 && z.SW / z.TR >= FACING_SW_TR;

  const TRv = Math.max(1e-6, z.TRv);
  const kneeDrop = (kneeMidY(lm) - hipMidY(lm)) / TRv;
  const shin = (ankleMidY(lm) - kneeMidY(lm)) / TRv;
  const feetLevel = Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / TRv;
  const postureOk = standing ? kneeDrop >= STANDING_KNEE_TRV : kneeDrop <= SEATED_KNEE_TRV;
  checks[4] = z.TRv > 0 && postureOk && shin >= SHIN_MIN_TRV && feetLevel <= FEET_LEVEL_TRV;

  const hands = handsReading(lm, { SW: z.SW, TRv, leftDir: leftDirOf(lm) }, aspect);
  checks[5] = Math.abs(hands.mu) <= CHEST_U && hands.mv >= CHEST_V_MIN && hands.mv <= CHEST_V_MAX && hands.gap <= CHEST_GAP_SW;

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : noBody;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = standing ? MSG_ROOM_STANDING : MSG_ROOM;
  else if (!checks[3]) message = MSG_FACE;
  else if (!checks[4]) message = standing ? MSG_STAND : MSG_SIT;
  else if (!checks[5]) message = MSG_HANDS;
  return { checks, message };
}

export function createShikaraCalibrationEngine(
  callbacks: ShikaraCalibrationCallbacks,
  options: ShikaraCalibrationOptions = {},
): ShikaraCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const posture: ShikaraCalibPosture = options.posture ?? 'seated';
  const labels: readonly string[] = posture === 'standing' ? CHECK_LABELS_STANDING : CHECK_LABELS;
  const firstMessage = posture === 'standing' ? MSG_NO_BODY_STANDING : MSG_NO_BODY;
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'countdown' = 'idle';
  let startMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: ShikaraCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  const KEYS = ['SW', 'HW', 'TR', 'TRv', 'hx', 'hy', 'sy', 'ky', 'fl', 'fr', 'ny', 'hu', 'hv', 'tip', 'lean', 'ld'] as const;
  let s: Record<string, number[]> = {};
  function clearSamples(): void {
    s = {};
    for (const k of KEYS) s[k] = [];
  }
  clearSamples();

  function addSample(lm: readonly Lm[], aspect: number): void {
    const z = seatedSizes(lm, aspect);
    const ld = leftDirOf(lm);
    const hands = handsReading(lm, { SW: z.SW, TRv: z.TRv, leftDir: ld }, aspect);
    s.SW.push(z.SW); s.HW.push(z.HW); s.TR.push(z.TR); s.TRv.push(z.TRv);
    s.hx.push(hipMidX(lm)); s.hy.push(hipMidY(lm)); s.sy.push(shoulderMidY(lm)); s.ky.push(kneeMidY(lm));
    s.fl.push(lm[IDX.L_ANKLE].y); s.fr.push(lm[IDX.R_ANKLE].y); s.ny.push(lm[IDX.NOSE].y);
    s.hu.push(hands.mu); s.hv.push(hands.mv);
    s.tip.push(trunkTipDeg(lm, aspect, ld)); s.lean.push(trunkLeanDeg(lm, aspect, ld));
    s.ld.push(ld);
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
      SW: med('SW'), HW: med('HW'), TR: med('TR'), TRv: med('TRv'),
      hipX: med('hx'), hipY: med('hy'), shoulderY: med('sy'), kneeY: med('ky'),
      floorL: med('fl'), floorR: med('fr'), noseY: med('ny'),
      homeU: med('hu'), homeV: med('hv'),
      tip0: med('tip'), lean0: med('lean'),
      leftDir: med('ld') >= 0 ? 1 : -1,
      timestamp: Date.now(),
    };
    checklist([true, true, true, true, true, true]);
    callbacks.onProgressUpdate(1);
    playCalibrationBeep();
    callbacks.onLocked(cal);
    stage = 'countdown';
    countdownStart = now;
    lastTick = COUNTDOWN_SECS + 1;
  }

  const onFrame: ShikaraFrameCallback = (raw, ctx, w, h) => {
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
          drawShikaraCountdown(ctx, w, h, secLeft, countdownLine, cx, cy, now - countdownStart, (vf.x1 - vf.x0) * w);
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
    const gate = evaluateGate(lm, aspect, vf, posture);
    checklist(gate.checks);
    emitMessage(gate.message, now);
    const pass = gate.checks.every(Boolean);
    const st = hold.update(now, pass);
    if (st.broke || !hold.holding) clearSamples();
    if (pass && lm) addSample(lm, aspect);
    callbacks.onProgressUpdate(st.frac);
    if (st.done && s.SW.length > 0) lock(now);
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
      checklist([false, false, false, false, false, false]);
      callbacks.onMessageUpdate(firstMessage);
      lastMessage = firstMessage;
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
