/**
 * Kathak Chakkar · Level 1, First Lesson (`kathak-chakkar-l1`): the half turn
 * and the stillness after it, as the activity plays it
 * (`src/lib/kathak/kathak-round.ts`, `LEVEL1_PLAN`; the brief's section 8.1).
 *
 * She stands facing the phone in the painted floor circle, feet a little
 * apart, arms relaxed. The tabla counts three light strokes and a strong
 * "go"; she turns on the spot to her LEFT in six small steps, the head
 * leading, until her back is square to the phone. The tabla's closing stroke:
 * one small step brings her feet together, her palms join at her chest, and
 * she holds still for three seconds while the ring of light fills round the
 * circle. The first lamp lights. On the next count she turns on round, the
 * same way, back to the front, palms still joined (the brief leaves the hands
 * free on the return; joined, the reader sees the stop's pose from the
 * front), and lowers her hands. A short rest, then the same to her
 * RIGHT: the second turn of the six, which alternate, starting to the left.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Every pose comes from tables solved offline on the real rig (a throwaway
 * solver, not kept; `__tests__/kathak-chakkar-l1-physical-rules` re-measures
 * the result):
 *
 *   KATHAK_STANCE      either leg, feet under the hips (ankle 8.5 cm from the
 *                      midline): Stapu Champion's two-foot start, knees soft.
 *   KATHAK_TOGETHER    either leg, ankle 5 cm from the midline: feet
 *                      together, the ankles 10 cm apart, soles flat.
 *   KATHAK_STEPS       the swinging leg along a small step: lifted 7.5 cm at
 *                      the ankle, toes tipped 10 degrees down at the top, the
 *                      knee over the foot. `inPlace` lands where it lifted,
 *                      `close` from the stance spot to feet together, `open`
 *                      back out.
 *   KATHAK_ARMS        the left arm from hanging relaxed to the palms joined
 *                      at the chest (anjali): the hands rise in front, fingers
 *                      swinging forward and up, palm toward the midline all
 *                      the way; at the end the wrist joint sits 2.2 cm from
 *                      the midline at chest height, the fingers point up and a
 *                      little forward, and the elbows are out to the side,
 *                      level with the hands. The right arm mirrors it.
 *
 * Rows are [hip flex, abduct, twist, knee flex, abduct, twist, ankle flex,
 * abduct, twist] for a leg, [shoulder, elbow, wrist] x [flex, abduct, twist]
 * for an arm, evenly spaced, read with Stapu's Catmull-Rom (`stapuCurve`).
 *
 * ── A TURN IS STEPS, NOT A SPIN ──
 *
 * Each step turns her 30 degrees about the ankle of the PLANTED foot (the
 * foot swivels on its spot, it never slides), while the other foot is in the
 * air: `rootShift` and `rootForward` put her origin wherever that pivot needs
 * it. Six steps make a half turn; the leading foot is the one on the turning
 * side. The body's own centre wanders less than 5 cm over a half turn.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 turn    the count, then the half turn to her left, to the stop.
 *   1 still   the stop: closing step, palms joined, the three-second hold,
 *             the first lamp.
 *   2 setup   the start, held: facing the phone in the circle, arms relaxed,
 *             the chair within reach.
 *   3 half    the next count, on round to the front, palms still joined;
 *             hands down once she faces the phone.
 *   4 length  the rest, then the second turn, to her right.
 *   5 reads   its stop and hold, and the second lamp.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP, STAPU_START_LEG, stapuCurve } from './stapu-shared';

type Pose = Partial<Record<JointId, JointPose>>;
type Side = 'L' | 'R';
type Row = readonly number[];

/** Either leg, feet under the hips: Stapu's two-foot start, ankle flat. */
export const KATHAK_STANCE: Row = Object.freeze([...STAPU_START_LEG, 7.7711, 0, -8]);
/** Either leg, feet together (ankles 10 cm apart), sole flat. */
export const KATHAK_TOGETHER: Row = Object.freeze([11.407, -4.657, 7.62, -11.15, -4.626, 7.573, 7.771, 0, -8]);

/** The swinging leg along one small step (see the header). */
export const KATHAK_STEPS: Readonly<Record<'inPlace' | 'close' | 'open', readonly Row[]>> = Object.freeze({
  inPlace: [
    KATHAK_STANCE,
    [26.377, 0.684, -4.48, 4.186, -4.955, -3.623, 11.502, 0.87, -8.083],
    [31.49, 2.616, -7.263, 9.73, -6.69, -5.654, 14.672, 1.586, -8.179],
    [34.257, 3.752, -8.509, 12.759, -7.643, -6.439, 16.795, 2.055, -8.255],
    [35.15, 4.134, -8.894, 13.741, -7.954, -6.667, 17.541, 2.217, -8.285],
    [34.257, 3.753, -8.511, 12.759, -7.644, -6.441, 16.795, 2.054, -8.255],
    [31.49, 2.618, -7.27, 9.729, -6.693, -5.66, 14.673, 1.585, -8.178],
    [26.375, 0.694, -4.521, 4.184, -4.966, -3.66, 11.502, 0.868, -8.081],
    KATHAK_STANCE,
  ],
  close: [
    KATHAK_STANCE,
    [26.398, 0.321, -4.327, 4.161, -5.286, -3.653, 11.502, 0.867, -8.081],
    [31.563, 1.83, -6.866, 9.65, -7.379, -5.777, 14.673, 1.584, -8.176],
    [34.383, 2.511, -7.827, 12.617, -8.706, -6.679, 16.795, 2.052, -8.253],
    [35.317, 2.446, -7.942, 13.535, -9.384, -7.01, 17.542, 2.214, -8.283],
    [34.438, 1.675, -7.363, 12.496, -9.407, -6.832, 16.796, 2.052, -8.253],
    [31.635, 0.239, -6.05, 9.424, -8.737, -6.005, 14.673, 1.583, -8.176],
    [26.374, -1.894, -3.368, 3.864, -7.237, -3.797, 11.503, 0.866, -8.079],
    KATHAK_TOGETHER,
  ],
  open: [
    KATHAK_TOGETHER,
    [26.374, -1.905, -3.327, 3.867, -7.227, -3.759, 11.502, 0.87, -8.083],
    [31.635, 0.236, -6.042, 9.425, -8.734, -5.998, 14.672, 1.587, -8.179],
    [34.438, 1.673, -7.36, 12.496, -9.406, -6.83, 16.795, 2.055, -8.256],
    [35.317, 2.446, -7.941, 13.535, -9.384, -7.01, 17.541, 2.217, -8.285],
    [34.383, 2.512, -7.829, 12.616, -8.707, -6.681, 16.795, 2.054, -8.255],
    [31.562, 1.833, -6.873, 9.65, -7.381, -5.783, 14.673, 1.585, -8.178],
    [26.397, 0.331, -4.367, 4.159, -5.297, -3.69, 11.502, 0.868, -8.081],
    KATHAK_STANCE,
  ],
});

/** The left arm from relaxed (row 0) to the palms joined at the chest (last row). */
export const KATHAK_ARMS: readonly Row[] = Object.freeze([
  [4, -38, 0, 12, -38, 0, 12, -38, 0],
  [5.081, -37.191, -3.91, 21.06, -38.796, -3.961, 17.244, -31.032, 2.851],
  [5.882, -36.374, -8.708, 29.005, -38.845, -9.268, 32.527, -31.374, 2.672],
  [6.244, -35.58, -13.922, 36.349, -38.104, -15.857, 54.222, -32.686, 3.368],
  [6.066, -34.75, -19.588, 43.499, -35.349, -25.289, 78.023, -34.3, 4.996],
  [5.262, -32.774, -26.455, 49.799, -23.602, -45.884, 99.26, -36.399, 9.642],
  [5.679, -30.557, -32.262, 52.189, -4.737, -73.345, 120.387, -35.95, 11.794],
  [6.347, -25.222, -43.512, 48.706, 10.577, -100.614, 136.807, -31.926, 7.394],
  [6.473, -18.579, -59.332, 47.47, 17.244, -121.267, 144.621, -28.726, -0.574],
]);

/** The rig, in metres in her own frame (her left +X, anterior +Z, floor 0). */
export const KATHAK_RIG = Object.freeze({
  /** Ankle joints' depth, both poses. */
  ankleZ: 0.1134,
  /** Ankle distance from the midline: feet under the hips, and together. */
  stanceX: 0.0853,
  togetherX: 0.05,
  /** Standing height the tables were solved at. */
  height: 1.7,
  /** Leg length, hip-knee plus knee-ankle (Stapu's `STAPU_RIG.legLength`). */
  legLength: 0.79766,
});

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;

// ── The timeline ───────────────────────────────────────────────────────

/** One beat of the tabla: 72 to the minute (`kathak-round.ts`'s BEAT_MS, rounded). */
export const KATHAK_BEAT_MS = 833;
/** One small step, lift to landing. */
export const KATHAK_STEP_MS = 620;
/** Degrees each step of a turn turns her. Six make a half turn. */
export const KATHAK_STEP_DEG = 30;
/** The hold after the stop (`kathak-settle.ts`'s HOLD_MS). */
export const KATHAK_HOLD_MS = 3000;

/** One call (three light strokes, then "go") and the half turn it starts. */
export interface KathakTurn {
  /** Which way she turns, by HER side. */
  readonly dir: Side;
  /** The return to the front after a half turn: no lamp, no hold. */
  readonly isReturn: boolean;
  /** The three light strokes, then the strong "go". */
  readonly strokes: readonly number[];
  readonly go: number;
  /** First step lifts; last step lands (arrival). */
  readonly start: number;
  readonly arrive: number;
  /** Yaw at the start and at arrival, degrees (positive turns her left). */
  readonly yawFrom: number;
  readonly yawTo: number;
  /** The tabla's closing stroke, the closing step, palms joined, the hold, the lamp (not on a return). */
  readonly closing: number;
  readonly closeStep: number;
  readonly joinFrom: number;
  readonly joinTo: number;
  readonly holdFrom: number;
  readonly holdTo: number;
  readonly lamp: number;
}

interface Step {
  readonly t0: number;
  readonly swing: Side;
  readonly kind: 'inPlace' | 'close' | 'open';
  readonly dYaw: number;
}

const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

function turn(dir: Side, isReturn: boolean, countFrom: number, yawFrom: number): KathakTurn {
  const strokes = [countFrom, countFrom + KATHAK_BEAT_MS, countFrom + 2 * KATHAK_BEAT_MS];
  const go = countFrom + 3 * KATHAK_BEAT_MS;
  const start = go + 200;
  const arrive = start + 6 * KATHAK_STEP_MS;
  const yawTo = yawFrom + (dir === 'L' ? 180 : -180);
  const closing = arrive + 130;
  const closeStep = closing + 100;
  const joinFrom = closing + 200;
  const joinTo = joinFrom + 950;
  const holdFrom = closeStep + KATHAK_STEP_MS + 450;
  const holdTo = holdFrom + KATHAK_HOLD_MS;
  const lamp = holdTo + 100;
  return { dir, isReturn, strokes, go, start, arrive, yawFrom, yawTo, closing, closeStep, joinFrom, joinTo, holdFrom, holdTo, lamp };
}

/** Turn 1 (left), its return, turn 2 (right), its return. */
const T1 = turn('L', false, 1800, 0);
// The first lamp's story beat (2.5 s) comes before the return call, which waits for it.
const R1 = turn('L', true, T1.lamp + 2700, T1.yawTo);
/** Palms joined from the stop until she is back at the front, then lowered: [from, to] per half turn. */
export const KATHAK_LOWER = Object.freeze({ afterReturn: 150, ms: 800 });
/** The rest after the return, shortened from the activity's 10 s. */
export const KATHAK_REST = Object.freeze({ from: R1.arrive + 1100, to: R1.arrive + 3200 });
const T2 = turn('R', false, KATHAK_REST.to + 300, R1.yawTo);
const R2 = turn('R', true, T2.lamp + 900, T2.yawTo);

/** Every call in the clip, in order. The prop layer and the room play the same beats. */
export const KATHAK_TURNS: readonly KathakTurn[] = Object.freeze([T1, R1, T2, R2]);

function stepsOf(t: KathakTurn): Step[] {
  const lead = t.dir;
  const out: Step[] = [];
  for (let i = 0; i < 6; i += 1) {
    const swing = i % 2 === 0 ? lead : other(lead);
    // A return starts from feet together: its first step opens them again.
    const kind = t.isReturn && i === 0 ? 'open' : 'inPlace';
    out.push({ t0: t.start + i * KATHAK_STEP_MS, swing, kind, dYaw: t.dir === 'L' ? KATHAK_STEP_DEG : -KATHAK_STEP_DEG });
  }
  // The closing step after a half turn: the leading foot comes in to meet the other.
  if (!t.isReturn) out.push({ t0: t.closeStep, swing: lead, kind: 'close', dYaw: 0 });
  return out;
}

const STEPS: readonly Step[] = KATHAK_TURNS.flatMap(stepsOf);

/** Arm moves: [from, to, u0, u1]. Joined at each stop; lowered once the return has brought her to the front. */
const ARMS: readonly (readonly [number, number, number, number])[] = KATHAK_TURNS.map(
  (t): readonly [number, number, number, number] => {
    if (!t.isReturn) return [t.joinFrom, t.joinTo, 0, 1];
    const from = t.arrive + KATHAK_LOWER.afterReturn;
    return [from, from + KATHAK_LOWER.ms, 1, 0];
  },
);

/** The head leads each turn: [from, to, twist0, twist1]. */
const HEAD: readonly (readonly [number, number, number, number])[] = KATHAK_TURNS.flatMap((t) => {
  const lead = t.dir === 'L' ? 18 : -18;
  return [[t.start - 260, t.start + 120, 0, lead], [t.arrive - KATHAK_STEP_MS, t.arrive, lead, 0]] as const;
});

const DURATION_MS = R2.arrive + KATHAK_LOWER.afterReturn + KATHAK_LOWER.ms + 300;

// ── Sampling ───────────────────────────────────────────────────────────

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const lerpRow = (a: Row, b: Row, u: number): number[] => a.map((v, i) => v + (b[i] - v) * u);

function legPose(side: Side, r: Row): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}

function armPose(side: Side, r: Row): Pose {
  return {
    [`shoulder${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`elbow${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`wrist${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}

/** Rotate (x, z) by `deg` about the vertical, as three.js turns a body by yaw. */
function rot(x: number, z: number, deg: number): [number, number] {
  const h = (deg * Math.PI) / 180;
  const c = Math.cos(h);
  const s = Math.sin(h);
  return [x * c + z * s, -x * s + z * c];
}

/** A leg's ankle in her frame, from where it stands. */
const ankleOf = (side: Side, together: boolean): [number, number] => {
  const x = together ? KATHAK_RIG.togetherX : KATHAK_RIG.stanceX;
  return [side === 'L' ? x : -x, KATHAK_RIG.ankleZ];
};

/** The whole body at clip time `t`: legs, yaw and where her origin stands. */
interface BodyAt {
  readonly legL: Row;
  readonly legR: Row;
  readonly yaw: number;
  /** Her origin on the floor, metres, in the room's frame (the frame she starts in). */
  readonly px: number;
  readonly pz: number;
}

function bodyAt(t: number): BodyAt {
  let yaw = 0;
  let px = 0;
  let pz = 0;
  let together = { L: false, R: false };
  let rows: Record<Side, Row> = { L: KATHAK_STANCE, R: KATHAK_STANCE };
  for (const s of STEPS) {
    if (t <= s.t0) break;
    const u = Math.min(1, (t - s.t0) / KATHAK_STEP_MS);
    const planted = other(s.swing);
    // The planted ankle stays fixed in the room; her pose above it moves.
    const fromTogether = together[planted];
    const toTogether = s.kind === 'close' ? true : s.kind === 'open' ? false : fromTogether;
    const a0 = ankleOf(planted, fromTogether);
    const [ax, az] = rot(a0[0], a0[1], yaw);
    const A = [px + ax, pz + az];
    const k = smooth(u);
    const kYaw = smooth((u - 0.12) / 0.76);
    const plantedRow = lerpRow(rows[planted], toTogether ? KATHAK_TOGETHER : KATHAK_STANCE, k);
    const ax1 = a0[0] + (ankleOf(planted, toTogether)[0] - a0[0]) * k;
    const yawNow = yaw + s.dYaw * kYaw;
    const [bx, bz] = rot(ax1, KATHAK_RIG.ankleZ, yawNow);
    const swingRow = stapuCurve(KATHAK_STEPS[s.kind], u);
    const next: Record<Side, Row> = { L: rows.L, R: rows.R };
    next[planted] = plantedRow;
    next[s.swing] = swingRow;
    px = A[0] - bx;
    pz = A[1] - bz;
    yaw = yawNow;
    rows = next;
    if (u >= 1) {
      // Landed: both legs now stand where the step put them.
      const end = s.kind === 'close' ? KATHAK_TOGETHER : KATHAK_STANCE;
      rows = { L: end, R: end };
      together = { L: s.kind === 'close', R: s.kind === 'close' };
    }
  }
  return { legL: rows.L, legR: rows.R, yaw, px, pz };
}

function armAt(t: number): number {
  let u = 0;
  for (const [a, b, u0, u1] of ARMS) {
    if (t < a) break;
    u = t >= b ? u1 : u0 + (u1 - u0) * smooth((t - a) / (b - a));
  }
  return u;
}

function headAt(t: number): number {
  let v = 0;
  for (const [a, b, v0, v1] of HEAD) {
    if (t < a) break;
    v = t >= b ? v1 : v0 + (v1 - v0) * smooth((t - a) / (b - a));
  }
  return v;
}

/** The pose at clip time `t`, as a key. */
function keyAt(t: number): Keyframe {
  const b = bodyAt(t);
  const arm = stapuCurve(KATHAK_ARMS, armAt(t));
  const head = headAt(t);
  // Her origin, from the room's frame into her own (`standAt` turns it back).
  const [shift, forward] = rot(b.px, b.pz, -b.yaw);
  return {
    t,
    joints: {
      ...legPose('L', b.legL),
      ...legPose('R', b.legR),
      ...armPose('L', arm),
      ...armPose('R', arm),
      neck: { twist: head * 0.4 },
      head: { twist: head },
    },
    rootDrop: DROP,
    yaw: b.yaw,
    rootShift: shift / KATHAK_RIG.height,
    rootForward: forward / KATHAK_RIG.height,
    ease: 'linear',
  };
}

/** Where her ORIGIN stands at `t`, metres in the room's frame, and her yaw. For the props. */
export function kathakBodyAt(t: number): { px: number; pz: number; yaw: number } {
  const b = bodyAt(t);
  return { px: b.px, pz: b.pz, yaw: b.yaw };
}

const SAMPLE_MS = 40;

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [];
  for (let t = 0; t <= DURATION_MS; t += SAMPLE_MS) keys.push(keyAt(t));
  return keys;
}

/** One chapter per card, in deck order (see the header). */
export const KATHAK_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: T1.closing + 250 },
  { fromMs: T1.arrive - 500, toMs: T1.lamp + 700 },
  { fromMs: 0, toMs: 700 },
  { fromMs: T1.lamp + 300, toMs: R1.arrive + KATHAK_LOWER.afterReturn + KATHAK_LOWER.ms + 200 },
  { fromMs: KATHAK_REST.from - 200, toMs: T2.closing + 250 },
  { fromMs: T2.arrive - 500, toMs: T2.lamp + 700 },
]);

export const KATHAK_CHAKKAR_L1_CLIP: InstructionClip = {
  id: 'kathak-chakkar-l1',
  activityName: 'Kathak Chakkar · Level 1',
  durationMs: DURATION_MS,
  // Mid the first hold: back to the phone, feet together, palms joined.
  stillAtMs: Math.round((T1.holdFrom + T1.holdTo) / 2),
  chapters: KATHAK_L1_CHAPTERS,
  scoredMovement:
    'src/lib/kathak/kathak-round.ts LEVEL1_PLAN: six half turns, alternating, starting to the left, each '
    + 'followed by a return half turn. kathak-turn.ts counts quarters by the shoulder ratio (width / SW0): '
    + 'wide >= 0.85, narrow <= 0.40, a half turn is wide-narrow-wide; arrival is the ratio >= 0.95 for 150 ms; '
    + 'the direction is the side the nose leads to. kathak-steps.ts: a step is the higher ankle more than '
    + '0.06 LL above the other for 80 ms, then down within 0.03 LL. kathak-settle.ts, from the closing '
    + 'stroke: one closing step allowed in 2000 ms; settled when the shoulder and hip mid-points are still '
    + 'and the feet together (ankle gap <= 0.20 LL) for 400 ms, within STEADY_LIMIT_S 3.0; then HOLD_MS '
    + '3000 with no mid-point more than 0.06 LL from where it settled; a steady finish lights a lamp. '
    + 'This clip turns in six 30-degree steps per half turn, each lifting the ankle 7.5 cm (0.094 LL), the '
    + 'head leading; arrives square; at the closing stroke one closing step brings the ankles 10 cm apart '
    + '(0.125 LL), the palms join at the chest and the body holds still for the 3 s hold. The return turns '
    + 'on round the same way; the second turn goes to the right.',
  keys: buildKeys(),
};
