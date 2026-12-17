/**
 * Shikara on Dal Lake · Level 3, Floating Market (`shikara-dal-lake-l3`):
 * steady boat, busy arms, with no chair at all, as the activity plays it
 * (`src/lib/shikara/shikara-round.ts`, `LEVEL3_SCRIPT`; "Seven Camera-Ready
 * Balance Activities", activity 5).
 *
 * The brief's Level 3: "The market is crowded, so I rise off my seat to see
 * over the other boats. No chair. I hold a sitting position in the air, hips
 * back and knees bent, and keep paddling." Support is removed one step at a
 * time: seat and feet (Level 1), seat only (Level 2), feet only (here). A rock
 * is counted if she stands up or rests her hands on her thighs. The strokes
 * are Level 1's (`clips/shikara-dal-lake-l1.ts`, the same arm tables), in the
 * game's Level 3 order (`L3_PLAN`), on the same clock: three stretches of
 * 20 s, 20 s of rest, six calls a stretch at 0.8 s and every 3.2 s. So, on the
 * real rig:
 *
 *   camera check  she stands tall, feet hip-width apart, no chair (the game's
 *                 Level 3 check is taken standing: `posture: 'standing'`), and
 *                 brings both hands together at her chest, as if gripping a
 *                 paddle
 *   ready         the paddle at her chest, she sinks into the sit: hips back
 *                 and down, knees bent, as if onto a low stool; once she is
 *                 low and the paddle is held, the ring at the chest fills
 *                 (`ShikaraRound`'s ready stage with `support: 'none'` waits
 *                 for both)
 *   stretch       six calls, three to each side; each stroke Level 1's, her
 *                 hips held low the whole time, hands never resting on her
 *                 thighs
 *   rest          she stands up tall and breathes (the game's rest line:
 *                 "Stand up tall, shake out your legs, and breathe"); a steady
 *                 stretch with the sit held brings the kingfisher to the bow
 *   ending        the third stretch done, she stands; the sun comes up over the
 *                 floating market
 *
 * ── THE SIT ──
 *
 * Mango Season's solved squat path on the same rig (`mangoSquatPoseAt`,
 * `clips/mango-season-l1.ts`), held at `SHIKARA_SIT_U` of the way to its
 * basket squat: hips flexed and pushed back, knees bent forward over the
 * toes, the trunk tipped forward with them, both soles flat on their spots.
 * The pose check measures the engine's own reading of it (`shikara-sit.ts`:
 * the hips' drop toward the knees against the standing thigh) in the phone's
 * view. The stroke's arm rows, the chest's turn and the neck are tipped with
 * the trunk (`leanJoint`: posed joints are absolute on this rig), so the hands
 * travel the same path relative to her shoulders and hips as on the chair;
 * the head stays nearly level, facing the phone.
 *
 * Standing, she holds the paddle at her chest (the camera check asks for it,
 * and she keeps it there through the rests: her hands never come down to her
 * thighs, which is the level's other rock).
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 grip    the camera check: standing tall, hands up to the paddle grip.
 *   1 sit     she sinks into the sit; the ring fills; the go.
 *   2 stroke  the first two calls: left, then right (slow motion).
 *   3 rest    the stretch's last stroke, then she stands up; the kingfisher.
 *   4 length  the second stretch: sink, the ring, three calls.
 *   5 reads   the third stretch's last two calls, she stands, sunrise over the
 *             market.
 */

import type { ClipChapter, InstructionClip, Keyframe } from '../clip-types';
import {
  GRIP, SHIKARA_ROUND, SHIKARA_STROKE, armPose, sweeping, type Body, type Pose, type ShikaraCueBeat, type ShikaraCuePlan,
  type ShikaraStretchBeat,
} from './shikara-dal-lake-l1';
import { leanJoint, mangoSquatPoseAt } from './mango-season-l1';

/** How far along Mango's squat path the held sit is (0 standing, 1 hips at standing knee height). */
export const SHIKARA_SIT_U = 0.85;

/** Moving into the sit, and standing up out of it, ms: slow and controlled. */
export const SHIKARA_L3_SIT = Object.freeze({ SINK_MS: 1800, RISE_MS: 1500 });

/**
 * How far into the sweep, in time, the hands reach the zone the engine counts
 * (measured by the pose check). Earlier than on the chair (Level 1's
 * `MADE_AT` 0.9): in the sit her hips are lower, so the hands pass the hip
 * line sooner on the way down.
 */
export const SHIKARA_L3_MADE_AT = 0.6;

/** The hands from hanging relaxed at her sides to the paddle grip, ms (the camera check). */
const GRIP_UP_MS = 1600;

/**
 * Both arms hanging relaxed at her sides, standing: [clavicle, shoulder,
 * elbow, wrist] x [flex, abduct, twist] (Mango Season's relaxed arms on the
 * same rig, the clavicle at rest).
 */
const RELAXED: readonly number[] = Object.freeze([0, 0, 0, 4, -38, 0, 12, -38, 0, 12, -38, 0]);
const STAND: Body = { L: RELAXED, R: RELAXED, yaw: 0, roll: 0 };

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** The hands on the way from her sides (0) to the grip (1). */
function gripping(u: number): Body {
  const a = RELAXED.map((v, i) => v + (GRIP.L[i] - v) * u);
  return { L: a, R: a, yaw: 0, roll: 0 };
}

/**
 * `L3_PLAN` in `shikara-round.ts`: each stretch's six strokes, three to each
 * side. Copied, not imported, so the engine never enters this lazily-loaded
 * chunk; the pose check asserts they match.
 */
export const SHIKARA_L3_PLAN: readonly (readonly ShikaraCuePlan[])[] = Object.freeze([
  [
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'boat' }, { side: 'left', kind: 'lotus' },
    { side: 'right', kind: 'basket' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'lotus' },
  ],
  [
    { side: 'right', kind: 'basket' }, { side: 'right', kind: 'boat' }, { side: 'left', kind: 'basket' },
    { side: 'left', kind: 'lotus' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'boat' },
  ],
  [
    { side: 'left', kind: 'boat' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'basket' },
    { side: 'right', kind: 'lotus' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'boat' },
  ],
]);

/** Baskets in the game's order before stroke `idx` of stretch `stretch` is called. */
function basketsBefore(stretch: number, idx: number): number {
  let n = 0;
  for (let s = 0; s < SHIKARA_L3_PLAN.length; s += 1) {
    for (let i = 0; i < SHIKARA_L3_PLAN[s].length; i += 1) {
      if (s > stretch || (s === stretch && i >= idx)) return n;
      if (SHIKARA_L3_PLAN[s][i].kind === 'basket') n += 1;
    }
  }
  return n;
}

function cueAt(stretch: number, idx: number, stretchStart: number): ShikaraCueBeat {
  const R = SHIKARA_ROUND;
  const S = SHIKARA_STROKE;
  const P = SHIKARA_L3_PLAN;
  const plan = P[stretch][idx];
  const before = idx > 0 ? P[stretch][idx - 1] : stretch > 0 ? P[stretch - 1][P[stretch - 1].length - 1] : plan;
  const call = stretchStart + R.FIRST_CUE_MS + idx * R.CUE_GAP_MS;
  const start = call + S.REACT_MS;
  const dip = start + S.OUT_MS;
  const lift = dip + S.BITE_MS;
  const home = lift + S.BACK_MS;
  const next = Math.min(stretchStart + R.STRETCH_MS, call + R.CUE_GAP_MS);
  return {
    stretch, idx, n: stretch * 6 + idx + 1, side: plan.side, kind: plan.kind, prevSide: before.side,
    call, start, made: Math.round(start + S.OUT_MS * SHIKARA_L3_MADE_AT), dip, lift, home, next,
    baskets: basketsBefore(stretch, idx) + (plan.kind === 'basket' ? 1 : 0),
  };
}

// ── The timeline ──

const F = SHIKARA_L3_SIT;

/**
 * Camera check (card 1): standing tall, arms at her sides, then the hands up
 * to the grip. Then (card 2) she sinks into the sit, and with the paddle held
 * and the hips low the ring fills.
 */
const INTRO = (() => {
  const riseFrom = 1000;
  const gripFrom = riseFrom + GRIP_UP_MS;
  const sinkFrom = 5200;
  const sinkTo = sinkFrom + F.SINK_MS;
  const ringFrom = sinkTo + 200;
  return Object.freeze({ riseFrom, gripFrom, sinkFrom, sinkTo, ringFrom, go: ringFrom + SHIKARA_ROUND.READY_HOME_MS + 900 });
})();
const S1 = INTRO.go;
const STRETCH_1: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2, 3, 4, 5].map((i) => cueAt(0, i, S1));
  return { stretch: 0, start: S1, end: S1 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The rest after it: she stands up tall, the paddle at her chest; the kingfisher lands. */
const REST_1 = Object.freeze({
  standFrom: STRETCH_1.end + 200, standTo: STRETCH_1.end + 200 + F.RISE_MS,
  kingfisher: STRETCH_1.end + 700, to: STRETCH_1.end + 5600,
});
/** The second stretch: the paddle still at her chest, she sinks, the ring, the go, three calls. */
const READY_2 = (() => {
  const sinkFrom = REST_1.to + 400;
  const sinkTo = sinkFrom + F.SINK_MS;
  const ringFrom = sinkTo + 200;
  return Object.freeze({ sinkFrom, sinkTo, ringFrom, go: ringFrom + SHIKARA_ROUND.READY_HOME_MS + 500 });
})();
const STRETCH_2: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2].map((i) => cueAt(1, i, READY_2.go));
  return { stretch: 1, start: READY_2.go, end: READY_2.go + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/**
 * The third stretch's last two calls (the first four happen off-screen: the
 * clip cuts to her low in the sit, the paddle at her chest, before the
 * fifth), on the stretch clock the whole stretch would have run on, so every
 * phase keeps the game's own timing. Its start lies in the second stretch's
 * time, and is only a zero.
 */
const CALL_5_AT = STRETCH_2.cues[2].home + 2700;
const S3 = CALL_5_AT - SHIKARA_ROUND.FIRST_CUE_MS - 4 * SHIKARA_ROUND.CUE_GAP_MS;
const STRETCH_3: ShikaraStretchBeat = (() => {
  const cues = [4, 5].map((i) => cueAt(2, i, S3));
  return { stretch: 2, start: S3, end: S3 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The ending: she stands up tall, the kingfisher; the sun comes up over the floating market. */
const END_3 = Object.freeze({
  standFrom: STRETCH_3.end + 200, standTo: STRETCH_3.end + 200 + F.RISE_MS,
  kingfisher: STRETCH_3.end + 600,
  sunFrom: STRETCH_3.end + 300, sunTo: STRETCH_3.end + 5800, to: STRETCH_3.end + 6800,
});

export const SHIKARA_L3_STRETCHES: readonly ShikaraStretchBeat[] = Object.freeze([STRETCH_1, STRETCH_2, STRETCH_3]);
export const SHIKARA_L3_CUES: readonly ShikaraCueBeat[] = Object.freeze(SHIKARA_L3_STRETCHES.flatMap((s) => s.cues));

/** The sinks into the sit and the stand-ups out of it, clip ms: [from, to]. Low between a sink and the next stand-up. */
export const SHIKARA_L3_SINKS: readonly (readonly [number, number])[] = Object.freeze([
  [INTRO.sinkFrom, INTRO.sinkTo], [READY_2.sinkFrom, READY_2.sinkTo],
]);
export const SHIKARA_L3_STANDS: readonly (readonly [number, number])[] = Object.freeze([
  [REST_1.standFrom, REST_1.standTo], [END_3.standFrom, END_3.standTo],
]);

/** 0 standing tall, 1 low in the held sit, eased across each sink and stand-up. */
export function sitLowAt(t: number): number {
  for (const [a, b] of SHIKARA_L3_SINKS) if (t >= a && t <= b) return smooth((t - a) / (b - a));
  for (const [a, b] of SHIKARA_L3_STANDS) if (t >= a && t <= b) return 1 - smooth((t - a) / (b - a));
  if (t < INTRO.sinkFrom) return 0;
  if (t > REST_1.standTo && t < READY_2.sinkFrom) return 0;
  if (t > END_3.standTo) return 0;
  return 1;
}

/** The moments the room and the props read. All clip time, ms. */
export const SHIKARA_L3_MOMENTS = Object.freeze({
  /** The camera check's hands-up, the sink, and the two rings (paddle at the chest and hips low until the go). */
  intro: INTRO,
  ready2: READY_2,
  rest1: REST_1,
  end3: END_3,
  /** The stretch the cut to the third starts at. */
  cut3: CALL_5_AT - 1500,
  /** The kingfisher lands on the bow here and stays until the clip's end or the next stretch's go. */
  kingfisherAt: Object.freeze([REST_1.kingfisher, END_3.kingfisher]),
  /** The sun comes up over the floating market. */
  sunFrom: END_3.sunFrom,
  sunTo: END_3.sunTo,
});

export const SHIKARA_L3_DURATION_MS = END_3.to + 300;

/** One chapter per card, in deck order (see the header). */
export const SHIKARA_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.gripFrom + 1400 },
  { fromMs: INTRO.sinkFrom - 900, toMs: INTRO.go + 300 },
  { fromMs: STRETCH_1.cues[0].call - 500, toMs: STRETCH_1.cues[1].home + 300, rate: 0.85 },
  { fromMs: STRETCH_1.cues[5].dip - 200, toMs: REST_1.to },
  { fromMs: REST_1.to - 100, toMs: STRETCH_2.cues[2].home + 300 },
  { fromMs: CALL_5_AT - 1500, toMs: END_3.to },
]);

// ── Keys ──

/** Both legs at squat parameter `u`, mirrored by the solver. */
function legsPose(leg: readonly number[]): Pose {
  const out: Record<string, { flex: number; abduct: number; twist: number }> = {};
  for (const side of ['L', 'R'] as const) {
    out[`hip${side}`] = { flex: leg[0], abduct: leg[1], twist: leg[2] };
    out[`knee${side}`] = { flex: leg[3], abduct: leg[4], twist: leg[5] };
    out[`ankle${side}`] = { flex: leg[6], abduct: leg[7], twist: leg[8] };
  }
  return out as Pose;
}

/**
 * How much of the pelvis's forward tip the upper back (`chest`) keeps: "back
 * tall" (the deck's stroke card). The lower back goes with the pelvis (the
 * thighs hang off it); the chest comes most of the way back up, and the arms
 * keep Level 1's rows unchanged (posed joints are absolute), so the paddle is
 * held at the chest and swept past the hip as on the chair: the engine reads
 * it home (`shikara-stroke.ts` HOME_V) and the stroke made where Level 1's is.
 */
export const SHIKARA_L3_UPPER_LEAN = 0.3;

/** The whole body at clip time `t` with the arms at `b`: the sit from `sitLowAt`, the trunk tipped with it. */
export function shikaraL3Pose(t: number, b: Body): { joints: Pose; rootDrop: number; rootForward: number } {
  const sq = mangoSquatPoseAt(SHIKARA_SIT_U * sitLowAt(t));
  const P = sq.pelvis;
  const C = P * SHIKARA_L3_UPPER_LEAN;
  const tri = (v: readonly number[], lean: number): { flex: number; abduct: number; twist: number } => {
    const [flex, abduct, twist] = leanJoint(v, lean);
    return { flex, abduct, twist };
  };
  return {
    joints: {
      ...legsPose(sq.leg),
      pelvis: { flex: P },
      // The chest turns toward the stroke about her own (tipped) spine; the neck half-way, tipped less; the head nearly
      // level, facing the phone (Mango's squat).
      chest: tri([0, 0, b.yaw], C),
      neck: tri([0, 0, b.yaw * 0.5], C * 0.5),
      head: { flex: P * 0.15 },
      ...armPose('L', b.L),
      ...armPose('R', b.R),
    },
    rootDrop: sq.drop,
    rootForward: sq.forward,
  };
}

const STEP_MS = 60;

/** Every key takes the sit from the clip's time, so the legs and the trunk follow `sitLowAt` whatever the arms do. */
function key(t: number, b: Body, ease?: Keyframe['ease']): Keyframe {
  const p = shikaraL3Pose(t, b);
  return { t, joints: p.joints, rootDrop: p.rootDrop, rootForward: p.rootForward, ...(ease ? { ease } : {}) };
}

/** Keys over (t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(t0: number, t1: number, at: (p: number) => Body): Keyframe[] {
  const out: Keyframe[] = [];
  const n = Math.max(2, Math.round((t1 - t0) / STEP_MS));
  for (let i = 1; i <= n; i += 1) out.push(key(t0 + ((t1 - t0) * i) / n, at(smooth(i / n)), 'linear'));
  return out;
}

function strokeKeys(c: ShikaraCueBeat): Keyframe[] {
  return [
    key(c.start, GRIP),
    ...sweep(c.start, c.dip, (p) => sweeping(c.side, p)),
    key(c.lift, sweeping(c.side, 1)),
    ...sweep(c.lift, c.home, (p) => sweeping(c.side, 1 - p)),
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
  const at = (t: number, b: Body): void => {
    const last = keys[keys.length - 1];
    if (!last || t > last.t) push([key(t, b)]);
  };
  // The legs and trunk move (a sink or a stand-up) while the paddle is held still at the chest.
  const legs = (from: number, to: number): void => push(sweep(from, to, () => GRIP));

  // Cards 1 and 2: standing, hands up to the grip, held; she sinks into the sit; the go.
  at(0, STAND);
  at(INTRO.riseFrom, STAND);
  push(sweep(INTRO.riseFrom, INTRO.gripFrom, (p) => gripping(p)));
  at(INTRO.sinkFrom, GRIP);
  legs(INTRO.sinkFrom, INTRO.sinkTo);
  at(INTRO.go, GRIP);

  // The first stretch, low in the sit.
  for (const c of STRETCH_1.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_1.end, GRIP);
  // Rest: she stands up tall, the paddle at her chest.
  at(REST_1.standFrom, GRIP);
  legs(REST_1.standFrom, REST_1.standTo);
  at(REST_1.to, GRIP);

  // The second stretch: she sinks, held, three calls.
  at(READY_2.sinkFrom, GRIP);
  legs(READY_2.sinkFrom, READY_2.sinkTo);
  at(READY_2.go, GRIP);
  for (const c of STRETCH_2.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }

  // The cut: low in the sit, the paddle at the chest, the third stretch's last two calls.
  at(CALL_5_AT - 1500, GRIP);
  for (const c of STRETCH_3.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_3.end, GRIP);
  at(END_3.standFrom, GRIP);
  legs(END_3.standFrom, END_3.standTo);
  at(SHIKARA_L3_DURATION_MS, GRIP);
  return keys;
}

export const SHIKARA_DAL_LAKE_L3_CLIP: InstructionClip = {
  id: 'shikara-dal-lake-l3',
  activityName: 'Shikara on Dal Lake · Level 3',
  durationMs: SHIKARA_L3_DURATION_MS,
  // The first stroke at the dip: low in the sit, both hands down past her left hip.
  stillAtMs: STRETCH_1.cues[0].dip + 100,
  chapters: SHIKARA_L3_CHAPTERS,
  scoredMovement:
    'src/lib/shikara/shikara-round.ts LEVEL3_SCRIPT (support none): three stretches of 20 s, 20 s of rest between, six '
    + 'strokes a stretch called at 0.8 s and every 3.2 s, three to each side (L3_PLAN), each open until the next call; the '
    + 'ready stage waits for the paddle at the chest AND the hips low. shikara-stroke.ts reads each stroke exactly as Level 1 '
    + '(DOWN_U 0.42 SW sideways, DOWN_V 0.68 down; STEADY_TIP_DEG 12). shikara-calibration.ts takes the camera check '
    + 'standing tall (posture standing), hands at the chest. shikara-sit.ts: drop = 1 - (knee y - hip y) / the standing '
    + 'thigh; low at LOW_DROP 0.30 or more; standing at UP_DROP 0.12 or less for 500 ms is a stand-up (a rock that costs '
    + 'the stroke its sit points); both wrists low (v >= 0.82) on opposite sides for 800 ms is hands on the thighs (a rock). '
    + 'This clip: standing, arms at her sides, then hands to the chest for the camera check; she sinks into the sit (Mango '
    + 'Season\'s solved squat path at 0.85: hips back and down, knees forward over the toes, trunk tipped forward, soles '
    + 'flat) and holds it through every stroke of every stretch; Level 1\'s strokes on the arms, tipped with the trunk; '
    + 'she stands up tall for the rest and the ending, the paddle at her chest, never resting her hands on her thighs. '
    + 'Eighteen calls in the game\'s order; this clip shows eleven of them.',
  keys: buildKeys(),
};
