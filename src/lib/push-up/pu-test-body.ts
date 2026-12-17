/**
 * pu-test-body.ts — a scripted player for the tests and the development
 * preview: 33 pose landmarks of a person standing side-on to a phone on its
 * side, hands on a wall at shoulder height, doing wall push-ups. The body
 * pivots at the ankles as one straight line (or bends at the hips when
 * asked); the hands stay on the wall and the elbow is solved from the
 * shoulder's distance to the hand. Never used with a real camera.
 */
import { IDX, type ArmSide, type Lm } from './pu-geometry';
import type { PuStage } from './pu-round';

/** The frame the performer is drawn in (landscape, like the phone on its side). */
export const DEMO_FRAME = Object.freeze({ w: 1280, h: 720 });

const RAD = Math.PI / 180;

export interface WallBody {
  /** Width over height of the frame. */
  aspect: number;
  /** Which way the player faces in the raw picture (towards the wall). */
  facing: 1 | -1;
  /** The arm nearer the phone. */
  near: ArmSide;
  /** The ankle, raw shares of the frame. */
  ankleX: number;
  ankleY: number;
  /** Shoulder to hip, frame-height units. */
  TR: number;
}

export interface WallPose {
  /** The near elbow's angle, degrees (180 straight). */
  elbowDeg: number;
  /** Bend at the hips, degrees (0 straight as a plank; positive piked back). */
  pikeDeg?: number;
  /** The near arm out of sight. */
  hideArm?: boolean;
  /** Seen from the front instead of side-on (for the gate's tests). */
  frontOn?: boolean;
  /** The hands off the wall, arms hanging (stepped back). */
  handsDown?: boolean;
}

const UA_TR = 0.62;
const FA_TR = 0.58;
const LEG_TR = 1.55;
/** At rest the body leans this far towards the wall. */
const LEAN0_DEG = 5;
/** The arms at rest on the wall: this elbow angle. */
const REST_ELBOW = 166;

/** The shoulder for a body leaning `lambda` (radians) with a bend at the hips `pike` (radians). Frame-height units. */
function shoulderAt(b: WallBody, lambda: number, pike: number) {
  const ax = b.ankleX * b.aspect;
  const ay = b.ankleY;
  const f = b.facing;
  const hip = { x: ax + f * Math.sin(lambda) * LEG_TR * b.TR, y: ay - Math.cos(lambda) * LEG_TR * b.TR };
  const tl = lambda + pike;
  const sh = { x: hip.x + f * Math.sin(tl) * b.TR, y: hip.y - Math.cos(tl) * b.TR };
  return { hip, sh, tl };
}

function lawOfCos(elbowDeg: number, ua: number, fa: number): number {
  return Math.sqrt(ua * ua + fa * fa - 2 * ua * fa * Math.cos(elbowDeg * RAD));
}

/** Where the hand rests on the wall for this body (frame-height units). */
export function wallHand(b: WallBody): { x: number; y: number } {
  const { sh } = shoulderAt(b, LEAN0_DEG * RAD, 0);
  const d = lawOfCos(REST_ELBOW, UA_TR * b.TR, FA_TR * b.TR);
  return { x: sh.x + b.facing * d, y: sh.y + b.TR * 0.04 };
}

/** The landmarks of one wall push-up pose. */
export function wallLandmarks(b: WallBody, p: WallPose): Lm[] {
  const A = b.aspect;
  const f = b.facing;
  const TR = b.TR;
  const UA = UA_TR * TR;
  const FA = FA_TR * TR;
  const pike = (p.pikeDeg ?? 0) * RAD;
  const W = wallHand(b);
  // Solve the lean so the shoulder sits at the right distance from the hand.
  const want = lawOfCos(Math.max(40, Math.min(178, p.elbowDeg)), UA, FA);
  let lo = -60 * RAD;
  let hi = 70 * RAD;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const { sh } = shoulderAt(b, mid, pike);
    const d = Math.hypot(W.x - sh.x, W.y - sh.y);
    if (d > want) lo = mid;
    else hi = mid;
  }
  const lambda = p.handsDown ? 0 : (lo + hi) / 2;
  const { hip, sh, tl } = shoulderAt(b, lambda, p.handsDown ? 0 : pike);

  const out: Lm[] = Array.from({ length: 33 }, () => ({ x: hip.x / A, y: hip.y, z: 0, visibility: 0.2 }));
  const put = (i: number, X: number, Y: number, visibility: number, z: number) => {
    out[i] = { x: X / A, y: Y, z, visibility };
  };
  const across = p.frontOn ? TR * 0.8 : TR * 0.06;
  const sideOf = (near: boolean): 'L' | 'R' => (near ? (b.near === 'left' ? 'L' : 'R') : (b.near === 'left' ? 'R' : 'L'));
  const idx = (s: 'L' | 'R', part: string) => (IDX as Record<string, number>)[`${s}_${part}`];

  // The head, on the line of the trunk, the face towards the wall.
  const head = { x: sh.x + f * Math.sin(tl) * TR * 0.42 + f * TR * 0.08, y: sh.y - Math.cos(tl) * TR * 0.42 };
  put(IDX.NOSE, head.x + f * TR * 0.09, head.y, 0.98, -0.3);
  for (const i of [1, 2, 3, 4, 5, 6]) put(i, head.x + f * TR * 0.07, head.y - TR * 0.04, 0.9, -0.25);
  put(9, head.x + f * TR * 0.08, head.y + TR * 0.07, 0.95, -0.25);
  put(10, head.x + f * TR * 0.08, head.y + TR * 0.07, 0.95, -0.25);

  for (const near of [true, false]) {
    const s = sideOf(near);
    const off = near ? 0 : -f * across;
    const v = near ? 0.97 : 0.45;
    const z = near ? -0.2 : 0.2;
    put(idx(s, 'EAR'), head.x - f * TR * 0.04 + off, head.y - TR * 0.02, near ? 0.95 : 0.4, z);
    const S = { x: sh.x + off, y: sh.y };
    put(idx(s, 'SHOULDER'), S.x, S.y, v, z);
    const H = { x: hip.x + off, y: hip.y };
    put(idx(s, 'HIP'), H.x, H.y, near ? 0.9 : 0.5, z);
    const ank = { x: b.ankleX * A + off, y: b.ankleY };
    const knee = { x: (H.x + ank.x) / 2 + f * TR * 0.02, y: (H.y + ank.y) / 2 };
    put(idx(s, 'KNEE'), knee.x, knee.y, near ? 0.9 : 0.5, z);
    put(idx(s, 'ANKLE'), ank.x, ank.y, near ? 0.85 : 0.45, z);
    put(idx(s, 'HEEL'), ank.x - f * TR * 0.08, ank.y + TR * 0.04, near ? 0.8 : 0.4, z);
    put(near ? (b.near === 'left' ? 31 : 32) : (b.near === 'left' ? 32 : 31), ank.x + f * TR * 0.3, ank.y + TR * 0.05, near ? 0.8 : 0.4, z);

    let E: { x: number; y: number };
    let Wp: { x: number; y: number };
    let I: { x: number; y: number };
    if (p.handsDown) {
      E = { x: S.x - f * TR * 0.02, y: S.y + UA };
      Wp = { x: E.x, y: E.y + FA };
      I = { x: Wp.x, y: Wp.y + TR * 0.16 };
    } else {
      Wp = { x: W.x + off, y: W.y };
      const dx = Wp.x - S.x;
      const dy = Wp.y - S.y;
      const d = Math.max(1e-6, Math.hypot(dx, dy));
      const cosA = Math.max(-1, Math.min(1, (UA * UA + d * d - FA * FA) / (2 * UA * d)));
      const alpha = Math.acos(cosA);
      const base = Math.atan2(dy, dx);
      // Two answers; the elbow drops below the line from shoulder to hand.
      const e1 = { x: S.x + UA * Math.cos(base + alpha), y: S.y + UA * Math.sin(base + alpha) };
      const e2 = { x: S.x + UA * Math.cos(base - alpha), y: S.y + UA * Math.sin(base - alpha) };
      E = e1.y >= e2.y ? e1 : e2;
      I = { x: Wp.x + f * TR * 0.02, y: Wp.y - TR * 0.16 };
    }
    const armVis = near && p.hideArm ? 0.1 : v;
    put(idx(s, 'ELBOW'), E.x, E.y, armVis, z);
    put(idx(s, 'WRIST'), Wp.x, Wp.y, armVis, z);
    put(idx(s, 'INDEX'), I.x, I.y, armVis * 0.95, z);
  }
  if (p.frontOn) {
    out[IDX.L_SHOULDER].visibility = 0.95;
    out[IDX.R_SHOULDER].visibility = 0.95;
  }
  return out;
}

export interface PuPerformerOptions {
  /** Which way the performer faces in the raw picture (default -1: the wall to the right on the mirrored screen). */
  facing?: 1 | -1;
  /** Seconds per push-up (default 2.4). */
  period?: number;
  /** Push-ups before the performer rests (default 12). */
  reps?: number;
  /** Every Nth push-up stops short of a right angle (0: never). */
  shallowEvery?: number;
  /** Every Nth push-up bends at the hips (0: never). */
  bentEvery?: number;
  /** After the push-ups, step back from the wall instead of resting on it. */
  stepBack?: boolean;
  /** Hide the arm for `ms` starting `at` ms into the set. */
  lostAt?: { at: number; ms: number };
  /** Frame width / height (default the landscape demo frame). */
  aspect?: number;
}

export interface PuPerformerInput {
  mode: 'calib' | 'play';
  stage: PuStage | null;
  now: number;
}

/** A performer: call `frame()` once per detection frame. */
export function createPuPerformer(opts: PuPerformerOptions = {}) {
  const aspect = opts.aspect ?? DEMO_FRAME.w / DEMO_FRAME.h;
  const facing = opts.facing ?? -1;
  const body: WallBody = {
    aspect, facing, near: facing === 1 ? 'right' : 'left', ankleX: 0.5 - facing * 0.07, ankleY: 0.9, TR: 0.2,
  };
  const reps = opts.reps ?? 12;
  const period = (opts.period ?? 2.4) * 1000;
  let setStart: number | null = null;

  return {
    body,
    frame(input: PuPerformerInput): Lm[] | null {
      const breath = Math.sin(input.now / 1400) * 0.6;
      const rest = wallLandmarks(body, { elbowDeg: REST_ELBOW + breath });
      if (input.mode === 'calib' || input.stage !== 'set') {
        if (input.stage !== 'set' && input.stage !== 'bas' && input.stage !== 'ending') setStart = null;
        if ((input.stage === 'bas' || input.stage === 'ending') && opts.stepBack) return wallLandmarks(body, { elbowDeg: 170, handsDown: true });
        return rest;
      }
      if (setStart === null) setStart = input.now;
      const t = input.now - setStart;
      if (opts.lostAt && t >= opts.lostAt.at && t < opts.lostAt.at + opts.lostAt.ms) {
        return wallLandmarks(body, { elbowDeg: REST_ELBOW, hideArm: true });
      }
      const rep = Math.floor(t / period);
      if (rep >= reps) {
        return opts.stepBack ? wallLandmarks(body, { elbowDeg: 170, handsDown: true }) : rest;
      }
      const ph = (t % period) / period;
      const shallow = !!opts.shallowEvery && rep % opts.shallowEvery === opts.shallowEvery - 1;
      const bent = !!opts.bentEvery && rep % opts.bentEvery === opts.bentEvery - 2;
      // A short rest at the top, then down and back up.
      const u = ph < 0.14 ? 0 : (ph - 0.14) / 0.86;
      const down = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
      const minDeg = shallow ? 122 : 80;
      const elbowDeg = REST_ELBOW - (REST_ELBOW - minDeg) * down;
      return wallLandmarks(body, { elbowDeg, pikeDeg: bent ? 46 * down : 0 });
    },
  };
}
