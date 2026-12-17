/**
 * pu-mat-body.ts — a scripted player on the mat, for the tests and the
 * development preview: 33 pose landmarks of a person kneeling side-on to a
 * phone that lies on its side on the floor, hands under the shoulders,
 * doing knee push-ups (Push-up Test, Level 2), or in a plank on the toes
 * doing full push-ups (Level 3). The body pivots at the knees (or the toes)
 * as one straight line to the shoulder (or sags or pikes at the hips when
 * asked); the hands stay planted and the elbow is solved from the shoulder's
 * distance to the hand. Never used with a real camera.
 */
import { IDX, type ArmSide, type Lm } from './pu-geometry';
import type { PuStage } from './pu-round';
import { DEMO_FRAME } from './pu-test-body';

export { DEMO_FRAME };

const RAD = Math.PI / 180;

export interface MatBody {
  /** Width over height of the frame. */
  aspect: number;
  /** Which way the head points in the raw picture. */
  facing: 1 | -1;
  /** The arm nearer the phone. */
  near: ArmSide;
  /** The knee on the mat, raw shares of the frame. */
  kneeX: number;
  floorY: number;
  /** Shoulder to hip, frame-height units. */
  TR: number;
}

export interface MatPose {
  /** The near elbow's angle, degrees. */
  elbowDeg: number;
  /** The hips out of the line, degrees: positive sagging towards the floor, negative piked up. */
  hipDeg?: number;
  /** The near arm out of sight. */
  hideArm?: boolean;
  /** Seen from the front instead of side-on (for the gate's tests). */
  frontOn?: boolean;
  /** Kneeling up, hands off the mat. */
  kneelUp?: boolean;
  /** Sat back on the heels, hands still on the mat. */
  sitBack?: boolean;
  /** On the toes instead of the knees (Level 3's position): a plank pivoting at the planted toes. */
  onToes?: boolean;
  /** From a plank on the toes, the knees dropped onto the mat (the toes and the hands still planted). */
  kneesDownFromToes?: boolean;
}

const UA_TR = 0.62;
const FA_TR = 0.58;
const THIGH_TR = 0.95;
const SHIN_TR = 0.9;
/** The joints sit this far above the floor (the knee, the wrist), frame-height units per TR. */
const JOINT_UP_TR = 0.05;
/** The arms straight under the shoulders: this elbow angle. */
export const MAT_REST_ELBOW = 166;

function lawOfCos(elbowDeg: number, ua: number, fa: number): number {
  return Math.sqrt(ua * ua + fa * fa - 2 * ua * fa * Math.cos(elbowDeg * RAD));
}

type Pt = { x: number; y: number };

/** The body from a knee at `k`, the thigh at `theta` above the floor and the hips `hip` out of line (radians). Frame-height units. */
function bodyFromKnee(b: MatBody, k: Pt, theta: number, hip: number) {
  const f = b.facing;
  const h = { x: k.x + f * Math.cos(theta) * THIGH_TR * b.TR, y: k.y - Math.sin(theta) * THIGH_TR * b.TR };
  const tl = theta + hip;
  const s = { x: h.x + f * Math.cos(tl) * b.TR, y: h.y - Math.sin(tl) * b.TR };
  return { k, h, s, tl };
}

/** The body for a thigh at `theta` above the floor and the hips `hip` out of line (radians), the knee on the mat. */
function bodyAt(b: MatBody, theta: number, hip: number) {
  return bodyFromKnee(b, { x: b.kneeX * b.aspect, y: b.floorY - JOINT_UP_TR * b.TR }, theta, hip);
}

/** Where the hand is planted: under the shoulder with the arms straight and the body straight. */
export function matHand(b: MatBody): { x: number; y: number } {
  const f = b.facing;
  const d = lawOfCos(MAT_REST_ELBOW, UA_TR * b.TR, FA_TR * b.TR);
  const L = (THIGH_TR + 1) * b.TR;
  const theta = Math.asin(Math.min(0.99, d / L));
  const k = { x: b.kneeX * b.aspect, y: b.floorY - JOINT_UP_TR * b.TR };
  return { x: k.x + f * Math.cos(theta) * L, y: k.y };
}

// ── on the toes (Level 3) ──
/** The planted toes' ankle: a shin's length behind where the knee kneels, a little off the floor. */
function toesAnkle(b: MatBody): Pt {
  return { x: b.kneeX * b.aspect - b.facing * SHIN_TR * b.TR, y: b.floorY - 0.1 * b.TR };
}

/** The plank pivoting at the toes: the leg at `theta` above the floor, the hips `hip` out of line (radians). */
function toesBodyAt(b: MatBody, theta: number, hip: number) {
  const f = b.facing;
  const a = toesAnkle(b);
  const k = { x: a.x + f * Math.cos(theta) * SHIN_TR * b.TR, y: a.y - Math.sin(theta) * SHIN_TR * b.TR };
  return { a, ...bodyFromKnee(b, k, theta, hip) };
}

/** Where the hand is planted in the plank: under the shoulder with the arms straight and the body straight. */
export function toesHand(b: MatBody): Pt {
  const f = b.facing;
  const d = lawOfCos(MAT_REST_ELBOW, UA_TR * b.TR, FA_TR * b.TR);
  const a = toesAnkle(b);
  const L = (SHIN_TR + THIGH_TR + 1) * b.TR;
  const handY = b.floorY - JOINT_UP_TR * b.TR;
  const theta = Math.asin(Math.min(0.99, Math.max(0, (a.y - (handY - d)) / L)));
  return { x: a.x + f * Math.cos(theta) * L, y: handY };
}

/** Bisect the angle at which the shoulder sits `want` from the hand. `at` places the body for an angle. */
function solveFor<T extends { s: Pt }>(at: (theta: number) => T, hand: Pt, want: number, lo = -5 * RAD, hi = 80 * RAD): T {
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const { s } = at(mid);
    if (Math.hypot(hand.x - s.x, hand.y - s.y) > want) hi = mid;
    else lo = mid;
  }
  return at((lo + hi) / 2);
}

/** The landmarks of one push-up pose on the mat. */
export function matLandmarks(b: MatBody, p: MatPose): Lm[] {
  const A = b.aspect;
  const f = b.facing;
  const TR = b.TR;
  const UA = UA_TR * TR;
  const FA = FA_TR * TR;
  const hipRad = (p.hipDeg ?? 0) * RAD;
  const plank = !!p.onToes || !!p.kneesDownFromToes;
  const Hd = plank ? toesHand(b) : matHand(b);
  const want = lawOfCos(Math.max(40, Math.min(178, p.elbowDeg)), UA, FA);
  let body: { k: Pt; h: Pt; s: Pt; tl: number };
  let toes: { a: Pt; k: Pt } | null = null;
  if (p.onToes) {
    // A plank on the toes: one straight line from the planted ankle to the shoulder over the hand.
    const t = solveFor(th => toesBodyAt(b, th, hipRad), Hd, want, -5 * RAD, 60 * RAD);
    toes = { a: t.a, k: t.k };
    body = t;
  } else if (p.kneesDownFromToes) {
    // The knees dropped to the mat under where they were in the plank; the toes and the hands stay put.
    const rest = solveFor(th => toesBodyAt(b, th, 0), Hd, lawOfCos(MAT_REST_ELBOW, UA, FA), -5 * RAD, 60 * RAD);
    const kn = { x: rest.k.x, y: b.floorY - JOINT_UP_TR * TR };
    body = solveFor(th => bodyFromKnee(b, kn, th, hipRad), Hd, want);
    toes = { a: toesAnkle(b), k: kn };
  } else if (p.kneelUp) {
    body = bodyAt(b, 88 * RAD, 0);
  } else if (p.sitBack) {
    // The hips back over the heels, the trunk low over the thighs, the arms reaching forward to the hands.
    const k = { x: b.kneeX * A, y: b.floorY - JOINT_UP_TR * TR };
    const h = { x: k.x - f * TR * 0.55, y: k.y - TR * 0.45 };
    const s = { x: h.x + f * TR * 0.92, y: h.y - TR * 0.12 };
    body = { k, h, s, tl: Math.atan2(h.y - s.y, Math.abs(s.x - h.x)) };
  } else {
    // Solve the thigh's angle so the shoulder sits at the right distance from the hand.
    body = solveFor(th => bodyAt(b, th, hipRad), Hd, want);
  }
  const { k, h, s, tl } = body;

  const out: Lm[] = Array.from({ length: 33 }, () => ({ x: h.x / A, y: h.y, z: 0, visibility: 0.2 }));
  const put = (i: number, X: number, Y: number, visibility: number, z: number) => {
    out[i] = { x: X / A, y: Y, z, visibility };
  };
  const across = p.frontOn ? TR * 0.8 : TR * 0.05;
  const sideOf = (near: boolean): 'L' | 'R' => (near ? (b.near === 'left' ? 'L' : 'R') : (b.near === 'left' ? 'R' : 'L'));
  const idx = (sd: 'L' | 'R', part: string) => (IDX as Record<string, number>)[`${sd}_${part}`];

  // The head on the line of the trunk, the face towards the mat.
  const dir = { x: f * Math.cos(tl), y: -Math.sin(tl) };
  const head = { x: s.x + dir.x * TR * 0.42, y: s.y + dir.y * TR * 0.42 + TR * 0.04 };
  put(IDX.NOSE, head.x + f * TR * 0.06, head.y + TR * 0.08, 0.92, -0.3);
  for (const i of [1, 2, 3, 4, 5, 6]) put(i, head.x + f * TR * 0.05, head.y + TR * 0.02, 0.85, -0.25);
  put(9, head.x + f * TR * 0.07, head.y + TR * 0.11, 0.9, -0.25);
  put(10, head.x + f * TR * 0.07, head.y + TR * 0.11, 0.9, -0.25);

  for (const near of [true, false]) {
    const sd = sideOf(near);
    const off = near ? 0 : -f * across;
    const v = near ? 0.96 : 0.45;
    const z = near ? -0.2 : 0.2;
    put(idx(sd, 'EAR'), head.x - f * TR * 0.04 + off, head.y - TR * 0.02, near ? 0.9 : 0.4, z);
    const S = { x: s.x + off, y: s.y };
    put(idx(sd, 'SHOULDER'), S.x, S.y, v, z);
    put(idx(sd, 'HIP'), h.x + off, h.y, near ? 0.9 : 0.5, z);
    if (toes) {
      // On the toes: the leg one straight line from the hip, through the knee, to the ankle on the floor.
      const ank = { x: toes.a.x + off, y: toes.a.y };
      put(idx(sd, 'KNEE'), toes.k.x + off, toes.k.y, near ? 0.9 : 0.5, z);
      put(idx(sd, 'ANKLE'), ank.x, ank.y, near ? 0.8 : 0.4, z);
      put(idx(sd, 'HEEL'), ank.x - f * TR * 0.06, ank.y - TR * 0.06, near ? 0.7 : 0.35, z);
      put(near ? (b.near === 'left' ? 31 : 32) : (b.near === 'left' ? 32 : 31), ank.x + f * TR * 0.08, ank.y + TR * 0.04, near ? 0.7 : 0.35, z);
    } else {
      put(idx(sd, 'KNEE'), k.x + off, k.y, near ? 0.9 : 0.5, z);
      // The ankles crossed and lifted off the mat behind the knees.
      const ank = { x: k.x - f * Math.cos(32 * RAD) * SHIN_TR * TR + off, y: k.y - Math.sin(32 * RAD) * SHIN_TR * TR };
      put(idx(sd, 'ANKLE'), ank.x, ank.y, near ? 0.7 : 0.35, z);
      put(idx(sd, 'HEEL'), ank.x - f * TR * 0.04, ank.y - TR * 0.06, near ? 0.6 : 0.3, z);
      put(near ? (b.near === 'left' ? 31 : 32) : (b.near === 'left' ? 32 : 31), ank.x - f * TR * 0.14, ank.y + TR * 0.02, near ? 0.6 : 0.3, z);
    }

    let E: { x: number; y: number };
    let Wp: { x: number; y: number };
    let I: { x: number; y: number };
    if (p.kneelUp) {
      E = { x: S.x + f * TR * 0.04, y: S.y + UA };
      Wp = { x: E.x + f * TR * 0.02, y: E.y + FA };
      I = { x: Wp.x, y: Wp.y + TR * 0.14 };
    } else {
      Wp = { x: Hd.x + off, y: Hd.y };
      const dx = Wp.x - S.x;
      const dy = Wp.y - S.y;
      const d = Math.max(1e-6, Math.min(UA + FA - 1e-6, Math.hypot(dx, dy)));
      const cosA = Math.max(-1, Math.min(1, (UA * UA + d * d - FA * FA) / (2 * UA * d)));
      const alpha = Math.acos(cosA);
      const base = Math.atan2(dy, dx);
      // Two answers; the elbow goes back towards the knees.
      const e1 = { x: S.x + UA * Math.cos(base + alpha), y: S.y + UA * Math.sin(base + alpha) };
      const e2 = { x: S.x + UA * Math.cos(base - alpha), y: S.y + UA * Math.sin(base - alpha) };
      E = (e1.x - e2.x) * f <= 0 ? e1 : e2;
      I = { x: Wp.x + f * TR * 0.16, y: Wp.y + TR * 0.02 };
    }
    const armVis = near && p.hideArm ? 0.1 : v;
    put(idx(sd, 'ELBOW'), E.x, E.y, armVis, z);
    put(idx(sd, 'WRIST'), Wp.x, Wp.y, armVis, z);
    put(idx(sd, 'INDEX'), I.x, I.y, armVis * 0.95, z);
  }
  if (p.frontOn) {
    out[IDX.L_SHOULDER].visibility = 0.95;
    out[IDX.R_SHOULDER].visibility = 0.95;
  }
  return out;
}

/** How the scripted set ends on the mat. */
export type MatEnd = 'rest' | 'sag' | 'pike' | 'up' | 'sitBack' | 'knees';

export interface MatPerformerOptions {
  /** Which way the head points in the raw picture (default -1). */
  facing?: 1 | -1;
  /** Seconds per push-up (default 2.4). */
  period?: number;
  /** Push-ups before the set ends (default 12). With `end` 'sag' or 'pike', the one after these breaks the line. */
  reps?: number;
  /** Every Nth push-up stops short of a right angle (0: never). */
  shallowEvery?: number;
  /** How the set ends (default: a rest at the top). */
  end?: MatEnd;
  /** Hide the arm for `ms` starting `at` ms into the set. */
  lostAt?: { at: number; ms: number };
  /** Frame width / height (default the landscape demo frame). */
  aspect?: number;
  /** A small wobble of the hips in every push-up, degrees (a real body is never quite rigid). */
  wobbleDeg?: number;
  /** On the knees (Level 2, the default) or in a plank on the toes (Level 3). */
  support?: 'knees' | 'toes';
}

export interface MatPerformerInput {
  mode: 'calib' | 'play';
  stage: PuStage | null;
  now: number;
}

/** A performer on the mat: call `frame()` once per detection frame. */
export function createMatPerformer(opts: MatPerformerOptions = {}) {
  const aspect = opts.aspect ?? DEMO_FRAME.w / DEMO_FRAME.h;
  const facing = opts.facing ?? -1;
  const body: MatBody = {
    aspect, facing, near: facing === 1 ? 'right' : 'left', kneeX: 0.5 - facing * 0.2, floorY: 0.8, TR: 0.24,
  };
  const reps = opts.reps ?? 12;
  const period = (opts.period ?? 2.4) * 1000;
  const end: MatEnd = opts.end ?? 'rest';
  const wobble = opts.wobbleDeg ?? 0;
  const onToes = opts.support === 'toes';
  let setStart: number | null = null;

  const endPose = (): Lm[] => {
    if (end === 'up') return matLandmarks(body, { elbowDeg: 170, kneelUp: true });
    if (end === 'sitBack') return matLandmarks(body, { elbowDeg: 170, sitBack: true });
    if (end === 'knees') return matLandmarks(body, { elbowDeg: MAT_REST_ELBOW, kneesDownFromToes: true });
    return matLandmarks(body, { elbowDeg: MAT_REST_ELBOW, onToes });
  };

  return {
    body,
    frame(input: MatPerformerInput): Lm[] | null {
      const breath = Math.sin(input.now / 1400) * 0.6;
      const rest = matLandmarks(body, { elbowDeg: MAT_REST_ELBOW + breath, onToes });
      if (input.mode === 'calib' || input.stage !== 'set') {
        if (input.stage !== 'set' && input.stage !== 'bas' && input.stage !== 'ending') setStart = null;
        if (input.stage === 'bas' || input.stage === 'ending') return endPose();
        return rest;
      }
      if (setStart === null) setStart = input.now;
      const t = input.now - setStart;
      if (opts.lostAt && t >= opts.lostAt.at && t < opts.lostAt.at + opts.lostAt.ms) {
        return matLandmarks(body, { elbowDeg: MAT_REST_ELBOW, hideArm: true, onToes });
      }
      const rep = Math.floor(t / period);
      const ph = (t % period) / period;
      const u = ph < 0.14 ? 0 : (ph - 0.14) / 0.86;
      const down = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
      if (rep >= reps) {
        if (end === 'sag' || end === 'pike') {
          // The next push-up breaks the line: the hips go out of it as the chest lowers, and stay out.
          const into = rep === reps ? Math.min(1, u * 2.2) : 1;
          const hipDeg = (end === 'sag' ? 38 : -38) * into;
          return matLandmarks(body, { elbowDeg: MAT_REST_ELBOW - (MAT_REST_ELBOW - 95) * (rep === reps ? down : 0.5), hipDeg, onToes });
        }
        if (end === 'knees') {
          // The next push-up: down part way, then the knees drop to the mat, and stay there.
          if (rep === reps && u < 0.35) return matLandmarks(body, { elbowDeg: MAT_REST_ELBOW - (MAT_REST_ELBOW - 110) * down, onToes });
          return matLandmarks(body, { elbowDeg: 130, kneesDownFromToes: true });
        }
        return endPose();
      }
      const shallow = !!opts.shallowEvery && rep % opts.shallowEvery === opts.shallowEvery - 1;
      const minDeg = shallow ? 124 : 82;
      const elbowDeg = MAT_REST_ELBOW - (MAT_REST_ELBOW - minDeg) * down;
      return matLandmarks(body, { elbowDeg, hipDeg: wobble * Math.sin(2 * Math.PI * u), onToes });
    },
  };
}
