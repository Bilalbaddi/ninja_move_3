/**
 * tea-round.ts — the round every Tea Garden of Darjeeling level plays, as a
 * pure state machine. A level hands it a script (its stance, its story
 * lines); the plucks and their rules are the same in every level.
 *
 * The source: "Leaves glow on a bush to my left or right, at waist height, a
 * little beyond my arm's length ... I reach out with the near hand and pluck
 * the leaves. I then turn my head and shoulders to look over the same
 * shoulder, and drop the leaves into the basket. I return to face the front
 * with both feet down. The next leaves glow on the other side. Each level has
 * ten plucks, five on each side."
 *
 * One pluck, stage by stage:
 *
 *   ready   standing tall, feet together, arms by the sides, hips quiet, for
 *           READY_STILL_MS. Where the feet stand now is where they must stay
 *           (taken fresh before every pluck, so a foot moved earlier is never
 *           counted twice), and the shoulders' square reading is taken again.
 *   reach   leaves glow on the bush to one side. The nearer hand reaches out
 *           to them, at waist height, and holds there a moment: plucked.
 *           Never timed against the player: a hint after FURTHER_CUE_MS, and
 *           after REACH_GIVEUP_MS the leaves were out of reach and the garden
 *           moves on.
 *   turn    look over the same shoulder (the shoulders turn; the head may
 *           lead) and the leaves drop into the basket on the back. The turn
 *           is timed, never scored for how far it goes.
 *   back    face the front again. The pluck is filed.
 *
 * Through reach, turn and back the feet are watched: a foot that slides,
 * steps or lifts off the slope is a slip (both off together, a hop), counted
 * once a pluck. Leaves plucked with a slip fall short of the basket: the
 * basket fills only with clean plucks. Halfway, a short rest.
 *
 * On one leg (the Steep Terrace: "one foot lifted for the pluck only. Both
 * feet are down for the turn and the basket"), a stage comes before the
 * reach:
 *
 *   lift    the leaves glow, and the foot farther from them lifts, so the
 *           player stands on the leg nearest them (the source: "In Levels 2
 *           and 3, I first lift the foot that is farther from the bush").
 *           Where the standing foot stands then is where it must stay. A
 *           hint after LIFT_CUE_MS; after LIFT_GIVEUP_MS the leaves are
 *           plucked with both feet down this once (filed as not on one leg,
 *           never as a slip).
 *   reach   as above, on one leg: the lifted foot coming down before the
 *           pluck is a slip ("the lifted foot touches down early"), and the
 *           standing foot shifting or hopping is one. The time on one leg
 *           runs from the lift to the pluck.
 *   turn    the foot comes down. Nothing is watched until both feet stand
 *           level again; from there they must stay still, as above.
 *
 * On the Ridge ("One foot stays lifted through the pluck, the turn and the
 * basket"), the foot stays up through the turn as well: the lifted foot
 * coming down before the leaves are in the basket is a slip, the standing
 * foot is watched through the turn, and the time on one leg runs from the
 * lift to the drop. The foot comes down only once the leaves are in ("I
 * return to face the front with both feet down"). The steadiness of a pluck
 * is the worse of its sway on one leg through the reach and through the
 * turn ("which is when most people lose control"). A pause or a long hold
 * mid-turn forgives the foot for that pluck: filed as not turned on one leg,
 * never a slip.
 *
 * Every timer reads the play clock the engine passes in, which a pause or a
 * tracking hold freezes. Nothing rewards speed: a pluck made at any moment
 * scores the same.
 */
import {
  handsReading, median, otherSide, round1, sideSign, squareness, trunkLeanDeg,
  type BodyFrame, type HandsReading, type Lm, type Side,
} from './tea-geometry';
import {
  FeetWatch, PLUCK, ReachReader, SwayMeter, TurnReader, handsIn, steadinessOf,
  type FeetEvent, type TurnReading,
} from './tea-pluck';
import { initialTeaHud, teaCueText, type LeafState, type TeaBeat, type TeaCue, type TeaHudState, type TeaStage } from './tea-hud';
import { OneLegReader, feetLevel } from './tea-oneleg';
import type { PluckPhase, PluckRecord, SlipEntry, SlipType, Steadiness, TeaCalibration, TeaStance } from './tea-types';

export type { TeaStance } from './tea-types';

export const ROUND = {
  /** Ready: standing quietly, hands in, this long ... */
  READY_STILL_MS: 500,
  /** ... and the first ready stage at least this long, so its line is heard ... */
  READY_MIN_FIRST_MS: 3200,
  /** ... and each later one at least this long: a breath between plucks. */
  READY_MIN_MS: 900,
  /** After this long the leaves are called anyway. */
  READY_FORCE_MS: 8000,
  /** Not ready this long: say so once. */
  READY_CUE_MS: 3000,
  /** The leaves not yet plucked this long: a hint. */
  FURTHER_CUE_MS: 6000,
  /** ... and this long: out of reach, on to the next bush. */
  REACH_GIVEUP_MS: 15000,
  /** The turn not seen this long: a hint; and this long: on without it. */
  TURN_CUE_MS: 3500,
  TURN_GIVEUP_MS: 9000,
  /** Facing the front not seen this long: a hint; and this long: on anyway. */
  BACK_CUE_MS: 2600,
  BACK_GIVEUP_MS: 6500,
  /** How long a passing message stays up. */
  MSG_MS: 2000,
  /** This long before the rest ends, the next pluck is called. */
  REST_CALL_MS: 3500,
  /** A ready stage whose hips move faster than this (hip widths a second) is not yet still. */
  READY_SWAY_HW_S: 0.9,
  /** Ready: not mid-turn (the shoulders at least this square against the camera check). */
  READY_Q: 0.86,
  /** On one leg: the foot not yet lifted this long, a hint; and this long, the leaves are plucked on both feet this once. */
  LIFT_CUE_MS: 5000,
  LIFT_GIVEUP_MS: 11000,
  /** Steps longer than this between frames are not counted as time on one leg (a stall, a hold). */
  ONE_LEG_MAX_DT_MS: 250,
} as const;

/**
 * Points for one pluck: 4 for plucking the leaves, 2 for the turn to the
 * basket, 2 for steady hips (1 swayed, 0 wobbled) and 2 for feet that stayed
 * still. Leaves out of reach are 0. Ten plucks scale to the 120 ceiling.
 * Nothing rewards speed.
 */
const PLUCK_POINTS = 4;
const TURN_POINTS = 2;
const STEADY_POINTS: Record<Steadiness, number> = { steady: 2, sway: 1, wobble: 0, none: 0 };
const FEET_POINTS = 2;
const PLUCK_MAX = PLUCK_POINTS + TURN_POINTS + STEADY_POINTS.steady + FEET_POINTS;
export const TEA_SCORE_CEILING = 120;

export interface TeaCaption {
  eyebrow?: string;
  line: string;
  sub?: string;
}

/** The painted garden a level is played on. */
export type TeaLook = 'lower' | 'terrace' | 'ridge';

/** What a level tells the round. */
export interface TeaLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  stance: TeaStance;
  /** How the stance is named in the report. */
  stanceName: string;
  look: TeaLook;
  /** The side each pluck's leaves glow on, in order. */
  plan: readonly Side[];
  /** A short rest after these plucks (1-based). */
  restAfter: readonly number[];
  restMs: number;
  introMs: number;
  endingMs: number;
  introCaption: TeaCaption;
  introLine: string;
  /** Said in the first ready stage. */
  readyLine: string;
  /** The first call explains the pluck once; later calls are short. `{side}` names the side. */
  callFirstLine: string;
  callLine: string;
  /** The first pluck explains the turn once; later ones are short. */
  pluckFirstLine: string;
  pluckLine: string;
  turnHintLine: string;
  furtherLine: string;
  outOfReachLine: string;
  noTurnLine: string;
  frontLine: string;
  slipLine: string;
  fellLine: string;
  restLine: string;
  afterRestLine: string;
  /** Said now and then as clean leaves land in the basket (in turn). */
  basketLines: readonly string[];
  /**
   * The levels on one leg. The first call explains the lift once; later ones
   * are short. `{side}` names the leaves' side, `{other}` the foot to lift.
   */
  liftFirstLine?: string;
  liftLine?: string;
  liftHintLine?: string;
  /** The foot never came up: pluck on both feet this once. */
  liftGiveUpLine?: string;
  /** The other foot (the one meant to stand) was lifted instead. */
  wrongFootLine?: string;
  /** The lifted foot came down before the pluck. */
  touchDownLine?: string;
  /** The line under the 3-2-1 after the camera check. */
  countdownLine: string;
  endingCaptionAll: TeaCaption;
  endingCaptionSome: TeaCaption;
  endingLineAll: string;
  endingLineSome: string;
}

export const LEVEL1_SCRIPT: TeaLevelScript = {
  level: 1,
  levelName: 'Lower Slope',
  stance: 'twoFeet',
  stanceName: 'Both feet on the ground, feet together',
  look: 'lower',
  plan: ['left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right'],
  restAfter: [5],
  restMs: 9000,
  introMs: 14500,
  endingMs: 9500,
  introCaption: {
    eyebrow: 'Lower Slope',
    line: 'Morning on a Darjeeling tea slope.',
    sub: 'Two leaves and a bud, picked before the mist rolls in. Feet together: reach for the glowing leaves, then drop them over your shoulder into the basket.',
  },
  introLine: 'You have joined the tea pluckers on the lower slope of a Darjeeling garden. The best leaves are two leaves and a bud, and they must be picked before the mist rolls in. Stand with your feet together. When leaves glow on a bush beside you, reach out with that hand and pluck them. Then look over the same shoulder, and drop them into the basket on your back.',
  readyLine: 'Feet together, arms relaxed by your sides, and face the front.',
  callFirstLine: 'Leaves are glowing on your {side}. Reach out with your {side} hand, and pluck them.',
  callLine: 'Leaves on your {side}.',
  pluckFirstLine: 'Plucked. Now turn your head and shoulders to look over your {side} shoulder, and drop them into the basket.',
  pluckLine: 'Over your {side} shoulder.',
  turnHintLine: 'Turn to look over your {side} shoulder, and drop the leaves in the basket.',
  furtherLine: 'Reach a little further, toward the glowing leaves. Keep your feet still.',
  outOfReachLine: 'Those were just out of reach. On to the next bush.',
  noTurnLine: 'Face the front. Next time, turn to look over your shoulder to drop them in.',
  frontLine: 'Face the front, feet together.',
  slipLine: 'Keep your feet together, and still.',
  fellLine: 'They fell short of the basket. Keep your feet still, and the next ones will land.',
  restLine: 'Halfway, and the basket is filling. Let your arms rest, and breathe. The mist is drifting up the valley.',
  afterRestLine: 'Feet together, and face the front. Five more to pluck.',
  basketLines: ['Into the basket.', 'Two leaves and a bud.', 'Lovely leaves.', 'The basket is filling.'],
  countdownLine: 'Feet together. Pluck where the leaves glow.',
  endingCaptionAll: {
    eyebrow: 'Lower Slope',
    line: 'The mist lifts, and the snows appear.',
    sub: 'Ten clean plucks, and not a pebble moved. Kanchenjunga shines over the garden. Next, the steep terrace.',
  },
  endingCaptionSome: {
    eyebrow: 'Lower Slope',
    line: 'A basket of fresh leaves, before the mist.',
    sub: 'Keep your feet still and steady, and the snow peaks will show themselves.',
  },
  endingLineAll: 'Ten clean plucks, and not a pebble moved. The mist is lifting, and there, behind the garden, the snows of Kanchenjunga. Your results are ready.',
  endingLineSome: 'The basket is full of fresh leaves as the mist rolls up the slope. Well plucked. Your results are ready.',
};

export const LEVEL2_SCRIPT: TeaLevelScript = {
  level: 2,
  levelName: 'Steep Terrace',
  stance: 'pluckOnOneLeg',
  stanceName: 'One foot lifted for the pluck only',
  look: 'terrace',
  plan: ['left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right'],
  restAfter: [5],
  restMs: 9000,
  introMs: 17500,
  endingMs: 9500,
  introCaption: {
    eyebrow: 'Steep Terrace',
    line: 'Higher up, the ground falls away.',
    sub: 'The terrace is narrow here. Lift the foot farther from the leaves, pluck on one leg, then put it down and drop them over your shoulder.',
  },
  introLine: 'You have climbed to a steep terrace, high above the valley. Here the ground falls away on one side, so the pluckers stand on one leg to reach. When leaves glow, first lift the foot farther from them, and stand on the leg nearest the leaves. Reach out and pluck. Then put your foot down, look over the same shoulder, and drop them in the basket.',
  readyLine: 'Both feet down and together, arms relaxed by your sides, and face the front.',
  callFirstLine: 'Good, you are on one leg. Now reach out with your {side} hand, and pluck them.',
  callLine: 'Now pluck.',
  pluckFirstLine: 'Plucked. Now put your {other} foot down, and look over your {side} shoulder to drop them in the basket.',
  pluckLine: 'Foot down, and over your {side} shoulder.',
  turnHintLine: 'Both feet down, then turn to look over your {side} shoulder, and drop the leaves in the basket.',
  furtherLine: 'Reach a little further, toward the glowing leaves. Keep your {other} foot up.',
  outOfReachLine: 'Those were just out of reach. Foot down, and on to the next bush.',
  noTurnLine: 'Face the front. Next time, turn to look over your shoulder to drop them in.',
  frontLine: 'Face the front, both feet down and together.',
  slipLine: 'Keep your standing foot still.',
  fellLine: 'They fell short of the basket. Stay steady on one leg until you have plucked, and the next ones will land.',
  restLine: 'Halfway, and the basket is filling. Both feet down, arms loose, and breathe. See how far the valley falls away.',
  afterRestLine: 'Both feet together, and face the front. Five more to pluck.',
  basketLines: ['Into the basket.', 'Two leaves and a bud.', 'Steady as a plucker.', 'The basket is filling.'],
  liftFirstLine: 'Leaves are glowing on your {side}. First, lift your {other} foot off the ground, and stand on your {side} leg.',
  liftLine: 'Leaves on your {side}. Lift your {other} foot.',
  liftHintLine: 'Bend your {other} knee, and lift that foot about a hand’s height off the ground.',
  wrongFootLine: 'Other foot. Keep your {side} foot down, and lift your {other} foot.',
  liftGiveUpLine: 'Reach out with both feet down this time. Next time, lift your {other} foot first.',
  touchDownLine: 'Keep your {other} foot up until the leaves are in your hand.',
  countdownLine: 'Lift the far foot, then pluck.',
  endingCaptionAll: {
    eyebrow: 'Steep Terrace',
    line: 'The cloud parts, and the snows appear.',
    sub: 'Ten plucks on one leg, and not a pebble fell. Kanchenjunga shines above the valley. Next, the ridge.',
  },
  endingCaptionSome: {
    eyebrow: 'Steep Terrace',
    line: 'A full basket from the steep terrace.',
    sub: 'Stay steady on one leg through every pluck, and the snow peaks will show themselves.',
  },
  endingLineAll: 'Ten plucks on one leg, and not a pebble fell. The cloud is parting over the valley, and there are the snows of Kanchenjunga. Your results are ready.',
  endingLineSome: 'The basket is full of leaves from the steep terrace, as the mist climbs out of the valley. Well plucked. Your results are ready.',
};

export const LEVEL3_SCRIPT: TeaLevelScript = {
  level: 3,
  levelName: 'The Ridge',
  stance: 'oneLeg',
  stanceName: 'One foot stays lifted through the pluck, the turn and the basket',
  look: 'ridge',
  plan: ['left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right'],
  restAfter: [5],
  // A longer breather: every pluck here is a long stand on one leg.
  restMs: 11000,
  introMs: 19500,
  endingMs: 11000,
  introCaption: {
    eyebrow: 'The Ridge',
    line: 'At the top, a ledge wide enough for one foot.',
    sub: 'The finest bushes grow along the ridge, the valleys falling away on both sides. Lift the far foot and keep it up: pluck, turn and drop the leaves in, all on one leg.',
  },
  introLine: 'You have climbed to the very top of the garden, the ridge, where the finest bushes grow. The path here is a ledge wide enough for only one foot, and the valleys fall away on both sides. When leaves glow, lift the foot farther from them, and keep it up. Pluck the leaves, look over the same shoulder, and drop them in the basket, all on one leg. Only then put your foot down, and face the front.',
  readyLine: 'Both feet down and together, arms relaxed by your sides, and face the front.',
  callFirstLine: 'Good, you are on one leg. Reach out with your {side} hand, and pluck them.',
  callLine: 'Now pluck.',
  pluckFirstLine: 'Plucked. Keep your {other} foot up, and look over your {side} shoulder to drop them in the basket.',
  pluckLine: 'Foot up, over your {side} shoulder.',
  turnHintLine: 'Still on one leg, turn your head and shoulders to look over your {side} shoulder, and drop the leaves in.',
  furtherLine: 'Reach a little further, toward the glowing leaves. Keep your {other} foot up.',
  outOfReachLine: 'Those were just out of reach. Foot down, and on to the next bush.',
  noTurnLine: 'Foot down, and face the front. Next time, look over your shoulder to drop them in.',
  frontLine: 'Now put your foot down, and face the front.',
  slipLine: 'Keep your standing foot still.',
  fellLine: 'They fell short of the basket. Keep your foot up until the leaves are in, and the next ones will land.',
  restLine: 'Halfway along the ridge, and the basket is filling. Both feet down, shake out your legs, and breathe. See how the cloud fills both valleys.',
  afterRestLine: 'Both feet together, and face the front. Five more to pluck along the ridge.',
  basketLines: ['Into the basket.', 'Two leaves and a bud.', 'Steady as the mountain.', 'The basket is filling.'],
  liftFirstLine: 'Leaves are glowing on your {side}. Lift your {other} foot, and stand on your {side} leg. Keep it up until the leaves are in the basket.',
  liftLine: 'Leaves on your {side}. Lift your {other} foot.',
  liftHintLine: 'Bend your {other} knee, and lift that foot about a hand’s height off the ground.',
  wrongFootLine: 'Other foot. Keep your {side} foot down, and lift your {other} foot.',
  liftGiveUpLine: 'Reach out with both feet down this time. Next time, lift your {other} foot first, and keep it up.',
  touchDownLine: 'Keep your {other} foot up until the leaves are in the basket.',
  countdownLine: 'Lift the far foot, and keep it up.',
  endingCaptionAll: {
    eyebrow: 'The Ridge',
    line: 'The cloud falls away, and Kanchenjunga stands before you.',
    sub: 'Ten plucks on one leg, from the bush to the basket, and not a pebble fell. The whole garden is picked before the mist.',
  },
  endingCaptionSome: {
    eyebrow: 'The Ridge',
    line: 'A full basket from the top of the garden.',
    sub: 'Keep the foot up from the bush to the basket on every pluck, and the snows will come out for you.',
  },
  endingLineAll: 'Ten plucks on one leg, all the way from the bush to the basket, and not a pebble fell. The cloud is falling away from the ridge, and there, close enough to touch, are the snows of Kanchenjunga. The whole garden is picked before the mist. Your results are ready.',
  endingLineSome: 'The basket is full of the finest leaves from the ridge, as the mist climbs up both valleys. Well plucked. Your results are ready.',
};

export type TeaSfx = 'call' | 'pluck' | 'drop' | 'fell' | 'slip' | 'fade' | 'go' | 'rest' | 'finale' | 'hint' | 'lift' | 'down';

export type RoundEffect =
  | { kind: 'say'; text: string; priority: 'high' | 'normal' }
  | { kind: 'sfx'; name: TeaSfx }
  | { kind: 'done' };

/** What the engine draws this frame. */
export interface TeaDrawState {
  stage: TeaStage;
  side: Side | null;
  leafState: LeafState;
  /** The wrist holding the plucked sprig (until it is dropped). */
  hand: Side | null;
  /** The nearer hand's reach now, arm lengths, and 0..1 of the way to the leaves. */
  reach: number;
  reachFrac: number;
  /** The hips now. */
  steady: 'calm' | 'sway' | 'wobble';
  frame: BodyFrame;
  stance: TeaStance;
  /** On one leg: the foot to lift (the one farther from the leaves), how far up it is (0..1), and whether it is up. */
  liftFoot: Side | null;
  liftFrac: number;
  footUp: boolean;
}

interface OpenPluck {
  n: number;
  side: Side;
  calledAt: number;
  phase: PluckPhase;
  outcome: 'pending' | 'plucked' | 'missed';
  pluckedAt: number;
  turned: boolean;
  turnedAt: number;
  slipped: boolean;
  slipType?: SlipType;
  inBasket: boolean;
  hand: Side | null;
  peakLean: number;
  leanSeen: boolean;
  swayReach: number;
  swayTurn: number;
  /** Stage-relative hint flags. */
  hinted: boolean;
  /** On one leg: the foot to lift, whether its lift was seen before the reach, when, and if it was given up on. */
  liftFoot: Side;
  lifted: boolean;
  liftedAt: number;
  liftGaveUp: boolean;
  /** The wrong foot was lifted, and the player was told (once a pluck). */
  wrongFootSaid: boolean;
  /** Time on one leg (lift to pluck), and the part of it with the hips quiet, ms. */
  oneLegMs: number;
  oneLegSteadyMs: number;
  /** After the pluck, waiting for both feet to stand level again before they are watched. */
  feetPending: boolean;
  /** The lifted foot came down early at some point in this pluck. */
  touchedDown: boolean;
  /** On the Ridge: a pause or a long hold mid-turn let the foot down without a slip, this pluck. */
  turnForgiven: boolean;
  /** On the Ridge: the foot stayed up from the lift until the leaves were in the basket. */
  turnOnOneLeg: boolean;
}

export class TeaRound {
  readonly hud: TeaHudState;
  stage: TeaStage = 'intro';
  records: PluckRecord[] = [];
  slipLog: SlipEntry[] = [];
  done = false;
  readonly frame: BodyFrame;
  readonly reach = new ReachReader();
  readonly turn: TurnReader;
  readonly feet: FeetWatch;
  readonly sway: SwayMeter;
  readonly oneLeg: OneLegReader;
  hands: HandsReading | null = null;
  turnNow: TurnReading = { q: 1, head: 0 };

  private startAt = 0;
  private stageAt = 0;
  private idx = 0;
  private cur: OpenPluck | null = null;
  private stillSince: number | null = null;
  private readySamples: { lx: number; ly: number; rx: number; ry: number; ratio: number; lean: number }[] = [];
  private lean0: number;
  private msgUntil = 0;
  private readyCued = false;
  private restCalled = false;
  private firstCall = true;
  private firstPluck = true;
  private basketLine = 0;
  private aspect = 1;
  private firstLift = true;
  private prevT: number | null = null;

  constructor(readonly script: TeaLevelScript, readonly cal: TeaCalibration) {
    this.hud = initialTeaHud(script.plan.length, script.stance);
    this.frame = { arm: cal.arm, TRv: cal.TRv, leftDir: cal.leftDir };
    this.turn = new TurnReader(cal.swOverTr, cal.SW, cal.leftDir);
    this.feet = new FeetWatch(cal.HW, cal.leg);
    this.sway = new SwayMeter(cal.HW, cal.leftDir);
    this.oneLeg = new OneLegReader(cal.leg);
    this.lean0 = cal.lean0;
    // Until the first ready stage measures them, the feet stand where the camera check saw them.
    this.feet.anchor(cal.ankleLX, cal.ankleLY, cal.ankleRX, cal.ankleRY);
  }

  get total(): number {
    return this.script.plan.length;
  }

  /** The level asks for a foot lifted for the pluck. */
  get liftsFoot(): boolean {
    return this.script.stance !== 'twoFeet';
  }

  /** The level asks for the foot to stay up through the turn and the basket (the Ridge). */
  get liftsThroughTurn(): boolean {
    return this.script.stance === 'oneLeg';
  }

  /** This pluck's turn is made on one leg: the Ridge, the foot was lifted, and no pause let it down. */
  private throughTurn(c: OpenPluck): boolean {
    return this.liftsThroughTurn && c.lifted && !c.liftGaveUp && !c.turnForgiven;
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(t: number): RoundEffect[] {
    this.startAt = t;
    this.setStage('intro', t);
    this.hud.beat = 'garden';
    return [{ kind: 'say', text: this.script.introLine, priority: 'high' }];
  }

  elapsedSec(t: number): number {
    return Math.max(0, t - this.startAt) / 1000;
  }

  /** The camera lost the player, or the shell paused: frames in flight are forgotten. */
  interrupt(): void {
    this.reach.resetFrames();
    this.turn.resetFrames();
    this.feet.resetFrames();
    this.sway.resetFrames();
    this.oneLeg.resetFrames();
    this.stillSince = null;
    this.readySamples = [];
    this.prevT = null;
  }

  /**
   * After a pause (or a long tracking hold): the stage under way starts its
   * hint and give-up clocks again, and the leaves are called again if they
   * were waiting.
   */
  recall(t: number): RoundEffect[] {
    this.interrupt();
    const c = this.cur;
    if (this.done || !c) return [];
    // On one leg, a pause or a long hold mid-pluck usually means the foot came down: lift it again, never a slip.
    if (this.liftsFoot && (this.stage === 'lift' || (this.stage === 'reach' && !c.liftGaveUp))) {
      this.toLiftAgain(t);
      return [{ kind: 'sfx', name: 'call' }, { kind: 'say', text: this.fill(this.script.liftLine ?? this.script.callLine, c.side), priority: 'high' }];
    }
    if (this.stage === 'reach') {
      this.stageAt = t;
      c.hinted = false;
      this.hud.callKey++;
      this.setMsg('reach', t, true);
      return [{ kind: 'sfx', name: 'call' }, { kind: 'say', text: this.fill(this.script.callLine, c.side), priority: 'high' }];
    }
    if (this.stage === 'turn' && this.throughTurn(c)) {
      // On the Ridge a pause mid-turn usually means the foot came down: forgiven for this pluck, never a slip.
      c.turnForgiven = true;
      c.feetPending = true;
      this.hud.liftFrac = 0;
      this.hud.footUp = false;
    }
    if (this.stage === 'turn' || this.stage === 'back') {
      this.stageAt = t;
      c.hinted = false;
    }
    return [];
  }

  /** One sure frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[], aspect: number): RoundEffect[] {
    if (this.done) return [];
    this.aspect = aspect;
    this.hands = handsReading(lm, this.frame, aspect);
    this.turnNow = this.turn.read(lm, aspect);
    this.sway.step(lm, aspect, t);
    this.hud.steady = this.sway.level();
    const out: RoundEffect[] = [];
    this.expireMsg(t);
    out.push(...this.stepOneLeg(t, lm));
    const pending = this.cur?.feetPending === true && (this.stage === 'turn' || this.stage === 'back');
    const watching = (this.stage === 'reach' || this.stage === 'turn' || this.stage === 'back') && !pending;
    const feetEvent = watching ? this.feet.step(lm, aspect, t) : null;
    this.hud.feetMoving = watching && this.feet.moving;
    if (feetEvent) out.push(...this.slip(t, feetEvent));
    switch (this.stage) {
      case 'intro':
        out.push(...this.stepIntro(t));
        break;
      case 'ready':
        out.push(...this.stepReady(t, lm));
        break;
      case 'lift':
        out.push(...this.stepLift(t, lm));
        break;
      case 'reach':
        out.push(...this.stepReach(t, lm));
        break;
      case 'turn':
        out.push(...this.stepTurn(t));
        break;
      case 'back':
        out.push(...this.stepBack(t));
        break;
      case 'rest':
        out.push(...this.stepRest(t));
        break;
      case 'ending':
        out.push(...this.stepEnding(t));
        break;
    }
    return out;
  }

  /** Called on frames that are held (tracking unsure, out of frame): only the story timers run. */
  idle(t: number): RoundEffect[] {
    if (this.done) return [];
    this.expireMsg(t);
    if (this.stage === 'intro') return this.stepIntro(t);
    if (this.stage === 'rest') return this.stepRest(t);
    if (this.stage === 'ending') return this.stepEnding(t);
    return [];
  }

  /** End now (the round cap): file what was done. A pluck not yet made is left out. */
  forceEnd(t: number): void {
    if (this.done) return;
    if (this.cur && this.cur.outcome === 'plucked') this.fileCur(t);
    this.cur = null;
    this.setStage('ending', t);
    this.done = true;
  }

  private stepIntro(t: number): RoundEffect[] {
    if (t - this.stageAt < this.script.introMs) return [];
    this.hud.beat = null;
    return this.toReady(t, true);
  }

  private stepEnding(t: number): RoundEffect[] {
    if (t - this.stageAt < this.script.endingMs) return [];
    this.done = true;
    return [{ kind: 'done' }];
  }

  // -------------------------------------------------------------------------
  // Ready
  // -------------------------------------------------------------------------

  private toReady(t: number, speak: boolean): RoundEffect[] {
    this.setStage('ready', t);
    this.hud.n = this.idx + 1;
    this.hud.readyFrac = 0;
    this.hud.restFrac = 0;
    this.hud.reachFrac = 0;
    this.hud.turnFrac = 0;
    this.stillSince = null;
    this.readySamples = [];
    this.readyCued = false;
    if (this.hud.msg !== 'basket' && this.hud.msg !== 'fell' && this.hud.msg !== 'outOfReach' && this.hud.msg !== 'noTurn') this.setMsg('stand', t, true);
    return speak ? [{ kind: 'say', text: this.script.readyLine, priority: 'high' }] : [];
  }

  private stepReady(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const waited = t - this.stageAt;
    const hands = this.hands;
    const quiet = this.sway.speed <= ROUND.READY_SWAY_HW_S;
    const square = this.turnNow.q >= ROUND.READY_Q;
    // On one leg the next lift starts from both feet down.
    const down = !this.liftsFoot || feetLevel(lm, this.cal.leg);
    const ok = !!hands && handsIn(hands) && quiet && square && down;
    if (ok) {
      this.stillSince ??= t;
      this.readySamples.push({
        lx: lm[27].x, ly: lm[27].y, rx: lm[28].x, ry: lm[28].y,
        ratio: squareness(lm, this.aspect, 1),
        lean: trunkLeanDeg(lm, this.aspect, this.cal.leftDir),
      });
      if (this.readySamples.length > 40) this.readySamples.shift();
    } else {
      this.stillSince = null;
      this.readySamples = [];
    }
    const held = this.stillSince === null ? 0 : t - this.stillSince;
    this.hud.readyFrac = Math.round(Math.min(1, held / ROUND.READY_STILL_MS) * 10) / 10;
    if (!ok && waited >= ROUND.READY_CUE_MS && !this.readyCued) {
      this.readyCued = true;
      this.setMsg('stand', t, true);
      out.push({ kind: 'say', text: this.script.readyLine, priority: 'normal' });
    }
    const minMs = this.records.length === 0 && this.idx === 0 ? ROUND.READY_MIN_FIRST_MS : ROUND.READY_MIN_MS;
    if ((held >= ROUND.READY_STILL_MS && waited >= minMs) || waited >= ROUND.READY_FORCE_MS) {
      const s = this.readySamples;
      if (s.length >= 3) {
        const m = (k: 'lx' | 'ly' | 'rx' | 'ry' | 'ratio' | 'lean') => median(s.map(x => x[k])) as number;
        this.feet.anchor(m('lx'), m('ly'), m('rx'), m('ry'));
        this.turn.rebase(m('ratio'));
        this.lean0 = m('lean');
      } else {
        // Called anyway: the feet are taken where they are now.
        this.feet.anchor(lm[27].x, lm[27].y, lm[28].x, lm[28].y);
      }
      return [...out, ...(this.liftsFoot ? this.toLift(t) : this.toReach(t))];
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Reach
  // -------------------------------------------------------------------------

  private fill(line: string, side: Side): string {
    return line.replace(/\{side\}/g, side).replace(/\{other\}/g, otherSide(side));
  }

  private newPluck(t: number): OpenPluck {
    const side = this.script.plan[this.idx];
    return {
      n: this.idx + 1,
      side,
      calledAt: t,
      phase: 'reach',
      outcome: 'pending',
      pluckedAt: 0,
      turned: false,
      turnedAt: 0,
      slipped: false,
      inBasket: false,
      hand: null,
      peakLean: 0,
      leanSeen: false,
      swayReach: NaN,
      swayTurn: NaN,
      hinted: false,
      liftFoot: otherSide(side),
      lifted: false,
      liftedAt: 0,
      liftGaveUp: false,
      wrongFootSaid: false,
      oneLegMs: 0,
      oneLegSteadyMs: 0,
      feetPending: false,
      touchedDown: false,
      turnForgiven: false,
      turnOnOneLeg: false,
    };
  }

  // -------------------------------------------------------------------------
  // Lift (the levels on one leg)
  // -------------------------------------------------------------------------

  /** The leaves glow; the foot farther from them is to lift first. */
  private toLift(t: number): RoundEffect[] {
    this.cur = this.newPluck(t);
    const c = this.cur;
    this.setStage('lift', t);
    this.oneLeg.reset();
    this.feet.rearm();
    this.hud.n = c.n;
    this.hud.side = c.side;
    this.hud.liftFoot = c.liftFoot;
    this.hud.liftFrac = 0;
    this.hud.footUp = false;
    this.hud.leafState = 'glow';
    this.hud.callKey++;
    this.hud.readyFrac = 0;
    this.hud.reachFrac = 0;
    this.setMsg('lift', t, true);
    const line = this.firstLift ? this.script.liftFirstLine : this.script.liftLine;
    this.firstLift = false;
    return [{ kind: 'sfx', name: 'call' }, { kind: 'say', text: this.fill(line ?? this.script.callLine, c.side), priority: 'high' }];
  }

  /** Back to lifting, the pluck kept (after a pause or a long hold). */
  private toLiftAgain(t: number): void {
    const c = this.cur;
    if (!c) return;
    this.setStage('lift', t);
    c.hinted = false;
    this.oneLeg.reset();
    this.reach.resetFrames();
    this.hud.liftFrac = 0;
    this.hud.footUp = false;
    this.hud.reachFrac = 0;
    this.hud.callKey++;
    this.setMsg('lift', t, true);
  }

  private stepLift(t: number, lm: readonly Lm[]): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    if (this.oneLeg.up) {
      // On one leg: where the standing foot stands now is where it must stay.
      const stand = c.side;
      const a = lm[stand === 'left' ? 27 : 28];
      this.feet.anchorStanding(stand, a.x, a.y);
      this.feet.rearm();
      if (!c.lifted) {
        c.lifted = true;
        c.liftedAt = t;
      }
      return [{ kind: 'sfx', name: 'lift' }, ...this.toReach(t)];
    }
    // The foot meant to stand was lifted instead (left and right swap easily in a mirror): say so, once a pluck.
    if (!c.wrongFootSaid && this.oneLeg.stepWrongFoot(lm, c.liftFoot, t)) {
      c.wrongFootSaid = true;
      return [{ kind: 'sfx', name: 'hint' }, { kind: 'say', text: this.fill(this.script.wrongFootLine ?? this.script.liftLine ?? '', c.side), priority: 'high' }];
    }
    const waited = t - this.stageAt;
    if (waited >= ROUND.LIFT_GIVEUP_MS) {
      // The foot never came up: these leaves are plucked on both feet, filed as such, never as a slip.
      c.liftGaveUp = true;
      this.feet.anchor(lm[27].x, lm[27].y, lm[28].x, lm[28].y);
      const out: RoundEffect[] = [{ kind: 'say', text: this.fill(this.script.liftGiveUpLine ?? this.script.callLine, c.side), priority: 'high' }];
      out.push(...this.toReach(t, true));
      this.setMsg('twoFeet', t);
      return out;
    }
    if (waited >= ROUND.LIFT_CUE_MS && !c.hinted) {
      c.hinted = true;
      this.setMsg('liftHint', t, true);
      return [{ kind: 'sfx', name: 'hint' }, { kind: 'say', text: this.fill(this.script.liftHintLine ?? '', c.side), priority: 'normal' }];
    }
    return [];
  }

  /**
   * Every frame of a level on one leg: the lifted foot's reading for the HUD
   * and the drawing, the lift itself, an early touch down during the reach,
   * the time on one leg, and both feet settling after the pluck.
   */
  private stepOneLeg(t: number, lm: readonly Lm[]): RoundEffect[] {
    const dt = this.prevT === null ? 0 : Math.min(ROUND.ONE_LEG_MAX_DT_MS, Math.max(0, t - this.prevT));
    this.prevT = t;
    const c = this.cur;
    if (!this.liftsFoot || !c) {
      this.hud.liftFrac = 0;
      this.hud.footUp = false;
      return [];
    }
    const out: RoundEffect[] = [];
    const turning = this.stage === 'turn' && this.throughTurn(c);
    if (this.stage === 'lift' || (this.stage === 'reach' && !c.liftGaveUp) || turning) {
      const wasUp = this.oneLeg.up;
      const e = this.oneLeg.step(lm, c.liftFoot, t);
      if (this.stage === 'reach' || turning) {
        if (wasUp && this.oneLeg.up) {
          c.oneLegMs += dt;
          if (this.sway.level() === 'calm') c.oneLegSteadyMs += dt;
        }
        if (e === 'down') out.push(...this.touchDown(t));
      }
    } else if (c.feetPending && (this.stage === 'turn' || this.stage === 'back')) {
      if (this.oneLeg.stepSettle(lm, t)) {
        // Both feet stand level again: from here they must stay still, as on the lower slope.
        c.feetPending = false;
        this.feet.anchor(lm[27].x, lm[27].y, lm[28].x, lm[28].y);
        this.sway.newPhase();
      }
    }
    const lifting = this.stage === 'lift' || this.stage === 'reach' || (this.stage === 'turn' && this.throughTurn(c));
    this.hud.liftFrac = lifting ? Math.round(this.oneLeg.frac * 10) / 10 : 0;
    this.hud.footUp = lifting && this.oneLeg.up;
    return out;
  }

  /** The lifted foot came down before the pluck: a slip, once a pluck. */
  private touchDown(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    c.touchedDown = true;
    const out = this.slip(t, { type: 'touchDown', foot: c.liftFoot });
    if (out.length > 0) this.setMsg('touchDown', t);
    return out;
  }

  /**
   * The reach. On both feet the leaves are called here; on one leg they were
   * called at the lift, and this is the go to pluck (`quiet`: the give-up line
   * has just been said instead).
   */
  private toReach(t: number, quiet = false): RoundEffect[] {
    const fresh = !this.cur || this.cur.n !== this.idx + 1;
    if (fresh) this.cur = this.newPluck(t);
    const c = this.cur as OpenPluck;
    const side = c.side;
    this.setStage('reach', t);
    c.hinted = false;
    this.reach.reset();
    this.turn.reset();
    if (fresh) this.feet.rearm();
    // On one leg the hips have moved over the standing foot already: the sway is read from here.
    this.sway.setBase(this.feet.anchorMidX());
    this.hud.n = c.n;
    this.hud.side = side;
    this.hud.leafState = 'glow';
    if (fresh) this.hud.callKey++;
    this.hud.readyFrac = 0;
    this.hud.reachFrac = 0;
    this.setMsg('reach', t, true);
    if (quiet) return [];
    const line = this.firstCall ? this.script.callFirstLine : this.script.callLine;
    this.firstCall = false;
    const out: RoundEffect[] = fresh ? [{ kind: 'sfx', name: 'call' }] : [];
    out.push({ kind: 'say', text: this.fill(line, side), priority: 'high' });
    return out;
  }

  private stepReach(t: number, lm: readonly Lm[]): RoundEffect[] {
    const c = this.cur;
    if (!c || !this.hands) return [];
    const out: RoundEffect[] = [];
    const plucked = this.reach.step(this.hands, c.side, t);
    const r = this.reach.last?.r ?? 0;
    this.hud.reachFrac = Math.round(Math.max(0, Math.min(1.3, r / PLUCK.REACH_NEED)) * 20) / 20;
    const lean = (trunkLeanDeg(lm, this.aspect, this.cal.leftDir) - this.lean0) * sideSign(c.side);
    if (!c.leanSeen || lean > c.peakLean) {
      c.peakLean = lean;
      c.leanSeen = true;
    }
    if (plucked) return [...out, ...this.toTurn(t)];
    const waited = t - this.stageAt;
    if (waited >= ROUND.REACH_GIVEUP_MS) return [...out, ...this.outOfReach(t)];
    if (waited >= ROUND.FURTHER_CUE_MS && !c.hinted) {
      c.hinted = true;
      this.setMsg('further', t, true);
      out.push({ kind: 'sfx', name: 'hint' }, { kind: 'say', text: this.fill(this.script.furtherLine, c.side), priority: 'normal' });
    }
    return out;
  }

  private outOfReach(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    c.outcome = 'missed';
    if (this.liftsFoot) c.feetPending = true;
    this.hud.leafState = 'faded';
    this.hud.fadeKey++;
    this.setMsg('outOfReach', t);
    this.fileCur(t);
    return [{ kind: 'sfx', name: 'fade' }, { kind: 'say', text: this.fill(this.script.outOfReachLine, c.side), priority: 'high' }, ...this.next(t)];
  }

  // -------------------------------------------------------------------------
  // Turn
  // -------------------------------------------------------------------------

  private toTurn(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    c.outcome = 'plucked';
    c.pluckedAt = t;
    c.phase = 'turn';
    c.hand = this.reach.last?.hand ?? c.side;
    c.swayReach = this.sway.phaseRange();
    this.sway.newPhase();
    // On one leg the foot now comes down: the feet are watched again once both stand level. On the Ridge it
    // stays up, and the standing foot is still watched, until the leaves are in the basket.
    if (this.liftsFoot && !this.throughTurn(c)) c.feetPending = true;
    this.setStage('turn', t);
    this.hud.leafState = 'plucked';
    this.hud.pluckKey++;
    this.hud.reachFrac = 0;
    this.hud.turnFrac = 0;
    this.setMsg('turn', t, true);
    const line = this.firstPluck ? this.script.pluckFirstLine : this.script.pluckLine;
    this.firstPluck = false;
    return [{ kind: 'sfx', name: 'pluck' }, { kind: 'say', text: this.fill(line, c.side), priority: 'high' }];
  }

  private stepTurn(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    this.hud.turnFrac = Math.round(TurnReader.frac(this.turnNow) * 20) / 20;
    if (this.turn.stepTurn(this.turnNow, t)) return this.drop(t);
    const waited = t - this.stageAt;
    if (waited >= ROUND.TURN_GIVEUP_MS) {
      // The turn was not seen: the sprig slips from the hand, and the garden moves on.
      this.hud.leafState = 'fell';
      this.hud.fallKey++;
      this.setMsg('noTurn', t);
      this.toBack(t);
      return [{ kind: 'sfx', name: 'fell' }, { kind: 'say', text: this.fill(this.script.noTurnLine, c.side), priority: 'high' }];
    }
    if (waited >= ROUND.TURN_CUE_MS && !c.hinted) {
      c.hinted = true;
      return [{ kind: 'sfx', name: 'hint' }, { kind: 'say', text: this.fill(this.script.turnHintLine, c.side), priority: 'normal' }];
    }
    return [];
  }

  private drop(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    c.turned = true;
    c.turnedAt = t;
    const out: RoundEffect[] = [];
    if (!c.slipped) {
      c.inBasket = true;
      this.hud.basket++;
      this.hud.leafState = 'dropped';
      this.hud.dropKey++;
      this.setMsg('basket', t);
      out.push({ kind: 'sfx', name: 'drop' });
      // Now and then, a warm word as the leaves land (never every time).
      if (this.hud.basket % 3 === 0) {
        const line = this.script.basketLines[this.basketLine % this.script.basketLines.length];
        this.basketLine++;
        if (line) out.push({ kind: 'say', text: line, priority: 'normal' });
      }
    } else {
      this.hud.leafState = 'fell';
      this.hud.fallKey++;
      this.setMsg('fell', t);
      out.push({ kind: 'sfx', name: 'fell' }, { kind: 'say', text: this.fill(this.script.fellLine, c.side), priority: 'normal' });
    }
    this.toBack(t);
    return out;
  }

  // -------------------------------------------------------------------------
  // Back to the front
  // -------------------------------------------------------------------------

  private toBack(t: number): void {
    const c = this.cur;
    if (c) {
      if (this.throughTurn(c)) {
        // On the Ridge the turn was on one leg: its sway is the turn's own, and the foot may come down now.
        c.turnOnOneLeg = c.turned && !c.touchedDown;
        c.swayTurn = this.sway.phaseRange();
        this.sway.newPhase();
        c.feetPending = true;
      }
      this.hud.liftFrac = 0;
      this.hud.footUp = false;
      c.phase = 'back';
      c.hinted = false;
    }
    this.setStage('back', t);
    this.hud.turnFrac = 0;
    if (this.hud.msg !== 'basket' && this.hud.msg !== 'fell' && this.hud.msg !== 'noTurn') this.setMsg('front', t, true);
  }

  private stepBack(t: number): RoundEffect[] {
    const c = this.cur;
    if (!c) return [];
    const front = this.turn.stepFront(this.turnNow, t);
    const waited = t - this.stageAt;
    if (front || waited >= ROUND.BACK_GIVEUP_MS) {
      // On the Ridge the turn's sway was taken at the drop, on one leg.
      if (!Number.isFinite(c.swayTurn)) c.swayTurn = this.sway.phaseRange();
      this.fileCur(t);
      return this.next(t);
    }
    if (waited >= ROUND.BACK_CUE_MS && !c.hinted) {
      c.hinted = true;
      this.setMsg('front', t, true);
      return [{ kind: 'say', text: this.fill(this.script.frontLine, c.side), priority: 'normal' }];
    }
    return [];
  }

  /** After a pluck is filed: the next one, the rest, or the ending. */
  private next(t: number): RoundEffect[] {
    const filedN = this.idx + 1;
    this.idx++;
    this.cur = null;
    this.hud.side = null;
    this.hud.liftFoot = null;
    this.hud.liftFrac = 0;
    this.hud.footUp = false;
    if (this.idx >= this.total) return this.toEnding(t);
    if (this.script.restAfter.includes(filedN)) return this.toRest(t);
    return this.toReady(t, false);
  }

  // -------------------------------------------------------------------------
  // Slips
  // -------------------------------------------------------------------------

  private slip(t: number, e: FeetEvent): RoundEffect[] {
    const c = this.cur;
    if (!c || c.slipped) return [];
    c.slipped = true;
    c.slipType = e.type;
    this.hud.slips++;
    this.hud.slipKey++;
    this.slipLog.push({ t: round1(this.elapsedSec(t)), type: e.type, pluck: c.n, side: c.side, phase: c.phase, foot: e.foot });
    // The leaves keep the card while they are waiting to be plucked; the pebbles and the voice carry the slip.
    if (this.stage !== 'reach') this.setMsg('feet', t);
    if (e.type === 'touchDown') {
      return [{ kind: 'sfx', name: 'down' }, { kind: 'say', text: this.fill(this.script.touchDownLine ?? this.script.slipLine, c.side), priority: 'normal' }];
    }
    return [{ kind: 'sfx', name: 'slip' }, { kind: 'say', text: this.fill(this.script.slipLine, c.side), priority: 'normal' }];
  }

  // -------------------------------------------------------------------------
  // Filing
  // -------------------------------------------------------------------------

  private fileCur(t: number): void {
    const c = this.cur;
    if (!c) return;
    const plucked = c.outcome === 'plucked';
    // On one leg the steadiness is the sway on one leg, through the reach (the hips moving over the standing
    // foot and back again are the lift itself, not a wobble).
    if (this.liftsFoot && plucked && !Number.isFinite(c.swayReach)) c.swayReach = this.sway.phaseRange();
    // On the Ridge the turn is on one leg too: the steadiness is the worse of the reach and the turn.
    const onRidge = this.liftsThroughTurn && c.lifted && !c.liftGaveUp;
    const sway = !this.liftsFoot ? this.sway.range()
      : onRidge && Number.isFinite(c.swayTurn) && c.turnOnOneLeg ? Math.max(Number.isFinite(c.swayReach) ? c.swayReach : 0, c.swayTurn)
        : c.swayReach;
    const steadiness: Steadiness = plucked ? steadinessOf(sway) : 'none';
    const rec: PluckRecord = {
      n: c.n,
      side: c.side,
      outcome: plucked ? 'plucked' : 'missed',
      turned: c.turned,
      slipped: c.slipped,
      inBasket: c.inBasket,
      steadiness,
      points: 0,
    };
    if (c.slipType) rec.slipType = c.slipType;
    if (this.reach.peak > 0) rec.reachPct = Math.round(this.reach.peak * 100);
    if (Number.isFinite(sway)) rec.swayPct = Math.round(sway * 100);
    if (Number.isFinite(c.swayReach)) rec.swayReachPct = Math.round(c.swayReach * 100);
    if (Number.isFinite(c.swayTurn)) rec.swayTurnPct = Math.round(c.swayTurn * 100);
    if (c.leanSeen) rec.leanDeg = round1(Math.max(0, c.peakLean));
    if (plucked) rec.reachMs = Math.round(c.pluckedAt - c.calledAt);
    if (c.turned) rec.turnMs = Math.round(c.turnedAt - c.pluckedAt);
    if (this.liftsFoot) {
      rec.oneLeg = c.lifted && !c.liftGaveUp;
      if (c.lifted) {
        rec.liftMs = Math.round(c.liftedAt - c.calledAt);
        rec.oneLegMs = Math.round(c.oneLegMs);
        rec.oneLegSteadyMs = Math.round(c.oneLegSteadyMs);
        rec.liftPct = Math.round(this.oneLeg.peak * 100);
      }
      if (this.liftsThroughTurn) rec.turnOnOneLeg = c.turnOnOneLeg;
    }
    rec.points = this.pointsFor(rec);
    this.records.push(rec);
    this.hud.pips += this.pipOf(rec);
    void t;
  }

  private pipOf(r: PluckRecord): string {
    if (r.outcome !== 'plucked') return 'x';
    if (r.slipped) return 's';
    if (r.oneLeg === false) return 'l';
    if (!r.turned) return 'n';
    return r.steadiness === 'sway' ? 'y' : r.steadiness === 'wobble' ? 'w' : 'c';
  }

  private pointsFor(r: PluckRecord): number {
    if (r.outcome !== 'plucked') return 0;
    const scale = TEA_SCORE_CEILING / Math.max(1, this.total * PLUCK_MAX);
    // On one leg the feet's points also ask that the pluck was made on one leg.
    const feetOk = !r.slipped && r.oneLeg !== false;
    const pts = PLUCK_POINTS + (r.turned ? TURN_POINTS : 0) + STEADY_POINTS[r.steadiness] + (feetOk ? FEET_POINTS : 0);
    return Math.round(pts * scale * 10) / 10;
  }

  // -------------------------------------------------------------------------
  // Rest and ending
  // -------------------------------------------------------------------------

  private toRest(t: number): RoundEffect[] {
    this.setStage('rest', t);
    this.hud.n = this.idx + 1;
    this.hud.restFrac = 0;
    this.restCalled = false;
    this.setMsg('rest', t, true);
    return [{ kind: 'sfx', name: 'rest' }, { kind: 'say', text: this.script.restLine, priority: 'normal' }];
  }

  private stepRest(t: number): RoundEffect[] {
    const into = t - this.stageAt;
    this.hud.restFrac = Math.round(Math.min(1, into / this.script.restMs) * 20) / 20;
    const out: RoundEffect[] = [];
    if (!this.restCalled && into >= this.script.restMs - ROUND.REST_CALL_MS) {
      this.restCalled = true;
      this.setMsg('nextSoon', t, true);
      out.push({ kind: 'say', text: this.script.afterRestLine, priority: 'high' });
    }
    if (into >= this.script.restMs) out.push(...this.toReady(t, false));
    return out;
  }

  private toEnding(t: number): RoundEffect[] {
    this.setStage('ending', t);
    const all = this.isClean();
    this.hud.allClean = all;
    this.hud.beat = 'ending';
    this.hud.msg = null;
    this.hud.side = null;
    this.hud.restFrac = 0;
    return [
      { kind: 'sfx', name: 'finale' },
      { kind: 'say', text: all ? this.script.endingLineAll : this.script.endingLineSome, priority: 'high' },
    ];
  }

  /** Every pluck made (on one leg, where the level asks for it), turned and dropped in, and no slip. */
  isClean(): boolean {
    return this.records.length === this.total && this.slipLog.length === 0
      && this.records.every(r => r.outcome === 'plucked' && r.turned && r.inBasket && r.oneLeg !== false);
  }

  // -------------------------------------------------------------------------
  // Bookkeeping
  // -------------------------------------------------------------------------

  private setStage(stage: TeaStage, t: number): void {
    this.stage = stage;
    this.stageAt = t;
    this.hud.stage = stage;
  }

  private setMsg(cue: Exclude<TeaCue, null>, t: number, persistent = false): void {
    this.hud.msg = cue;
    this.hud.msgId++;
    this.msgUntil = persistent ? Number.POSITIVE_INFINITY : t + ROUND.MSG_MS;
  }

  /** A passing message ran out: show the stage's standing one again. */
  private expireMsg(t: number): void {
    if (this.hud.msg === null || t < this.msgUntil) return;
    this.hud.msg = null;
    if (this.stage === 'rest') this.setMsg(this.restCalled ? 'nextSoon' : 'rest', t, true);
    else if (this.stage === 'ready') this.setMsg('stand', t, true);
    else if (this.stage === 'lift') this.setMsg(this.cur?.hinted ? 'liftHint' : 'lift', t, true);
    else if (this.stage === 'reach') this.setMsg(this.cur?.hinted ? 'further' : 'reach', t, true);
    else if (this.stage === 'turn') this.setMsg('turn', t, true);
    else if (this.stage === 'back') this.setMsg('front', t, true);
  }

  /** The words of the message on screen now (for tests and the dev preview). */
  msgText(): string | null {
    return this.hud.msg ? teaCueText(this.hud.msg, this.hud).text : null;
  }

  get beat(): TeaBeat {
    return this.hud.beat;
  }

  // -------------------------------------------------------------------------
  // For the engine's drawing
  // -------------------------------------------------------------------------

  drawState(): TeaDrawState {
    const c = this.cur;
    const r = this.stage === 'reach' ? this.reach.last?.r ?? 0 : 0;
    return {
      stage: this.stage,
      side: c ? c.side : null,
      leafState: this.hud.leafState,
      hand: c && this.stage === 'turn' ? c.hand : null,
      reach: r,
      reachFrac: Math.max(0, Math.min(1, r / PLUCK.REACH_NEED)),
      steady: this.hud.steady,
      frame: this.frame,
      stance: this.script.stance,
      liftFoot: c && this.liftsFoot && !c.liftGaveUp
        && (this.stage === 'lift' || this.stage === 'reach' || (this.stage === 'turn' && this.throughTurn(c))) ? c.liftFoot : null,
      liftFrac: this.oneLeg.frac,
      footUp: this.hud.footUp,
    };
  }
}
