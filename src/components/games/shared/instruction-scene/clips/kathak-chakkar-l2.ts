/**
 * Kathak Chakkar · Level 2, Dress Rehearsal (`kathak-chakkar-l2`): the full
 * turn and the stillness after it, as the activity plays it
 * (`src/lib/kathak/kathak-round.ts`, `LEVEL2_PLAN` and `LEVEL2_SCRIPT`; the
 * brief's sections 6 and 7).
 *
 * She stands facing the phone in the painted floor circle of the rehearsal
 * stage, feet a little apart, arms relaxed. The story moment "Ankle bells on":
 * the full ghungroo appears round her ankles bell by bell while the work
 * lights above the stage flicker on one by one; the teacher stands watching,
 * arms folded. The tabla counts three light strokes and a strong "go"; she
 * turns on the spot to her LEFT in twelve small steps, the head leading,
 * passes through the back-to-the-phone point without stopping (halfway, not a
 * finish) and comes all the way round until she faces the phone again. The
 * tabla's closing stroke: one small step brings her feet together, her palms
 * join at her chest, and she holds still for three seconds while the ring of
 * light fills round the circle. The bells flash gold (a clean ring), the first
 * lamp lights and the teacher gives one slow nod. She lowers her hands; a
 * short rest; then the same to her RIGHT: the second of the six full turns,
 * which alternate, starting to the left.
 *
 * Level 1's turn, stop and hold exactly, with one thing changed: the size of
 * the turn (360 degrees, finishing facing the phone; no return half turn).
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Level 1's solved tables (`KATHAK_STANCE`, `KATHAK_TOGETHER`, `KATHAK_STEPS`,
 * `KATHAK_ARMS`) and its pivot-step turning: each 30-degree step turns her
 * about the ankle of the PLANTED foot while the other foot is in the air,
 * `rootShift`/`rootForward` putting her origin where that pivot needs it.
 * Twelve steps make a full turn; the leading foot is the one on the turning
 * side. `__tests__/kathak-chakkar-l2-physical-rules` re-measures the result on
 * the real rig and through the activity's own trackers.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 turn    the call, then the full turn to her left, to the stop.
 *   1 bells   the story moment: ankle bells on, bell by bell, the work
 *             lights coming up, the teacher watching.
 *   2 still   the stop: closing step, palms joined, the three-second hold,
 *             the bells' clean ring, the first lamp, the teacher's nod.
 *   3 setup   the start, held: facing the phone in the circle, arms relaxed,
 *             the chair within reach.
 *   4 length  the rest, then the second full turn, to her right.
 *   5 reads   its stop and hold, and the second lamp.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP, stapuCurve } from './stapu-shared';
import {
  KATHAK_ARMS, KATHAK_BEAT_MS, KATHAK_HOLD_MS, KATHAK_RIG, KATHAK_STANCE, KATHAK_STEP_DEG, KATHAK_STEPS,
  KATHAK_TOGETHER,
} from './kathak-chakkar-l1';

type Pose = Partial<Record<JointId, JointPose>>;
type Side = 'L' | 'R';
type Row = readonly number[];

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;

// ── The timeline ───────────────────────────────────────────────────────

/**
 * One small step, lift to landing. Twelve make a full turn in about 7.7 s,
 * the scripted performer's "about two seconds a quarter" (the brief's step 4).
 */
export const KATHAK_L2_STEP_MS = 640;
/** Steps in a full turn: 12 x 30 degrees. */
export const KATHAK_L2_STEPS_PER_TURN = 360 / KATHAK_STEP_DEG;

/** The story moment "Ankle bells on": bells appear one by one, the work lights come up. */
export const KATHAK_L2_BELLS_ON = Object.freeze({
  /** The caption card, `Dress Rehearsal` / the teacher's line. */
  captionFrom: 900,
  captionTo: 4100,
  /** The bells appear bell by bell over 2 s (the brief's 7.1). */
  bellsFrom: 1100,
  bellsTo: 3100,
  /** The five work lights flicker on in sequence over the same beat. */
  lightsFrom: 1000,
  lightsTo: 3200,
});

/** One call (three light strokes, then "go") and the full turn it starts. */
export interface KathakFullTurn {
  /** Which way she turns, by HER side. */
  readonly dir: Side;
  /** Feet together at the start (after a held finish): the first step opens them. */
  readonly fromTogether: boolean;
  readonly strokes: readonly number[];
  readonly go: number;
  /** First step lifts; last step lands (arrival, facing the phone again). */
  readonly start: number;
  readonly arrive: number;
  /** Halfway: the back-to-the-phone point she passes through without stopping. */
  readonly halfway: number;
  /** Yaw at the start and at arrival, degrees (positive turns her left). */
  readonly yawFrom: number;
  readonly yawTo: number;
  /** The tabla's closing stroke, the closing step, palms joined, the hold, the lamp. */
  readonly closing: number;
  readonly closeStep: number;
  readonly joinFrom: number;
  readonly joinTo: number;
  readonly holdFrom: number;
  readonly holdTo: number;
  readonly lamp: number;
  /** Hands lowered once the lamp's beat has played. */
  readonly lowerFrom: number;
  readonly lowerTo: number;
}

interface Step {
  readonly t0: number;
  readonly swing: Side;
  readonly kind: 'inPlace' | 'close' | 'open';
  readonly dYaw: number;
}

const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

function fullTurn(dir: Side, fromTogether: boolean, countFrom: number, yawFrom: number): KathakFullTurn {
  const strokes = [countFrom, countFrom + KATHAK_BEAT_MS, countFrom + 2 * KATHAK_BEAT_MS];
  const go = countFrom + 3 * KATHAK_BEAT_MS;
  const start = go + 200;
  const arrive = start + KATHAK_L2_STEPS_PER_TURN * KATHAK_L2_STEP_MS;
  const halfway = start + (KATHAK_L2_STEPS_PER_TURN / 2) * KATHAK_L2_STEP_MS;
  const yawTo = yawFrom + (dir === 'L' ? 360 : -360);
  const closing = arrive + 130;
  const closeStep = closing + 100;
  const joinFrom = closing + 200;
  const joinTo = joinFrom + 950;
  const holdFrom = closeStep + KATHAK_L2_STEP_MS + 450;
  const holdTo = holdFrom + KATHAK_HOLD_MS;
  const lamp = holdTo + 100;
  const lowerFrom = lamp + 1100;
  const lowerTo = lowerFrom + 800;
  return {
    dir, fromTogether, strokes, go, start, arrive, halfway, yawFrom, yawTo, closing, closeStep, joinFrom, joinTo,
    holdFrom, holdTo, lamp, lowerFrom, lowerTo,
  };
}

/** Turn 1 (left) after the bells-on beat; then the rest; then turn 2 (right). */
const T1 = fullTurn('L', false, 5000, 0);
/** The rest between turns, shortened from the activity's 10 s (as Level 1's demonstration). */
export const KATHAK_L2_REST = Object.freeze({ from: T1.lamp + 2700, to: T1.lamp + 5100 });
const T2 = fullTurn('R', true, KATHAK_L2_REST.to + 300, T1.yawTo);

/** Every call in the clip, in order. The prop layer and the room play the same beats. */
export const KATHAK_L2_TURNS: readonly KathakFullTurn[] = Object.freeze([T1, T2]);

function stepsOf(t: KathakFullTurn): Step[] {
  const lead = t.dir;
  const out: Step[] = [];
  for (let i = 0; i < KATHAK_L2_STEPS_PER_TURN; i += 1) {
    const swing = i % 2 === 0 ? lead : other(lead);
    // From feet together, the first step opens them again.
    const kind = t.fromTogether && i === 0 ? 'open' : 'inPlace';
    out.push({ t0: t.start + i * KATHAK_L2_STEP_MS, swing, kind, dYaw: t.dir === 'L' ? KATHAK_STEP_DEG : -KATHAK_STEP_DEG });
  }
  // The closing step after the turn: the leading foot comes in to meet the other.
  out.push({ t0: t.closeStep, swing: lead, kind: 'close', dYaw: 0 });
  return out;
}

const STEPS: readonly Step[] = KATHAK_L2_TURNS.flatMap(stepsOf);

/** Arm moves: [from, to, u0, u1]. Joined at each stop; lowered after the lamp's beat. */
const ARMS: readonly (readonly [number, number, number, number])[] = KATHAK_L2_TURNS.flatMap(
  (t) => [[t.joinFrom, t.joinTo, 0, 1], [t.lowerFrom, t.lowerTo, 1, 0]] as const,
);

/** The head leads each turn: [from, to, twist0, twist1]. */
const HEAD: readonly (readonly [number, number, number, number])[] = KATHAK_L2_TURNS.flatMap((t) => {
  const lead = t.dir === 'L' ? 18 : -18;
  return [[t.start - 260, t.start + 120, 0, lead], [t.arrive - KATHAK_L2_STEP_MS, t.arrive, lead, 0]] as const;
});

const DURATION_MS = T2.lamp + 1500;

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

const ankleOf = (side: Side, together: boolean): [number, number] => {
  const x = together ? KATHAK_RIG.togetherX : KATHAK_RIG.stanceX;
  return [side === 'L' ? x : -x, KATHAK_RIG.ankleZ];
};

interface BodyAt {
  readonly legL: Row;
  readonly legR: Row;
  readonly yaw: number;
  readonly px: number;
  readonly pz: number;
}

/** The whole body at clip time `t` (Level 1's pivot-step walk, over this clip's steps). */
function bodyAt(t: number): BodyAt {
  let yaw = 0;
  let px = 0;
  let pz = 0;
  let together = { L: false, R: false };
  let rows: Record<Side, Row> = { L: KATHAK_STANCE, R: KATHAK_STANCE };
  for (const s of STEPS) {
    if (t <= s.t0) break;
    const u = Math.min(1, (t - s.t0) / KATHAK_L2_STEP_MS);
    const planted = other(s.swing);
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

function keyAt(t: number): Keyframe {
  const b = bodyAt(t);
  const arm = stapuCurve(KATHAK_ARMS, armAt(t));
  const head = headAt(t);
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
export function kathakL2BodyAt(t: number): { px: number; pz: number; yaw: number } {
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
export const KATHAK_L2_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: T1.strokes[0] - 900, toMs: T1.closing + 250 },
  { fromMs: 700, toMs: KATHAK_L2_BELLS_ON.captionTo },
  { fromMs: T1.arrive - 500, toMs: T1.lamp + 1000 },
  { fromMs: 0, toMs: 700 },
  { fromMs: KATHAK_L2_REST.from - 200, toMs: T2.closing + 250 },
  { fromMs: T2.arrive - 500, toMs: T2.lamp + 1000 },
]);

export const KATHAK_CHAKKAR_L2_CLIP: InstructionClip = {
  id: 'kathak-chakkar-l2',
  activityName: 'Kathak Chakkar · Level 2',
  durationMs: DURATION_MS,
  // Mid the first hold: facing the phone again, feet together, palms joined.
  stillAtMs: Math.round((T1.holdFrom + T1.holdTo) / 2),
  chapters: KATHAK_L2_CHAPTERS,
  scoredMovement:
    'src/lib/kathak/kathak-round.ts LEVEL2_PLAN: six full turns (4 quarters), alternating, starting to the '
    + 'left, each finishing facing the camera, no return and no reversal; FULL_TURN_TIMEOUT_MS 45 s. '
    + 'kathak-turn.ts counts quarters by the shoulder ratio (width / SW0): wide >= 0.85, narrow <= 0.40, a full '
    + 'turn is wide-narrow-wide(back)-narrow-wide(front); arrival is the ratio >= 0.95 for 150 ms after four '
    + 'quarters; the direction is the side the nose leads to. kathak-steps.ts: a step is the higher ankle more '
    + 'than 0.06 LL above the other for 80 ms, then down within 0.03 LL. kathak-settle.ts, from the closing '
    + 'stroke: one closing step allowed; settled when the shoulder and hip mid-points are still and the feet '
    + 'together (ankle gap <= 0.20 LL) for 400 ms, within STEADY_LIMIT_S 3.0; then HOLD_MS 3000 with no '
    + 'mid-point more than 0.06 LL from where it settled; a steady finish lights a lamp and the bells ring '
    + 'clean. handsAtChest is recorded, never judged. This clip turns in twelve 30-degree steps per full turn, '
    + 'each lifting the ankle 7.5 cm (0.094 LL), the head leading, through the back-to-the-camera point without '
    + 'stopping; arrives square to the phone; one closing step brings the ankles 10 cm apart (0.125 LL), the '
    + 'palms join at the chest and the body holds still for the 3 s hold. The second turn goes to the right.',
  keys: buildKeys(),
};
