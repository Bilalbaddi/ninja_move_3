/**
 * tea-test-body.ts — a synthetic standing, front-view body for the tests and
 * the dev preview, and a scripted performer that plucks tea by reacting to
 * what the engine asks for.
 *
 * Raw, unmirrored coordinates, as the camera sees a player facing it: the
 * player's anatomical left is at the LARGER x. Sizes are in frame-height
 * units. Each arm swings out from its shoulder (`abduct` degrees: 0 hanging
 * down, 90 straight out to the side) or reaches a given point; the elbow
 * bends so both segments keep their length.
 */
import type { Lm, Side } from './tea-geometry';
import type { TeaHudState } from './tea-hud';

export interface ArmPose {
  /** Swing out from hanging, degrees (toward that arm's own side). */
  abduct?: number;
  /** Or: the wrist at this offset from the shoulder, arm lengths (dx toward the player's own LEFT, dy down). */
  to?: { dx: number; dy: number };
}

export interface StandingPose {
  hipX: number;
  hipY: number;
  /** Shoulder width, hip width, trunk height, arm length, leg length (frame-height units). */
  SW: number;
  HW: number;
  TRv: number;
  arm: number;
  leg: number;
  aspect: number;
  /** The ankles' gap, hip widths (feet together about 0.4). */
  feetGap: number;
  /** Each ankle moved sideways (hip widths, + toward the player's left) or lifted (leg lengths). */
  shiftL: number;
  shiftR: number;
  liftL: number;
  liftR: number;
  /** The hips (and all above) moved over the feet, hip widths, + toward the player's left. */
  hipShift: number;
  /** Trunk lean toward the player's left, degrees. */
  leanDeg: number;
  /** How square the shoulders are (1 square, cos of the turn), and the head turned (shoulder widths, + left). */
  q: number;
  head: number;
  armL: ArmPose;
  armR: ArmPose;
  visibility?: Partial<Record<number, number>>;
}

export const DEFAULT_STANDING: StandingPose = {
  hipX: 0.5, hipY: 0.56, SW: 0.1, HW: 0.07, TRv: 0.15, arm: 0.155, leg: 0.26, aspect: 720 / 1280,
  feetGap: 0.4, shiftL: 0, shiftR: 0, liftL: 0, liftR: 0, hipShift: 0, leanDeg: 0, q: 1, head: 0,
  armL: { abduct: 6 }, armR: { abduct: 6 },
};

/** All 33 landmarks for a standing pose. */
export function standingFrame(p: Partial<StandingPose> = {}): Lm[] {
  const o: StandingPose = { ...DEFAULT_STANDING, ...p };
  const ax = (d: number) => d / o.aspect; // frame-height units -> raw x
  const pts: Lm[] = Array.from({ length: 33 }, () => ({ x: o.hipX, y: o.hipY, z: 0, visibility: 0.95 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x, y, z: 0, visibility: 0.95 }; };

  // Feet and legs.
  const footX = o.hipX;
  const ankleY = o.hipY + o.leg;
  const alx = footX + ax((o.feetGap / 2 + o.shiftL) * o.HW);
  const arx = footX + ax((-o.feetGap / 2 + o.shiftR) * o.HW);
  const aly = ankleY - o.liftL * o.leg;
  const ary = ankleY - o.liftR * o.leg;
  const hx = o.hipX + ax(o.hipShift * o.HW);
  const hy = o.hipY;
  const hipQ = 1 - (1 - o.q) * 0.3;
  set(23, hx + ax(0.5 * o.HW * hipQ), hy);
  set(24, hx - ax(0.5 * o.HW * hipQ), hy);
  set(25, (pts[23].x + alx) / 2, (hy + aly) / 2 - 0.004);
  set(26, (pts[24].x + arx) / 2, (hy + ary) / 2 - 0.004);
  set(27, alx, aly);
  set(28, arx, ary);
  set(29, alx, aly + 0.012);
  set(30, arx, ary + 0.012);
  set(31, alx + ax(0.01), aly + 0.022);
  set(32, arx - ax(0.01), ary + 0.022);

  // Trunk: the shoulders over the hips, leaning, turned.
  const lean = (o.leanDeg * Math.PI) / 180;
  const smx = hx + ax(Math.sin(lean) * o.TRv);
  const smy = hy - Math.cos(lean) * o.TRv;
  const half = 0.5 * o.SW * o.q;
  const ls = { x: smx + ax(half * Math.cos(lean)), y: smy + half * Math.sin(lean) };
  const rs = { x: smx - ax(half * Math.cos(lean)), y: smy - half * Math.sin(lean) };
  set(11, ls.x, ls.y);
  set(12, rs.x, rs.y);

  // Head.
  const noseY = smy - 0.42 * o.TRv;
  const nx = smx + ax(o.head * o.SW);
  set(0, nx, noseY);
  for (const [i, dx, dy] of [[1, 0.04, -0.03], [2, 0.08, -0.04], [3, 0.11, -0.03], [4, -0.04, -0.03], [5, -0.08, -0.04], [6, -0.11, -0.03]] as const) {
    set(i, nx + ax(dx * o.SW), noseY + dy * o.TRv);
  }
  set(7, smx + ax(0.17 * o.SW * o.q) + ax(o.head * o.SW * 0.6), noseY);
  set(8, smx - ax(0.17 * o.SW * o.q) + ax(o.head * o.SW * 0.6), noseY);
  set(9, nx + ax(0.05 * o.SW), noseY + 0.1 * o.TRv);
  set(10, nx - ax(0.05 * o.SW), noseY + 0.1 * o.TRv);

  // Arms.
  const arm = (shoulder: { x: number; y: number }, pose: ArmPose, side: Side) => {
    const out = side === 'left' ? 1 : -1;
    let dx: number;
    let dy: number;
    if (pose.to) {
      dx = pose.to.dx * o.arm;
      dy = pose.to.dy * o.arm;
    } else {
      const a = ((pose.abduct ?? 6) * Math.PI) / 180;
      dx = out * Math.sin(a) * o.arm;
      dy = Math.cos(a) * o.arm;
    }
    let d = Math.hypot(dx, dy);
    if (d > o.arm) {
      dx *= o.arm / d;
      dy *= o.arm / d;
      d = o.arm;
    }
    const wx = shoulder.x + ax(dx);
    const wy = shoulder.y + dy;
    // The elbow: off the shoulder-wrist line so both segments keep half the arm's length, bent outward.
    const halfArm = o.arm / 2;
    const bend = Math.sqrt(Math.max(0, halfArm * halfArm - (d / 2) * (d / 2)));
    const nxp = d > 1e-9 ? -dy / d : 0;
    const nyp = d > 1e-9 ? dx / d : 0;
    const sgn = out * (nxp >= 0 ? 1 : -1);
    const ex = shoulder.x + ax(dx / 2 + sgn * nxp * bend);
    const ey = shoulder.y + dy / 2 + sgn * nyp * bend;
    return { w: { x: wx, y: wy }, e: { x: ex, y: ey } };
  };
  const L = arm(ls, o.armL, 'left');
  const R = arm(rs, o.armR, 'right');
  set(13, L.e.x, L.e.y);
  set(14, R.e.x, R.e.y);
  set(15, L.w.x, L.w.y);
  set(16, R.w.x, R.w.y);
  for (const [i, w] of [[17, L.w], [19, L.w], [21, L.w], [18, R.w], [20, R.w], [22, R.w]] as const) set(i, w.x, w.y + 0.02);

  if (o.visibility) {
    for (const [k, v] of Object.entries(o.visibility)) pts[Number(k)].visibility = v;
  }
  return pts;
}

// ---------------------------------------------------------------------------
// The scripted performer
// ---------------------------------------------------------------------------

export interface PerformerOptions {
  base?: Partial<StandingPose>;
  /** Plucks (1-based) whose leaves the performer cannot reach (reaches only part way). */
  miss?: number[];
  /** Plucks after which the performer does not turn to the basket. */
  noTurn?: number[];
  /** Plucks on which a foot slides out during the reach, and which foot. */
  slipAt?: number[];
  slipFoot?: Side;
  /** Plucks on which the performer hops during the turn. */
  hopAt?: number[];
  /** Hip travel over the feet during a reach, hip widths (default 0.12); per pluck overrides. */
  sway?: number;
  swayFor?: Partial<Record<number, number>>;
  /** How far the reaching arm swings out, degrees (default 56). */
  reachDeg?: number;
  /** How long after the call the arm starts out; the reach, the turn and the return; ms. */
  reactMs?: number;
  reachMs?: number;
  turnMs?: number;
  backMs?: number;
  /** How narrow the shoulders go in the turn (default 0.72), and how far the head goes round (default 0.32). */
  turnQ?: number;
  turnHead?: number;
  /** No landmarks at all between these play times, ms. */
  gap?: { from: number; to: number };
  /**
   * On one leg (the engine asks for a foot to lift): how high the foot comes
   * up, leg lengths (default 0.2), and how far the hips move over the standing
   * foot, hip widths (default 0.3). Plucks on which the performer never lifts
   * the foot, and on which it puts the foot down halfway through the reach.
   */
  liftHeight?: number;
  weightShift?: number;
  noLift?: number[];
  touchDownAt?: number[];
  /** Plucks on which the performer first lifts the wrong foot (the one meant to stand) for a moment. */
  wrongFootAt?: number[];
  /**
   * On the Ridge (the engine's stance is 'oneLeg') the foot stays up through
   * the turn and comes down when facing the front. Plucks on which the
   * performer puts it down halfway through the turn instead (a touch down
   * before the leaves are in the basket).
   */
  downInTurnAt?: number[];
}

export interface PerformerInput {
  phase: 'calib' | 'play';
  hud: TeaHudState;
  now: number;
}

export interface Performer {
  frame(i: PerformerInput): Lm[] | null;
}

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export function createPerformer(opts: PerformerOptions = {}): Performer {
  const base = opts.base ?? {};
  const react = opts.reactMs ?? 500;
  const reachMs = opts.reachMs ?? 700;
  const turnMs = opts.turnMs ?? 650;
  const backMs = opts.backMs ?? 600;
  const reachDeg = opts.reachDeg ?? 56;
  const turnQ = opts.turnQ ?? 0.72;
  const turnHead = opts.turnHead ?? 0.32;
  let key = '';
  let since = 0;
  /** The arm, lean and hips as they were when the stage changed: each stage eases on from there. */
  let from = { abduct: 6, lean: 0, hip: 0, q: 1, head: 0, up: 0, foot: 0 };
  let cur = { ...from };

  function pose(hud: TeaHudState, now: number): Partial<StandingPose> {
    const k = `${hud.stage}:${hud.n}`;
    if (k !== key) {
      key = k;
      since = now;
      from = { ...cur };
    }
    const e = now - since;
    const side = hud.side ?? 'left';
    const sgn = side === 'left' ? 1 : -1;
    const n = hud.n;
    const missing = (opts.miss ?? []).includes(n);
    const sway = opts.swayFor?.[n] ?? opts.sway ?? 0.12;
    let target = { abduct: 6, lean: 0, hip: 0, q: 1, head: 0, up: 0, foot: 0 };
    let k01 = ease(e / backMs);
    // A foot put down too soon comes down as the reach is called, and the arm then takes its time.
    const touchesDown = (opts.touchDownAt ?? []).includes(n);
    if (hud.stage === 'reach') {
      const f = ease((e - react - (touchesDown ? 900 : 0)) / reachMs);
      target = missing
        ? { abduct: 14, lean: 0, hip: 0, q: 1, head: 0, up: 0, foot: 0 }
        : { abduct: reachDeg, lean: 6 * sgn, hip: -sway * sgn, q: 1, head: 0, up: 0, foot: 0 };
      k01 = f;
    } else if (hud.stage === 'turn') {
      const turns = !(opts.noTurn ?? []).includes(n);
      const f = ease((e - 250) / turnMs);
      target = turns
        ? { abduct: 20, lean: 2 * sgn, hip: -sway * 0.5 * sgn, q: turnQ, head: turnHead * sgn, up: 1, foot: 0 }
        : { abduct: 6, lean: 0, hip: 0, q: 1, head: 0, up: 0, foot: 0 };
      k01 = f;
    }
    // On one leg: the foot farther from the leaves lifts when asked, stays up through the reach, and comes down for the turn.
    let footT = 0;
    let footK = 1;
    if (hud.liftFoot && !(opts.noLift ?? []).includes(n)) {
      if (hud.stage === 'lift') {
        footT = 1;
        footK = ease((e - react * 0.5) / 350);
      } else if (hud.stage === 'reach') {
        const down = touchesDown && e >= 150;
        footT = down ? 0 : 1;
        footK = down ? ease((e - 150) / 200) : 1;
      } else if (hud.stage === 'turn') {
        if (hud.stance === 'oneLeg') {
          // The Ridge: the foot stays up until the leaves are in (unless told to put it down mid-turn).
          const down = (opts.downInTurnAt ?? []).includes(n);
          footT = down ? 0 : 1;
          footK = down ? ease(e / 150) : 1;
        } else footK = ease(e / 300);
      } else if (hud.stage === 'back' && hud.stance === 'oneLeg') {
        // Facing the front again: now the foot comes down.
        footK = ease(e / 300);
      }
    }
    cur = {
      abduct: from.abduct + (target.abduct - from.abduct) * k01,
      lean: from.lean + (target.lean - from.lean) * k01,
      hip: from.hip + (target.hip - from.hip) * k01,
      q: from.q + (target.q - from.q) * k01,
      head: from.head + (target.head - from.head) * k01,
      up: from.up + (target.up - from.up) * k01,
      foot: from.foot + (footT - from.foot) * footK,
    };
    // The reaching arm (on the leaves' side) swings out; in the turn it lifts the sprig toward that shoulder.
    const reaching: ArmPose = cur.up > 0.02
      ? { to: { dx: sgn * (0.22 * (1 - cur.up) + 0.12), dy: 0.95 - 0.75 * cur.up } }
      : { abduct: cur.abduct };
    const wrongNow = (opts.wrongFootAt ?? []).includes(n) && hud.stage === 'lift' && e < react + 1500;
    const lifted = wrongNow ? side : hud.liftFoot ?? (side === 'left' ? 'right' : 'left');
    const pose: Partial<StandingPose> = {
      leanDeg: cur.lean,
      // The hips move over the standing foot (the leaves' side) as the other foot lifts.
      hipShift: cur.hip + cur.foot * (opts.weightShift ?? 0.3) * sgn,
      liftL: lifted === 'left' ? cur.foot * (opts.liftHeight ?? 0.2) : 0,
      liftR: lifted === 'right' ? cur.foot * (opts.liftHeight ?? 0.2) : 0,
      q: cur.q,
      head: cur.head,
      armL: side === 'left' ? reaching : { abduct: 6 },
      armR: side === 'right' ? reaching : { abduct: 6 },
    };
    // A foot slides out partway through the reach, and stays out until the next pluck's ready stage.
    if ((opts.slipAt ?? []).includes(n) && (hud.stage === 'reach' ? e >= react + 300 : hud.stage === 'turn' || hud.stage === 'back')) {
      if ((opts.slipFoot ?? 'left') === 'left') pose.shiftL = 0.85;
      else pose.shiftR = -0.85;
    }
    if ((opts.hopAt ?? []).includes(n) && hud.stage === 'turn' && e >= 300 && e < 900) {
      pose.liftL = 0.14;
      pose.liftR = 0.14;
    }
    return pose;
  }

  return {
    frame({ phase, hud, now }) {
      if (opts.gap && phase === 'play' && now >= opts.gap.from && now < opts.gap.to) return null;
      if (phase === 'calib') return standingFrame({ ...base });
      return standingFrame({ ...base, ...pose(hud, now) });
    },
  };
}
