// tea-calibration.ts — the one calibration gate every Tea Garden of Darjeeling
// level uses.
//
// The same flow as Stapu Champion's and Shikara's: the checks must pass
// together for 1000 ms (a HoldTracker with a 250 ms grace, so one noisy frame
// does not reset the hold), and the body is measured over the hold. The
// source: "I stand with my feet together. The camera checks my position and
// measures my arm length." So the player stands tall facing the camera, feet
// together, both arms hanging relaxed by the sides (straight arms are what
// the arm length is measured from). The arm length sets how far out the
// leaves glow, fairly for the player's size; the feet's places are where
// they must stay; the shoulders' square reading is what the turn is read
// against. On lock: a flute note, onLocked(), a 3-2-1 on the canvas, then
// onComplete(cal).

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleMidY, armStraightness, finiteLm, handsReading, hipMidX, hipMidY, insideFrame,
  kneeMidY, leftDirOf, median, shoulderMidY, standingSizes, trunkLeanDeg, vis,
  type Lm, type VisibleFrame,
} from './tea-geometry';
import { drawBodyLight, drawTeaCountdown } from './tea-fx';
import { playCalibrationBeep, playCountdownGo, playCountdownTick, speak } from './tea-audio';
import type { TeaCalibration, TeaFrameCallback } from './tea-types';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
export const COUNTDOWN_SECS = 3;
/** Visibility every core point needs at calibration. */
export const CALIB_VIS = 0.5;
/** Minimum standing body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.28;
/** Facing the camera: shoulder width at least this share of the trunk (facing reads about 0.7 to 0.9; side-on about 0.2). */
export const FACING_SW_TR = 0.45;
/** Standing tall: the knees at least this many trunk heights under the hips, the ankles this far under the knees. */
export const STANDING_KNEE_TRV = 0.62;
export const SHIN_MIN_TRV = 0.5;
/** Feet together: the ankles no further apart than this many hip widths (hip-width apart reads about 1). */
export const FEET_TOGETHER_HW = 0.8;
/** Feet level within this, trunk heights. */
export const FEET_LEVEL_TRV = 0.14;
/** Room to reach: this many arm lengths clear either side of the hips, inside the visible picture. */
export const ROOM_ARM = 0.95;
/** Arms relaxed by the sides: each wrist this far down (shoulders 0, hips 1), this near the mid-line (arm lengths), the arm this straight. */
export const ARMS_V_MIN = 0.72;
export const ARMS_U_MAX = 0.75;
export const ARMS_STRAIGHT = 0.86;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;

export const COUNTDOWN_LINE = 'Feet together. Pluck where the leaves glow.';

export const MSG_NO_BODY = 'Stand facing the camera, about three metres back, your whole body in view.';
export const MSG_FEET = 'Step back a little until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_ROOM = 'Step toward the middle, so there is room to reach out either side.';
export const MSG_FACE = 'Turn to face the camera.';
export const MSG_TOGETHER = 'Stand tall with your feet together.';
export const MSG_ARMS = 'Let both arms hang relaxed by your sides.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = [
  'Whole body in view', 'Distance OK', 'Room to reach either side', 'Facing the camera', 'Standing tall, feet together', 'Arms relaxed by your sides',
] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface TeaCalibrationCallbacks {
  onComplete: (cal: TeaCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onTimerUpdate: (text: string) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  /** The gate has locked: the body is measured (the countdown follows). */
  onLocked: (cal: TeaCalibration) => void;
  startDetectionLoop: (cb: TeaFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface TeaCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface TeaCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** The line under the 3-2-1. */
  countdownLine?: string;
}

export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the six checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame): GateResult {
  const checks = [false, false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: MSG_NO_BODY };

  const upper = [IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_ELBOW, IDX.R_ELBOW, IDX.L_HIP, IDX.R_HIP, IDX.L_WRIST, IDX.R_WRIST];
  const lower = [IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE];
  const finite = [...upper, ...lower].every(i => finiteLm(lm[i]));
  if (!finite) return { checks, message: MSG_NO_BODY };
  const upperOk = upper.every(i => vis(lm[i]) >= CALIB_VIS);
  const lowerOk = lower.every(i => vis(lm[i]) >= CALIB_VIS);
  const inFrame = insideFrame(lm[IDX.NOSE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.L_ANKLE], vf, FRAME_MARGIN)
    && insideFrame(lm[IDX.R_ANKLE], vf, FRAME_MARGIN);
  checks[0] = upperOk && lowerOk && inFrame;

  const z = standingSizes(lm, aspect);
  checks[1] = ankleMidY(lm) - lm[IDX.NOSE].y >= MIN_BODY_SPAN;

  // Room either side for the reach out to the leaves.
  const half = (ROOM_ARM * z.arm) / Math.max(1e-6, aspect);
  const hx = hipMidX(lm);
  const narrow = vf.x1 - vf.x0 < 2 * half + 0.04;
  checks[2] = !narrow && hx - half >= vf.x0 + 0.01 && hx + half <= vf.x1 - 0.01;

  checks[3] = z.TR > 0 && z.SW / z.TR >= FACING_SW_TR;

  const TRv = Math.max(1e-6, z.TRv);
  const kneeDrop = (kneeMidY(lm) - hipMidY(lm)) / TRv;
  const shin = (ankleMidY(lm) - kneeMidY(lm)) / TRv;
  const feetLevel = Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / TRv;
  const gap = (Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect) / Math.max(1e-6, z.HW);
  checks[4] = z.TRv > 0 && kneeDrop >= STANDING_KNEE_TRV && shin >= SHIN_MIN_TRV && feetLevel <= FEET_LEVEL_TRV && gap <= FEET_TOGETHER_HW;

  const leftDir = leftDirOf(lm);
  const hands = handsReading(lm, { arm: z.arm, TRv, leftDir }, aspect);
  const hangs = (w: { u: number; v: number }) => w.v >= ARMS_V_MIN && Math.abs(w.u) <= ARMS_U_MAX;
  checks[5] = hangs(hands.left) && hangs(hands.right)
    && armStraightness(lm, aspect, 'left') >= ARMS_STRAIGHT && armStraightness(lm, aspect, 'right') >= ARMS_STRAIGHT;

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : MSG_NO_BODY;
  else if (!checks[1]) message = MSG_CLOSER;
  else if (!checks[2]) message = MSG_ROOM;
  else if (!checks[3]) message = MSG_FACE;
  else if (!checks[4]) message = MSG_TOGETHER;
  else if (!checks[5]) message = MSG_ARMS;
  return { checks, message };
}

export function createTeaCalibrationEngine(
  callbacks: TeaCalibrationCallbacks,
  options: TeaCalibrationOptions = {},
): TeaCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const countdownLine = options.countdownLine ?? COUNTDOWN_LINE;
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let stage: 'idle' | 'gate' | 'countdown' = 'idle';
  let startMs = 0;
  let lastMs = 0;
  let countdownStart = 0;
  let lastTick = COUNTDOWN_SECS + 1;
  let cal: TeaCalibration | null = null;
  let lastChecklist = '';
  let lastMessage = '';
  let lastTimer = '';

  const KEYS = ['SW', 'HW', 'TR', 'TRv', 'arm', 'leg', 'swtr', 'hx', 'hy', 'sy', 'ky', 'ny', 'alx', 'aly', 'arx', 'ary', 'lean', 'ld'] as const;
  let s: Record<string, number[]> = {};
  function clearSamples(): void {
    s = {};
    for (const k of KEYS) s[k] = [];
  }
  clearSamples();

  function addSample(lm: readonly Lm[], aspect: number): void {
    const z = standingSizes(lm, aspect);
    const ld = leftDirOf(lm);
    s.SW.push(z.SW); s.HW.push(z.HW); s.TR.push(z.TR); s.TRv.push(z.TRv);
    s.arm.push(z.arm); s.leg.push(z.leg); s.swtr.push(z.TR > 0 ? z.SW / z.TR : 0);
    s.hx.push(hipMidX(lm)); s.hy.push(hipMidY(lm)); s.sy.push(shoulderMidY(lm)); s.ky.push(kneeMidY(lm)); s.ny.push(lm[IDX.NOSE].y);
    s.alx.push(lm[IDX.L_ANKLE].x); s.aly.push(lm[IDX.L_ANKLE].y); s.arx.push(lm[IDX.R_ANKLE].x); s.ary.push(lm[IDX.R_ANKLE].y);
    s.lean.push(trunkLeanDeg(lm, aspect, ld));
    s.ld.push(ld);
  }

  const med = (k: (typeof KEYS)[number]) => median(s[k]) as number;

  function checklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(CHECK_LABELS.map((label, i) => ({ label, pass: checks[i] ?? false })));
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
      arm: med('arm'), leg: med('leg'), swOverTr: med('swtr'),
      hipX: med('hx'), hipY: med('hy'), shoulderY: med('sy'), kneeY: med('ky'), noseY: med('ny'),
      ankleLX: med('alx'), ankleLY: med('aly'), ankleRX: med('arx'), ankleRY: med('ary'),
      lean0: med('lean'),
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

  const onFrame: TeaFrameCallback = (raw, ctx, w, h) => {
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
          drawTeaCountdown(ctx, w, h, secLeft, countdownLine, cx, cy, now - countdownStart, (vf.x1 - vf.x0) * w);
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
    const gate = evaluateGate(lm, aspect, vf);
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
