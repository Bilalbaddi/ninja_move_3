/**
 * monsoon-test-body.ts — a synthetic front-view body for the tests and the
 * dev preview, and a scripted performer that plays Monsoon Lane by reacting
 * to what the engine asks for.
 *
 * Raw, unmirrored coordinates, as the camera sees a player facing it: the
 * player's anatomical left is at the LARGER x. Sideways positions are lane
 * positions in leg lengths (LL), positive toward the player's own left,
 * measured from `hipX` (where the player stood for the camera check).
 */
import type { Lm } from './monsoon-geometry';
import type { MonsoonHudState } from './monsoon-hud';

export interface BodyPose {
  /** Raw x of the middle of the lane (where the player stood for the camera check). */
  hipX: number;
  /** Raw y of the ankles at rest. */
  floorY: number;
  /** Leg length, frame-height units. */
  LL: number;
  /** Frame width / height. */
  aspect: number;
  /** Hip mid-point, lane position (LL toward the player's left). */
  hipP: number;
  /** Each ankle, lane position (LL toward the player's left). */
  footLP: number;
  footRP: number;
  /** Each ankle lifted off the floor, LL. */
  liftL: number;
  liftR: number;
  /** Trunk lean toward the player's left, degrees. */
  leanDeg: number;
  /** The left hip raised above the right, LL (negative: the right hip raised). */
  hitch: number;
  /** Per-landmark visibility overrides. */
  visibility?: Partial<Record<number, number>>;
}

export const FEET_HALF = 0.12;

export const DEFAULT_POSE: BodyPose = {
  hipX: 0.5, floorY: 0.86, LL: 0.25, aspect: 720 / 1280,
  hipP: 0, footLP: FEET_HALF, footRP: -FEET_HALF, liftL: 0, liftR: 0, leanDeg: 0, hitch: 0,
};

/** All 33 landmarks for a pose. */
export function bodyFrame(p: Partial<BodyPose> = {}): Lm[] {
  const o: BodyPose = { ...DEFAULT_POSE, ...p };
  const LL = o.LL;
  const ax = (dLL: number) => (dLL * LL) / o.aspect; // LL -> raw x
  const hx = o.hipX + ax(o.hipP);
  const hipY = o.floorY - LL;
  const TRUNK_LL = 0.62;
  const lean = (o.leanDeg * Math.PI) / 180;
  const shX = hx + ax(Math.sin(lean) * TRUNK_LL);
  const shY = hipY - Math.cos(lean) * TRUNK_LL * LL;
  const noseY = shY - 0.28 * LL;
  const pts: Lm[] = Array.from({ length: 33 }, () => ({ x: hx, y: shY, z: 0, visibility: 0.95 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x, y, z: 0, visibility: 0.95 }; };

  set(0, shX, noseY);
  set(2, shX + ax(0.04), noseY - 0.03 * LL);
  set(5, shX - ax(0.04), noseY - 0.03 * LL);
  set(7, shX + ax(0.09), noseY);
  set(8, shX - ax(0.09), noseY);
  set(11, shX + ax(0.26), shY);
  set(12, shX - ax(0.26), shY);
  set(23, hx + ax(0.17), hipY - (o.hitch * LL) / 2);
  set(24, hx - ax(0.17), hipY + (o.hitch * LL) / 2);
  const aLx = o.hipX + ax(o.footLP);
  const aRx = o.hipX + ax(o.footRP);
  const aLy = o.floorY - o.liftL * LL;
  const aRy = o.floorY - o.liftR * LL;
  set(27, aLx, aLy);
  set(28, aRx, aRy);
  // Knees half-way down each leg, a lifted leg's knee a little higher and forward.
  set(25, (pts[23].x + aLx) / 2, (pts[23].y + aLy) / 2 - o.liftL * LL * 0.3);
  set(26, (pts[24].x + aRx) / 2, (pts[24].y + aRy) / 2 - o.liftR * LL * 0.3);
  set(29, aLx, aLy + 0.03 * LL);
  set(30, aRx, aRy + 0.03 * LL);
  set(31, aLx + ax(0.02), aLy + 0.05 * LL);
  set(32, aRx - ax(0.02), aRy + 0.05 * LL);
  // Hands resting forward, as if near a chair back.
  const wl: [number, number] = [shX + ax(0.2), hipY - 0.05 * LL];
  const wr: [number, number] = [shX - ax(0.2), hipY - 0.05 * LL];
  set(13, (pts[11].x + wl[0]) / 2, (shY + wl[1]) / 2);
  set(14, (pts[12].x + wr[0]) / 2, (shY + wr[1]) / 2);
  set(15, wl[0], wl[1]);
  set(16, wr[0], wr[1]);
  for (const [i, w] of [[17, wl], [19, wl], [21, wl], [18, wr], [20, wr], [22, wr]] as const) set(i, w[0], w[1] + 0.03 * LL);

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
  /** How high each swinging foot lifts, LL. */
  lift?: number;
  /** Crossing numbers (1-based) on which to do one thing differently. */
  clipLead?: number[];
  clipTrail?: number[];
  /** The leading foot is put down in the middle of the puddle for a moment. */
  puddleStep?: number[];
  /** An extra step after landing. */
  stumble?: number[];
  /** Sway that never settles. */
  wobble?: number[];
  /** Sway for this long after landing before going still, ms. */
  lateSettleMs?: Partial<Record<number, number>>;
  /** No crossing at all. */
  noCross?: number[];
  /** No landmarks for this long in the middle of the leading foot's swing, ms. */
  gapInSwing?: Partial<Record<number, number>>;
  /** Lean the trunk this far while a foot is up, degrees. */
  leanDeg?: number;
  /** The FAR foot goes first (a crossover). */
  wrongFoot?: number[];
  /*
   * Level 3, the wait on one leg while the wave passes.
   */
  /** How high the near foot is held during the wait, LL. */
  holdLift?: number;
  /** The held foot is put down once, part-way through the wait, then lifted again. */
  dropHold?: number[];
  /** The foot never stays up long enough: up for a little over a second, down, up again. */
  shortHold?: number[];
  /** The foot is never lifted in the wait. */
  noHold?: number[];
  /** No wait at all: steps straight over when the puddle appears. */
  crossEarly?: number[];
  /** The hips sway sideways this much while holding, LL. */
  holdSway?: number;
  /** No landmarks for this long in the middle of the wait, ms (first try only). */
  gapInWait?: Partial<Record<number, number>>;
}

export interface PerformerInput {
  /** 'calib' while the calibration gate runs, 'play' after. */
  phase: 'calib' | 'play';
  hud: MonsoonHudState;
  /** Real time, ms. */
  now: number;
}

export interface Performer {
  frame(input: PerformerInput): Lm[] | null;
}

const SPOT = 0.42;
const SWING_MS = 700;
const PAUSE_MS = 420;
const START_DELAY_MS = 650;
const MOVE_MS = 1300;
/** Level 3: the near foot comes up this long after the wait begins, and takes this long to rise, ms. */
const WAIT_DELAY_MS = 500;
const WAIT_RISE_MS = 300;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export function createPerformer(opts: PerformerOptions = {}): Performer {
  const has = (list: number[] | undefined, n: number) => !!list && list.includes(n);
  const peak = opts.lift ?? 0.2;
  // Where the body is now (lane positions toward the player's left).
  const pos = { hip: 0, fl: FEET_HALF, fr: -FEET_HALF };
  let moveFrom: typeof pos | null = null;
  let moveAt = 0;
  let moveKey = '';
  let crossKey = '';
  let crossAt = 0;
  let crossFrom: typeof pos | null = null;
  /** When each crossing was first tried (a scripted camera gap happens on the first try only). */
  const firstTry = new Map<number, number>();
  const holdLift = opts.holdLift ?? 0.2;
  let waitKey = '';
  let waitAt = 0;
  const firstWait = new Map<number, number>();
  /** The crossing whose step starts with the near foot already up from the wait, and how high. */
  let heldKey = '';
  let heldLift = 0;

  return {
    frame({ phase, hud, now }: PerformerInput): Lm[] | null {
      const base = opts.base ?? {};
      if (phase === 'calib') return bodyFrame({ ...base });
      const n = hud.crossing;
      const towardLeft = hud.dir === 'left' ? 1 : -1;
      const pose = (extra: Partial<BodyPose> = {}) =>
        bodyFrame({ ...base, hipP: pos.hip, footLP: pos.fl, footRP: pos.fr, ...extra });

      if (hud.stage === 'move') {
        // Walk to the dry step the crossing starts from.
        const key = `${n}:${hud.dir}:${hud.cueId}`;
        if (moveKey !== key || !moveFrom) {
          moveKey = key;
          moveFrom = { ...pos };
          moveAt = now;
        }
        const u = ease((now - moveAt) / MOVE_MS);
        const target = -towardLeft * SPOT;
        pos.hip = lerp(moveFrom.hip, target, u);
        pos.fl = lerp(moveFrom.fl, target + FEET_HALF, u);
        pos.fr = lerp(moveFrom.fr, target - FEET_HALF, u);
        return pose();
      }
      moveFrom = null;

      if (hud.stage === 'wait' && !has(opts.crossEarly, n)) {
        // Level 3: lift the near foot where it stands, and hold it up while the wave passes.
        const key = `${n}:${hud.dir}`;
        if (waitKey !== key) {
          waitKey = key;
          waitAt = now;
          if (!firstWait.has(n)) firstWait.set(n, waitAt);
        }
        const t = now - waitAt - WAIT_DELAY_MS;
        const gap = opts.gapInWait?.[n];
        if (gap && firstWait.get(n) === waitAt && t > 900 && t < 900 + gap) return null;
        let lift = 0;
        if (!has(opts.noHold, n) && t > 0) {
          lift = holdLift * ease(t / WAIT_RISE_MS);
          if (has(opts.dropHold, n) && firstWait.get(n) === waitAt && t > 1500 && t < 2100) lift = 0;
          if (has(opts.shortHold, n) && t % 1900 > 1300) lift = 0;
        }
        heldKey = key;
        heldLift = lift;
        const leadIsLeft = towardLeft === 1;
        const sway = lift > 0 ? (opts.holdSway ?? 0) * Math.sin(t / 170) : 0;
        return pose({ hipP: pos.hip + sway, liftL: leadIsLeft ? lift : 0, liftR: leadIsLeft ? 0 : lift });
      }

      if (hud.stage === 'cross' || hud.stage === 'settle' || hud.stage === 'wait') {
        const key = `${n}:${hud.dir}`;
        if ((hud.stage === 'cross' || hud.stage === 'wait') && crossKey !== key) {
          crossKey = key;
          crossAt = now;
          crossFrom = { ...pos };
          if (!firstTry.has(n)) firstTry.set(n, crossAt);
        }
        if (crossFrom === null || has(opts.noCross, n)) return pose();
        const from = crossFrom;
        // Straight on from a wait: the near foot is already up, and the swing starts from there.
        const held = heldKey === key ? heldLift : 0;
        const t = now - crossAt - (held > 0 ? 0 : START_DELAY_MS);
        const to = towardLeft * SPOT;
        const wrong = has(opts.wrongFoot, n);
        // The near foot leads: the left foot when crossing to the left.
        const leadIsLeft = (towardLeft === 1) !== wrong;
        const leadFrom = leadIsLeft ? from.fl : from.fr;
        const trailFrom = leadIsLeft ? from.fr : from.fl;
        const leadTo = to + (leadIsLeft ? FEET_HALF : -FEET_HALF);
        const trailTo = to + (leadIsLeft ? -FEET_HALF : FEET_HALF);
        const leadPeak = has(opts.clipLead, n) ? 0.03 : peak;
        const trailPeak = has(opts.clipTrail, n) ? 0.03 : peak;
        const puddle = has(opts.puddleStep, n);
        const lean = (opts.leanDeg ?? 0) * towardLeft;
        let leadP = leadFrom;
        let trailP = trailFrom;
        let leadLift = 0;
        let trailLift = 0;
        let hip = from.hip;
        let leanNow = 0;
        // The camera loses the player part-way through the leading swing.
        const gap = opts.gapInSwing?.[n];
        if (gap && firstTry.get(n) === crossAt && t > SWING_MS * 0.3 && t < SWING_MS * 0.3 + gap) return null;
        // Lead swing (with an optional rest in the water half-way).
        const leadDur = puddle ? SWING_MS * 2 + 700 : SWING_MS;
        if (t > 0 && t < leadDur) {
          if (!puddle) {
            const u = t / SWING_MS;
            leadP = lerp(leadFrom, leadTo, ease(u));
            leadLift = held > 0 && u < 0.5 ? lerp(held, leadPeak, ease(u * 2)) : leadPeak * Math.sin(Math.PI * u);
          } else if (t < SWING_MS) {
            const u = t / SWING_MS;
            leadP = lerp(leadFrom, 0, ease(u));
            leadLift = leadPeak * Math.sin(Math.PI * u);
          } else if (t < SWING_MS + 700) {
            leadP = 0;
          } else {
            const u = (t - SWING_MS - 700) / SWING_MS;
            leadP = lerp(0, leadTo, ease(u));
            leadLift = leadPeak * Math.sin(Math.PI * u);
          }
          hip = lerp(from.hip, (from.hip + to) / 2, ease(t / leadDur));
          leanNow = lean * Math.sin(Math.PI * Math.min(1, t / leadDur));
        } else if (t <= 0 && held > 0) {
          leadLift = held;
        } else if (t >= leadDur) {
          leadP = leadTo;
          const t2 = t - leadDur - PAUSE_MS;
          hip = (from.hip + to) / 2;
          if (t2 > 0 && t2 < SWING_MS) {
            const u = t2 / SWING_MS;
            trailP = lerp(trailFrom, trailTo, ease(u));
            trailLift = trailPeak * Math.sin(Math.PI * u);
            hip = lerp((from.hip + to) / 2, to, ease(u));
            leanNow = lean * Math.sin(Math.PI * u);
          } else if (t2 >= SWING_MS) {
            trailP = trailTo;
            hip = to;
            const after = t2 - SWING_MS;
            // After the landing: a sway, an extra step, or stillness.
            const late = opts.lateSettleMs?.[n];
            if (has(opts.wobble, n)) hip += 0.12 * Math.sin(after / 150);
            else if (late && after < late) hip += 0.1 * Math.sin(after / 130);
            if (has(opts.stumble, n) && after > 900 && after < 1150) {
              trailLift = 0.15;
            }
            if (has(opts.stumble, n) && after >= 900) trailP = trailTo - towardLeft * 0.2;
          }
        }
        const fl = leadIsLeft ? leadP : trailP;
        const fr = leadIsLeft ? trailP : leadP;
        const liftL = leadIsLeft ? leadLift : trailLift;
        const liftR = leadIsLeft ? trailLift : leadLift;
        if (hud.stage === 'settle' || t >= leadDur + PAUSE_MS + SWING_MS) {
          pos.hip = to;
          pos.fl = leadIsLeft ? leadTo : trailTo;
          pos.fr = leadIsLeft ? trailTo : leadTo;
        }
        return bodyFrame({ ...base, hipP: hip, footLP: fl, footRP: fr, liftL, liftR, leanDeg: leanNow });
      }
      crossKey = hud.stage === 'verdict' || hud.stage === 'ready' ? '' : crossKey;
      if (hud.stage === 'verdict' || hud.stage === 'ready') {
        waitKey = '';
        heldKey = '';
      }
      crossFrom = null;
      return pose();
    },
  };
}
