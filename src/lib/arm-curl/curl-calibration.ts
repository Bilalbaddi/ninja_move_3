/**
 * curl-calibration.ts — the camera check every Arm Curl level uses.
 *
 * The same flow as Stapu Champion's gate: sit where the camera sees you, and
 * every check must pass together for one second (a HoldTracker with a 250 ms
 * grace, so one noisy frame does not reset it). On lock: a chime,
 * `onLocked()`, then `onComplete(cal)` with the arm and the body sizes the
 * round reads everything against.
 *
 * The checks (Code X p.130: chair against the wall, phone side-on 1.5–2 m away
 * at shoulder height, landscape; sit tall, back against the chair, arm
 * hanging):
 *   1 phone on its side   — the camera picture is wider than it is tall;
 *   2 upper body in view  — nose, the near shoulder, elbow, wrist and hip seen,
 *                           inside the visible picture;
 *   3 side-on             — the shoulders seen nearly one behind the other;
 *   4 distance            — the trunk fills a sensible share of the picture;
 *   5 in the middle       — room either side for the jug and the pour;
 *   6 sitting tall        — trunk upright and, where the knees are seen, the
 *                           thighs level (seated, not standing);
 *   7 arm hanging         — the near arm straight down by the side.
 */
import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  ARM_IDX, ARM_VIS, FULL_FRAME, HIP_VIS, IDX, LandmarkSmoother, elbowAngleDeg, facingOf, hyp, insideFrame, median, nearSide, pt,
  trunkLeanDeg, trunkLen, upperArmDeg, vis,
  type ArmSide, type Lm, type P, type VisibleFrame,
} from './curl-geometry';
import { playCalibrationBeep, speak } from './chai-audio';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 45000;
/** The camera picture must be at least this much wider than tall. */
export const LANDSCAPE_MIN = 1.05;
/** Points inside the visible frame with this margin. */
const FRAME_MARGIN = 0.02;
/** Side-on: the gap across the shoulders at most this share of the trunk (facing the phone it is about 0.8). */
export const SIDE_ON_TR = 0.45;
/** Trunk (shoulder to hip) as a share of the visible picture's height. */
export const TRUNK_MIN = 0.17;
export const TRUNK_MAX = 0.52;
/** Shoulder within this share of the visible width of the centre. */
export const CENTRE_TOL = 0.28;
/** Upright: the trunk within this many degrees of vertical. */
export const UPRIGHT_DEG = 25;
/** Seated: where the knee is seen, the thigh rises or falls at most this share of its run. */
export const THIGH_LEVEL = 0.8;
/** Arm hanging: the elbow at least this straight… */
export const HANG_DEG = 140;
/** …and the upper arm within this many degrees of the trunk line. */
export const HANG_UPPER_DEG = 30;

export const MSG_ROTATE = 'Turn your phone on its side.';
export const MSG_NO_BODY = 'Sit side-on to the phone, about two metres away.';
export const MSG_ARM = 'Let the camera see your arm: sit side-on, the arm nearer the phone hanging down.';
export const MSG_SIDE_ON = 'Turn your chair so your side faces the phone.';
export const MSG_CLOSER = 'Move a little closer to the phone.';
export const MSG_BACK = 'Move a little further from the phone.';
export const MSG_MIDDLE = 'Move to the middle of the picture.';
export const MSG_SIT = 'Sit down on the chair, back against it.';
export const MSG_TALL = 'Sit tall, your back against the chair.';
export const MSG_HANG = 'Let your arm hang straight down by your side.';
export const MSG_HOLD = 'Hold still…';
/** Between arms (Level 2 on): the other arm must now be the one nearer the phone. */
export const MSG_OTHER_SIDE = 'Move your phone to your other side, so your other arm is nearer it.';

export const CHECK_LABELS = [
  'Phone on its side', 'Upper body in view', 'Side-on', 'Distance OK', 'In the middle', 'Sitting tall', 'Arm hanging',
] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type CurlFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the camera check hands the round. Lengths in frame-height units, points in raw frame shares. */
export interface CurlCalibration {
  /** The arm nearer the phone: the one the round reads. */
  side: ArmSide;
  /** Which way the player faces in the raw picture (+1 towards larger x). */
  facing: 1 | -1;
  /** Shoulder to elbow, elbow to wrist. */
  upperArm: number;
  forearm: number;
  /** Shoulder to hip on the near side. */
  TR: number;
  /** The elbow angle, the upper arm and the trunk lean with the arm hanging. */
  restAngle: number;
  restUpperArm: number;
  restLean: number;
  /** Where the near shoulder, hip, wrist and nose sat (raw shares of the frame). */
  shoulder: P;
  hip: P;
  wrist: P;
  nose: P;
  /** Width over height of the camera frame. */
  aspect: number;
  timestamp: number;
}

export interface CurlCalibrationCallbacks {
  onComplete: (cal: CurlCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: CurlFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface CurlCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface CurlCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** Draw a soft glow along the arm while checking (default true). */
  drawGuide?: boolean;
  /** Speak the guidance (default true). */
  voice?: boolean;
}

export interface GateResult {
  checks: boolean[];
  message: string;
  side: ArmSide | null;
}

/**
 * Run the checks, in table order. Pure.
 *
 * @param want The arm that must be nearer the phone (between arms, the other
 *   one); when the near arm is the wrong one, the side-on check fails with
 *   `MSG_OTHER_SIDE`. Left out, either arm will do (the first camera check).
 */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, want?: ArmSide): GateResult {
  const checks = CHECK_LABELS.map(() => false);
  checks[0] = aspect >= LANDSCAPE_MIN;
  if (!lm || lm.length < 33) return { checks, message: checks[0] ? MSG_NO_BODY : MSG_ROTATE, side: null };

  const side = nearSide(lm);
  const a = ARM_IDX[side];
  const armOk = vis(lm[a.shoulder]) >= ARM_VIS && vis(lm[a.elbow]) >= ARM_VIS && vis(lm[a.wrist]) >= ARM_VIS;
  const coreOk = vis(lm[IDX.NOSE]) >= ARM_VIS && vis(lm[a.hip]) >= HIP_VIS;
  const inFrame = [IDX.NOSE, a.shoulder, a.elbow, a.wrist, a.hip].every(i => insideFrame(lm[i], vf, FRAME_MARGIN));
  checks[1] = armOk && coreOk && inFrame;

  const TR = Math.max(1e-6, trunkLen(lm, aspect, side));
  const across = Math.abs(lm[IDX.L_SHOULDER].x - lm[IDX.R_SHOULDER].x) * aspect;
  const wrongArm = !!want && side !== want;
  checks[2] = across <= SIDE_ON_TR * TR && !wrongArm;

  const visH = Math.max(1e-6, vf.y1 - vf.y0);
  const share = TR / visH;
  const tooFar = share < TRUNK_MIN;
  const tooNear = share > TRUNK_MAX;
  checks[3] = !tooFar && !tooNear;

  const visW = Math.max(1e-6, vf.x1 - vf.x0);
  checks[4] = Math.abs(lm[a.shoulder].x - (vf.x0 + vf.x1) / 2) / visW <= CENTRE_TOL;

  const facing = facingOf(lm, aspect, side);
  const lean = trunkLeanDeg(lm, aspect, side, facing);
  const upright = Math.abs(lean) <= UPRIGHT_DEG;
  let seated = true;
  const knee = lm[a.knee];
  if (vis(knee) >= 0.5) {
    const h = pt(lm[a.hip], aspect);
    const k = pt(knee, aspect);
    seated = Math.abs(k.y - h.y) <= THIGH_LEVEL * Math.abs(k.x - h.x);
  }
  checks[5] = upright && seated;

  const angle = elbowAngleDeg(lm, aspect, side);
  const upper = upperArmDeg(lm, aspect, side, facing);
  checks[6] = armOk && angle !== null && angle >= HANG_DEG && Math.abs(upper) <= HANG_UPPER_DEG
    && lm[a.wrist].y > lm[a.elbow].y && lm[a.elbow].y > lm[a.shoulder].y;

  let message = MSG_HOLD;
  if (!checks[0]) message = MSG_ROTATE;
  else if (!checks[1]) message = wrongArm ? MSG_OTHER_SIDE : coreOk ? MSG_ARM : MSG_NO_BODY;
  else if (!checks[2]) message = wrongArm ? MSG_OTHER_SIDE : MSG_SIDE_ON;
  else if (!checks[3]) message = tooFar ? MSG_CLOSER : MSG_BACK;
  else if (!checks[4]) message = MSG_MIDDLE;
  else if (!checks[5]) message = seated ? MSG_TALL : MSG_SIT;
  else if (!checks[6]) message = MSG_HANG;
  return { checks, message, side };
}

type SampleKey = 'upperArm' | 'forearm' | 'TR' | 'restAngle' | 'restUpperArm' | 'restLean'
  | 'sx' | 'sy' | 'hx' | 'hy' | 'wx' | 'wy' | 'nx' | 'ny' | 'facing';

function emptySamples(): Record<SampleKey, number[]> {
  return {
    upperArm: [], forearm: [], TR: [], restAngle: [], restUpperArm: [], restLean: [],
    sx: [], sy: [], hx: [], hy: [], wx: [], wy: [], nx: [], ny: [], facing: [],
  };
}

/** One frame of a camera check. */
export interface CalStep {
  gate: GateResult;
  /** Every check passed this frame. */
  pass: boolean;
  /** 0..1 of the one-second hold. */
  frac: number;
  /** Set on the frame the check locks: what the round reads the arm against. */
  cal: CurlCalibration | null;
}

/**
 * The camera check itself, without a detection loop of its own: every check
 * must pass together for one second (a HoldTracker with a 250 ms grace), and
 * while they do, the arm's sizes and rest values are sampled; on the second,
 * their medians are the calibration. The calibration engine runs it before
 * the round; the round runs it again between arms, for the other arm.
 */
export class CurlCalSampler {
  private readonly hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  private s: Record<SampleKey, number[]> = emptySamples();
  private sides: ArmSide[] = [];

  reset(): void {
    this.hold.reset();
    this.s = emptySamples();
    this.sides = [];
  }

  /**
   * Read one (smoothed) frame.
   *
   * @param want The arm that must be nearer the phone, or undefined for either.
   */
  step(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, now: number, want?: ArmSide): CalStep {
    const gate = evaluateGate(lm, aspect, vf, want);
    const pass = gate.checks.every(Boolean);
    const state = this.hold.update(now, pass);
    if (state.broke || !this.hold.holding) {
      this.s = emptySamples();
      this.sides = [];
    }
    if (pass && lm && gate.side) this.add(lm, aspect, gate.side);
    const cal = state.done && this.s.TR.length > 0 ? this.lock(aspect) : null;
    return { gate, pass, frac: cal ? 1 : state.frac, cal };
  }

  private add(lm: readonly Lm[], aspect: number, side: ArmSide): void {
    const a = ARM_IDX[side];
    const s = this.s;
    const facing = facingOf(lm, aspect, side);
    const sh = pt(lm[a.shoulder], aspect);
    const el = pt(lm[a.elbow], aspect);
    const wr = pt(lm[a.wrist], aspect);
    this.sides.push(side);
    s.upperArm.push(hyp(sh, el));
    s.forearm.push(hyp(el, wr));
    s.TR.push(trunkLen(lm, aspect, side));
    s.restAngle.push(elbowAngleDeg(lm, aspect, side) ?? 165);
    s.restUpperArm.push(upperArmDeg(lm, aspect, side, facing));
    s.restLean.push(trunkLeanDeg(lm, aspect, side, facing));
    s.sx.push(lm[a.shoulder].x);
    s.sy.push(lm[a.shoulder].y);
    s.hx.push(lm[a.hip].x);
    s.hy.push(lm[a.hip].y);
    s.wx.push(lm[a.wrist].x);
    s.wy.push(lm[a.wrist].y);
    s.nx.push(lm[IDX.NOSE].x);
    s.ny.push(lm[IDX.NOSE].y);
    s.facing.push(facing);
  }

  private lock(aspect: number): CurlCalibration {
    const med = (k: SampleKey) => median(this.s[k]) as number;
    const lefts = this.sides.filter(x => x === 'left').length;
    const side: ArmSide = lefts * 2 >= this.sides.length ? 'left' : 'right';
    return {
      side,
      facing: med('facing') >= 0 ? 1 : -1,
      upperArm: med('upperArm'),
      forearm: med('forearm'),
      TR: med('TR'),
      restAngle: med('restAngle'),
      restUpperArm: med('restUpperArm'),
      restLean: med('restLean'),
      shoulder: { x: med('sx'), y: med('sy') },
      hip: { x: med('hx'), y: med('hy') },
      wrist: { x: med('wx'), y: med('wy') },
      nose: { x: med('nx'), y: med('ny') },
      aspect,
      timestamp: Date.now(),
    };
  }
}

export function createCurlCalibrationEngine(
  callbacks: CurlCalibrationCallbacks,
  options: CurlCalibrationOptions = {},
): CurlCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const sampler = new CurlCalSampler();
  const smoother = new LandmarkSmoother();
  const voice = createGuidanceVoice(text => (options.voice !== false ? speak(text) : false));
  let vf: VisibleFrame = FULL_FRAME;
  let running = false;
  let startMs = 0;
  let lastMs = 0;
  let lastChecklist = '';
  let lastMessage = '';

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

  function lock(cal: CurlCalibration): void {
    running = false;
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.stopDetectionLoop();
    callbacks.onLocked();
    callbacks.onComplete(cal);
  }

  const onFrame: CurlFrameCallback = (raw, ctx, w, h) => {
    if (!running) return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / Math.max(1, h);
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

    const st = sampler.step(lm, aspect, vf, now);
    emitChecklist(st.gate.checks);
    emitMessage(st.gate.message, now);
    callbacks.onProgressUpdate(st.frac);
    if (lm && st.gate.side && options.drawGuide !== false) drawArmGlow(ctx, lm, w, h, st.gate.side, st.frac, st.pass);
    if (st.cal) lock(st.cal);
  };

  return {
    start() {
      running = true;
      startMs = clock();
      lastMs = 0;
      sampler.reset();
      smoother.reset();
      voice.reset();
      lastChecklist = '';
      lastMessage = '';
      emitChecklist(CHECK_LABELS.map(() => false));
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

/** A soft glow along the near arm while the check runs: warm gold when every check passes. */
export function drawArmGlow(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, side: ArmSide, frac: number, pass: boolean): void {
  const a = ARM_IDX[side];
  const pts = [lm[a.shoulder], lm[a.elbow], lm[a.wrist]];
  if (pts.some(p => vis(p) < 0.3)) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const width = Math.max(10, Math.hypot((pts[0].x - pts[1].x) * w, (pts[0].y - pts[1].y) * h) * 0.22);
  ctx.strokeStyle = pass ? `rgba(255, 196, 92, ${0.28 + 0.4 * frac})` : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  ctx.lineTo(pts[1].x * w, pts[1].y * h);
  ctx.lineTo(pts[2].x * w, pts[2].y * h);
  ctx.stroke();
  ctx.fillStyle = pass ? 'rgba(255, 220, 140, 0.9)' : 'rgba(255, 255, 255, 0.7)';
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, width * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
