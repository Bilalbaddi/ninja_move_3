/**
 * fsb-geometry.ts — pure, DOM-free geometry for every Four-Stage Balance level
 * (BA3, "The Rope Walkers of Pushkar").
 *
 * The phone stands upright 2–3 m in front of the player (Code X p.13, "Space
 * and phone"), so the player is seen from the front. Landmarks arrive raw and
 * unmirrored: `x` a share of frame width, `y` a share of frame height. Every
 * distance is taken in frame-height units (`X = x * w / h`, `Y = y`) and then
 * expressed as a share of a body size measured at the camera check, so nothing
 * depends on how far away the phone is.
 *
 * The frame-level helpers (the visible part of an object-cover video, the
 * smoother, the median) are the Stapu Champion ones: the same camera, the same
 * crop and the same pose model.
 */
import {
  FULL_FRAME, IDX as STAPU_IDX, LandmarkSmoother, dist, insideFrame, median, vis, visibleFrame,
  type Lm, type VisibleFrame,
} from '@/lib/stapu/stapu-geometry';

export { FULL_FRAME, LandmarkSmoother, dist, insideFrame, median, vis, visibleFrame };
export type { Lm, VisibleFrame };

/** MediaPipe pose indices this game reads. Anatomical left is the odd index. */
export const IDX = {
  ...STAPU_IDX,
  L_EYE: 2,
  R_EYE: 5,
  L_EAR: 7,
  R_EAR: 8,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_HEEL: 29,
  R_HEEL: 30,
} as const;

/**
 * Nose-to-ankle as a share of standing height. The nose sits about 93% of
 * the way up a standing adult and the ankle joint about 4–5% (anthropometric
 * tables), so the visible nose→ankle span is 0.88 of the height. Walk Speed
 * uses the same figure.
 */
export const NOSE_TO_ANKLE_SHARE = 0.881;

/** A point in frame-height units. */
export interface P {
  x: number;
  y: number;
}

/** A landmark in frame-height units. */
export function pt(l: Lm, aspect: number): P {
  return { x: l.x * aspect, y: l.y };
}

export function mid(a: P, b: P): P {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function hyp(a: P, b: P): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The body sizes one frame gives, frame-height units. */
export interface BodyMeasures {
  /** Leg length: hip→knee + knee→ankle, both legs averaged. */
  LL: number;
  /** Hip width (between the two hip landmarks). */
  HW: number;
  /** Shoulder width. */
  SW: number;
  /** Shoulder→wrist, both arms averaged (straight arms at the camera check). */
  arm: number;
  /** Standing height, from the nose→ankle span. */
  stature: number;
  hipMid: P;
  shoulderMid: P;
  ankleL: P;
  ankleR: P;
  /** The mean ankle height in the picture: where the floor is. */
  floorY: number;
}

export function bodyMeasures(lm: readonly Lm[], aspect: number): BodyMeasures {
  const p = (i: number) => pt(lm[i], aspect);
  const leg = (h: number, k: number, a: number) => hyp(p(h), p(k)) + hyp(p(k), p(a));
  const LL = (leg(IDX.L_HIP, IDX.L_KNEE, IDX.L_ANKLE) + leg(IDX.R_HIP, IDX.R_KNEE, IDX.R_ANKLE)) / 2;
  const arm = (hyp(p(IDX.L_SHOULDER), p(IDX.L_WRIST)) + hyp(p(IDX.R_SHOULDER), p(IDX.R_WRIST))) / 2;
  const ankleL = p(IDX.L_ANKLE);
  const ankleR = p(IDX.R_ANKLE);
  const floorY = (ankleL.y + ankleR.y) / 2;
  const stature = Math.max(0, floorY - lm[IDX.NOSE].y) / NOSE_TO_ANKLE_SHARE;
  return {
    LL,
    HW: hyp(p(IDX.L_HIP), p(IDX.R_HIP)),
    SW: hyp(p(IDX.L_SHOULDER), p(IDX.R_SHOULDER)),
    arm,
    stature,
    hipMid: mid(p(IDX.L_HIP), p(IDX.R_HIP)),
    shoulderMid: mid(p(IDX.L_SHOULDER), p(IDX.R_SHOULDER)),
    ankleL,
    ankleR,
    floorY,
  };
}

/** The hip mid-point in frame-height units: the point sway is read from (Build Spec A3). */
export function hipMid(lm: readonly Lm[], aspect: number): P {
  return mid(pt(lm[IDX.L_HIP], aspect), pt(lm[IDX.R_HIP], aspect));
}

/** The two ankles in frame-height units. */
export function ankles(lm: readonly Lm[], aspect: number): [P, P] {
  return [pt(lm[IDX.L_ANKLE], aspect), pt(lm[IDX.R_ANKLE], aspect)];
}

/** Sideways gap between the ankle centres, frame-height units. */
export function ankleGap(lm: readonly Lm[], aspect: number): number {
  return Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect;
}

/** Points that must be seen for a frame to count at all. The wrists are free to move, so they are not among them. */
export const CORE_POINTS: readonly number[] = Object.freeze([
  IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP, IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE,
]);
/** Visibility each core point needs during play. */
export const CORE_MIN_VIS = 0.4;

/** True when the core of the body is not seen well enough to read a stance. */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  return CORE_POINTS.some(i => vis(lm[i]) < CORE_MIN_VIS);
}

/** Visibility a knee or ankle needs to count as seen when the legs may overlap. */
export const LEG_SEEN_VIS = 0.4;
/** …and the least it may have at all (the model still places a hidden joint). */
export const LEG_PRESENT_VIS = 0.12;

/**
 * True when the body is not seen well enough to read a stance whose legs
 * overlap from the front (heel to toe, or one foot raised behind the other
 * leg): both shoulders and both hips seen, at least one knee and one ankle
 * seen, and the hidden ones at least placed by the model.
 */
export function trackingUnsureRelaxed(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  if ([IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP].some(i => vis(lm[i]) < CORE_MIN_VIS)) return true;
  for (const [a, b] of [[IDX.L_KNEE, IDX.R_KNEE], [IDX.L_ANKLE, IDX.R_ANKLE]] as const) {
    if (Math.max(vis(lm[a]), vis(lm[b])) < LEG_SEEN_VIS) return true;
    if (Math.min(vis(lm[a]), vis(lm[b])) < LEG_PRESENT_VIS) return true;
  }
  return false;
}

/** One leg's length in the picture (hip→knee + knee→ankle), frame-height units. */
export function legLength(lm: readonly Lm[], aspect: number, side: 0 | 1): number {
  const [h, k, a] = side === 0 ? [IDX.L_HIP, IDX.L_KNEE, IDX.L_ANKLE] : [IDX.R_HIP, IDX.R_KNEE, IDX.R_ANKLE];
  const p = (i: number) => pt(lm[i], aspect);
  return hyp(p(h), p(k)) + hyp(p(k), p(a));
}

/**
 * How far each foot has moved from where it stood when the hold began,
 * whichever ankle the model calls left or right. With the feet together the
 * pose model now and then swaps the two labels for a few frames; matching
 * each baseline foot to the nearer foot now means a swap never reads as a
 * step. Returns the larger sideways shift and the larger lift, both in
 * frame-height units (lift is upward movement only).
 */
export function footShift(base: readonly [P, P], now: readonly [P, P]): { shift: number; lift: number } {
  const same = hyp(base[0], now[0]) + hyp(base[1], now[1]);
  const swapped = hyp(base[0], now[1]) + hyp(base[1], now[0]);
  const pair: [P, P] = same <= swapped ? [now[0], now[1]] : [now[1], now[0]];
  let shift = 0;
  let lift = 0;
  for (let i = 0; i < 2; i++) {
    shift = Math.max(shift, Math.abs(pair[i].x - base[i].x));
    lift = Math.max(lift, base[i].y - pair[i].y);
  }
  return { shift, lift };
}

/**
 * `footShift` for the feet the camera sees: an ankle the model only guesses
 * at (hidden behind the other leg) is left out, so its guess can never read
 * as a step. Each seen ankle is matched to the nearer baseline foot.
 */
export function footShiftSeen(base: readonly [P, P], now: readonly [P, P], seen: readonly [boolean, boolean]): { shift: number; lift: number } {
  if (seen[0] && seen[1]) return footShift(base, now);
  let shift = 0;
  let lift = 0;
  for (let i = 0; i < 2; i++) {
    if (!seen[i]) continue;
    const p = now[i];
    const b = hyp(base[0], p) <= hyp(base[1], p) ? base[0] : base[1];
    shift = Math.max(shift, Math.abs(p.x - b.x));
    lift = Math.max(lift, b.y - p.y);
  }
  return { shift, lift };
}

/**
 * Where a hand is against its own shoulder: how far it is out to the side
 * (positive = away from the body), and how high it is (positive = below the
 * shoulder), both in frame-height units.
 */
export function handOut(lm: readonly Lm[], aspect: number, side: 'left' | 'right'): { out: number; below: number } {
  const sh = pt(lm[side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER], aspect);
  const other = pt(lm[side === 'left' ? IDX.R_SHOULDER : IDX.L_SHOULDER], aspect);
  const wr = pt(lm[side === 'left' ? IDX.L_WRIST : IDX.R_WRIST], aspect);
  const outward = Math.sign(sh.x - other.x) || 1;
  return { out: (wr.x - sh.x) * outward, below: wr.y - sh.y };
}

/**
 * Arms crossed on the chest (Level 3, Code X p.13), seen from the front.
 *
 * Crossed, each wrist sits in front of the chest: within the shoulders'
 * width of the body's middle, between a little above the shoulders and
 * three quarters of the way down to the hips, and no lower than a little
 * below its own elbow (a forearm folded across the chest, not hanging). An
 * arm has uncrossed when its wrist is clearly away from there: out past the
 * shoulders to the side, down at the hips, or hanging well below the elbow.
 * Between the two, or with a wrist the model barely sees (crossed forearms
 * hide each other), the reading is 'unsure' and the round never calls that
 * uncrossed. Distances are shares of shoulder width (SW) and torso length
 * (shoulder mid-point to hip mid-point, TR), so the phone's distance does not
 * matter.
 */
export const ARMS_IN_X_SW = 0.62;
export const ARMS_IN_TOP_TR = 0.25;
export const ARMS_IN_BOTTOM_TR = 0.75;
export const ARMS_IN_BELOW_ELBOW_TR = 0.12;
export const ARMS_OUT_X_SW = 0.95;
export const ARMS_OUT_BOTTOM_TR = 0.95;
export const ARMS_OUT_BELOW_ELBOW_TR = 0.32;
/** A wrist seen less than this is not read at all. */
export const ARMS_WRIST_VIS = 0.2;

export type ArmsRead = 'crossed' | 'open' | 'unsure';

export function armsCrossedRead(lm: readonly Lm[], aspect: number): ArmsRead {
  const p = (i: number) => pt(lm[i], aspect);
  const ls = p(IDX.L_SHOULDER);
  const rs = p(IDX.R_SHOULDER);
  const sm = mid(ls, rs);
  const hm = mid(p(IDX.L_HIP), p(IDX.R_HIP));
  const SW = Math.max(hyp(ls, rs), 1e-6);
  const TR = Math.max(hyp(sm, hm), 1e-6);
  const arms: [number, number][] = [[IDX.L_WRIST, IDX.L_ELBOW], [IDX.R_WRIST, IDX.R_ELBOW]];
  let inside = 0;
  let unseen = 0;
  for (const [wi, ei] of arms) {
    if (vis(lm[wi]) < ARMS_WRIST_VIS) {
      unseen++;
      continue;
    }
    const w = p(wi);
    const e = p(ei);
    const dx = Math.abs(w.x - sm.x);
    const down = w.y - sm.y;
    const belowElbow = w.y - e.y;
    const elbowSeen = vis(lm[ei]) >= ARMS_WRIST_VIS;
    if (dx > ARMS_OUT_X_SW * SW || down > ARMS_OUT_BOTTOM_TR * TR || (elbowSeen && belowElbow > ARMS_OUT_BELOW_ELBOW_TR * TR)) return 'open';
    if (dx <= ARMS_IN_X_SW * SW && down >= -ARMS_IN_TOP_TR * TR && down <= ARMS_IN_BOTTOM_TR * TR
      && (!elbowSeen || belowElbow <= ARMS_IN_BELOW_ELBOW_TR * TR)) inside++;
  }
  // One forearm folded over the other can hide its wrist: one wrist plainly
  // crossed and the other not seen at all still reads as crossed (an arm
  // hanging free is always in plain view).
  return inside === 2 || (inside === 1 && unseen === 1) ? 'crossed' : 'unsure';
}

// ---------------------------------------------------------------------------
// Screen mapping. The video and the canvas are mirrored with CSS and cropped
// with object-cover; the HTML overlays live in plain screen pixels.
// ---------------------------------------------------------------------------

/** A raw landmark x to a screen x of the mirrored, cropped picture. */
export function toScreenX(x: number, vf: VisibleFrame, bw: number): number {
  return ((vf.x1 - x) / Math.max(1e-6, vf.x1 - vf.x0)) * bw;
}

export function toScreenY(y: number, vf: VisibleFrame, bh: number): number {
  return ((y - vf.y0) / Math.max(1e-6, vf.y1 - vf.y0)) * bh;
}

/** A raw length in frame-height units to screen pixels (the crop scales both axes alike). */
export function toScreenLen(h: number, vf: VisibleFrame, bh: number): number {
  return (h / Math.max(1e-6, vf.y1 - vf.y0)) * bh;
}
