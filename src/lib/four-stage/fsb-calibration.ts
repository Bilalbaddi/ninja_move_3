/**
 * fsb-calibration.ts — the camera check every Four-Stage Balance level uses.
 *
 * The same flow as Stapu Champion's gate: stand where the camera sees you from
 * head to feet, and every check must pass together for one second (a
 * HoldTracker with a 250 ms grace, so one noisy frame does not reset it). On
 * lock: a chime, `onLocked()`, then `onComplete(cal)` with the body sizes the
 * round reads everything against.
 *
 * The checks (Code X p.13: barefoot beside a wall, phone 2–3 m in front,
 * whole body in view, arms free):
 *   1 whole body in view — nose to ankles seen, inside the visible picture;
 *   2 distance          — the body fills a sensible share of the picture;
 *   3 in the middle     — room either side for the arms;
 *   4 standing tall     — trunk upright, both feet on the floor;
 *   5 arms by the sides — so the arm length is measured straight.
 */
import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, bodyMeasures, handOut, insideFrame, median, vis,
  type Lm, type P, type VisibleFrame,
} from './fsb-geometry';
import { playCalibrationBeep, speak } from './fsb-audio';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
/** Visibility every core point needs at the check. */
export const CALIB_VIS = 0.5;
/** Nose and ankles inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;
/** Nose→ankle span as a share of the visible picture's height. */
export const SPAN_MIN = 0.38;
export const SPAN_MAX = 0.88;
/** Hip mid-point within this share of the visible width of the centre. */
export const CENTRE_TOL = 0.24;
/** Shoulders over hips within this share of the trunk. */
export const UPRIGHT_TR = 0.2;
/** Both ankles level within this share of leg length. */
export const FEET_LEVEL_LL = 0.07;
/** Arms by the sides: each wrist no further out than this share of shoulder width… */
export const ARMS_OUT_SW = 0.6;
/** …and at least this share of the trunk below its shoulder. */
export const ARMS_BELOW_TR = 0.6;

export const MSG_NO_BODY = 'Step in front of the camera, about two and a half metres back.';
export const MSG_FEET = 'Step back until your feet are in view.';
export const MSG_CLOSER = 'Come a little closer.';
export const MSG_STEP_BACK = 'Step back a little.';
export const MSG_MIDDLE = 'Step to the middle of the picture.';
export const MSG_TALL = 'Stand tall, both feet flat on the floor.';
export const MSG_ARMS = 'Let your arms rest by your sides.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = ['Whole body in view', 'Distance OK', 'In the middle', 'Standing tall', 'Arms by your sides'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type FsbFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the camera check hands the round. Sizes in frame-height units. */
export interface FsbCalibration {
  LL: number;
  HW: number;
  SW: number;
  /** Shoulder to wrist with the arm straight. */
  arm: number;
  /** Shoulder mid-point to hip mid-point. */
  TR: number;
  /** Standing height (from the nose→ankle span). */
  stature: number;
  /** Where the floor is in the picture (mean ankle y, a share of frame height). */
  floorY: number;
  /** Where the hips stood. */
  hipMid: P;
  /** Width over height of the camera frame. */
  aspect: number;
  timestamp: number;
}

export interface FsbCalibrationCallbacks {
  onComplete: (cal: FsbCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: FsbFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface FsbCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface FsbCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** Draw a soft outline on the canvas while checking (default true). */
  drawGuide?: boolean;
}

export interface GateResult {
  checks: boolean[];
  message: string;
}

/** Run the five checks, in table order. Pure. */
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

  const m = bodyMeasures(lm, aspect);
  const visH = Math.max(1e-6, vf.y1 - vf.y0);
  const span = (m.floorY - lm[IDX.NOSE].y) / visH;
  const tooFar = span < SPAN_MIN;
  const tooNear = span > SPAN_MAX;
  checks[1] = !tooFar && !tooNear;

  const visW = Math.max(1e-6, vf.x1 - vf.x0);
  const hipX = (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2;
  checks[2] = Math.abs(hipX - (vf.x0 + vf.x1) / 2) / visW <= CENTRE_TOL;

  const TR = Math.hypot(m.shoulderMid.x - m.hipMid.x, m.shoulderMid.y - m.hipMid.y);
  const upright = Math.abs(m.shoulderMid.x - m.hipMid.x) <= UPRIGHT_TR * TR;
  const level = Math.abs(m.ankleL.y - m.ankleR.y) <= FEET_LEVEL_LL * Math.max(1e-6, m.LL);
  checks[3] = upright && level;

  const armOk = (side: 'left' | 'right') => {
    const h = handOut(lm, aspect, side);
    return h.out <= ARMS_OUT_SW * m.SW && h.below >= ARMS_BELOW_TR * TR;
  };
  checks[4] = vis(lm[IDX.L_WRIST]) >= 0.3 && vis(lm[IDX.R_WRIST]) >= 0.3 && armOk('left') && armOk('right');

  let message = MSG_HOLD;
  if (!checks[0]) message = upperOk ? MSG_FEET : MSG_NO_BODY;
  else if (!checks[1]) message = tooFar ? MSG_CLOSER : MSG_STEP_BACK;
  else if (!checks[2]) message = MSG_MIDDLE;
  else if (!checks[3]) message = MSG_TALL;
  else if (!checks[4]) message = MSG_ARMS;
  return { checks, message };
}

export function createFsbCalibrationEngine(
  callbacks: FsbCalibrationCallbacks,
  options: FsbCalibrationOptions = {},
): FsbCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => speak(text));
  let vf: VisibleFrame = FULL_FRAME;
  let running = false;
  let startMs = 0;
  let lastMs = 0;
  let lastChecklist = '';
  let lastMessage = '';

  let s: Record<'LL' | 'HW' | 'SW' | 'arm' | 'TR' | 'stature' | 'floorY' | 'hx' | 'hy', number[]> = emptySamples();

  function emptySamples() {
    return { LL: [], HW: [], SW: [], arm: [], TR: [], stature: [], floorY: [], hx: [], hy: [] } as Record<'LL' | 'HW' | 'SW' | 'arm' | 'TR' | 'stature' | 'floorY' | 'hx' | 'hy', number[]>;
  }

  function addSample(lm: readonly Lm[], aspect: number): void {
    const m = bodyMeasures(lm, aspect);
    s.LL.push(m.LL);
    s.HW.push(m.HW);
    s.SW.push(m.SW);
    s.arm.push(m.arm);
    s.TR.push(Math.hypot(m.shoulderMid.x - m.hipMid.x, m.shoulderMid.y - m.hipMid.y));
    s.stature.push(m.stature);
    s.floorY.push(m.floorY);
    s.hx.push(m.hipMid.x);
    s.hy.push(m.hipMid.y);
  }

  function emitChecklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(CHECK_LABELS.map((label, i) => ({ label, pass: checks[i] })));
  }

  function emitMessage(msg: string, now: number): void {
    voice.say(msg === MSG_HOLD ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function lock(aspect: number): void {
    const med = (a: number[]) => median(a) as number;
    const cal: FsbCalibration = {
      LL: med(s.LL),
      HW: med(s.HW),
      SW: med(s.SW),
      arm: med(s.arm),
      TR: med(s.TR),
      stature: med(s.stature),
      floorY: med(s.floorY),
      hipMid: { x: med(s.hx), y: med(s.hy) },
      aspect,
      timestamp: Date.now(),
    };
    running = false;
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.stopDetectionLoop();
    callbacks.onLocked();
    callbacks.onComplete(cal);
  }

  const onFrame: FsbFrameCallback = (raw, ctx, w, h) => {
    if (!running) return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();

    if (now - startMs > CALIB_TIMEOUT_MS) {
      running = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      return;
    }

    const gate = evaluateGate(lm, aspect, vf);
    emitChecklist(gate.checks);
    emitMessage(gate.message, now);
    const pass = gate.checks.every(Boolean);
    const state = hold.update(now, pass);
    if (state.broke || !hold.holding) s = emptySamples();
    if (pass && lm) addSample(lm, aspect);
    callbacks.onProgressUpdate(state.frac);
    if (lm && options.drawGuide !== false) drawCheckGlow(ctx, lm, w, h, state.frac, pass);
    if (state.done && s.LL.length > 0) lock(aspect);
  };

  return {
    start() {
      running = true;
      startMs = clock();
      lastMs = 0;
      hold.reset();
      smoother.reset();
      voice.reset();
      s = emptySamples();
      lastChecklist = '';
      lastMessage = '';
      emitChecklist([false, false, false, false, false]);
      callbacks.onMessageUpdate(MSG_NO_BODY);
      lastMessage = MSG_NO_BODY;
      callbacks.onProgressUpdate(0);
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      running = false;
      callbacks.stopDetectionLoop();
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
  };
}

/** A soft marigold glow round the feet while the check runs: gold when every check passes. */
function drawCheckGlow(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, frac: number, pass: boolean): void {
  const la = lm[IDX.L_ANKLE];
  const ra = lm[IDX.R_ANKLE];
  const cx = ((la.x + ra.x) / 2) * w;
  const cy = ((la.y + ra.y) / 2) * h;
  const hipW = Math.abs(lm[IDX.L_HIP].x - lm[IDX.R_HIP].x) * w;
  const rx = Math.max(hipW * 1.5, w * 0.05);
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
  const a = pass ? 0.22 + 0.25 * frac : 0.14;
  g.addColorStop(0, pass ? `rgba(255, 196, 70, ${a})` : `rgba(255, 255, 255, ${a})`);
  g.addColorStop(1, 'rgba(255, 196, 70, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
