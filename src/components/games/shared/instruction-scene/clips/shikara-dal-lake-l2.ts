/**
 * Shikara on Dal Lake · Level 2, Open Lake (`shikara-dal-lake-l2`): steady
 * boat, busy arms, with only the seat holding her, as the activity plays it
 * (`src/lib/shikara/shikara-round.ts`, `LEVEL2_SCRIPT`; "Seven Camera-Ready
 * Balance Activities", activity 5).
 *
 * The brief's Level 2: the same chair, but both feet lifted a hand's width
 * off the floor for every stretch. The story: "Out on the open lake, the wind
 * is picking up, and water splashes into the boat. Lift both feet a hand's
 * width off the floor, to keep them dry, and keep them up for the whole
 * stretch." The strokes are Level 1's (`clips/shikara-dal-lake-l1.ts`, the
 * same arm tables), in the game's new order (`L2_PLAN`), on the same clock:
 * three stretches of 20 s, 20 s of rest, six calls a stretch at 0.8 s and
 * every 3.2 s. So, on the real rig:
 *
 *   camera check  she sits well back on the chair, both feet flat on the
 *                 floor (the camera check records each ankle's floor line),
 *                 hands in her lap, then together at her chest
 *   ready         the paddle at her chest, she lifts both feet off the floor;
 *                 once both are up and the paddle is held, the ring at the
 *                 chest fills (`ShikaraRound`'s ready stage with
 *                 `support: 'seat'` waits for both)
 *   stretch       six calls, three to each side; each stroke exactly Level 1's,
 *                 her feet up the whole time: a foot put down would be a rock
 *   rest          feet down, hands in her lap; a steady stretch with dry feet
 *                 brings the kingfisher to the bow
 *   ending        the third stretch done, feet down; the wind drops and a
 *                 rainbow stands over the spray
 *
 * ── THE FEET ──
 *
 * Solved offline on the real rig (a throwaway solver, not kept; the pose check
 * re-measures it): from Level 1's seat, both hips flexed 12 degrees more and
 * the knees opened 5 degrees, so the knees rise 8.6 cm and the shins still
 * hang about plumb. The soles come 9 cm off the floorboards (a hand's width),
 * the ankles 8.3 cm up and 3 cm forward; in the phone's view that is 0.19 of
 * the trunk's height above the floor line, against the engine's 0.10 for "up"
 * and the gauge's 0.18 for "a hand's width" (`shikara-feet.ts`). The hips and
 * the seat never move. Lifting and lowering is a straight blend of the two
 * leg poses over `SHIKARA_L2_FEET` ms.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 grip    the camera check: feet flat, hands up from her lap to the
 *             paddle grip, held.
 *   1 feet    a wave slops into the foot well; she lifts both feet; the ring
 *             fills; the go.
 *   2 stroke  the first two calls: right, then left (slow motion).
 *   3 rest    the stretch's last stroke, then feet down, hands to her lap,
 *             the kingfisher.
 *   4 length  the second stretch: hands up, feet up, the ring, three calls.
 *   5 reads   the third stretch's last two calls, feet down, the rainbow.
 */

import type { ClipChapter, InstructionClip, Keyframe } from '../clip-types';
import {
  ANKLE_TWIST, GRIP, LAP, MADE_AT, SEAT_DROP, SHIKARA_LEG, SHIKARA_MOVES, SHIKARA_ROUND, SHIKARA_STROKE, armPose, rising, sweeping, trunkPose,
  type Body, type Pose, type ShikaraCueBeat, type ShikaraCuePlan, type ShikaraStretchBeat,
} from './shikara-dal-lake-l1';

/** Both legs with the feet lifted: Level 1's seat with the hips 12 degrees more flexed and the knees 5 more open (see the header). */
export const SHIKARA_LEG_UP: readonly number[] = Object.freeze([
  SHIKARA_LEG[0] + 12, SHIKARA_LEG[1], SHIKARA_LEG[2], SHIKARA_LEG[3] - 4.85, SHIKARA_LEG[4], SHIKARA_LEG[5], SHIKARA_LEG[6],
]);

/** Lifting both feet, and putting them down, ms. */
export const SHIKARA_L2_FEET = Object.freeze({ LIFT_MS: 900, DROP_MS: 800 });

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** Both legs at `up` (0 feet flat, 1 lifted), mirrored by the solver. */
function legsPose(up: number): Pose {
  const leg = SHIKARA_LEG.map((v, i) => v + (SHIKARA_LEG_UP[i] - v) * up);
  const out: Pose = {};
  for (const side of ['L', 'R'] as const) {
    Object.assign(out, {
      [`hip${side}`]: { flex: leg[0], abduct: leg[1], twist: leg[2] },
      [`knee${side}`]: { flex: leg[3], abduct: leg[4], twist: leg[5] },
      [`ankle${side}`]: { flex: leg[6], twist: ANKLE_TWIST },
    });
  }
  return out;
}

/**
 * `L2_PLAN` in `shikara-round.ts`: each stretch's six strokes, three to each
 * side. Copied, not imported, so the engine never enters this lazily-loaded
 * chunk; the pose check asserts they match.
 */
export const SHIKARA_L2_PLAN: readonly (readonly ShikaraCuePlan[])[] = Object.freeze([
  [
    { side: 'right', kind: 'basket' }, { side: 'left', kind: 'lotus' }, { side: 'right', kind: 'boat' },
    { side: 'left', kind: 'basket' }, { side: 'left', kind: 'lotus' }, { side: 'right', kind: 'basket' },
  ],
  [
    { side: 'left', kind: 'boat' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'basket' },
    { side: 'right', kind: 'lotus' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'lotus' },
  ],
  [
    { side: 'right', kind: 'lotus' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'boat' },
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'lotus' },
  ],
]);

/** Baskets in the game's order before stroke `idx` of stretch `stretch` is called. */
function basketsBefore(stretch: number, idx: number): number {
  let n = 0;
  for (let s = 0; s < SHIKARA_L2_PLAN.length; s += 1) {
    for (let i = 0; i < SHIKARA_L2_PLAN[s].length; i += 1) {
      if (s > stretch || (s === stretch && i >= idx)) return n;
      if (SHIKARA_L2_PLAN[s][i].kind === 'basket') n += 1;
    }
  }
  return n;
}

function cueAt(stretch: number, idx: number, stretchStart: number): ShikaraCueBeat {
  const R = SHIKARA_ROUND;
  const S = SHIKARA_STROKE;
  const P = SHIKARA_L2_PLAN;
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
    call, start, made: Math.round(start + S.OUT_MS * MADE_AT), dip, lift, home, next,
    baskets: basketsBefore(stretch, idx) + (plan.kind === 'basket' ? 1 : 0),
  };
}

// ── The timeline ──

const F = SHIKARA_L2_FEET;

/**
 * Camera check (card 1): in her lap with her feet flat, up to the grip. Then
 * (card 2) a wave slops into the foot well, she lifts both feet, and with the
 * paddle held and both feet up the ring fills.
 */
const INTRO = (() => {
  const riseFrom = 1400;
  const gripFrom = riseFrom + SHIKARA_MOVES.RISE_MS;
  const splash = 4900;
  const liftFrom = 5300;
  const liftTo = liftFrom + F.LIFT_MS;
  const ringFrom = liftTo + 200;
  return Object.freeze({ riseFrom, gripFrom, splash, liftFrom, liftTo, ringFrom, go: ringFrom + SHIKARA_ROUND.READY_HOME_MS + 900 });
})();
const S1 = INTRO.go;
const STRETCH_1: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2, 3, 4, 5].map((i) => cueAt(0, i, S1));
  return { stretch: 0, start: S1, end: S1 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The rest after it: feet down, hands to her lap, the kingfisher lands. */
const REST_1 = Object.freeze({
  lowerFrom: STRETCH_1.end, lapAt: STRETCH_1.end + SHIKARA_MOVES.LOWER_MS,
  dropFrom: STRETCH_1.end + 200, dropTo: STRETCH_1.end + 200 + F.DROP_MS,
  kingfisher: STRETCH_1.end + 700, to: STRETCH_1.end + 5600,
});
/** The second stretch: hands up, feet up, the ring, the go, three calls. */
const READY_2 = (() => {
  const riseFrom = REST_1.to + 400;
  const gripFrom = riseFrom + SHIKARA_MOVES.RISE_MS;
  const liftFrom = gripFrom + 300;
  const liftTo = liftFrom + F.LIFT_MS;
  const ringFrom = liftTo + 200;
  return Object.freeze({ riseFrom, gripFrom, liftFrom, liftTo, ringFrom, go: ringFrom + SHIKARA_ROUND.READY_HOME_MS + 500 });
})();
const STRETCH_2: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2].map((i) => cueAt(1, i, READY_2.go));
  return { stretch: 1, start: READY_2.go, end: READY_2.go + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/**
 * The third stretch's last two calls (the first four happen off-screen: the
 * clip cuts to the paddle at the chest, feet up, before the fifth), on the
 * stretch clock the whole stretch would have run on, so every phase keeps the
 * game's own timing. Its start lies in the second stretch's time, and is only
 * a zero.
 */
const CALL_5_AT = STRETCH_2.cues[2].home + 2700;
const S3 = CALL_5_AT - SHIKARA_ROUND.FIRST_CUE_MS - 4 * SHIKARA_ROUND.CUE_GAP_MS;
const STRETCH_3: ShikaraStretchBeat = (() => {
  const cues = [4, 5].map((i) => cueAt(2, i, S3));
  return { stretch: 2, start: S3, end: S3 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The ending: feet down, hands to her lap, the kingfisher; the wind drops and the rainbow comes. */
const END_3 = Object.freeze({
  lowerFrom: STRETCH_3.end, lapAt: STRETCH_3.end + SHIKARA_MOVES.LOWER_MS,
  dropFrom: STRETCH_3.end + 200, dropTo: STRETCH_3.end + 200 + F.DROP_MS,
  kingfisher: STRETCH_3.end + 600,
  rainbowFrom: STRETCH_3.end + 400, rainbowTo: STRETCH_3.end + 4400, to: STRETCH_3.end + 6400,
});

export const SHIKARA_L2_STRETCHES: readonly ShikaraStretchBeat[] = Object.freeze([STRETCH_1, STRETCH_2, STRETCH_3]);
export const SHIKARA_L2_CUES: readonly ShikaraCueBeat[] = Object.freeze(SHIKARA_L2_STRETCHES.flatMap((s) => s.cues));

/** The feet's lifts and drops, clip ms: [from, to]. Up between a lift and the next drop. */
export const SHIKARA_L2_FEET_LIFTS: readonly (readonly [number, number])[] = Object.freeze([
  [INTRO.liftFrom, INTRO.liftTo], [READY_2.liftFrom, READY_2.liftTo],
]);
export const SHIKARA_L2_FEET_DROPS: readonly (readonly [number, number])[] = Object.freeze([
  [REST_1.dropFrom, REST_1.dropTo], [END_3.dropFrom, END_3.dropTo],
]);

/** 0 with both feet flat on the floor, 1 lifted a hand's width, eased across each lift and drop. */
export function feetUpAt(t: number): number {
  for (const [a, b] of SHIKARA_L2_FEET_LIFTS) if (t >= a && t <= b) return smooth((t - a) / (b - a));
  for (const [a, b] of SHIKARA_L2_FEET_DROPS) if (t >= a && t <= b) return 1 - smooth((t - a) / (b - a));
  if (t < INTRO.liftFrom) return 0;
  if (t > REST_1.dropTo && t < READY_2.liftFrom) return 0;
  if (t > END_3.dropTo) return 0;
  return 1;
}

/** The moments the room and the props read. All clip time, ms. */
export const SHIKARA_L2_MOMENTS = Object.freeze({
  /** The camera check's hands-up, the wave, the feet's lift, and the two rings (paddle at the chest and feet up until the go). */
  intro: INTRO,
  ready2: READY_2,
  rest1: REST_1,
  end3: END_3,
  /** The stretch the cut to the third starts at. */
  cut3: CALL_5_AT - 1500,
  /** The kingfisher lands on the bow here and stays until the clip's end or the next stretch's go. */
  kingfisherAt: Object.freeze([REST_1.kingfisher, END_3.kingfisher]),
  /** The wind drops and a rainbow stands over the spray. */
  rainbowFrom: END_3.rainbowFrom,
  rainbowTo: END_3.rainbowTo,
});

export const SHIKARA_L2_DURATION_MS = END_3.to + 300;

/** One chapter per card, in deck order (see the header). */
export const SHIKARA_L2_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.gripFrom + 1200 },
  { fromMs: INTRO.splash - 700, toMs: INTRO.go + 300 },
  { fromMs: STRETCH_1.cues[0].call - 500, toMs: STRETCH_1.cues[1].home + 300, rate: 0.85 },
  { fromMs: STRETCH_1.cues[5].dip - 200, toMs: REST_1.to },
  { fromMs: REST_1.to - 100, toMs: STRETCH_2.cues[2].home + 300 },
  { fromMs: CALL_5_AT - 1500, toMs: END_3.to },
]);

// ── Keys ──

const STEP_MS = 60;

/** Every key takes its feet from the clip's time, so the legs follow `feetUpAt` whatever the arms do. */
function key(t: number, b: Body, ease?: Keyframe['ease']): Keyframe {
  const joints: Pose = { ...legsPose(feetUpAt(t)), ...trunkPose(b.yaw), ...armPose('L', b.L), ...armPose('R', b.R) };
  return { t, joints, rootDrop: SEAT_DROP, ...(ease ? { ease } : {}) };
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
  const up = (from: number, to: number): void => push(sweep(from, to, (p) => rising(p)));
  // Hands to her lap; the feet come down inside this, read from the clip's time.
  const down = (from: number, to: number): void => push(sweep(from, to, (p) => rising(1 - p)));
  // The feet move while the paddle is held still at the chest.
  const feet = (from: number, to: number): void => push(sweep(from, to, () => GRIP));

  // Cards 1 and 2: in her lap, up to the grip, held; the feet lift; the go.
  at(0, LAP);
  at(INTRO.riseFrom, LAP);
  up(INTRO.riseFrom, INTRO.gripFrom);
  at(INTRO.liftFrom, GRIP);
  feet(INTRO.liftFrom, INTRO.liftTo);
  at(INTRO.go, GRIP);

  // The first stretch, feet up.
  for (const c of STRETCH_1.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_1.end, GRIP);
  // Rest: feet down, hands to her lap.
  down(REST_1.lowerFrom, REST_1.lapAt);
  at(REST_1.to, LAP);

  // The second stretch: hands up, feet up, held, three calls.
  at(READY_2.riseFrom, LAP);
  up(READY_2.riseFrom, READY_2.gripFrom);
  at(READY_2.liftFrom, GRIP);
  feet(READY_2.liftFrom, READY_2.liftTo);
  at(READY_2.go, GRIP);
  for (const c of STRETCH_2.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }

  // The cut: the paddle at the chest, feet up, the third stretch's last two calls.
  at(CALL_5_AT - 1500, GRIP);
  for (const c of STRETCH_3.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_3.end, GRIP);
  down(END_3.lowerFrom, END_3.lapAt);
  at(SHIKARA_L2_DURATION_MS, LAP);
  return keys;
}

export const SHIKARA_DAL_LAKE_L2_CLIP: InstructionClip = {
  id: 'shikara-dal-lake-l2',
  activityName: 'Shikara on Dal Lake · Level 2',
  durationMs: SHIKARA_L2_DURATION_MS,
  // The first stroke at the dip: both hands down past her right hip, both feet up off the floor.
  stillAtMs: STRETCH_1.cues[0].dip + 100,
  chapters: SHIKARA_L2_CHAPTERS,
  scoredMovement:
    'src/lib/shikara/shikara-round.ts LEVEL2_SCRIPT (support seat): three stretches of 20 s, 20 s of rest between, six '
    + 'strokes a stretch called at 0.8 s and every 3.2 s, three to each side (L2_PLAN), each open until the next call; the '
    + 'ready stage waits for the paddle at the chest AND both feet up. shikara-stroke.ts reads each stroke exactly as Level 1 '
    + '(DOWN_U 0.42 SW sideways, DOWN_V 0.68 down; STEADY_TIP_DEG 12). shikara-feet.ts: each ankle\'s floor line is its '
    + 'height at the camera check (feet flat); both ankles at least UP_TRV 0.10 TRv above it are up; an ankle back within '
    + 'DOWN_TRV 0.05 for 320 ms is a foot down, which is a rock and costs that stroke its feet points. This clip: seated on '
    + 'the chair, feet flat and hands in her lap for the camera check, hands to the chest, then both feet lifted (hips '
    + '12 degrees more flexed: soles 9 cm off the floor, the ankles 0.19 TRv above the floor line in the phone\'s view) and '
    + 'held up through every stroke of every stretch; Level 1\'s strokes on the arms; feet down and hands in the lap for the '
    + 'rest and the ending. Eighteen calls in the game\'s order; this clip shows eleven of them.',
  keys: buildKeys(),
};
