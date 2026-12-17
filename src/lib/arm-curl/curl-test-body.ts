/**
 * curl-test-body.ts — a scripted player for the tests and the development
 * preview: 33 pose landmarks of a person sitting side-on to a phone on its
 * side, the near arm hanging for the camera check and then curling, with a
 * half lift or a swinging upper arm when asked. Never used with a real camera.
 */
import { IDX, type ArmSide, type Lm } from './curl-geometry';
import type { CurlStage } from './curl-round';

/** The frame the performer is drawn in (landscape, like the phone on its side). */
export const DEMO_FRAME = Object.freeze({ w: 1280, h: 720 });

export interface SeatedPose {
  /** Hip x, share of frame width. */
  hipX: number;
  /** Hip y, share of frame height. */
  hipY: number;
  /** Shoulder to hip, frame-height units. */
  TR: number;
  /** Frame width / height. */
  aspect: number;
  /** Which way the player faces in the raw picture. */
  facing: 1 | -1;
  /** The arm nearer the phone. */
  near: ArmSide;
  /** Elbow angle of the near arm, degrees (180 straight). */
  elbowDeg: number;
  /** Upper arm forward of the trunk line, degrees. */
  upperArmDeg?: number;
  /** Trunk lean forward, degrees. */
  leanDeg?: number;
  /** The near arm out of sight (low visibility). */
  hideArm?: boolean;
  /** Seen from the front instead of side-on (for the gate's tests). */
  frontOn?: boolean;
}

const RAD = Math.PI / 180;

/** The landmarks of one seated, side-on pose. */
export function seatedLandmarks(p: SeatedPose): Lm[] {
  const A = p.aspect;
  const f = p.facing;
  const TR = p.TR;
  const out: Lm[] = Array.from({ length: 33 }, () => ({ x: p.hipX, y: p.hipY, z: 0, visibility: 0.2 }));
  const hipXH = p.hipX * A;
  const lean = (p.leanDeg ?? 0) * RAD;
  // Points in frame-height units; `near` is +depth towards the camera.
  const put = (i: number, X: number, Y: number, visibility: number, z: number) => {
    out[i] = { x: X / A, y: Y, z, visibility };
  };
  const sh = { x: hipXH + Math.sin(lean) * TR * f, y: p.hipY - Math.cos(lean) * TR };
  const across = p.frontOn ? TR * 0.8 : TR * 0.06;
  const L = (near: boolean) => (near ? (p.near === 'left' ? 'L' : 'R') : (p.near === 'left' ? 'R' : 'L'));
  const idx = (side: 'L' | 'R', part: 'SHOULDER' | 'ELBOW' | 'WRIST' | 'INDEX' | 'HIP' | 'KNEE' | 'EAR') => (IDX as Record<string, number>)[`${side}_${part}`];
  const ankle = { L: 27, R: 28 };

  // Head.
  const head = { x: sh.x + f * TR * 0.2, y: sh.y - TR * 0.42 };
  put(IDX.NOSE, head.x + f * TR * 0.09, head.y, 0.98, -0.3);
  for (const i of [1, 2, 3, 4, 5, 6]) put(i, head.x + f * TR * 0.07, head.y - TR * 0.04, 0.9, -0.25);
  put(9, head.x + f * TR * 0.07, head.y + TR * 0.06, 0.95, -0.25);
  put(10, head.x + f * TR * 0.07, head.y + TR * 0.06, 0.95, -0.25);

  for (const near of [true, false]) {
    const s = L(near);
    const off = near ? 0 : -f * across;
    const vis = near ? 0.97 : 0.45;
    const z = near ? -0.2 : 0.2;
    put(idx(s, 'EAR'), head.x - f * TR * 0.04 + off, head.y - TR * 0.02, near ? 0.95 : 0.4, z);
    const S = { x: sh.x + off, y: sh.y };
    put(idx(s, 'SHOULDER'), S.x, S.y, vis, z);
    const H = { x: hipXH + off, y: p.hipY };
    put(idx(s, 'HIP'), H.x, H.y, near ? 0.9 : 0.5, z);
    put(idx(s, 'KNEE'), H.x + f * TR * 0.85, H.y + TR * 0.03, near ? 0.85 : 0.5, z);
    put(ankle[s], H.x + f * TR * 0.85, H.y + TR * 0.85, 0.5, z);
    // The arm: the far one hangs; the near one does what it is told.
    const theta = ((near ? p.upperArmDeg ?? 0 : 4) * RAD) - lean;
    const elbowDeg = near ? p.elbowDeg : 165;
    const UA = TR * 0.6;
    const FA = TR * 0.52;
    const E = { x: S.x + Math.sin(theta) * UA * f, y: S.y + Math.cos(theta) * UA };
    const phi = theta + (180 - elbowDeg) * RAD;
    const W = { x: E.x + Math.sin(phi) * FA * f, y: E.y + Math.cos(phi) * FA };
    const I = { x: W.x + Math.sin(phi) * TR * 0.16 * f, y: W.y + Math.cos(phi) * TR * 0.16 };
    const armVis = near && p.hideArm ? 0.1 : vis;
    put(idx(s, 'ELBOW'), E.x, E.y, armVis, z);
    put(idx(s, 'WRIST'), W.x, W.y, armVis, z);
    put(idx(s, 'INDEX'), I.x, I.y, armVis * 0.95, z);
  }
  if (p.frontOn) {
    // Facing the phone: both shoulders spread wide and equally seen.
    out[IDX.L_SHOULDER].visibility = 0.95;
    out[IDX.R_SHOULDER].visibility = 0.95;
  }
  return out;
}

export interface CurlPerformerOptions {
  /** Which way the performer faces in the raw picture (default -1: to the left of the raw picture, right on the mirrored screen). */
  facing?: 1 | -1;
  /** Seconds per curl (default 2.1). */
  period?: number;
  /** Every Nth curl stops half way (0: never). */
  halfEvery?: number;
  /** Every Nth curl swings the upper arm (0: never). */
  swingEvery?: number;
  /** Hide the arm for `ms` starting `at` ms into the pour. */
  lostAt?: { at: number; ms: number };
  /** Frame width / height (default the landscape demo frame). */
  aspect?: number;
  /** Seconds per curl for the second arm (default `period`). */
  period2?: number;
  /** Between arms: out of the picture this long while the phone is moved (default 3000 ms). */
  awayMs?: number;
  /** Between arms: the phone is never moved (the same arm stays nearer it). */
  neverSwitch?: boolean;
}

export interface PerformerInput {
  mode: 'calib' | 'play';
  stage: CurlStage | null;
  now: number;
}

/** A performer: call `frame()` once per detection frame. */
export function createCurlPerformer(opts: CurlPerformerOptions = {}) {
  const aspect = opts.aspect ?? DEMO_FRAME.w / DEMO_FRAME.h;
  const facing0 = opts.facing ?? -1;
  let pourStart: number | null = null;
  let armNo = 1;
  let switchAt: number | null = null;
  const baseFor = (facing: 1 | -1) => ({ hipX: 0.5 - facing * 0.04, hipY: 0.76, TR: 0.32, aspect, facing, near: (facing === 1 ? 'right' : 'left') as ArmSide });
  let base = baseFor(facing0);

  return {
    frame(input: PerformerInput): Lm[] | null {
      const breath = Math.sin(input.now / 1400) * 0.4;
      if (input.stage === 'switch') {
        // Moving the phone to the other side: out of the picture, then seated the other way round.
        if (switchAt === null) switchAt = input.now;
        if (!opts.neverSwitch && input.now - switchAt < (opts.awayMs ?? 3000)) return null;
        if (!opts.neverSwitch && armNo === 1) {
          armNo = 2;
          base = baseFor(facing0 === 1 ? -1 : 1);
        }
      } else switchAt = null;
      const period = (armNo === 2 && opts.period2 ? opts.period2 : opts.period ?? 2.1) * 1000;
      if (input.mode === 'calib' || input.stage !== 'pour') {
        if (input.stage !== 'pour' && input.stage !== 'time' && input.stage !== 'ending') pourStart = null;
        return seatedLandmarks({ ...base, elbowDeg: 168 + breath, upperArmDeg: 3 });
      }
      if (pourStart === null) pourStart = input.now;
      const t = input.now - pourStart;
      if (opts.lostAt && t >= opts.lostAt.at && t < opts.lostAt.at + opts.lostAt.ms) {
        return seatedLandmarks({ ...base, elbowDeg: 168, hideArm: true });
      }
      const rep = Math.floor(t / period);
      const ph = (t % period) / period;
      const half = !!opts.halfEvery && rep % opts.halfEvery === opts.halfEvery - 1;
      const swing = !!opts.swingEvery && rep % opts.swingEvery === opts.swingEvery - 2;
      // A short pause at the bottom, then up and down.
      const u = ph < 0.12 ? 0 : (ph - 0.12) / 0.88;
      const lift = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
      const minDeg = half ? 100 : 42;
      const elbowDeg = 168 - (168 - minDeg) * lift;
      // A swing throws the elbow forward early in the lift, where it does the lifting.
      const upperArmDeg = swing ? 3 + 55 * Math.min(1, lift * 2) : 3 + 10 * lift;
      return seatedLandmarks({ ...base, elbowDeg, upperArmDeg });
    },
  };
}
