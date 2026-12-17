/**
 * Kathak Chakkar · Level 3, Stage Night (`kathak-chakkar-l3`): the full
 * chakkar on stage, one way and then the other, and the stillness after it,
 * as the activity plays it (`src/lib/kathak/kathak-round.ts`, `LEVEL3_PLAN`
 * and `LEVEL3_SCRIPT`; the brief's sections 6 and 7).
 *
 * She stands facing the phone in the stage alpana, feet a little apart, arms
 * relaxed. The story moment "Curtain up": the house lights dim, the curtains
 * part a little further and the spotlight opens on her; the hall is full. Then
 * "From the wings": the teacher's silhouette appears at the edge of the right
 * wing, "Remember: the stillness after.", and steps back. The tabla counts
 * three light strokes and a strong "go"; she turns on the spot to her LEFT in
 * twelve small steps, the head leading, all the way round. As she comes round
 * to face the phone, the tabla does not stop: the change roll and "And back."
 * — a ring of light pulses out across the alpana, she pauses half a second
 * (the scripted performer's pause) and goes straight into a full turn to her
 * RIGHT, twelve steps, until she faces the phone again. Only then the closing
 * stroke: one small step brings her feet together, her palms join at her
 * chest, and she holds still for three seconds while the ring of light fills.
 * The bells flash gold, the first lamp lights on the stage edge and a ripple
 * of applause runs through the hall. She lowers her hands; a short rest; then
 * the second stage turn, starting to the RIGHT and coming back to the left.
 *
 * Level 2's turn, stop and hold exactly, with one thing changed: the turn is
 * now a full turn one way, then straight into a full turn the other way.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Level 1's solved tables (`KATHAK_STANCE`, `KATHAK_TOGETHER`, `KATHAK_STEPS`,
 * `KATHAK_ARMS`) and its pivot-step turning, as Level 2: each 30-degree step
 * turns her about the ankle of the PLANTED foot while the other foot is in the
 * air, `rootShift`/`rootForward` putting her origin where that pivot needs it.
 * Each segment is twelve steps (a full turn); the leading foot is the one on
 * that segment's turning side. `__tests__/kathak-chakkar-l3-physical-rules`
 * re-measures the result on the real rig and through the activity's own
 * trackers, one per segment, as the round runs them.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 turn    the call, the full turn to her left, the change, the full turn
 *             back to her right, to the stop.
 *   1 still   the stop: closing step, palms joined, the three-second hold,
 *             the bells' clean ring, the first lamp, the hall's applause.
 *   2 hall    the story moments: curtain up on a full hall, then the teacher
 *             from the wings.
 *   3 setup   the start, held: facing the phone in the circle, arms relaxed,
 *             the chair within reach.
 *   4 length  the rest, then the second stage turn: right, then back left.
 *   5 reads   its stop and hold, and the second lamp.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP, stapuCurve } from './stapu-shared';
import {
  KATHAK_ARMS, KATHAK_BEAT_MS, KATHAK_HOLD_MS, KATHAK_RIG, KATHAK_STANCE, KATHAK_STEP_DEG, KATHAK_STEPS,
  KATHAK_TOGETHER,
} from './kathak-chakkar-l1';
import { KATHAK_L2_STEP_MS, KATHAK_L2_STEPS_PER_TURN } from './kathak-chakkar-l2';

type Pose = Partial<Record<JointId, JointPose>>;
type Side = 'L' | 'R';
type Row = readonly number[];

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;

// ── The timeline ───────────────────────────────────────────────────────

/** One small step, lift to landing: Level 2's pace. */
export const KATHAK_L3_STEP_MS = KATHAK_L2_STEP_MS;
/** Steps in each segment: a full turn, 12 x 30 degrees. */
export const KATHAK_L3_STEPS_PER_SEGMENT = KATHAK_L2_STEPS_PER_TURN;
/** The scripted performer's pause at the turning point before the turn back (the brief's step 4). */
export const KATHAK_L3_CHANGE_PAUSE_MS = 500;

/** The story moments before the first call: curtain up (5 s), then the teacher in the wings (2.5 s). */
export const KATHAK_L3_STORY = Object.freeze({
  curtainFrom: 700,
  curtainTo: 5700,
  /** The house lights dim and the curtains part a little further over this span. */
  partFrom: 900,
  partTo: 3000,
  /** The spotlight opens on her over 1.5 s. */
  spotFrom: 1100,
  spotTo: 2600,
  wingsFrom: 5900,
  wingsTo: 8400,
});

/** One stage turn: the call, a full turn one way, the change, a full turn back, the stop. */
export interface KathakStageTurn {
  /** Which way the stage turn STARTS, by HER side; the turn back goes the other way. */
  readonly dir: Side;
  /** Feet together at the start (after a held finish): the first step opens them. */
  readonly fromTogether: boolean;
  readonly strokes: readonly number[];
  readonly go: number;
  /** First segment: first step lifts, last step lands facing the phone (the turning point). */
  readonly start: number;
  readonly turningPoint: number;
  /** The four fast rising strokes of the change roll, over the turning point. */
  readonly roll: readonly number[];
  /** Second segment: first step lifts, last step lands (arrival, facing the phone again). */
  readonly backStart: number;
  readonly arrive: number;
  /** Each segment's halfway: the back-to-the-phone point she passes through without stopping. */
  readonly halfway: number;
  readonly backHalfway: number;
  /** Yaw at the start, at the turning point and at arrival, degrees (positive turns her left). */
  readonly yawFrom: number;
  readonly yawTurn: number;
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
const SEGMENT_MS = KATHAK_L3_STEPS_PER_SEGMENT * KATHAK_L3_STEP_MS;

function stageTurn(dir: Side, fromTogether: boolean, countFrom: number, yawFrom: number): KathakStageTurn {
  const strokes = [countFrom, countFrom + KATHAK_BEAT_MS, countFrom + 2 * KATHAK_BEAT_MS];
  const go = countFrom + 3 * KATHAK_BEAT_MS;
  const start = go + 200;
  const turningPoint = start + SEGMENT_MS;
  const roll = [0, 1, 2, 3].map((i) => turningPoint + 40 + i * 85);
  const backStart = turningPoint + KATHAK_L3_CHANGE_PAUSE_MS;
  const arrive = backStart + SEGMENT_MS;
  const halfway = start + SEGMENT_MS / 2;
  const backHalfway = backStart + SEGMENT_MS / 2;
  const yawTurn = yawFrom + (dir === 'L' ? 360 : -360);
  const yawTo = yawFrom;
  const closing = arrive + 130;
  const closeStep = closing + 100;
  const joinFrom = closing + 200;
  const joinTo = joinFrom + 950;
  const holdFrom = closeStep + KATHAK_L3_STEP_MS + 450;
  const holdTo = holdFrom + KATHAK_HOLD_MS;
  const lamp = holdTo + 100;
  const lowerFrom = lamp + 1100;
  const lowerTo = lowerFrom + 800;
  return {
    dir, fromTogether, strokes, go, start, turningPoint, roll, backStart, arrive, halfway, backHalfway, yawFrom, yawTurn,
    yawTo, closing, closeStep, joinFrom, joinTo, holdFrom, holdTo, lamp, lowerFrom, lowerTo,
  };
}

/** Stage turn 1 (left, then back right) after the story moments; then the rest; then stage turn 2. */
const T1 = stageTurn('L', false, 8700, 0);
/** The rest between stage turns, shortened from the activity's 10 s (as Levels 1 and 2's demonstrations). */
export const KATHAK_L3_REST = Object.freeze({ from: T1.lamp + 2700, to: T1.lamp + 5100 });
const T2 = stageTurn('R', true, KATHAK_L3_REST.to + 300, T1.yawTo);

/** Every stage turn in the clip, in order. The prop layer and the room play the same beats. */
export const KATHAK_L3_TURNS: readonly KathakStageTurn[] = Object.freeze([T1, T2]);

function stepsOf(t: KathakStageTurn): Step[] {
  const out: Step[] = [];
  const segment = (from: number, lead: Side, first: 'open' | 'inPlace'): void => {
    for (let i = 0; i < KATHAK_L3_STEPS_PER_SEGMENT; i += 1) {
      const swing = i % 2 === 0 ? lead : other(lead);
      out.push({
        t0: from + i * KATHAK_L3_STEP_MS, swing, kind: i === 0 ? first : 'inPlace',
        dYaw: lead === 'L' ? KATHAK_STEP_DEG : -KATHAK_STEP_DEG,
      });
    }
  };
  // From feet together, the first step opens them again.
  segment(t.start, t.dir, t.fromTogether ? 'open' : 'inPlace');
  // Straight back the other way: the foot on the new turning side leads.
  segment(t.backStart, other(t.dir), 'inPlace');
  // The closing step after the turn back: that turn's leading foot comes in to meet the other.
  out.push({ t0: t.closeStep, swing: other(t.dir), kind: 'close', dYaw: 0 });
  return out;
}

const STEPS: readonly Step[] = KATHAK_L3_TURNS.flatMap(stepsOf);

/** Arm moves: [from, to, u0, u1]. Joined at each stop; lowered after the lamp's beat. */
const ARMS: readonly (readonly [number, number, number, number])[] = KATHAK_L3_TURNS.flatMap(
  (t) => [[t.joinFrom, t.joinTo, 0, 1], [t.lowerFrom, t.lowerTo, 1, 0]] as const,
);

/** The head leads each segment: [from, to, twist0, twist1]; at the change it swings to lead the turn back. */
const HEAD: readonly (readonly [number, number, number, number])[] = KATHAK_L3_TURNS.flatMap((t) => {
  const lead = t.dir === 'L' ? 18 : -18;
  return [
    [t.start - 260, t.start + 120, 0, lead],
    [t.turningPoint - KATHAK_L3_STEP_MS, t.turningPoint + 60, lead, 0],
    [t.backStart - 260, t.backStart + 120, 0, -lead],
    [t.arrive - KATHAK_L3_STEP_MS, t.arrive, -lead, 0],
  ] as const;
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
    const u = Math.min(1, (t - s.t0) / KATHAK_L3_STEP_MS);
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
export function kathakL3BodyAt(t: number): { px: number; pz: number; yaw: number } {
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
export const KATHAK_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: T1.strokes[0] - 700, toMs: T1.closing + 250 },
  { fromMs: T1.arrive - 500, toMs: T1.lamp + 2600 },
  { fromMs: KATHAK_L3_STORY.curtainFrom, toMs: KATHAK_L3_STORY.wingsTo },
  { fromMs: 0, toMs: KATHAK_L3_STORY.curtainFrom },
  { fromMs: KATHAK_L3_REST.from - 200, toMs: T2.closing + 250 },
  { fromMs: T2.arrive - 500, toMs: T2.lamp + 1000 },
]);

export const KATHAK_CHAKKAR_L3_CLIP: InstructionClip = {
  id: 'kathak-chakkar-l3',
  activityName: 'Kathak Chakkar · Level 3',
  durationMs: DURATION_MS,
  // Mid the first hold: facing the phone again, feet together, palms joined.
  stillAtMs: Math.round((T1.holdFrom + T1.holdTo) / 2),
  chapters: KATHAK_L3_CHAPTERS,
  scoredMovement:
    'src/lib/kathak/kathak-round.ts LEVEL3_PLAN: six stage turns of 8 quarters (reverseHalfway), alternating, '
    + 'starting to the left; each is a full turn (4 quarters) in the called direction, then, at the turning point '
    + '(Level 1\'s arrival rule after four quarters), the change roll and "And back." and a second TurnTracker '
    + 'for a full turn the other way, finishing facing the camera; STAGE_TURN_TIMEOUT_MS 90 s; facing the camera '
    + 'at the turning point for CHANGE_STALL_MS 2.5 s is "stopped mid-turn" placed change. kathak-turn.ts counts '
    + 'quarters by the shoulder ratio (width / SW0): wide >= 0.85, narrow <= 0.40; the direction is the side the '
    + 'nose leads to. kathak-steps.ts: a step is the higher ankle more than 0.06 LL above the other for 80 ms. '
    + 'kathak-settle.ts, from the closing stroke (only after the second segment): one closing step allowed; '
    + 'settled when the shoulder and hip mid-points are still and the feet together (ankle gap <= 0.20 LL) for '
    + '400 ms, within STEADY_LIMIT_S 3.0; then HOLD_MS 3000 with no mid-point more than 0.06 LL from where it '
    + 'settled; a steady finish lights a lamp. This clip turns in twelve 30-degree steps per segment (Level 2\'s '
    + '640 ms step), the head leading, through the back-to-the-camera point without stopping; at the turning '
    + 'point it pauses 0.5 s (the scripted performer) and goes straight back twelve steps the other way; arrives '
    + 'square to the phone; one closing step brings the ankles 10 cm apart, the palms join at the chest and the '
    + 'body holds still for the 3 s hold. The second stage turn starts to the right.',
  keys: buildKeys(),
};
