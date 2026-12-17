/**
 * hampi-test-body.ts — a synthetic standing, front-view body for the tests
 * and the dev preview, and a scripted performer that crosses the rocks by
 * reacting to what the engine shows.
 *
 * Raw, unmirrored coordinates, as the camera sees a player facing it: the
 * player's anatomical left is at the LARGER x (so `leftDir` is +1).
 * Sideways positions are `u`, leg lengths toward the player's left, measured
 * from the centre the player first stood on; heights are leg lengths.
 */
import type { Lm } from './hampi-geometry';
import type { HampiHudState } from './hampi-hud';

export interface BodyGeom {
  /** Raw x of the centre the player first stands on. */
  cx: number;
  hipY: number;
  /** Leg length, shoulder width, hip width, trunk height (frame-height units). */
  LL: number;
  SW: number;
  HW: number;
  TRv: number;
  /** Frame w / h. */
  aspect: number;
}

export const DEFAULT_GEOM: BodyGeom = { cx: 0.5, hipY: 0.5, LL: 0.3, SW: 0.115, HW: 0.08, TRv: 0.17, aspect: 720 / 1280 };

export interface BodyPose {
  /** Ankles, u; their lift above the floor, LL. */
  footL: number;
  footR: number;
  liftL: number;
  liftR: number;
  /** Hip mid-point and shoulder mid-point offsets, u (the shoulders over the hips plus this). */
  hip: number;
  shoulderExtra: number;
  /** Each knee pushed toward the mid-line, LL. */
  kneeInL: number;
  kneeInR: number;
  /** Hands on hips (1 = one wrist out to the side). */
  handOut: number;
  visibility?: Partial<Record<number, number>>;
}

export const STANDING: BodyPose = {
  footL: 0.07, footR: -0.07, liftL: 0, liftR: 0, hip: 0, shoulderExtra: 0, kneeInL: 0, kneeInR: 0, handOut: 0,
};

/** All 33 landmarks for a pose. */
export function bodyFrame(p: Partial<BodyPose> = {}, g: BodyGeom = DEFAULT_GEOM): Lm[] {
  const o: BodyPose = { ...STANDING, ...p };
  const X = (uu: number) => g.cx + (uu * g.LL) / g.aspect; // u -> raw x (leftDir +1)
  const W = (d: number) => d / g.aspect; // frame-height units -> raw x
  const pts: Lm[] = Array.from({ length: 33 }, () => ({ x: g.cx, y: g.hipY, z: 0, visibility: 0.95 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x, y, z: 0, visibility: 0.95 }; };

  const floorY = g.hipY + g.LL * 0.97;
  const hipX = X(o.hip);
  const lhx = hipX + W(g.HW / 2);
  const rhx = hipX - W(g.HW / 2);
  set(23, lhx, g.hipY);
  set(24, rhx, g.hipY);
  const alx = X(o.footL);
  const arx = X(o.footR);
  const aly = floorY - o.liftL * g.LL;
  const ary = floorY - o.liftR * g.LL;
  // Knees: half way down the leg, bent forward a little when the foot is up (seen as rising), pushed in on request.
  const kly = (g.hipY + aly) / 2 - o.liftL * g.LL * 0.25;
  const kry = (g.hipY + ary) / 2 - o.liftR * g.LL * 0.25;
  set(25, (lhx + alx) / 2 - W(o.kneeInL * g.LL), kly);
  set(26, (rhx + arx) / 2 + W(o.kneeInR * g.LL), kry);
  set(27, alx, aly);
  set(28, arx, ary);
  set(29, alx + W(0.006), aly + 0.01);
  set(30, arx - W(0.006), ary + 0.01);
  set(31, alx + W(0.012), aly + 0.02);
  set(32, arx - W(0.012), ary + 0.02);

  // Trunk and head.
  const smx = X(o.hip + o.shoulderExtra);
  const smy = g.hipY - g.TRv;
  set(11, smx + W(g.SW / 2), smy);
  set(12, smx - W(g.SW / 2), smy);
  const noseY = smy - 0.42 * g.TRv;
  set(0, smx, noseY);
  for (const [i, dx, dy] of [[1, 0.04, -0.03], [2, 0.08, -0.04], [3, 0.11, -0.03], [4, -0.04, -0.03], [5, -0.08, -0.04], [6, -0.11, -0.03]] as const) {
    set(i, smx + W(dx * g.SW), noseY + dy * g.TRv);
  }
  set(7, smx + W(0.17 * g.SW), noseY);
  set(8, smx - W(0.17 * g.SW), noseY);
  set(9, smx + W(0.05 * g.SW), noseY + 0.1 * g.TRv);
  set(10, smx - W(0.05 * g.SW), noseY + 0.1 * g.TRv);

  // Hands on hips: the wrists at the hips' outer edge, elbows out to the side.
  const wly = g.hipY - 0.02;
  const wlx = lhx + W(0.02) + W(o.handOut * g.SW * 1.2);
  const wrx = rhx - W(0.02);
  set(15, wlx, wly - o.handOut * g.TRv * 0.6);
  set(16, wrx, wly);
  set(13, smx + W(g.SW * 0.95) + W(o.handOut * g.SW * 0.5), smy + g.TRv * 0.5 - o.handOut * g.TRv * 0.3);
  set(14, smx - W(g.SW * 0.95), smy + g.TRv * 0.5);
  for (const [i, w] of [[17, 15], [19, 15], [21, 15], [18, 16], [20, 16], [22, 16]] as const) set(i, pts[w].x, pts[w].y + 0.01);

  if (o.visibility) for (const [k, v] of Object.entries(o.visibility)) pts[Number(k)].visibility = v;
  return pts;
}

// ---------------------------------------------------------------------------
// The scripted performer
// ---------------------------------------------------------------------------

export interface PerformerOptions {
  geom?: Partial<BodyGeom>;
  /** How long after a rock lights the step begins; the step; the weight shift; ms. */
  reactMs?: number;
  stepMs?: number;
  shiftMs?: number;
  /** Crossings (1-based) on which the free foot touches down during the hold. */
  footDownAt?: number[];
  /** Crossings on which the performer never steps. */
  missAt?: number[];
  /** Crossings on which the body keeps wobbling (never still). */
  wobbleAt?: number[];
  /** Crossings on which a hand comes off the hip during the hold. */
  handsAt?: number[];
  /** Crossings on which the performer hops again on the standing foot. */
  hopAt?: number[];
  /** Crossings on which the landing knee caves inward, LL. */
  kneeInAt?: Partial<Record<number, number>>;
  /** No landmarks at all between these play times (ms since play began). */
  gap?: { from: number; to: number };
  /** The sway after a landing: size (u) and how fast it dies, ms. */
  swayU?: number;
  swayDecayMs?: number;
  /** How the performer crosses: a step (one foot always down) or a small leap (both feet briefly in the air). Default step. */
  mode?: 'step' | 'leap';
  /** Leap mode: crossings (1-based) the performer steps across instead. */
  stepAt?: number[];
  /** Leap mode: how high both feet clear the floor at the top of the leap, LL. */
  leapLiftLL?: number;
}

export interface PerformerInput {
  phase: 'calib' | 'play';
  hud: HampiHudState;
  now: number;
}

export interface Performer {
  frame(i: PerformerInput): Lm[] | null;
}

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

interface Cur {
  footL: number;
  footR: number;
  liftL: number;
  liftR: number;
  hip: number;
}

export function createPerformer(opts: PerformerOptions = {}): Performer {
  const g: BodyGeom = { ...DEFAULT_GEOM, ...(opts.geom ?? {}) };
  const react = opts.reactMs ?? 500;
  const stepMs = opts.stepMs ?? 650;
  const shiftMs = opts.shiftMs ?? 380;
  const swayU = opts.swayU ?? 0.045;
  const swayDecay = opts.swayDecayMs ?? 300;
  let key = '';
  let since = 0;
  let playStart: number | null = null;
  let cur: Cur = { footL: STANDING.footL, footR: STANDING.footR, liftL: 0, liftR: 0, hip: 0 };
  let from: Cur = { ...cur };
  const toU = (x: number) => ((x - g.cx) * g.aspect) / g.LL;

  function pose(hud: HampiHudState, now: number): Partial<BodyPose> {
    // A crossing keeps one timeline from the rock lighting through the hold; anything else starts its own.
    const k = hud.stage === 'lit' || hud.stage === 'hold' ? `x:${hud.n}:${hud.target}` : `${hud.stage}:${hud.n}`;
    if (k !== key) {
      key = k;
      since = now;
      from = { ...cur };
    }
    const e = now - since;
    const n = hud.n;
    const uA = hud.rockAX !== null ? toU(hud.rockAX) : 0.275;
    const uB = hud.rockBX !== null ? toU(hud.rockBX) : -0.275;
    let next: Cur = { ...from };
    let sway = 0;
    let shoulderSway = 0;
    let kneeIn = 0;
    let handOut = 0;
    let hopLift = 0;

    if (hud.stage === 'place') {
      const k1 = ease((e - react) / 900);
      const k2 = ease((e - react - 700) / 350);
      next = {
        footL: from.footL + (uA - from.footL) * k1,
        footR: from.footR + (uA - 0.16 - from.footR) * k1,
        hip: from.hip + (uA - 0.03 - from.hip) * k1,
        liftL: 0,
        liftR: 0.13 * k2,
      };
    } else if ((hud.stage === 'lit' || hud.stage === 'hold') && hud.target && hud.landLeg) {
      const uT = hud.target === 'A' ? uA : uB;
      const uS = hud.target === 'A' ? uB : uA;
      const dir = Math.sign(uS - uT) || 1;
      const landLeft = hud.landLeg === 'left';
      const leaping = opts.mode === 'leap' && !(opts.stepAt ?? []).includes(n);
      if ((opts.missAt ?? []).includes(n)) {
        next = { ...from };
      } else if (leaping) {
        // A small leap: the standing foot pushes off and tucks up, both feet in the air, the free foot reaches down
        // onto the lit rock, the body flying across with them. Then the same hold as a step.
        const flight = stepMs;
        const k1 = ease((e - react) / flight);
        const air = e >= react && e <= react + flight ? Math.sin(Math.PI * (e - react) / flight) : 0;
        const apex = opts.leapLiftLL ?? 0.1;
        const landFrom = landLeft ? from.footL : from.footR;
        const liftFrom = landLeft ? from.liftL : from.liftR;
        const trailFrom = landLeft ? from.footR : from.footL;
        const trailLiftFrom = landLeft ? from.liftR : from.liftL;
        const landU = landFrom + (uT - landFrom) * k1;
        // The landing foot: from where it was held, over the top of the leap, down to the rock.
        const landLift = Math.max(0, liftFrom * (1 - k1) + air * apex * 0.6);
        // The trailing foot: off the floor with the push, up and tucked by the landing, and it stays up.
        const kPush = ease((e - react - flight * 0.12) / (flight * 0.3));
        let trailLift = trailLiftFrom * (1 - kPush) + Math.max(air * apex, 0.13 * kPush);
        const trailU = trailFrom + (uT + dir * 0.17 - trailFrom) * k1;
        const landedAt = react + flight;
        const after = e - landedAt;
        if (after > 0) {
          const wob = (opts.wobbleAt ?? []).includes(n);
          const amp = wob ? 0.13 : swayU * 1.4;
          const decay = wob ? 1 : Math.exp(-after / swayDecay);
          sway = amp * decay * Math.sin((2 * Math.PI * after) / (wob ? 700 : 560));
          shoulderSway = sway * 0.6;
          if ((opts.footDownAt ?? []).includes(n) && after > 1200) trailLift = Math.max(0, 0.13 * (1 - ease((after - 1200) / 150)));
          if ((opts.handsAt ?? []).includes(n) && after > 1000) handOut = ease((after - 1000) / 200);
          if ((opts.hopAt ?? []).includes(n) && after > 900 && after < 1150) hopLift = 0.14;
          const kIn = opts.kneeInAt?.[n];
          if (kIn) kneeIn = kIn * Math.exp(-Math.max(0, after - 150) / 600);
        }
        next = {
          footL: landLeft ? landU : trailU,
          footR: landLeft ? trailU : landU,
          liftL: landLeft ? landLift : trailLift,
          liftR: landLeft ? trailLift : landLift,
          hip: from.hip + (uT + dir * 0.03 - from.hip) * k1,
        };
        if (hopLift > 0) {
          next.liftL += hopLift;
          next.liftR += hopLift;
        }
      } else {
        const k1 = ease((e - react) / stepMs);
        const k2 = ease((e - react - stepMs) / shiftMs);
        const k3 = ease((e - react - stepMs - 200) / 320);
        const landFrom = landLeft ? from.footL : from.footR;
        const liftFrom = landLeft ? from.liftL : from.liftR;
        const trailFrom = landLeft ? from.footR : from.footL;
        const trailLiftFrom = landLeft ? from.liftR : from.liftL;
        const landU = landFrom + (uT - landFrom) * k1;
        const landLift = liftFrom * (1 - k1) + Math.sin(Math.PI * k1) * 0.06;
        const trailU = trailFrom + (uT + dir * 0.17 - trailFrom) * k3;
        let trailLift = trailLiftFrom * (1 - k2) + 0.13 * k3;
        const landedAt = react + stepMs;
        const after = e - landedAt;
        if (after > 0) {
          const wob = (opts.wobbleAt ?? []).includes(n);
          const amp = wob ? 0.13 : swayU;
          const decay = wob ? 1 : Math.exp(-after / swayDecay);
          sway = amp * decay * Math.sin((2 * Math.PI * after) / (wob ? 700 : 560));
          shoulderSway = sway * 0.6;
          if ((opts.footDownAt ?? []).includes(n) && after > 1200) trailLift = Math.max(0, 0.13 * (1 - ease((after - 1200) / 150)));
          if ((opts.handsAt ?? []).includes(n) && after > 1000) handOut = ease((after - 1000) / 200);
          if ((opts.hopAt ?? []).includes(n) && after > 900 && after < 1150) hopLift = 0.14;
          const kIn = opts.kneeInAt?.[n];
          if (kIn) kneeIn = kIn * Math.exp(-Math.max(0, after - 150) / 600);
        }
        next = {
          footL: landLeft ? landU : trailU,
          footR: landLeft ? trailU : landU,
          liftL: landLeft ? landLift : trailLift,
          liftR: landLeft ? trailLift : landLift,
          hip: from.hip + (uT + dir * 0.03 - from.hip) * k2,
        };
        if (hopLift > 0) {
          if (landLeft) {
            next.liftL += hopLift;
            next.liftR += hopLift;
          } else {
            next.liftR += hopLift;
            next.liftL += hopLift;
          }
        }
      }
    } else if (hud.stage === 'rest' || hud.stage === 'ending') {
      const k1 = ease(e / 450);
      next = { ...from, liftL: from.liftL * (1 - k1), liftR: from.liftR * (1 - k1) };
    } else if (hud.stage === 'intro') {
      next = { footL: STANDING.footL, footR: STANDING.footR, liftL: 0, liftR: 0, hip: 0 };
    }
    // breath: hold the last pose (the free foot stays up). After a rest the free foot lifts again as the next rock lights.
    cur = next;
    const landLeftNow = hud.landLeg === 'left';
    return {
      footL: next.footL,
      footR: next.footR,
      liftL: next.liftL,
      liftR: next.liftR,
      hip: next.hip + sway,
      shoulderExtra: shoulderSway,
      kneeInL: landLeftNow ? kneeIn : 0,
      kneeInR: landLeftNow ? 0 : kneeIn,
      handOut,
    };
  }

  return {
    frame({ phase, hud, now }) {
      if (phase === 'calib') return bodyFrame({}, g);
      playStart ??= now;
      if (opts.gap && now - playStart >= opts.gap.from && now - playStart < opts.gap.to) return null;
      return bodyFrame(pose(hud, now), g);
    },
  };
}
