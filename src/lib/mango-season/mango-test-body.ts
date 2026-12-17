/**
 * mango-test-body.ts — a synthetic front-view body for the tests and the dev
 * preview, and a scripted performer that plays Mango Season by reacting to
 * what the engine asks for.
 *
 * Raw, unmirrored coordinates, as the camera sees a player facing it: the
 * player's anatomical left is at the LARGER x. Sizes are in leg lengths (LL),
 * converted to frame units with the frame's aspect.
 */
import type { Lm } from './mango-geometry';
import type { MangoHudState } from './mango-hud';
import { MSG_HANDS_VIEW, MSG_HEELS, MSG_RAISE, MSG_REACH_HOLD } from './mango-calibration';

export interface BodyPose {
  /** Raw x of the hip mid-point. */
  hipX: number;
  /** Raw y of the floor under the feet. */
  floorY: number;
  /** Leg length, frame-height units. */
  LL: number;
  /** Frame width / height. */
  aspect: number;
  /** The whole body lifted off the floor, LL (a jump). */
  rise: number;
  /** Squat depth: 0 standing, 1 hips at knee level. */
  depth: number;
  arms: 'sides' | 'up' | 'chest' | 'thighs';
  /** Wrists a little lower than full reach when `arms` is 'up', LL. */
  reachShort: number;
  /** Extra lift of each ankle, LL (a step, a foot landing late). */
  liftL: number;
  liftR: number;
  /** Sideways shift of each ankle, LL (positive toward the player's left). */
  shiftL: number;
  shiftR: number;
  /** Sideways sway of the hips and trunk, LL (positive toward the player's left). */
  sway: number;
  /** Knees drawn inward, LL. */
  kneeIn: number;
  /** Per-landmark visibility overrides. */
  visibility?: Partial<Record<number, number>>;
}

export const DEFAULT_POSE: BodyPose = {
  hipX: 0.5, floorY: 0.88, LL: 0.27, aspect: 720 / 1280,
  rise: 0, depth: 0, arms: 'sides', reachShort: 0,
  liftL: 0, liftR: 0, shiftL: 0, shiftR: 0, sway: 0, kneeIn: 0,
};

/** All 33 landmarks for a pose. */
export function bodyFrame(p: Partial<BodyPose> = {}): Lm[] {
  const o: BodyPose = { ...DEFAULT_POSE, ...p };
  const LL = o.LL;
  const ax = (dLL: number) => (dLL * LL) / o.aspect; // LL -> raw x
  const up = o.rise * LL;
  const sway = ax(o.sway);
  const floor = o.floorY - up;
  const hipY = floor - LL + o.depth * 0.5 * LL;
  const kneeY = floor - 0.5 * LL;
  const trunk = 0.62 * LL * (1 - 0.22 * Math.min(1, o.depth));
  const shY = hipY - trunk;
  const noseY = shY - 0.28 * LL;
  const cx = o.hipX + sway;
  const pts: Lm[] = Array.from({ length: 33 }, () => ({ x: cx, y: shY, z: 0, visibility: 0.95 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x, y, z: 0, visibility: 0.95 }; };

  set(0, cx, noseY);
  set(2, cx + ax(0.04), noseY - 0.03 * LL);
  set(5, cx - ax(0.04), noseY - 0.03 * LL);
  set(7, cx + ax(0.09), noseY);
  set(8, cx - ax(0.09), noseY);
  set(11, cx + ax(0.26), shY);
  set(12, cx - ax(0.26), shY);
  set(23, cx + ax(0.17), hipY);
  set(24, cx - ax(0.17), hipY);
  // Knees: a squat pushes them a little wider; kneeIn draws them toward the mid-line.
  const kw = 0.14 + 0.05 * Math.min(1, o.depth) - o.kneeIn;
  set(25, o.hipX + ax(kw), kneeY);
  set(26, o.hipX - ax(kw), kneeY);
  set(27, o.hipX + ax(0.12) + ax(o.shiftL), floor - o.liftL * LL);
  set(28, o.hipX - ax(0.12) + ax(o.shiftR), floor - o.liftR * LL);
  // Heels and toes follow the ankles.
  set(29, pts[27].x, pts[27].y + 0.03 * LL);
  set(30, pts[28].x, pts[28].y + 0.03 * LL);
  set(31, pts[27].x + ax(0.02), pts[27].y + 0.05 * LL);
  set(32, pts[28].x - ax(0.02), pts[28].y + 0.05 * LL);

  let wl: [number, number];
  let wr: [number, number];
  if (o.arms === 'up') {
    const wy = shY - (0.66 - o.reachShort) * LL;
    wl = [cx + ax(0.14), wy];
    wr = [cx - ax(0.14), wy];
  } else if (o.arms === 'chest') {
    wl = [cx + ax(0.06), shY + 0.22 * LL];
    wr = [cx - ax(0.06), shY + 0.22 * LL];
  } else if (o.arms === 'thighs') {
    wl = [(pts[23].x + pts[25].x) / 2, (hipY + kneeY) / 2];
    wr = [(pts[24].x + pts[26].x) / 2, (hipY + kneeY) / 2];
  } else {
    wl = [cx + ax(0.3), hipY + 0.06 * LL];
    wr = [cx - ax(0.3), hipY + 0.06 * LL];
  }
  set(13, (pts[11].x + wl[0]) / 2, (shY + wl[1]) / 2);
  set(14, (pts[12].x + wr[0]) / 2, (shY + wr[1]) / 2);
  set(15, wl[0], wl[1]);
  set(16, wr[0], wr[1]);
  set(17, wl[0], wl[1] + 0.04 * LL);
  set(18, wr[0], wr[1] + 0.04 * LL);
  set(19, wl[0], wl[1] - (o.arms === 'up' ? 0.08 : -0.08) * LL);
  set(20, wr[0], wr[1] - (o.arms === 'up' ? 0.08 : -0.08) * LL);
  set(21, wl[0], wl[1]);
  set(22, wr[0], wr[1]);

  if (o.visibility) {
    for (const [k, v] of Object.entries(o.visibility)) pts[Number(k)].visibility = v;
  }
  return pts;
}

// ---------------------------------------------------------------------------
// The scripted performer
// ---------------------------------------------------------------------------

export interface PerformerOptions {
  /** Base pose (position and size). */
  base?: Partial<BodyPose>;
  /** How high each jump rises, LL. */
  jumpRise?: number;
  /** Mango numbers (1-based) on which to do one thing differently. */
  stepOnLanding?: number[];
  oneFootFirst?: number[];
  thighPush?: number[];
  shallowSquat?: number[];
  noJump?: number[];
  /** Sway for this long after landing before going still, ms (late settle). */
  lateSettleMs?: Partial<Record<number, number>>;
  /** Sway that never settles. */
  wobble?: number[];
  /** Jumps whose hands fall short of the mango. */
  lowReach?: number[];
  /** Knees drawn inward on landing. */
  kneeIn?: number[];
  /** No landmarks for this long in the middle of the flight, ms. */
  gapInFlight?: Partial<Record<number, number>>;
}

export interface PerformerInput {
  /** 'calib' while the calibration gate runs, 'play' after. */
  phase: 'calib' | 'play';
  /** The calibration line on screen (the performer raises its arms when asked). */
  calibMessage: string;
  hud: MangoHudState;
  /** Real time, ms. */
  now: number;
}

/** Timings of one scripted jump, ms from its start. */
const JUMP = { DIP: 260, FLIGHT: 380, CROUCH: 420 } as const;
const SQUAT = { WAIT: 700, DOWN: 1200, HOLD: 450, UP: 1200 } as const;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export interface Performer {
  frame(input: PerformerInput): Lm[] | null;
}

export function createPerformer(opts: PerformerOptions = {}): Performer {
  const rise = opts.jumpRise ?? 0.16;
  const has = (list: number[] | undefined, n: number) => !!list && list.includes(n);
  let jumpAt: number | null = null;
  let jumpFor = '';
  let landAt: number | null = null;
  let squatAt: number | null = null;
  let squatFor = '';
  let readyKey = '';
  let readySince = 0;
  let attempt = 0;

  return {
    frame({ phase, calibMessage, hud, now }: PerformerInput): Lm[] | null {
      const base = opts.base ?? {};
      if (phase === 'calib') {
        const up = calibMessage === MSG_RAISE || calibMessage === MSG_REACH_HOLD || calibMessage === MSG_HANDS_VIEW || calibMessage === MSG_HEELS;
        return bodyFrame({ ...base, arms: up ? 'up' : 'sides' });
      }
      const n = hud.mango;
      const key = `${n}:${hud.pips.length}`;

      const total = JUMP.DIP + JUMP.FLIGHT + JUMP.CROUCH;
      const jumpStage = hud.stage === 'pluck' || hud.stage === 'air' || hud.stage === 'landing';

      // A jump, once begun, plays through the flight and the landing hold.
      if (jumpAt !== null && jumpFor === key && jumpStage) {
        const t = now - jumpAt;
        const finishedOld = hud.stage === 'pluck' && t > total + 500;
        if (!finishedOld) {
          const gap = attempt === 1 ? opts.gapInFlight?.[n] : undefined;
          if (gap && t > JUMP.DIP + 180 && t < JUMP.DIP + 180 + gap) return null;
          return jumpPose(t, n);
        }
      }

      if (hud.stage === 'pluck' && !has(opts.noJump, n)) {
        if (readyKey !== `pluck:${key}:${hud.cueId}`) {
          readyKey = `pluck:${key}:${hud.cueId}`;
          readySince = now;
        }
        if (now - readySince > 800) {
          attempt = jumpFor === key ? attempt + 1 : 1;
          jumpAt = now;
          jumpFor = key;
          landAt = null;
          return jumpPose(0, n);
        }
      }

      if (hud.stage === 'basket') {
        if (squatFor !== key) {
          squatFor = key;
          squatAt = now;
        }
        return squatPose(now - (squatAt as number), n);
      }
      return bodyFrame({ ...base, arms: hud.stage === 'landing' ? 'chest' : 'sides' });

      function jumpPose(t: number, m: number): Lm[] {
        const b = { ...base };
        const short = has(opts.lowReach, m) ? 0.2 : 0;
        if (t < JUMP.DIP) {
          const u = ease(t / JUMP.DIP);
          return bodyFrame({ ...b, depth: 0.18 * Math.sin(u * Math.PI), arms: 'up', reachShort: short + 0.25 * (1 - u) });
        }
        const tf = t - JUMP.DIP;
        if (tf < JUMP.FLIGHT) {
          const u = tf / JUMP.FLIGHT;
          const h = 4 * rise * u * (1 - u);
          // One foot first: the right foot stays up a little longer at the end of the flight.
          const lateR = has(opts.oneFootFirst, m) && u > 0.75 ? 0.12 : 0;
          return bodyFrame({ ...b, rise: h, liftR: lateR, arms: 'up', reachShort: short });
        }
        const tl = tf - JUMP.FLIGHT;
        landAt ??= now - tl;
        if (has(opts.oneFootFirst, m) && tl < 260) {
          return bodyFrame({ ...b, depth: 0.12, liftR: 0.12, arms: 'chest' });
        }
        const crouch = tl < JUMP.CROUCH ? 0.16 * Math.sin((tl / JUMP.CROUCH) * Math.PI) : 0;
        const kneeIn = has(opts.kneeIn, m) && tl < 700 ? 0.1 : 0;
        let sway = 0;
        const late = opts.lateSettleMs?.[m];
        if (has(opts.wobble, m)) sway = 0.12 * Math.sin(tl / 160);
        else if (late && tl < late) sway = 0.1 * Math.sin(tl / 140);
        let liftL = 0;
        let shiftL = 0;
        if (has(opts.stepOnLanding, m) && tl > 600 && tl < 1000) {
          liftL = 0.15;
          shiftL = 0.25;
        } else if (has(opts.stepOnLanding, m) && tl >= 1000) {
          shiftL = 0.25;
        }
        return bodyFrame({ ...b, depth: crouch, sway, kneeIn, liftL, shiftL, arms: 'chest' });
      }

      function squatPose(t: number, m: number): Lm[] {
        const deep = has(opts.shallowSquat, m) ? 0.45 : 1.0;
        const hands = has(opts.thighPush, m) ? 'thighs' : 'chest';
        if (t < SQUAT.WAIT) return bodyFrame({ ...base, arms: 'chest' });
        const t1 = t - SQUAT.WAIT;
        if (t1 < SQUAT.DOWN) return bodyFrame({ ...base, depth: deep * ease(t1 / SQUAT.DOWN), arms: 'chest' });
        const t2 = t1 - SQUAT.DOWN;
        if (t2 < SQUAT.HOLD) return bodyFrame({ ...base, depth: deep, arms: 'chest' });
        const t3 = t2 - SQUAT.HOLD;
        if (has(opts.shallowSquat, m)) {
          // Bob at the shallow depth, never reaching the basket.
          return bodyFrame({ ...base, depth: deep * (0.8 + 0.2 * Math.sin(t3 / 300)), arms: 'chest' });
        }
        if (t3 < SQUAT.UP) return bodyFrame({ ...base, depth: deep * (1 - ease(t3 / SQUAT.UP)), arms: t3 < SQUAT.UP * 0.8 ? hands : 'chest' });
        return bodyFrame({ ...base, arms: 'sides' });
      }
    },
  };
}
