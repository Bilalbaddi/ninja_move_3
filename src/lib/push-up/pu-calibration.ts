/**
 * pu-calibration.ts — the camera check of the wall push-up (Push-up Test,
 * Level 1).
 *
 * The same flow as Stapu Champion's gate: stand where the camera sees you,
 * and every check must pass together for one second (a HoldTracker with a
 * 250 ms grace, so one noisy frame does not reset it). On lock: a chime,
 * `onLocked()`, then `onComplete(cal)` with the arm, the wall and the body
 * sizes the round reads everything against.
 *
 * The checks (Code X p.159: "Stand an arm's length from a wall, hands on the
 * wall at shoulder height and width"; Build Spec B5: "Side view at the wall";
 * phone landscape for side views, Charter p.4):
 *   1 phone on its side  — the camera picture is wider than it is tall;
 *   2 body in view       — nose, the near shoulder, elbow, wrist, hip and knee
 *                          seen, inside the visible picture (and the ankle,
 *                          when the camera sees it);
 *   3 side-on            — the shoulders seen nearly one behind the other;
 *   4 distance           — the trunk a sensible share of the picture's height
 *                          (the whole body, standing, has to fit);
 *   5 hands on the wall  — the near hand out in front of the shoulder, about
 *                          at shoulder height;
 *   6 arms straight      — the near elbow straight;
 *   7 body straight      — shoulder, hip and ankle (or knee) nearly in line.
 */
import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  ARM_IDX, ARM_VIS, FULL_FRAME, HIP_VIS, IDX, LEG_IDX, LEG_VIS, LandmarkSmoother, bodyLineDeg, bodyViaOf, elbowAngleDeg, hyp,
  headFacingOf, insideFrame, median, nearSide, pt, reachOf, trunkLen, vis, wallFacingOf,
  type ArmSide, type BodyVia, type Lm, type P, type PuPosture, type PuSupport, type VisibleFrame,
} from './pu-geometry';
import { MSG_F_HOLD, evaluateFloorGate, floorCheckLabels, floorFirstMessage } from './pu-floor-calibration';
import { playCalibrationBeep, speak } from './akhada-audio';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
export const CALIB_TIMEOUT_MS = 60000;
/** The camera picture must be at least this much wider than tall. */
export const LANDSCAPE_MIN = 1.05;
/** Points inside the visible frame with this margin. */
const FRAME_MARGIN = 0.015;
/** Side-on: the gap across the shoulders at most this share of the trunk (facing the phone it is about 0.8). */
export const SIDE_ON_TR = 0.5;
/** Trunk (shoulder to hip) as a share of the visible picture's height: standing, the whole body must fit. */
export const TRUNK_MIN = 0.1;
export const TRUNK_MAX = 0.3;
/** Hands on the wall: the hand at least this share of the arm's length out in front of the shoulder… */
export const REACH_MIN = 0.55;
/** …and within this share of the trunk above or below the shoulder. */
export const HAND_HEIGHT_TR = 0.55;
/** Arms straight: the elbow at least this straight. */
export const STRAIGHT_DEG = 145;
/** Body straight: the angle at the hip between shoulder and ankle (or knee) at least this. */
export const BODY_DEG = 155;

export const MSG_ROTATE = 'Turn your phone on its side.';
export const MSG_NO_BODY = 'Stand side-on to the phone, about two and a half metres away, the wall in front of you.';
export const MSG_ARM = 'Let the camera see your arm: stand side-on, the arm nearer the phone reaching to the wall.';
export const MSG_LEGS = 'Step back from the phone so it can see you from your head to your knees.';
export const MSG_SIDE_ON = 'Turn so your side faces the phone, the wall in front of you.';
export const MSG_CLOSER = 'Move the phone a little closer.';
export const MSG_BACK = 'Move the phone a little further away, so all of you is in the picture.';
export const MSG_HANDS = 'Put your hands on the wall at shoulder height, an arm\'s length away.';
export const MSG_STRAIGHT = 'Straighten your arms, hands flat on the wall.';
export const MSG_BODY = 'Stand straight, from your head to your heels.';
export const MSG_HOLD = 'Hold still…';

export const CHECK_LABELS = [
  'Phone on its side', 'Body in view', 'Side-on', 'Distance OK', 'Hands on the wall', 'Arms straight', 'Body straight',
] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type PuFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the camera check hands the round. Lengths in frame-height units, points in raw frame shares. */
export interface PuCalibration {
  /** Standing at a wall (Level 1) or on the mat (Levels 2 and 3). */
  posture: PuPosture;
  /** On the mat: resting on the knees (Level 2) or the toes (Level 3). At the wall, 'toes' (standing). */
  support: PuSupport;
  /** The arm nearer the phone: the one the round reads. */
  side: ArmSide;
  /** Which way the player faces in the raw picture: towards the wall, or on the mat the way the head points (+1 towards larger x). */
  facing: 1 | -1;
  /** Shoulder to elbow, elbow to wrist. */
  upperArm: number;
  forearm: number;
  /** Shoulder to hip on the near side. */
  TR: number;
  /** The elbow angle with the hands on the wall and the arms straight. */
  restAngle: number;
  /** The body line at the hip as the player stood (null when no leg point was read). */
  restBody: number | null;
  /** The leg point the body line is read to. */
  via: BodyVia | null;
  /** Where the near shoulder, elbow, wrist, hip, nose sat (raw shares of the frame). */
  shoulder: P;
  elbow: P;
  wrist: P;
  hip: P;
  nose: P;
  /** The knee and the ankle, when seen. */
  knee: P | null;
  ankle: P | null;
  /** The wall's face: the raw x of the hand at its furthest along `facing` (on the mat, where the hand is planted). */
  wallX: number;
  /** Width over height of the camera frame. */
  aspect: number;
  timestamp: number;
}

export interface PuCalibrationCallbacks {
  onComplete: (cal: PuCalibration) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onMessageUpdate: (message: string) => void;
  onTimeout: () => void;
  onLocked: () => void;
  startDetectionLoop: (cb: PuFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface PuCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface PuCalibrationOptions {
  /** Clock override for tests. Defaults to performance.now(). */
  now?: () => number;
  /** Draw a soft glow along the arm and body while checking (default true). */
  drawGuide?: boolean;
  /** Speak the guidance (default true). */
  voice?: boolean;
  /** Standing at a wall (default) or on the mat. */
  posture?: PuPosture;
  /** On the mat: on the knees (default) or the toes. */
  support?: PuSupport;
}

export interface GateResult {
  checks: boolean[];
  message: string;
  side: ArmSide | null;
}

/** Run the checks, in table order. Pure. */
export function evaluateGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame): GateResult {
  const checks = CHECK_LABELS.map(() => false);
  checks[0] = aspect >= LANDSCAPE_MIN;
  if (!lm || lm.length < 33) return { checks, message: checks[0] ? MSG_NO_BODY : MSG_ROTATE, side: null };

  const side = nearSide(lm);
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const armOk = vis(lm[a.shoulder]) >= ARM_VIS && vis(lm[a.elbow]) >= ARM_VIS && vis(lm[a.wrist]) >= ARM_VIS;
  const coreOk = vis(lm[IDX.NOSE]) >= ARM_VIS && vis(lm[a.hip]) >= HIP_VIS;
  const kneeOk = vis(lm[g.knee]) >= LEG_VIS;
  const ankleSeen = vis(lm[g.ankle]) >= LEG_VIS;
  const need = [IDX.NOSE, a.shoulder, a.elbow, a.wrist, a.hip, g.knee, ...(ankleSeen ? [g.ankle] : [])];
  const inFrame = need.every(i => insideFrame(lm[i], vf, FRAME_MARGIN));
  checks[1] = armOk && coreOk && kneeOk && inFrame;

  const TR = Math.max(1e-6, trunkLen(lm, aspect, side));
  const across = Math.abs(lm[IDX.L_SHOULDER].x - lm[IDX.R_SHOULDER].x) * aspect;
  checks[2] = across <= SIDE_ON_TR * TR;

  const visH = Math.max(1e-6, vf.y1 - vf.y0);
  const share = TR / visH;
  const tooFar = share < TRUNK_MIN;
  const tooNear = share > TRUNK_MAX;
  checks[3] = !tooFar && !tooNear;

  const facing = wallFacingOf(lm, aspect, side);
  const arm = hyp(pt(lm[a.shoulder], aspect), pt(lm[a.elbow], aspect)) + hyp(pt(lm[a.elbow], aspect), pt(lm[a.wrist], aspect));
  const reach = reachOf(lm, aspect, side, facing);
  const handRise = Math.abs(lm[a.wrist].y - lm[a.shoulder].y);
  checks[4] = armOk && reach >= REACH_MIN * arm && handRise <= HAND_HEIGHT_TR * TR;

  const angle = elbowAngleDeg(lm, aspect, side);
  checks[5] = armOk && angle !== null && angle >= STRAIGHT_DEG;

  const via = bodyViaOf(lm, side);
  const body = via ? bodyLineDeg(lm, aspect, side, via) : null;
  checks[6] = body !== null && body >= BODY_DEG;

  let message = MSG_HOLD;
  if (!checks[0]) message = MSG_ROTATE;
  else if (!checks[1]) message = !coreOk ? MSG_NO_BODY : !armOk ? MSG_ARM : !kneeOk || !inFrame ? (tooNear ? MSG_BACK : MSG_LEGS) : MSG_NO_BODY;
  else if (!checks[2]) message = MSG_SIDE_ON;
  else if (!checks[3]) message = tooFar ? MSG_CLOSER : MSG_BACK;
  else if (!checks[4]) message = MSG_HANDS;
  else if (!checks[5]) message = MSG_STRAIGHT;
  else if (!checks[6]) message = MSG_BODY;
  return { checks, message, side };
}

type SampleKey = 'upperArm' | 'forearm' | 'TR' | 'restAngle' | 'restBody' | 'sx' | 'sy' | 'ex' | 'ey' | 'wx' | 'wy' | 'hx' | 'hy'
  | 'nx' | 'ny' | 'kx' | 'ky' | 'ax' | 'ay' | 'wall' | 'facing';

function emptySamples(): Record<SampleKey, number[]> {
  return {
    upperArm: [], forearm: [], TR: [], restAngle: [], restBody: [], sx: [], sy: [], ex: [], ey: [], wx: [], wy: [], hx: [], hy: [],
    nx: [], ny: [], kx: [], ky: [], ax: [], ay: [], wall: [], facing: [],
  };
}

/** One frame of a camera check. */
export interface CalStep {
  gate: GateResult;
  /** Every check passed this frame. */
  pass: boolean;
  /** 0..1 of the one-second hold. */
  frac: number;
  /** Set on the frame the check locks. */
  cal: PuCalibration | null;
}

/**
 * The camera check itself, without a detection loop of its own: every check
 * must pass together for one second, and while they do the arm's sizes, the
 * wall and the rest values are sampled; on the second, their medians are the
 * calibration.
 */
export class PuCalSampler {
  constructor(private readonly posture: PuPosture = 'wall', private readonly support: PuSupport = 'knees') {}

  private readonly hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  private s: Record<SampleKey, number[]> = emptySamples();
  private sides: ArmSide[] = [];
  private vias: (BodyVia | null)[] = [];

  reset(): void {
    this.hold.reset();
    this.s = emptySamples();
    this.sides = [];
    this.vias = [];
  }

  /** Read one (smoothed) frame. */
  step(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, now: number): CalStep {
    const gate = this.posture === 'floor' ? evaluateFloorGate(lm, aspect, vf, this.support) : evaluateGate(lm, aspect, vf);
    const pass = gate.checks.every(Boolean);
    const state = this.hold.update(now, pass);
    if (state.broke || !this.hold.holding) {
      this.s = emptySamples();
      this.sides = [];
      this.vias = [];
    }
    if (pass && lm && gate.side) this.add(lm, aspect, gate.side);
    const cal = state.done && this.s.TR.length > 0 ? this.lock(aspect) : null;
    return { gate, pass, frac: cal ? 1 : state.frac, cal };
  }

  private add(lm: readonly Lm[], aspect: number, side: ArmSide): void {
    const a = ARM_IDX[side];
    const g = LEG_IDX[side];
    const s = this.s;
    const floor = this.posture === 'floor';
    const facing = floor ? headFacingOf(lm, aspect, side) : wallFacingOf(lm, aspect, side);
    const sh = pt(lm[a.shoulder], aspect);
    const el = pt(lm[a.elbow], aspect);
    const wr = pt(lm[a.wrist], aspect);
    // On the mat the body line runs from the shoulder to the knee ("body straight from head to knees", Code X p.159).
    const via: BodyVia | null = floor ? (vis(lm[g.knee]) >= LEG_VIS ? 'knee' : null) : bodyViaOf(lm, side);
    this.sides.push(side);
    this.vias.push(via);
    s.upperArm.push(hyp(sh, el));
    s.forearm.push(hyp(el, wr));
    s.TR.push(trunkLen(lm, aspect, side));
    s.restAngle.push(elbowAngleDeg(lm, aspect, side) ?? 165);
    const body = via ? bodyLineDeg(lm, aspect, side, via) : null;
    if (body !== null) s.restBody.push(body);
    s.sx.push(lm[a.shoulder].x);
    s.sy.push(lm[a.shoulder].y);
    s.ex.push(lm[a.elbow].x);
    s.ey.push(lm[a.elbow].y);
    s.wx.push(lm[a.wrist].x);
    s.wy.push(lm[a.wrist].y);
    s.hx.push(lm[a.hip].x);
    s.hy.push(lm[a.hip].y);
    s.nx.push(lm[IDX.NOSE].x);
    s.ny.push(lm[IDX.NOSE].y);
    if (vis(lm[g.knee]) >= LEG_VIS) {
      s.kx.push(lm[g.knee].x);
      s.ky.push(lm[g.knee].y);
    }
    if (vis(lm[g.ankle]) >= LEG_VIS) {
      s.ax.push(lm[g.ankle].x);
      s.ay.push(lm[g.ankle].y);
    }
    // The wall's face: the wrist, or the fingers when the camera sees them further on. On the mat, where the hand is planted.
    let wall = lm[a.wrist].x;
    if (!floor && vis(lm[a.index]) >= 0.5 && (lm[a.index].x - wall) * facing > 0) wall = lm[a.index].x;
    s.wall.push(wall);
    s.facing.push(facing);
  }

  private lock(aspect: number): PuCalibration {
    const med = (k: SampleKey) => median(this.s[k]) as number;
    const opt = (kx: SampleKey, ky: SampleKey): P | null => (this.s[kx].length ? { x: med(kx), y: med(ky) } : null);
    const lefts = this.sides.filter(x => x === 'left').length;
    const side: ArmSide = lefts * 2 >= this.sides.length ? 'left' : 'right';
    const ankles = this.vias.filter(v => v === 'ankle').length;
    const knees = this.vias.filter(v => v === 'knee').length;
    const via: BodyVia | null = ankles + knees === 0 ? null : ankles >= knees ? 'ankle' : 'knee';
    return {
      posture: this.posture,
      support: this.posture === 'floor' ? this.support : 'toes',
      side,
      facing: med('facing') >= 0 ? 1 : -1,
      upperArm: med('upperArm'),
      forearm: med('forearm'),
      TR: med('TR'),
      restAngle: med('restAngle'),
      restBody: this.s.restBody.length ? med('restBody') : null,
      via,
      shoulder: { x: med('sx'), y: med('sy') },
      elbow: { x: med('ex'), y: med('ey') },
      wrist: { x: med('wx'), y: med('wy') },
      hip: { x: med('hx'), y: med('hy') },
      nose: { x: med('nx'), y: med('ny') },
      knee: opt('kx', 'ky'),
      ankle: opt('ax', 'ay'),
      wallX: med('wall'),
      aspect,
      timestamp: Date.now(),
    };
  }
}

export function createPuCalibrationEngine(
  callbacks: PuCalibrationCallbacks,
  options: PuCalibrationOptions = {},
): PuCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const posture: PuPosture = options.posture ?? 'wall';
  const support: PuSupport = options.support ?? 'knees';
  const labels: readonly string[] = posture === 'floor' ? floorCheckLabels(support) : CHECK_LABELS;
  const holdMsg = posture === 'floor' ? MSG_F_HOLD : MSG_HOLD;
  const firstMsg = posture === 'floor' ? floorFirstMessage(support) : MSG_NO_BODY;
  const sampler = new PuCalSampler(posture, support);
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
    callbacks.onChecklistUpdate(labels.map((label, i) => ({ label, pass: checks[i] })));
  }

  function emitMessage(msg: string, now: number): void {
    voice.say(msg === holdMsg ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function lock(cal: PuCalibration): void {
    running = false;
    playCalibrationBeep();
    callbacks.onProgressUpdate(1);
    callbacks.stopDetectionLoop();
    callbacks.onLocked();
    callbacks.onComplete(cal);
  }

  const onFrame: PuFrameCallback = (raw, ctx, w, h) => {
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
    if (lm && st.gate.side && options.drawGuide !== false) drawStanceGlow(ctx, lm, w, h, st.gate.side, st.frac, st.pass, posture, support);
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
      emitChecklist(labels.map(() => false));
      callbacks.onMessageUpdate(firstMsg);
      lastMessage = firstMsg;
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

/** A soft glow along the near arm and the line of the body while the check runs: saffron when every check passes. */
export function drawStanceGlow(
  ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number, side: ArmSide, frac: number, pass: boolean, posture: PuPosture = 'wall',
  support: PuSupport = 'knees',
): void {
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const arm = [lm[a.shoulder], lm[a.elbow], lm[a.wrist]];
  if (arm.some(p => vis(p) < 0.3)) return;
  const end = posture === 'floor'
    ? (vis(lm[g.knee]) >= LEG_VIS ? lm[g.knee] : null)
    : vis(lm[g.ankle]) >= LEG_VIS ? lm[g.ankle] : vis(lm[g.knee]) >= LEG_VIS ? lm[g.knee] : null;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const width = Math.max(10, Math.hypot((arm[0].x - arm[1].x) * w, (arm[0].y - arm[1].y) * h) * 0.22);
  const col = pass ? `rgba(255, 170, 70, ${0.3 + 0.45 * frac})` : 'rgba(255, 255, 255, 0.22)';
  if (end && vis(lm[a.hip]) >= 0.3) {
    ctx.strokeStyle = pass ? `rgba(255, 210, 140, ${0.18 + 0.3 * frac})` : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = width * 0.7;
    ctx.beginPath();
    ctx.moveTo(arm[0].x * w, arm[0].y * h);
    ctx.lineTo(lm[a.hip].x * w, lm[a.hip].y * h);
    ctx.lineTo(end.x * w, end.y * h);
    // On the toes the line runs on, down the straight leg to the heel.
    if (posture === 'floor' && support === 'toes' && vis(lm[g.ankle]) >= LEG_VIS) ctx.lineTo(lm[g.ankle].x * w, lm[g.ankle].y * h);
    ctx.stroke();
  }
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(arm[0].x * w, arm[0].y * h);
  ctx.lineTo(arm[1].x * w, arm[1].y * h);
  ctx.lineTo(arm[2].x * w, arm[2].y * h);
  ctx.stroke();
  ctx.fillStyle = pass ? 'rgba(255, 224, 160, 0.92)' : 'rgba(255, 255, 255, 0.7)';
  for (const p of arm) {
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, width * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
