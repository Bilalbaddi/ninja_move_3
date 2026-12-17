/**
 * The Zanskar Ice Crossing (`zanskar-ice-crossing`) — the Bridge March, as the
 * product owner specified it: lying on the back, knees bent, feet flat and
 * hip-width apart, arms by the sides; the hips lift into a bridge and STAY up;
 * the left knee lifts toward the chest, knee bent, and comes back down to its
 * spot; then the right; alternating, hips up and level the whole time.
 *
 * ── THE BRIDGE ──
 *
 * `bridgeLift` drives `pose-solver.ts`'s bridge lift: the pelvis and the trunk
 * below `Bip01_Spine2` (where the shoulder blades meet the mat) rotate up
 * about that bone as one block, and nothing from there up moves. The chest,
 * neck, head and arms are posed by the same constants in every key, so their
 * drift is zero by construction and measured as zero in the pose check.
 *
 *   FLAT     lift 10.14: this rig stands with its seat 8 cm behind its
 *            shoulder blades, so laid flat on its back with no lift the seat
 *            would sink 5 cm into the mat. 10.14 is the lift at which seat,
 *            shoulder blades and head all rest on the mat together.
 *   BRIDGE   lift 30.89: the hip joints 27.6 cm above the mat, 0.41 torso
 *            lengths above the shoulder-to-ankle line; shoulder, hip and knee
 *            on one straight line (0.1 degrees off); knee 93 degrees.
 *
 * The bridge never changes once it is up, so the hips cannot sag, drop on one
 * side or twist: nothing in a march touches the pelvis.
 *
 * ── HOW THE LEG ANGLES MAP ──
 *
 * A posed joint's orientation is ABSOLUTE in the body's standing frame
 * (`clip-types.ts`), so lifting the hips does not carry the legs: the planted
 * legs are re-solved for every lift so each ankle stays exactly on its spot
 * (`LEG_LIFT`, seventeen rows solved by Newton's method on the real rig, a
 * throwaway solver, not kept; the pose check re-measures the result). As on
 * the Kabaddi clip, this rig's rest thigh and shin lean back about 12
 * degrees, so:
 *
 *   thigh angle above the feet-side horizontal = hip.flex - 12.0
 *   shin angle above the horizontal             = -knee.flex - 12.1
 *
 *   BRIDGE   hip.flex 36.24 -> thigh 24.2 degrees up, on the trunk's line;
 *            knee.flex 50.70 -> shin 62.8 below horizontal, i.e. 27 degrees
 *            off vertical (the straight line and a 93-degree knee together
 *            put the foot a little beyond the knee).
 *   TOP      hip.flex 102.005 -> thigh vertical, knee straight above the hip
 *            (bisected: 0.01 cm off); knee.flex -12.065 -> shin level, knee
 *            90; knee 68.8 cm and the sole 58.6 cm above the mat.
 *
 * `HIP_ABDUCT` (-2.13, the same number the Bhangra clip solved standing)
 * puts each ankle under its own hip: feet 17 cm apart, hip-width, and each leg
 * marches in its own lane.
 *
 * The foot's orientation is absolute too, so a flat foot stays flat whatever
 * the leg does: `ANKLE_FLAT` (heel and ball of the sole level) with
 * `ANKLE_TWIST` (toes 6 degrees out). A lifting foot stays flat until it is
 * clear of the mat, then keeps its planted angle to the shin, which at the
 * top reads as a relaxed foot; the reverse on the way down, so it lands flat.
 *
 * `HEAD` (9.6 degrees of extension) rests the back of the head on the mat
 * level with the shoulder blades; `ARMS` (the Kabaddi arms, shoulders 2
 * degrees further back) lay the arms and hands on the mat, palms down.
 * `ROOT_DROP` puts the shoulder blades, head, arms and seat on the mat, and
 * no vertex below it.
 *
 * ── TIMING ──
 *
 * One march at the 2.0 s teaching pace: knee up 600, hold 300, lower 800,
 * rest 300. Faster paces scale every phase by the same ratio, so lowering is
 * always longer than lifting and the top hold never drops below 150 ms (the
 * activity's `MARCH_HOLD_MS`). Moving phases are dense keys placed on a
 * smoothstep and joined linearly (as in the Bhangra clip). The setup: flat
 * 400, the hips rise 1200, hold 400.
 *
 * ── CHAPTERS ──
 *
 * The deck plays this clip one card at a time (`ClipChapter`): the setup then
 * a left and a right march; the setup then a still bridge; one left march at
 * half speed; one right march with a long hold and a slow lower; a left and a
 * right march; ten marches speeding up (four at 2.0 s, three at 1.5, three at
 * 1.0). Only cards 1 and 2 start flat. Between card 1 and card 2 the clip
 * lowers her back to the mat, but no card plays that stretch; from card 2's
 * bridge to the end the hips never come down.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

type Pose = Partial<Record<JointId, JointPose>>;
export type Side = 'L' | 'R';

const BODY_PITCH = -90;
/** Shoulder blades, head, arms and seat on the mat. Fraction of height (2.8 cm). */
const ROOT_DROP = 0.016422;

/** Constant: arms straight along the sides, palms down, on the mat. */
const ARMS: Pose = {
  shoulderL: { flex: -8.097, abduct: -44 },
  shoulderR: { flex: -8.097, abduct: -44 },
  elbowL: { flex: -18 },
  elbowR: { flex: -18 },
};
/** Constant: the back of the head resting on the mat. */
const HEAD: Pose = { head: { flex: -9.624 } };

/** Each foot under its own hip, hip-width apart. */
const HIP_ABDUCT = -2.1316;
/** Absolute ankle flexion and twist: sole flat on the mat, toes 6 degrees out. */
const ANKLE_FLAT = -78.5417;
const ANKLE_TWIST = 11.9692;

/** The two bridge heights, degrees of `bridgeLift`. */
export const LIFT_FLAT = 10.1448;
export const LIFT_BRIDGE = 30.8888;

/**
 * The planted leg at each lift: [bridgeLift, hip.flex, knee.flex], evenly
 * from `LIFT_FLAT` to `LIFT_BRIDGE`. Each keeps the ankle on its spot to
 * under a hundredth of a millimetre.
 */
export const LEG_LIFT: readonly (readonly number[])[] = Object.freeze([
  [10.1448, 53.4835, 45.0921],
  [11.4413, 52.4772, 45.7812],
  [12.7378, 51.4550, 46.4297],
  [14.0343, 50.4187, 47.0362],
  [15.3308, 49.3698, 47.5996],
  [16.6273, 48.3098, 48.1187],
  [17.9238, 47.2401, 48.5926],
  [19.2203, 46.1619, 49.0204],
  [20.5168, 45.0765, 49.4013],
  [21.8133, 43.9850, 49.7347],
  [23.1098, 42.8883, 50.0199],
  [24.4063, 41.7873, 50.2566],
  [25.7028, 40.6828, 50.4443],
  [26.9993, 39.5753, 50.5828],
  [28.2958, 38.4653, 50.6718],
  [29.5923, 37.3532, 50.7110],
  [30.8888, 36.2393, 50.7004],
]);

/** The lifted leg at the top of a march: thigh vertical, shin level. */
export const TOP_HIP = 102.005;
export const TOP_KNEE = -12.0652;

const BRIDGE_HIP = LEG_LIFT[LEG_LIFT.length - 1][1];
const BRIDGE_KNEE = LEG_LIFT[LEG_LIFT.length - 1][2];

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/**
 * Catmull-Rom through evenly spaced `rows`, one column, at `u` in [0, 1]. The
 * rows beyond each end are extrapolated, not repeated, so the end segments
 * keep their slope (a repeated end row let the feet dip half a millimetre).
 */
function catmull(rows: readonly (readonly number[])[], col: number, u: number): number {
  const n = rows.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const p1 = rows[i][col];
  const p2 = rows[i + 1][col];
  const p0 = i > 0 ? rows[i - 1][col] : 2 * p1 - p2;
  const p3 = i + 2 <= n ? rows[i + 2][col] : 2 * p2 - p1;
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}

/** One leg by its absolute hip and knee flexion; the foot follows the shin by `footFollow` (0 flat, 1 held to the shin). */
function legPose(side: Side, hip: number, knee: number, footFollow: number): Pose {
  return {
    [`hip${side}`]: { flex: hip, abduct: HIP_ABDUCT },
    [`knee${side}`]: { flex: knee, abduct: HIP_ABDUCT },
    [`ankle${side}`]: { flex: ANKLE_FLAT + footFollow * (BRIDGE_KNEE - knee), twist: ANKLE_TWIST },
  } as Pose;
}

/** Whole-body pose at bridge lift `lift` (between flat and bridge), both feet planted. */
function planted(lift: number): { joints: Pose; lift: number } {
  const u = (lift - LIFT_FLAT) / (LIFT_BRIDGE - LIFT_FLAT);
  const hip = catmull(LEG_LIFT, 1, u);
  const knee = catmull(LEG_LIFT, 2, u);
  return { joints: { ...ARMS, ...HEAD, ...legPose('L', hip, knee, 0), ...legPose('R', hip, knee, 0) }, lift };
}

/**
 * In the bridge with the `side` leg at march progress `p` (0 planted, 1 top).
 * The foot stays flat until the leg is clear of the mat, then follows the
 * shin.
 */
function marching(side: Side, p: number): { joints: Pose; lift: number } {
  const hip = BRIDGE_HIP + (TOP_HIP - BRIDGE_HIP) * p;
  const knee = BRIDGE_KNEE + (TOP_KNEE - BRIDGE_KNEE) * p;
  const other: Side = side === 'L' ? 'R' : 'L';
  return {
    joints: {
      ...ARMS, ...HEAD,
      ...legPose(other, BRIDGE_HIP, BRIDGE_KNEE, 0),
      ...legPose(side, hip, knee, smooth((p - 0.2) / 0.5)),
    },
    lift: LIFT_BRIDGE,
  };
}

/** One march at the 2.0 s pace, ms. Other paces scale all four. */
export const ZANSKAR_MARCH = Object.freeze({
  PACE_MS: 2000,
  LIFT_MS: 600,
  HOLD_MS: 300,
  LOWER_MS: 800,
  REST_MS: 300,
});

/** The setup, ms: flat, the hips rise, hold. */
export const ZANSKAR_SETUP = Object.freeze({ FLAT_MS: 400, RISE_MS: 1200, HOLD_MS: 400 });

/** One march in the clip. Every time is clip time, ms. */
export interface ZanskarMarch {
  /** The card (chapter index) it belongs to. */
  readonly card: number;
  readonly leg: Side;
  /** The knee starts up: the mark is called here. */
  readonly start: number;
  /** Knee at the top: it reaches the mark. */
  readonly top: number;
  readonly lowerFrom: number;
  /** Foot flat back on its spot: the march counts here. */
  readonly down: number;
  readonly end: number;
}

/** One lift into the bridge from flat. */
export interface ZanskarSetup {
  readonly card: number;
  /** Flat on the mat from here. */
  readonly start: number;
  readonly riseFrom: number;
  /** The bridge is formed. */
  readonly bridged: number;
  readonly end: number;
}

interface MarchSpec {
  readonly leg: Side;
  readonly pace: number;
  readonly holdMs?: number;
  readonly lowerMs?: number;
}

function march(card: number, start: number, spec: MarchSpec): ZanskarMarch {
  const k = spec.pace / ZANSKAR_MARCH.PACE_MS;
  const M = ZANSKAR_MARCH;
  const lengths = [M.LIFT_MS * k, spec.holdMs ?? M.HOLD_MS * k, spec.lowerMs ?? M.LOWER_MS * k, M.REST_MS * k];
  let sum = 0;
  const [top, lowerFrom, down, end] = lengths.map((l) => { sum += l; return start + Math.round(sum); });
  return { card, leg: spec.leg, start, top, lowerFrom, down, end };
}

function marchesFrom(card: number, start: number, specs: readonly MarchSpec[]): ZanskarMarch[] {
  const out: ZanskarMarch[] = [];
  let t = start;
  for (const s of specs) {
    const m = march(card, t, s);
    out.push(m);
    t = m.end;
  }
  return out;
}

function setupAt(card: number, start: number, holdMs: number): ZanskarSetup {
  const S = ZANSKAR_SETUP;
  return { card, start, riseFrom: start + S.FLAT_MS, bridged: start + S.FLAT_MS + S.RISE_MS, end: start + S.FLAT_MS + S.RISE_MS + holdMs };
}

/** Card 6's rising pace, march by march, ms. */
export const ZANSKAR_RISING_PACES: readonly number[] = Object.freeze([2000, 2000, 2000, 2000, 1500, 1500, 1500, 1000, 1000, 1000]);

/** The two lifts into the bridge: card 1's and card 2's. */
export const ZANSKAR_SETUPS: readonly ZanskarSetup[] = Object.freeze([
  setupAt(0, 0, ZANSKAR_SETUP.HOLD_MS),
  setupAt(1, 7300, 1400),
]);

/** Every march in the clip, in order. The prop layer calls the same beats. */
export const ZANSKAR_MARCHES: readonly ZanskarMarch[] = Object.freeze([
  ...marchesFrom(0, ZANSKAR_SETUPS[0].end, [{ leg: 'L', pace: 2000 }, { leg: 'R', pace: 2000 }]),
  march(2, 10500, { leg: 'L', pace: 2000 }),
  // Card 4: a clear hold at the top and a visibly slow lower.
  march(3, 12900, { leg: 'R', pace: 2000, holdMs: 800, lowerMs: 1300 }),
  ...marchesFrom(4, 16300, [{ leg: 'L', pace: 2000 }, { leg: 'R', pace: 2000 }]),
  ...marchesFrom(5, 20700, ZANSKAR_RISING_PACES.map((pace, i) => ({ leg: i % 2 === 0 ? 'L' : 'R', pace }) as MarchSpec)),
]);

/**
 * One chapter per card, in deck order. The real time a card needs is its
 * span divided by its rate; `instruction-deck.ts` gives each card a little
 * more than that.
 */
export const ZANSKAR_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: 6300 },
  { fromMs: 7300, toMs: 10300 },
  { fromMs: 10300, toMs: 12700, rate: 0.5 },
  { fromMs: 12700, toMs: 16100 },
  { fromMs: 16100, toMs: 20500 },
  { fromMs: 20500, toMs: 36400 },
]);

const DURATION_MS = 36400;
/** Between card 1 and card 2 (never played): back down to the mat. */
const RESET = Object.freeze({ from: 6400, to: 7100 });
/** Keys along each moving phase. */
const STEPS = 10;
/** Keys along the rise into the bridge, where the planted feet must not slip. */
const RISE_STEPS = 30;

function key(t: number, body: { joints: Pose; lift: number }, ease?: Keyframe['ease']): Keyframe {
  return {
    t, joints: body.joints, bodyPitch: BODY_PITCH, rootDrop: ROOT_DROP, bridgeLift: body.lift, ...(ease ? { ease } : {}),
  };
}

/** Keys over (t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(
  t0: number, t1: number, at: (p: number) => { joints: Pose; lift: number }, steps = STEPS,
): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const s = i / steps;
    out.push(key(t0 + (t1 - t0) * s, at(smooth(s)), 'linear'));
  }
  return out;
}

const lifting = (p: number) => planted(LIFT_FLAT + (LIFT_BRIDGE - LIFT_FLAT) * p);

function marchKeys(m: ZanskarMarch): Keyframe[] {
  return [
    // KNEE UP: the foot peels off and the knee rises to straight over the hip.
    ...sweep(m.start, m.top, (p) => marching(m.leg, p)),
    // HOLD.
    key(m.lowerFrom, marching(m.leg, 1)),
    // LOWER: back down, the foot flattening before it lands on its spot.
    ...sweep(m.lowerFrom, m.down, (p) => marching(m.leg, 1 - p)),
    // REST in the bridge.
    key(m.end, planted(LIFT_BRIDGE)),
  ];
}

function setupKeys(s: ZanskarSetup): Keyframe[] {
  return [
    key(s.start, planted(LIFT_FLAT)),
    key(s.riseFrom, planted(LIFT_FLAT)),
    ...sweep(s.riseFrom, s.bridged, lifting, RISE_STEPS),
    key(s.end, planted(LIFT_BRIDGE)),
  ];
}

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [];
  const push = (ks: Keyframe[]): void => {
    for (const k of ks) {
      const last = keys[keys.length - 1];
      if (last && k.t <= last.t) continue;
      keys.push(k);
    }
  };
  const bridgeAt = (t: number): void => {
    const last = keys[keys.length - 1];
    if (!last || t > last.t) push([key(t, planted(LIFT_BRIDGE))]);
  };
  push(setupKeys(ZANSKAR_SETUPS[0]));
  for (const m of ZANSKAR_MARCHES.filter((q) => q.card === 0)) push(marchKeys(m));
  // Never played: back down to the mat for card 2's setup.
  bridgeAt(RESET.from);
  push(sweep(RESET.from, RESET.to, (p) => lifting(1 - p), RISE_STEPS));
  push(setupKeys(ZANSKAR_SETUPS[1]));
  for (const m of ZANSKAR_MARCHES.filter((q) => q.card > 0)) {
    bridgeAt(m.start);
    push(marchKeys(m));
  }
  bridgeAt(DURATION_MS);
  return keys;
}

export const ZANSKAR_ICE_CROSSING_CLIP: InstructionClip = {
  id: 'zanskar-ice-crossing',
  activityName: 'The Zanskar Ice Crossing',
  durationMs: DURATION_MS,
  // Mid the first march's hold at the top: bridge up, left knee lifted.
  stillAtMs: Math.round((ZANSKAR_MARCHES[0].top + ZANSKAR_MARCHES[0].lowerFrom) / 2),
  chapters: ZANSKAR_CHAPTERS,
  scoredMovement:
    'src/games/zanskar-ice-crossing/calibration.ts: the player calibrates already '
    + 'in the bridge, side-on: hipMidY must sit above the shoulder-to-ankle midline '
    + 'by more than HIP_ABOVE_LINE_K 0.08 torso lengths; targetHipY is that hip '
    + 'height and lineTol = torsoLen x LINE_TOL_K 0.12. activity.ts _processBase: a '
    + 'march faults (hip-sag) once the hips stay below targetHipY + lineTol for '
    + 'HIP_DROP_CONFIRM_MS 120; it counts once _marchOpenAngle (the called thigh\'s '
    + 'angle change from its per-mark baseline, less the planted thigh\'s) stays '
    + 'at or past MARCH_ANGLE_THRESHOLD_RAD 0.35 (about 20 degrees) for '
    + 'MARCH_HOLD_MS 150 (or LIFT_DENSITY 0.8 of that window). _sideForIndex calls '
    + 'left first, then alternates; STREAK_WINDOW 5 clean marches earn an ice '
    + 'crystal, up to MAX_CRYSTALS 4. _buildBaseSchedule spreads 20 marches from '
    + '0.5 s to 18.5 s, about one every 0.95 s. This clip holds the hips 0.41 torso '
    + 'lengths above the line and never moves them once bridged, swings the called '
    + 'thigh about 66 degrees (vertical at the top) while the planted thigh does not '
    + 'move, and holds the top 300 ms at the teaching pace, 150 ms at the fastest. '
    + 'The pose check reports each march through these rules.',
  keys: buildKeys(),
};
