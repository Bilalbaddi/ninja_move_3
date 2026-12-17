/**
 * shikara-round.ts — the round every Shikara on Dal Lake level plays, as a
 * pure state machine. A level hands it a script (its support, its story
 * lines); the stretches, the strokes and their rules are the same in every
 * level.
 *
 * The source: "Each level has three stretches of water of 20 seconds each,
 * with a 20-second rest between them." The boat keeps moving and the player
 * reacts in time, as in The Final Run: on each stretch an arrow calls six
 * strokes, one every CUE_GAP, three to each side in a fixed order (the same
 * for everyone, every visit). Something floats up on that side, a flower
 * basket to collect, a lotus bed or a boat to slip past.
 *
 * One stretch, stage by stage:
 *
 *   ready    hands together at the chest, the paddle held, for READY_HOME_MS
 *            (and at least READY_MIN_MS, so the story line is heard). The
 *            trunk's rest position is measured here, fresh before every
 *            stretch, so a player who sits a little crooked is read against
 *            their own upright.
 *   stretch  STRETCH_MS on the play clock. Each called stroke stays open until
 *            the next is called. Both hands swept down past the hip on the
 *            called side, from up at the chest, is the stroke: the boat
 *            steers. The other side first is noted, and the stroke can still
 *            be made. A stroke not made before the next call is a missed
 *            stroke: the boat rocks (the source's "rock"). The trunk is
 *            watched from the call until the hands are back at the chest.
 *   rest     REST_MS, hands in the lap. A steady stretch (every stroke made,
 *            none tipped) brings a kingfisher to the bow.
 *
 * Level 2 (the Open Lake, support `seat`) adds one rule, from the source:
 * both feet are lifted a hand's width off the floor and kept there, so only
 * the seat holds the player up. The ready stage waits for the feet to come up
 * as well as the paddle; through a stretch, a foot put down on the floor is
 * a rock ("put a foot down in Level 2"), counted once per touchdown and
 * logged with the foot and the stroke under way. Each stroke earns its feet
 * points only if both feet stayed up from its call to the next.
 *
 * Level 3 (the Floating Market, support `none`) takes the chair away: the
 * player holds a sitting position in the air, hips back and knees bent, and
 * keeps paddling. The camera check is taken standing (the standing thigh is
 * what the sit is measured against); the ready stage waits for the player to
 * sink into the sit as well as for the paddle; through a stretch, standing up
 * and resting the hands on the thighs are rocks (the source: "stand up or rest
 * my hands on my thighs in Level 3"), each counted once until the player sinks
 * again or the hands come away. Standing up is always allowed: it is counted,
 * never stopped. Each stroke earns its sit points only if the sit was held,
 * hands off the thighs, from its call to the next. The rests are taken
 * standing.
 *
 * Every timer reads the play clock the engine passes in, which a pause or a
 * tracking hold freezes. Nothing rewards speed: a stroke made at any moment
 * inside its window scores the same.
 */
import { median, round1, sideSign, trunkLeanDeg, trunkTipDeg, type HandsFrame, type Lm, type Side } from './shikara-geometry';
import { ARM_V, StrokeMeter, StrokeReader, steadinessOf, tipLevelOf, type StrokeEvent } from './shikara-stroke';
import { initialShikaraHud, shikaraCueText, type ShikaraBeat, type ShikaraCue, type ShikaraHudState, type ShikaraStage } from './shikara-hud';
import { FEET, FeetReader, type FeetEvent, type FootId } from './shikara-feet';
import { HandsRestReader, SIT, SitReader, type SitEvent } from './shikara-sit';
import type { CueKind, CuePlan, RockEntry, ShikaraCalibration, Steadiness, StretchRecord, StrokeRecord } from './shikara-types';

export const ROUND = {
  /** Ready: the paddle at the chest this long ... */
  READY_HOME_MS: 600,
  /** ... and the stage at least this long, so its line is heard. */
  READY_MIN_MS: 3200,
  /** After this long the stretch starts anyway. */
  READY_FORCE_MS: 9000,
  /** Not at the chest this long: say so. */
  READY_CUE_MS: 1800,
  /** A stroke called and the hands not yet back up at the chest this long: say so. */
  BACK_CUE_MS: 1100,
  /** After the hands sweep down, the trunk is watched until they are home, or this long. */
  QUALITY_AFTER_DOWN_MS: 1800,
  /** This long before the rest ends, the next stretch is called. */
  REST_CALL_MS: 4500,
  /** How long a passing message stays up. */
  MSG_MS: 2000,
  /** Level 2: the paddle at the chest but the feet still down this long into the ready stage: say so once (Level 3: the sit). */
  LIFT_CUE_MS: 4200,
  /** The longest frame gap counted toward the time the feet were up (or the sit held), ms. */
  FEET_DT_MAX_MS: 250,
} as const;

/**
 * Points for one stroke: 4 for making it, and 2 for a steady trunk through it
 * (1 swayed, 0 tipped). At Level 2, 2 more when both feet stayed off the
 * floor through it; at Level 3, 2 more when the sit was held through it.
 * Eighteen strokes scale to the 120 ceiling. A missed stroke is 0. Nothing
 * rewards speed.
 */
const MADE_POINTS = 4;
const STEADY_POINTS: Record<Steadiness, number> = { steady: 2, sway: 1, tip: 0, none: 0 };
const FEET_POINTS = 2;
/** Level 3: the position held through a stroke is worth the same as Level 2's feet. */
const SIT_POINTS = FEET_POINTS;
export const SHIKARA_SCORE_CEILING = 120;

export interface ShikaraCaption {
  eyebrow?: string;
  line: string;
  sub?: string;
}

/**
 * What holds the player up, by level: the chair with both feet flat (Level
 * 1), the chair only with the feet lifted (Level 2), or nothing, in a held
 * sitting position (Level 3).
 */
export type ShikaraSupport = 'seatFeet' | 'seat' | 'none';

/**
 * The painted lake a level is played on: the quiet canals at first light, the
 * open lake in the wind, or the floating market in the last blue light before
 * sunrise.
 */
export type ShikaraLook = 'canals' | 'open' | 'market';

/** What a level tells the round. */
export interface ShikaraLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  support: ShikaraSupport;
  /** How the support is named in the report. */
  supportName: string;
  look: ShikaraLook;
  stretchMs: number;
  restMs: number;
  /** The first call, and the gap between calls, ms into the stretch. */
  firstCueMs: number;
  cueGapMs: number;
  /** Each stretch's strokes, in order. */
  plan: readonly (readonly CuePlan[])[];
  introMs: number;
  endingMs: number;
  introCaption: ShikaraCaption;
  introLine: string;
  /** Said before each stretch (the hands come to the chest). */
  readyLines: readonly string[];
  /** Said at the start of a rest; and when a kingfisher has landed. */
  restLine: string;
  kingfisherLine: string;
  /** The very first call, which explains the stroke once. `{side}` names the side, `{thing}` what floats there. */
  firstCueLine: string;
  /** The line under the 3-2-1 after the camera check (the shared one by default). */
  countdownLine?: string;
  /** After this long in the ready stage the stretch starts anyway (ROUND.READY_FORCE_MS by default). */
  readyForceMs?: number;
  /** Level 2: said once in a ready stage when the paddle is at the chest and the feet are still down. */
  liftLine?: string;
  /** Level 2: said when a foot touches down mid-stretch. */
  footDownLine?: string;
  /** Level 3: said once in a ready stage when the paddle is at the chest and the hips are still high. */
  sinkLine?: string;
  /** Level 3: said when the player stands up mid-stretch (gently: it is allowed). */
  standUpLine?: string;
  /** Level 3: said when the hands come to rest on the thighs mid-stretch. */
  thighsLine?: string;
  endingCaptionAll: ShikaraCaption;
  endingCaptionSome: ShikaraCaption;
  endingLineAll: string;
  endingLineSome: string;
}

/*
 * The strokes. Three to each side on every stretch, never more than two the
 * same way running; a flower basket, a lotus bed or a boat on that side.
 */
const L1_PLAN: readonly (readonly CuePlan[])[] = [
  [
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'lotus' }, { side: 'left', kind: 'lotus' },
    { side: 'right', kind: 'basket' }, { side: 'right', kind: 'boat' }, { side: 'left', kind: 'basket' },
  ],
  [
    { side: 'right', kind: 'lotus' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'boat' },
    { side: 'left', kind: 'lotus' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'basket' },
  ],
  [
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'lotus' }, { side: 'right', kind: 'basket' },
    { side: 'left', kind: 'boat' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'lotus' },
  ],
];

export const LEVEL1_SCRIPT: ShikaraLevelScript = {
  level: 1,
  levelName: 'Quiet Canals',
  support: 'seatFeet',
  supportName: 'Chair, both feet flat on the floor',
  look: 'canals',
  stretchMs: 20000,
  restMs: 20000,
  firstCueMs: 800,
  cueGapMs: 3200,
  plan: L1_PLAN,
  introMs: 11500,
  endingMs: 7500,
  introCaption: {
    eyebrow: 'Quiet Canals',
    line: 'First light on the backwaters of Dal Lake.',
    sub: 'A shikara full of flowers for the floating market. Paddle where the arrow shows, and keep the boat steady.',
  },
  introLine: 'It is first light on Dal Lake. You are the boatman, taking a shikara full of flowers to the floating market. Hold the paddle at your chest. When the arrow shows a side, sweep both hands down past your hip on that side, then back to your chest. Sit tall, and the boat stays steady.',
  readyLines: [
    'Into the quiet canal. Hands together at your chest, like holding the paddle.',
    'On past the houseboats. Hands together at your chest.',
    'The last stretch, as the lake opens out. Hands together at your chest.',
  ],
  restLine: 'Rest now. Hands in your lap, and breathe. The boat drifts.',
  kingfisherLine: 'A kingfisher has landed on the bow. That was a steady stretch. Rest now, hands in your lap.',
  firstCueLine: '{thing} on your {side}. Paddle {side}: sweep both hands down past your {side} hip.',
  endingCaptionAll: { eyebrow: 'Quiet Canals', line: 'Through the canals, and the boat never rocked.', sub: 'The sun is over the Zabarwan hills. Tomorrow, the open lake.' },
  endingCaptionSome: { eyebrow: 'Quiet Canals', line: 'Through the quiet canals at first light.', sub: 'Every steady stroke keeps the boat steady.' },
  endingLineAll: 'Through the quiet canals, and the boat never rocked once. The sun is over the hills, and the flowers are safe. Your results are ready.',
  endingLineSome: 'Through the quiet canals at first light, with the flowers safe in the boat. Well paddled. Your results are ready.',
};

/* Level 2: the same rules for the strokes, in a new order for the open water. */
const L2_PLAN: readonly (readonly CuePlan[])[] = [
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
];

export const LEVEL2_SCRIPT: ShikaraLevelScript = {
  level: 2,
  levelName: 'Open Lake',
  support: 'seat',
  supportName: 'Chair only, feet lifted',
  look: 'open',
  stretchMs: 20000,
  restMs: 20000,
  firstCueMs: 800,
  cueGapMs: 3200,
  plan: L2_PLAN,
  introMs: 12500,
  endingMs: 7500,
  readyForceMs: 15000,
  countdownLine: 'Lift both feet, then paddle where the arrow shows',
  introCaption: {
    eyebrow: 'Open Lake',
    line: 'The wind is up on the open lake.',
    sub: 'Water splashes into the boat. Lift both feet a hand’s width off the floor to keep them dry, and paddle where the arrow shows.',
  },
  introLine: 'Out on the open lake, the wind is picking up, and water splashes into the boat. Lift both feet a hand’s width off the floor, to keep them dry, and keep them up for the whole stretch. Only the seat holds you now. Hold the paddle at your chest, and when the arrow shows a side, sweep both hands down past your hip on that side, then back to your chest. Sit tall.',
  readyLines: [
    'Out past Char Chinari, into the open water. Hands together at your chest, and lift both feet.',
    'The wind is rising. Hands at your chest, feet up off the floor.',
    'The last stretch across the open lake. Hands at your chest, and lift both feet.',
  ],
  restLine: 'Rest now. Feet down, hands in your lap, and breathe. The boat drifts on the wind.',
  kingfisherLine: 'A kingfisher has landed on the bow. That was a steady stretch, and your feet stayed dry. Rest now, feet down.',
  firstCueLine: '{thing} on your {side}. Keep your feet up, and paddle {side}: sweep both hands down past your {side} hip.',
  liftLine: 'Lift both feet a hand’s width off the floor.',
  footDownLine: 'Feet up. Keep them dry.',
  endingCaptionAll: { eyebrow: 'Open Lake', line: 'Across the open lake, feet dry all the way.', sub: 'The wind drops behind Char Chinari. Next, the floating market.' },
  endingCaptionSome: { eyebrow: 'Open Lake', line: 'Across the open lake, through the wind.', sub: 'Feet up and a tall back keep the boat steady.' },
  endingLineAll: 'Across the open lake, and your feet stayed dry the whole way. The wind drops, and a rainbow stands over the spray. Your results are ready.',
  endingLineSome: 'Across the open lake, through the wind and the spray. Well paddled. Your results are ready.',
};

/*
 * Level 3: the same rules for the strokes, in a new order for the crowded
 * market, with more of the vegetable sellers' boats to slip past.
 */
const L3_PLAN: readonly (readonly CuePlan[])[] = [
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
];

export const LEVEL3_SCRIPT: ShikaraLevelScript = {
  level: 3,
  levelName: 'Floating Market',
  support: 'none',
  supportName: 'No chair, held sitting position',
  look: 'market',
  stretchMs: 20000,
  restMs: 20000,
  firstCueMs: 800,
  cueGapMs: 3200,
  plan: L3_PLAN,
  introMs: 14000,
  endingMs: 9000,
  readyForceMs: 15000,
  countdownLine: 'Sink into the sit, then paddle where the arrow shows',
  introCaption: {
    eyebrow: 'Floating Market',
    line: 'The floating market, before sunrise.',
    sub: 'The water is crowded with boats, so you rise off your seat to see over them. Hips back, knees bent, and keep paddling.',
  },
  introLine: 'The floating market, in the last blue light before sunrise. The water is crowded with boats, so you rise off your seat to see over them. There is no chair now. When each stretch begins, sink into a sitting position in the air: hips back, knees bent, as if sitting on a low stool, and hold it. Paddle at your chest, and when the arrow shows a side, sweep both hands down past your hip on that side, then back to your chest. Stand up whenever you need to. It is counted, never punished.',
  readyLines: [
    'Into the market, between the vegetable boats. Hands at your chest, and sink into the sit.',
    'The boats crowd in closer. Hands at your chest, hips back and low.',
    'The last stretch, to the flower sellers. Hands at your chest, and sink into the sit.',
  ],
  restLine: 'Rest now. Stand up tall, shake out your legs, and breathe. The boat drifts.',
  kingfisherLine: 'A kingfisher has landed on the bow. A steady stretch, and you held the sit all the way. Rest now, and stand up tall.',
  firstCueLine: '{thing} on your {side}. Stay low, and paddle {side}: sweep both hands down past your {side} hip.',
  sinkLine: 'Sink into the sit: hips back and down, knees bent.',
  standUpLine: 'You stood up. That is fine. Sink back down when you are ready.',
  thighsLine: 'Hands off your thighs. Back to your chest.',
  endingCaptionAll: { eyebrow: 'Floating Market', line: 'Sunrise over the floating market.', sub: 'Every flower reached the market, and the boat never rocked. Steady across the whole of Dal Lake.' },
  endingCaptionSome: { eyebrow: 'Floating Market', line: 'Sunrise over the floating market.', sub: 'The flowers reach the market as the sun comes up over the hills.' },
  endingLineAll: 'The sun comes up over the floating market, and the boat never rocked once. Every flower reaches the market. Your results are ready.',
  endingLineSome: 'The sun comes up over the floating market, and the flowers are there in time. Well paddled. Your results are ready.',
};

export type ShikaraSfx = 'cue' | 'stroke' | 'basket' | 'lotus' | 'boat' | 'wrong' | 'rock' | 'go' | 'rest' | 'kingfisher' | 'finale' | 'splash' | 'stand' | 'thighs';

export type RoundEffect =
  | { kind: 'say'; text: string; priority: 'high' | 'normal' }
  | { kind: 'sfx'; name: ShikaraSfx }
  | { kind: 'done' };

/** What the engine draws this frame. */
export interface ShikaraDrawState {
  stage: ShikaraStage;
  /** The side a stroke is called on and not yet made; null otherwise. */
  side: Side | null;
  /** 0..1 through the called stroke's window. */
  cueFrac: number;
  cueState: 'pending' | 'made' | 'missed' | null;
  kind: CueKind | null;
  /** The hands are up and may start a stroke. */
  armed: boolean;
  /** The paddle is at the chest. */
  home: boolean;
  /** 0..1 through holding the paddle at the chest (ready stage only). */
  readyFrac: number | null;
  /** The body frame the hands are read in. */
  frame: HandsFrame;
}

interface OpenCue {
  plan: CuePlan;
  n: number;
  idx: number;
  /** Stretch-relative window end, ms. */
  endRel: number;
  openRel: number;
  state: 'pending' | 'made' | 'missed';
  wrong: boolean;
  meter: StrokeMeter;
  madeAt: number;
  filed: boolean;
  /** Level 2: a foot was put down inside this stroke's window (Level 3: the player stood up, or rested the hands). */
  postureLost: boolean;
  /** The filed record (a foot put down after filing still marks it). */
  rec: StrokeRecord | null;
}

/** Level 3's sit readings, for the summary. Absent at Levels 1 and 2. */
export interface ShikaraSitStats {
  /** Stand-ups, and while paddling to which side. */
  standUps: number;
  standUpPaddlingLeft: number;
  standUpPaddlingRight: number;
  /** Hands rested on the thighs. */
  handsOnThighs: number;
  /** Strokes made with the sit held throughout. */
  strokesSitHeld: number;
  /** Share of the stretches' readable time with the hips held low, %. */
  sitPct?: number;
  firstStretchSitPct?: number;
  lastStretchSitPct?: number;
  /** How low the hips were held, median over the stretches, % of the way from standing to knee height. */
  sitDepthPct?: number;
}

/** Level 2's feet readings, for the summary. Absent at Level 1. */
export interface ShikaraFeetStats {
  /** Feet put down, by foot. */
  footDowns: number;
  footDownLeftFoot: number;
  footDownRightFoot: number;
  footDownBothFeet: number;
  /** Feet put down while paddling to the left, and to the right. */
  footDownPaddlingLeft: number;
  footDownPaddlingRight: number;
  /** Strokes made with both feet off the floor throughout. */
  strokesFeetUp: number;
  /** Share of the stretches' readable time with both feet off the floor, %. */
  feetUpPct?: number;
  firstStretchFeetUpPct?: number;
  lastStretchFeetUpPct?: number;
  /** How high the lower foot was held, median over the stretches, % of trunk height. */
  feetLiftPct?: number;
}

export class ShikaraRound {
  readonly hud: ShikaraHudState;
  stage: ShikaraStage = 'intro';
  records: StrokeRecord[] = [];
  rockLog: RockEntry[] = [];
  stretchLog: StretchRecord[] = [];
  done = false;
  readonly frame: HandsFrame;
  readonly reader: StrokeReader;

  private readonly perStretch: number;
  private startAt = 0;
  private stageAt = 0;
  private stretchAt = 0;
  private stretchIdx = 0;
  private nextCue = 0;
  private cur: OpenCue | null = null;
  private homeSince: number | null = null;
  private readySamples: { tip: number; lean: number }[] = [];
  private msgUntil = 0;
  private restCalled = false;
  private firstCueSaid = false;
  private aspect = 1;
  /** Level 2: the feet, and what they did. */
  readonly feetRule: boolean;
  readonly feet: FeetReader | null;
  /** Level 3: the held sit, and the hands resting on the thighs. */
  readonly sitRule: boolean;
  readonly sit: SitReader | null;
  readonly handsRest: HandsRestReader | null;
  private liftSaid = false;
  /** A foot put down (or a stand-up) before the stretch's first call: it marks that first stroke. */
  private postureLostBeforeCue = false;
  private lastStepT: number | null = null;
  /** Through the stretch: the readable time, the part of it the position was held, and the rocks of the position. */
  private stretchUpMs = 0;
  private stretchKnownMs = 0;
  private stretchFootDowns = 0;
  private stretchStandUps = 0;
  private stretchHandsRests = 0;
  private stretchUpLog: { up: number; known: number }[] = [];
  /** Level 2: the lower foot's lift; Level 3: the hips' drop. */
  private liftSamples: number[] = [];

  constructor(readonly script: ShikaraLevelScript, readonly cal: ShikaraCalibration) {
    this.perStretch = script.plan[0]?.length ?? 0;
    const baskets = script.plan.reduce((a, s) => a + s.filter(c => c.kind === 'basket').length, 0);
    this.feetRule = script.support === 'seat';
    this.sitRule = script.support === 'none';
    this.hud = initialShikaraHud(script.plan.length, this.perStretch, baskets, this.feetRule, this.sitRule);
    this.frame = { SW: cal.SW, TRv: cal.TRv, leftDir: cal.leftDir };
    this.reader = new StrokeReader(this.frame, cal.tip0, cal.lean0);
    this.feet = this.feetRule ? new FeetReader(cal.floorL, cal.floorR, cal.TRv) : null;
    // The standing camera check: the thigh the sit is read against.
    this.sit = this.sitRule ? new SitReader(cal.kneeY - cal.hipY, cal.TRv) : null;
    this.handsRest = this.sitRule ? new HandsRestReader() : null;
  }

  get total(): number {
    return this.script.plan.reduce((a, s) => a + s.length, 0);
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(t: number): RoundEffect[] {
    this.startAt = t;
    this.setStage('intro', t);
    this.hud.beat = 'lake';
    return [{ kind: 'say', text: this.script.introLine, priority: 'high' }];
  }

  elapsedSec(t: number): number {
    return Math.max(0, t - this.startAt) / 1000;
  }

  /** The camera lost the player, or the shell paused: frames in flight are forgotten; the stretch goes on where it was. */
  interrupt(): void {
    this.reader.resetFrames();
    this.feet?.resetFrames();
    this.sit?.resetFrames();
    this.handsRest?.resetFrames();
    this.homeSince = null;
    this.readySamples = [];
    this.lastStepT = null;
  }

  /**
   * After the shell's pause: the stroke under way (if not yet made) is called
   * again with its whole window, and the rest of the stretch moves on with it.
   */
  recall(t: number): RoundEffect[] {
    this.interrupt();
    const c = this.cur;
    if (this.done || this.stage !== 'stretch' || !c || c.state !== 'pending') return [];
    const st = t - this.stretchAt;
    this.stretchAt += Math.max(0, st - c.openRel);
    this.hud.cueKey++;
    this.setMsg(c.wrong ? 'other' : 'paddle', t, true);
    return [{ kind: 'sfx', name: 'cue' }, { kind: 'say', text: `Paddle ${c.plan.side}.`, priority: 'high' }];
  }

  /** One sure frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[], aspect: number): RoundEffect[] {
    if (this.done) return [];
    this.aspect = aspect;
    const events = this.reader.step(lm, aspect);
    const feetEvents = this.feet ? this.feet.step(lm, t) : [];
    const sitEvents = this.sit ? this.sit.step(lm, t) : [];
    const dt = this.lastStepT === null ? 0 : Math.max(0, Math.min(ROUND.FEET_DT_MAX_MS, t - this.lastStepT));
    this.lastStepT = t;
    this.syncFeetHud();
    this.syncSitHud();
    const out: RoundEffect[] = [];
    this.expireMsg(t);
    switch (this.stage) {
      case 'intro':
        out.push(...this.stepIntro(t));
        break;
      case 'ready':
        out.push(...this.stepReady(t, lm));
        break;
      case 'stretch':
        // The position first: a foot put down (or a stand-up) in the frame that closes the stretch still counts in it.
        out.push(...this.stepFeet(t, feetEvents, dt));
        out.push(...this.stepSit(t, sitEvents, dt));
        out.push(...this.stepStretch(t, events));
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

  /** End now (the round cap): file what was done. A stroke still open is left out. */
  forceEnd(t: number): void {
    if (this.done) return;
    if (this.cur && !this.cur.filed && this.cur.state === 'made') this.fileCue(this.cur, t);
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
    this.hud.stretch = this.stretchIdx + 1;
    this.hud.readyFrac = 0;
    this.hud.restFrac = 0;
    this.homeSince = null;
    this.readySamples = [];
    this.liftSaid = false;
    this.setMsg('chest', t, true);
    const line = this.script.readyLines[this.stretchIdx] ?? this.script.readyLines[0];
    // Rocks are counted in the stretch only: the ready stage is for getting into position.
    return speak && line ? [{ kind: 'say', text: line, priority: 'high' }] : [];
  }

  private stepReady(t: number, lm: readonly Lm[]): RoundEffect[] {
    const waited = t - this.stageAt;
    const home = this.reader.isHome();
    const feetOk = !this.feet || this.feet.up;
    const sitOk = !this.sit || this.sit.low;
    const out: RoundEffect[] = [];
    if (this.feet || this.sit) {
      // The paddle is held but the feet are still down (or the hips still high): say which is missing.
      const posture = this.feet ? 'lift' : 'sink';
      const want = home && !(feetOk && sitOk) ? posture : 'chest';
      if (this.hud.msg !== want && (this.hud.msg === 'chest' || this.hud.msg === posture || this.hud.msg === null)) this.setMsg(want, t, true);
      const line = this.feet ? this.script.liftLine : this.script.sinkLine;
      if (want === posture && !this.liftSaid && waited >= ROUND.LIFT_CUE_MS && line) {
        this.liftSaid = true;
        out.push({ kind: 'say', text: line, priority: 'normal' });
      }
    }
    if (home && feetOk && sitOk) {
      this.homeSince ??= t;
      this.readySamples.push({
        tip: trunkTipDeg(lm, this.aspect, this.cal.leftDir),
        lean: trunkLeanDeg(lm, this.aspect, this.cal.leftDir),
      });
      if (this.readySamples.length > 40) this.readySamples.shift();
    } else {
      this.homeSince = null;
      this.readySamples = [];
    }
    const held = this.homeSince === null ? 0 : t - this.homeSince;
    this.hud.readyFrac = Math.round(Math.min(1, held / ROUND.READY_HOME_MS) * 10) / 10;
    const force = this.script.readyForceMs ?? ROUND.READY_FORCE_MS;
    if ((held >= ROUND.READY_HOME_MS && waited >= ROUND.READY_MIN_MS) || waited >= force) {
      if (this.readySamples.length >= 3) {
        this.reader.rebase(
          median(this.readySamples.map(s => s.tip)) as number,
          median(this.readySamples.map(s => s.lean)) as number,
        );
      }
      return [...out, ...this.toStretch(t)];
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Stretch
  // -------------------------------------------------------------------------

  private toStretch(t: number): RoundEffect[] {
    this.setStage('stretch', t);
    this.stretchAt = t;
    this.nextCue = 0;
    this.cur = null;
    this.hud.readyFrac = 0;
    this.hud.kingfisherOn = false;
    this.hud.cueSide = null;
    this.hud.cueKind = null;
    this.hud.cueState = null;
    this.hud.msg = null;
    this.msgUntil = 0;
    // Up at the chest: the first stroke may start.
    if ((this.reader.hands?.mv ?? 1) <= ARM_V) this.reader.armed = true;
    // The stretch starts owing nothing: a foot still down (the stretch began without the feet), or a
    // player still standing, counts once.
    this.feet?.rearm();
    this.sit?.rearm();
    this.handsRest?.rearm();
    this.postureLostBeforeCue = false;
    this.stretchUpMs = 0;
    this.stretchKnownMs = 0;
    this.stretchFootDowns = 0;
    this.stretchStandUps = 0;
    this.stretchHandsRests = 0;
    return [{ kind: 'sfx', name: 'go' }];
  }

  private cueLine(c: CuePlan): string {
    const thing = c.kind === 'basket' ? 'A flower basket' : c.kind === 'lotus' ? 'A lotus bed' : 'A boat';
    if (!this.firstCueSaid) {
      this.firstCueSaid = true;
      return this.script.firstCueLine.replace(/\{side\}/g, c.side).replace(/\{thing\}/g, thing);
    }
    return `Paddle ${c.side}.`;
  }

  private openCue(t: number, idx: number): RoundEffect[] {
    const plan = this.script.plan[this.stretchIdx][idx];
    const { firstCueMs, cueGapMs, stretchMs } = this.script;
    const openRel = firstCueMs + idx * cueGapMs;
    this.cur = {
      plan,
      n: this.stretchIdx * this.perStretch + idx + 1,
      idx,
      openRel,
      endRel: Math.min(openRel + cueGapMs, stretchMs),
      state: 'pending',
      wrong: false,
      meter: new StrokeMeter(plan.side),
      madeAt: 0,
      filed: false,
      postureLost: this.postureLostBeforeCue,
      rec: null,
    };
    this.postureLostBeforeCue = false;
    this.hud.cueN = this.cur.n;
    this.hud.cueSide = plan.side;
    this.hud.cueKind = plan.kind;
    this.hud.cueState = 'pending';
    this.hud.cueKey++;
    this.setMsg('paddle', t, true);
    return [{ kind: 'sfx', name: 'cue' }, { kind: 'say', text: this.cueLine(plan), priority: 'high' }];
  }

  private stepStretch(t: number, events: readonly StrokeEvent[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const st = t - this.stretchAt;
    const { firstCueMs, cueGapMs, stretchMs } = this.script;
    const plan = this.script.plan[this.stretchIdx];

    // Close the open stroke's window: not made, the boat rocks.
    if (this.cur && this.cur.state === 'pending' && st >= this.cur.endRel) out.push(...this.miss(this.cur, t));

    // Call the next stroke when its time comes.
    while (this.nextCue < plan.length && st >= firstCueMs + this.nextCue * cueGapMs && st < stretchMs) {
      if (this.cur && !this.cur.filed) out.push(...this.closeCue(this.cur, t));
      out.push(...this.openCue(t, this.nextCue));
      this.nextCue++;
    }

    const cur = this.cur;
    for (const e of events) {
      if (e.kind !== 'down' || !cur || cur.state !== 'pending' || !e.armed) continue;
      if (e.side === cur.plan.side) out.push(...this.made(cur, t));
      else out.push(...this.wrong(cur, t));
    }

    if (cur && !cur.filed) {
      if (cur.state === 'pending' || cur.state === 'made') cur.meter.add(this.reader.trunk, this.reader.hands);
      if (cur.state === 'made') {
        const since = t - cur.madeAt;
        if ((this.reader.isHome() && since >= 250) || since >= ROUND.QUALITY_AFTER_DOWN_MS) out.push(...this.fileCue(cur, t));
      }
      if (cur.state === 'pending' && !this.reader.armed && st - cur.openRel >= ROUND.BACK_CUE_MS
        && this.hud.msg !== 'back' && this.hud.msg !== 'other') {
        this.setMsg('back', t, true);
      }
    }

    // The trunk, as the boat shows it.
    const lvl = tipLevelOf(this.reader.trunk.tip);
    this.hud.tipLevel = lvl.level;
    this.hud.tipSide = lvl.side;

    if (st >= stretchMs) {
      if (this.cur && !this.cur.filed) out.push(...this.closeCue(this.cur, t));
      out.push(...this.endStretch(t));
    }
    return out;
  }

  private closeCue(c: OpenCue, t: number): RoundEffect[] {
    if (c.state === 'pending') return this.miss(c, t);
    if (!c.filed) return this.fileCue(c, t);
    return [];
  }

  private made(c: OpenCue, t: number): RoundEffect[] {
    c.state = 'made';
    c.madeAt = t;
    this.hud.cueState = 'made';
    this.hud.madeKey++;
    const out: RoundEffect[] = [{ kind: 'sfx', name: 'stroke' }];
    if (c.plan.kind === 'basket') {
      this.hud.baskets++;
      this.setMsg('basket', t);
      out.push({ kind: 'sfx', name: 'basket' });
    } else {
      this.setMsg('made', t);
      out.push({ kind: 'sfx', name: c.plan.kind });
    }
    return out;
  }

  private wrong(c: OpenCue, t: number): RoundEffect[] {
    if (c.wrong) return [];
    c.wrong = true;
    this.hud.wrongKey++;
    this.setMsg('other', t, true);
    return [{ kind: 'sfx', name: 'wrong' }, { kind: 'say', text: `Other side. Paddle ${c.plan.side}.`, priority: 'high' }];
  }

  private miss(c: OpenCue, t: number): RoundEffect[] {
    c.state = 'missed';
    this.hud.cueState = 'missed';
    this.hud.missKey++;
    this.hud.rocks++;
    this.rockLog.push({ t: round1(this.elapsedSec(t)), type: 'missed', cue: c.n, stretch: this.stretchIdx + 1, side: c.plan.side });
    this.setMsg('missed', t);
    return [{ kind: 'sfx', name: 'rock' }, ...this.fileCue(c, t)];
  }

  private fileCue(c: OpenCue, t: number): RoundEffect[] {
    if (c.filed) return [];
    c.filed = true;
    const m = c.meter;
    const madeIt = c.state === 'made';
    const steadiness: Steadiness = madeIt && m.samples > 0 ? steadinessOf(m.peakTip) : 'none';
    const rec: StrokeRecord = {
      cue: c.n,
      stretch: this.stretchIdx + 1,
      side: c.plan.side,
      kind: c.plan.kind,
      outcome: madeIt ? 'made' : 'missed',
      wrongSide: c.wrong,
      steadiness,
      points: 0,
    };
    if (this.feetRule) rec.feetUp = !c.postureLost;
    if (this.sitRule) rec.sitHeld = !c.postureLost;
    if (m.samples > 0) {
      rec.tipDeg = round1(m.peakTip);
      rec.tipToStroke = (m.peakTipSigned >= 0) === (sideSign(c.plan.side) > 0);
      rec.leanDeg = round1(m.peakLean);
      if (madeIt) rec.reachPct = Math.round(m.peakReach * 100);
    }
    rec.points = this.pointsFor(rec);
    c.rec = rec;
    this.records.push(rec);
    this.hud.pips += this.pipOf(rec);
    if (madeIt && steadiness === 'tip') this.setMsg('tall', t);
    return [];
  }

  private pipOf(r: StrokeRecord): string {
    if (r.outcome !== 'made') return 'x';
    if (r.feetUp === false) return 'f';
    if (r.sitHeld === false) return 'u';
    return r.steadiness === 'sway' ? 'y' : r.steadiness === 'tip' ? 't' : 's';
  }

  /** The level's position rule: the feet up (Level 2) or the sit held (Level 3). */
  private get positionPoints(): number {
    return this.feetRule ? FEET_POINTS : this.sitRule ? SIT_POINTS : 0;
  }

  /** Did the stroke keep the level's position? (Always at Level 1.) */
  private positionHeld(r: StrokeRecord): boolean {
    return r.feetUp !== false && r.sitHeld !== false;
  }

  private get strokeMax(): number {
    return MADE_POINTS + STEADY_POINTS.steady + this.positionPoints;
  }

  private pointsFor(r: StrokeRecord): number {
    if (r.outcome !== 'made') return 0;
    const scale = SHIKARA_SCORE_CEILING / Math.max(1, this.total * this.strokeMax);
    const position = this.positionHeld(r) ? this.positionPoints : 0;
    return Math.round((MADE_POINTS + STEADY_POINTS[r.steadiness] + position) * scale * 10) / 10;
  }

  // -------------------------------------------------------------------------
  // The feet (Level 2)
  // -------------------------------------------------------------------------

  /** The feet as the gauge shows them. */
  private syncFeetHud(): void {
    const f = this.feet;
    if (!f) return;
    const lift = (v: number | null) => (v === null ? -1 : Math.round(Math.max(0, Math.min(1.5, v / FEET.TARGET_TRV)) * 10) / 10);
    this.hud.liftL = lift(f.liftL);
    this.hud.liftR = lift(f.liftR);
    this.hud.feetState = f.liftL === null && f.liftR === null ? 'unseen' : f.touching ? 'down' : f.up ? 'up' : 'low';
  }

  private stepFeet(t: number, events: readonly FeetEvent[], dt: number): RoundEffect[] {
    const f = this.feet;
    if (!f) return [];
    const out: RoundEffect[] = [];
    if (f.liftL !== null && f.liftR !== null) {
      this.stretchKnownMs += dt;
      if (!f.touching) this.stretchUpMs += dt;
      const low = f.lowest();
      if (low !== null && dt > 0) this.liftSamples.push(low);
    }
    for (const e of events) if (e.kind === 'down') out.push(...this.footDown(t, e.foot));
    // A foot on the floor (and not yet lifted again) costs every stroke whose window it reaches.
    if (f.downNow) this.markPositionLost();
    return out;
  }

  /**
   * The stroke under way (or the next, before the first call) did not keep
   * the level's position: both feet up (Level 2), or the sit held with the
   * hands off the thighs (Level 3).
   */
  private markPositionLost(): void {
    const c = this.cur;
    if (!c) {
      this.postureLostBeforeCue = true;
      return;
    }
    c.postureLost = true;
    const rec = c.rec;
    if (rec && this.positionHeld(rec)) {
      // Filed already: it loses its position points, and its bud shows it.
      if (this.feetRule) rec.feetUp = false;
      if (this.sitRule) rec.sitHeld = false;
      rec.points = this.pointsFor(rec);
      const i = this.records.indexOf(rec);
      if (i >= 0 && rec.outcome === 'made') this.hud.pips = this.hud.pips.slice(0, i) + (this.feetRule ? 'f' : 'u') + this.hud.pips.slice(i + 1);
    }
  }

  private footDown(t: number, foot: FootId): RoundEffect[] {
    const c = this.cur;
    const plan = this.script.plan[this.stretchIdx];
    const nextIdx = Math.min(this.nextCue, plan.length - 1);
    this.hud.rocks++;
    this.hud.footDowns++;
    this.hud.footDownKey++;
    this.stretchFootDowns++;
    this.rockLog.push({
      t: round1(this.elapsedSec(t)),
      type: 'footDown',
      cue: c ? c.n : this.stretchIdx * this.perStretch + nextIdx + 1,
      stretch: this.stretchIdx + 1,
      side: c ? c.plan.side : plan[nextIdx].side,
      foot,
    });
    // The arrow keeps the card while a stroke is waiting; the gauge and the voice carry the feet.
    if (!c || c.state !== 'pending') this.setMsg('feet', t);
    const out: RoundEffect[] = [{ kind: 'sfx', name: 'splash' }];
    if (this.script.footDownLine) out.push({ kind: 'say', text: this.script.footDownLine, priority: 'normal' });
    return out;
  }

  // -------------------------------------------------------------------------
  // The held sit (Level 3)
  // -------------------------------------------------------------------------

  /** The sit as the gauge shows it. */
  private syncSitHud(): void {
    const s = this.sit;
    if (!s) return;
    this.hud.sitState = s.state;
    this.hud.sitDepth = s.drop === null ? -1 : Math.round(Math.max(0, Math.min(1.3, s.drop / SIT.TARGET_DROP)) * 20) / 20;
  }

  private stepSit(t: number, events: readonly SitEvent[], dt: number): RoundEffect[] {
    const s = this.sit;
    const hr = this.handsRest;
    if (!s || !hr) return [];
    const out: RoundEffect[] = [];
    if (s.drop !== null) {
      this.stretchKnownMs += dt;
      if (s.low) this.stretchUpMs += dt;
      if (dt > 0) this.liftSamples.push(s.drop);
    }
    for (const e of events) if (e.kind === 'up') out.push(...this.standUp(t));
    // Hands on the thighs count only while the player is in the sit (standing up is its own rock).
    const active = !s.upNow && !s.standing;
    for (const e of hr.step(this.reader.hands, t, active)) if (e.kind === 'rest') out.push(...this.handsDown(t));
    // Standing (not yet sunk again), or the hands still resting, costs every stroke whose window it reaches.
    if (s.upNow || hr.restNow) this.markPositionLost();
    return out;
  }

  /** The stroke under way when a position rock happened (or the next one, before the first call). */
  private rockCue(): { cue: number; side: Side } {
    const c = this.cur;
    const plan = this.script.plan[this.stretchIdx];
    const nextIdx = Math.min(this.nextCue, plan.length - 1);
    return c ? { cue: c.n, side: c.plan.side } : { cue: this.stretchIdx * this.perStretch + nextIdx + 1, side: plan[nextIdx].side };
  }

  private standUp(t: number): RoundEffect[] {
    const c = this.cur;
    this.hud.rocks++;
    this.hud.standUps++;
    this.hud.standUpKey++;
    this.stretchStandUps++;
    this.rockLog.push({ t: round1(this.elapsedSec(t)), type: 'stoodUp', stretch: this.stretchIdx + 1, ...this.rockCue() });
    // The arrow keeps the card while a stroke is waiting; the gauge and the voice carry the sit.
    if (!c || c.state !== 'pending') this.setMsg('stood', t);
    const out: RoundEffect[] = [{ kind: 'sfx', name: 'stand' }];
    if (this.script.standUpLine) out.push({ kind: 'say', text: this.script.standUpLine, priority: 'normal' });
    return out;
  }

  private handsDown(t: number): RoundEffect[] {
    const c = this.cur;
    this.hud.rocks++;
    this.hud.handsRests++;
    this.hud.handsKey++;
    this.stretchHandsRests++;
    this.rockLog.push({ t: round1(this.elapsedSec(t)), type: 'handsOnThighs', stretch: this.stretchIdx + 1, ...this.rockCue() });
    if (!c || c.state !== 'pending') this.setMsg('thighs', t);
    const out: RoundEffect[] = [{ kind: 'sfx', name: 'thighs' }];
    if (this.script.thighsLine) out.push({ kind: 'say', text: this.script.thighsLine, priority: 'normal' });
    return out;
  }

  /** Level 3's sit readings for the summary; undefined at Levels 1 and 2. */
  sitStats(): ShikaraSitStats | undefined {
    if (!this.sitRule) return undefined;
    const ups = this.rockLog.filter(r => r.type === 'stoodUp');
    const pct = (u: number, k: number) => (k > 0 ? Math.round((u / k) * 100) : undefined);
    const out: ShikaraSitStats = {
      standUps: ups.length,
      standUpPaddlingLeft: ups.filter(r => r.side === 'left').length,
      standUpPaddlingRight: ups.filter(r => r.side === 'right').length,
      handsOnThighs: this.rockLog.filter(r => r.type === 'handsOnThighs').length,
      strokesSitHeld: this.records.filter(r => r.outcome === 'made' && r.sitHeld === true).length,
    };
    const all = pct(this.stretchUpLog.reduce((a, x) => a + x.up, 0), this.stretchUpLog.reduce((a, x) => a + x.known, 0));
    if (all !== undefined) out.sitPct = all;
    if (this.stretchUpLog.length >= 2) {
      const first = this.stretchUpLog[0];
      const last = this.stretchUpLog[this.stretchUpLog.length - 1];
      const a = pct(first.up, first.known);
      const b = pct(last.up, last.known);
      if (a !== undefined) out.firstStretchSitPct = a;
      if (b !== undefined) out.lastStretchSitPct = b;
    }
    const drop = median(this.liftSamples);
    if (drop !== null) out.sitDepthPct = Math.round(Math.max(0, Math.min(1, drop)) * 100);
    return out;
  }

  /** Level 2's feet readings for the summary; undefined at Level 1. */
  feetStats(): ShikaraFeetStats | undefined {
    if (!this.feetRule) return undefined;
    const downs = this.rockLog.filter(r => r.type === 'footDown');
    const pct = (u: number, k: number) => (k > 0 ? Math.round((u / k) * 100) : undefined);
    const up = this.stretchUpLog.reduce((a, x) => a + x.up, 0);
    const known = this.stretchUpLog.reduce((a, x) => a + x.known, 0);
    const out: ShikaraFeetStats = {
      footDowns: downs.length,
      footDownLeftFoot: downs.filter(r => r.foot === 'left').length,
      footDownRightFoot: downs.filter(r => r.foot === 'right').length,
      footDownBothFeet: downs.filter(r => r.foot === 'both').length,
      footDownPaddlingLeft: downs.filter(r => r.side === 'left').length,
      footDownPaddlingRight: downs.filter(r => r.side === 'right').length,
      strokesFeetUp: this.records.filter(r => r.outcome === 'made' && r.feetUp === true).length,
    };
    const all = pct(up, known);
    if (all !== undefined) out.feetUpPct = all;
    if (this.stretchUpLog.length >= 2) {
      const first = this.stretchUpLog[0];
      const last = this.stretchUpLog[this.stretchUpLog.length - 1];
      const a = pct(first.up, first.known);
      const b = pct(last.up, last.known);
      if (a !== undefined) out.firstStretchFeetUpPct = a;
      if (b !== undefined) out.lastStretchFeetUpPct = b;
    }
    const lift = median(this.liftSamples);
    if (lift !== null) out.feetLiftPct = Math.round(Math.max(0, lift) * 100);
    return out;
  }

  private endStretch(t: number): RoundEffect[] {
    const mine = this.records.filter(r => r.stretch === this.stretchIdx + 1);
    const madeRecs = mine.filter(r => r.outcome === 'made');
    const tips = madeRecs.flatMap(r => (typeof r.tipDeg === 'number' ? [r.tipDeg] : []));
    const planned = this.script.plan[this.stretchIdx].length;
    const kingfisher = madeRecs.length === planned && madeRecs.every(r => r.steadiness !== 'tip')
      && (!this.feetRule || this.stretchFootDowns === 0)
      && (!this.sitRule || (this.stretchStandUps === 0 && this.stretchHandsRests === 0));
    const rec: StretchRecord = { stretch: this.stretchIdx + 1, planned, made: madeRecs.length, missed: mine.length - madeRecs.length, kingfisher };
    const tm = median(tips);
    if (tm !== null) rec.tipDeg = round1(tm);
    if (this.feetRule) {
      rec.footDowns = this.stretchFootDowns;
      this.stretchUpLog.push({ up: this.stretchUpMs, known: this.stretchKnownMs });
      if (this.stretchKnownMs > 0) rec.feetUpPct = Math.round((this.stretchUpMs / this.stretchKnownMs) * 100);
    }
    if (this.sitRule) {
      rec.standUps = this.stretchStandUps;
      rec.handsRests = this.stretchHandsRests;
      this.stretchUpLog.push({ up: this.stretchUpMs, known: this.stretchKnownMs });
      if (this.stretchKnownMs > 0) rec.sitPct = Math.round((this.stretchUpMs / this.stretchKnownMs) * 100);
    }
    this.stretchLog.push(rec);
    this.cur = null;
    this.hud.cueSide = null;
    this.hud.cueKind = null;
    this.hud.cueState = null;
    this.hud.tipLevel = 'calm';
    this.hud.tipSide = null;
    if (kingfisher) {
      this.hud.kingfishers++;
      this.hud.kingfisherOn = true;
    }
    if (this.stretchIdx + 1 >= this.script.plan.length) return this.toEnding(t);
    return this.toRest(t, kingfisher);
  }

  // -------------------------------------------------------------------------
  // Rest and ending
  // -------------------------------------------------------------------------

  private toRest(t: number, kingfisher: boolean): RoundEffect[] {
    this.setStage('rest', t);
    this.stretchIdx++;
    this.hud.stretch = this.stretchIdx + 1;
    this.hud.restFrac = 0;
    this.restCalled = false;
    this.setMsg('rest', t, true);
    if (kingfisher) this.setMsg('kingfisher', t);
    return [
      { kind: 'sfx', name: kingfisher ? 'kingfisher' : 'rest' },
      { kind: 'say', text: kingfisher ? this.script.kingfisherLine : this.script.restLine, priority: 'high' },
    ];
  }

  private stepRest(t: number): RoundEffect[] {
    const into = t - this.stageAt;
    this.hud.restFrac = Math.round(Math.min(1, into / this.script.restMs) * 20) / 20;
    const out: RoundEffect[] = [];
    if (!this.restCalled && into >= this.script.restMs - ROUND.REST_CALL_MS) {
      this.restCalled = true;
      this.setMsg('nextSoon', t, true);
      const line = this.script.readyLines[this.stretchIdx];
      if (line) out.push({ kind: 'say', text: line, priority: 'high' });
    }
    if (into >= this.script.restMs) out.push(...this.toReady(t, false));
    return out;
  }

  private toEnding(t: number): RoundEffect[] {
    this.setStage('ending', t);
    const all = this.records.length === this.total && this.rockLog.length === 0;
    this.hud.allSteady = all;
    this.hud.beat = 'ending';
    this.hud.msg = null;
    this.hud.restFrac = 0;
    return [
      { kind: 'sfx', name: 'finale' },
      { kind: 'say', text: all ? this.script.endingLineAll : this.script.endingLineSome, priority: 'high' },
    ];
  }

  // -------------------------------------------------------------------------
  // Bookkeeping
  // -------------------------------------------------------------------------

  private setStage(stage: ShikaraStage, t: number): void {
    this.stage = stage;
    this.stageAt = t;
    this.hud.stage = stage;
  }

  private setMsg(cue: Exclude<ShikaraCue, null>, t: number, persistent = false): void {
    this.hud.msg = cue;
    this.hud.msgId++;
    this.msgUntil = persistent ? Number.POSITIVE_INFINITY : t + ROUND.MSG_MS;
  }

  /** A passing message ran out: show the stage's standing one again, if it has one. */
  private expireMsg(t: number): void {
    if (this.hud.msg === null || t < this.msgUntil) return;
    this.hud.msg = null;
    if (this.stage === 'rest') this.setMsg(this.restCalled ? 'nextSoon' : 'rest', t, true);
    else if (this.stage === 'ready') {
      const home = this.reader.isHome();
      this.setMsg(this.feet && home && !this.feet.up ? 'lift' : this.sit && home && !this.sit.low ? 'sink' : 'chest', t, true);
    }
    else if (this.stage === 'stretch' && this.cur && this.cur.state === 'pending') this.setMsg(this.cur.wrong ? 'other' : 'paddle', t, true);
  }

  /** The words of the message on screen now (for tests and the dev preview). */
  msgText(): string | null {
    return this.hud.msg ? shikaraCueText(this.hud.msg, this.hud).text : null;
  }

  get beat(): ShikaraBeat {
    return this.hud.beat;
  }

  // -------------------------------------------------------------------------
  // For the engine's drawing
  // -------------------------------------------------------------------------

  drawState(t: number): ShikaraDrawState {
    const c = this.cur;
    const pending = this.stage === 'stretch' && c !== null && c.state === 'pending';
    const st = t - this.stretchAt;
    return {
      stage: this.stage,
      side: pending ? (c as OpenCue).plan.side : null,
      cueFrac: pending ? Math.max(0, Math.min(1, (st - (c as OpenCue).openRel) / Math.max(1, (c as OpenCue).endRel - (c as OpenCue).openRel))) : 0,
      cueState: this.stage === 'stretch' && c ? c.state : null,
      kind: c ? c.plan.kind : null,
      armed: this.reader.armed,
      home: this.reader.isHome(),
      readyFrac: this.stage === 'ready' ? this.hud.readyFrac : null,
      frame: this.frame,
    };
  }
}
