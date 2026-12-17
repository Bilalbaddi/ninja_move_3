/**
 * monsoon-round.ts — the round every Monsoon Lane level plays, as a pure
 * state machine. A level hands it a script (the bar's height, its story
 * lines); the lane, the puddle and the rules of a crossing are the same in
 * every level.
 *
 * The lane: a puddle in the middle (where the player stood for the camera
 * check) with a bar across it, and a dry step on either side of it. A
 * crossing goes from one dry step, over the puddle, to the other. Crossings
 * alternate sides, six to the left and six to the right.
 *
 * One crossing, stage by stage:
 *
 *   move     only when the player is not on the dry step the crossing starts
 *            from (the very first crossing, or after one that did not
 *            happen): "Step to the dry step on your right". No puddle.
 *   ready    stand still on the dry step for READY_STILL_MS. The resting
 *            height of each foot, the trunk and the hips are measured here,
 *            fresh for every crossing.
 *   wait     Level 3 only (High Tide): the puddle fills, a scooter goes by at
 *            the end of the lane and its wave rolls down. Lift the near foot
 *            and hold it up on one leg for the script's `holdMs` while the
 *            wave passes (HoldTracker). A foot put down before then is a
 *            splash (once a crossing), and the wait starts again. The
 *            crossing's own tracker already runs, so a step over before the
 *            wave has passed is that splash too, and the crossing goes on.
 *   cross    the puddle fills and the bar shows how high to lift. Lift the
 *            near foot over the bar, step across, and bring the other foot
 *            over too (CrossingTracker). A foot that does not rise over the
 *            bar clips it; a foot put down in the water is in the puddle.
 *   settle   both feet over: stand still for two seconds (SettleTracker). An
 *            extra step or a foot shifting is a stumble on landing.
 *   verdict  a short beat: dry, or a splash; a street light comes on.
 *
 * Every timer reads the play clock the engine passes in, which a pause or a
 * tracking hold freezes. Nothing rewards speed.
 */
import {
  IDX, LANE, hipMidX, hipMidY, hipTiltDeg, laneU, median, round1, trunkLeanDeg, type Lm, type Side,
} from './monsoon-geometry';
import { CrossingTracker, type CrossBaseline, type CrossEvent, type CrossSummary } from './monsoon-cross';
import { SettleTracker } from './monsoon-settle';
import { HoldTracker } from './monsoon-hold';
import { initialMonsoonHud, monsoonCueText, type MonsoonBeat, type MonsoonCue, type MonsoonHudState, type MonsoonStage } from './monsoon-hud';
import type { CrossDir, CrossingRecord, MonsoonCalibration, SettleKind, SplashEntry, SplashType } from './monsoon-types';

export const ROUND = {
  READY_STILL_MS: 600,
  /** After this long waiting, readiness asks only for the start side and a looser stillness. */
  READY_RELAX_MS: 6000,
  /** After this long on the start side, the puddle appears anyway. */
  READY_FORCE_MS: 12000,
  READY_CUE_MS: 1500,
  MOVE_REPEAT_MS: 9000,
  CROSS_REPEAT_MS: 9000,
  CROSS_GIVEUP_MS: 25000,
  /** The leading foot is over and the following foot is not, this long: a nudge. */
  TRAIL_NUDGE_MS: 3500,
  /** Both feet down, one not all the way past the puddle, this long: a nudge. */
  ALL_THE_WAY_MS: 2200,
  CUE_MS: 2600,
  /** A crossing the camera keeps losing is filed without a reading after this many tries. */
  MAX_RETRIES: 2,
  /**
   * Level 3: once the foot has been up at least once, the wave passes anyway
   * after this long in the wait, so a player who cannot hold three seconds
   * still steps over and goes home, ms.
   */
  WAIT_GIVEUP_MS: 20000,
} as const;

/** Ready: each ankle still within this over the window, LL (doubled once relaxed). */
const READY_FEET_STILL_LL = 0.05;
/** Ready: hips still within this over the window, LL (doubled once relaxed). */
const READY_HIP_STILL_LL = 0.06;

/** Ready: the hips may stray this far back toward the puddle before the player is sent back to the dry step, LL. */
const READY_SIDE_SLACK_LL = 0.08;

/** A splash takes this much off the jalebi box's dry meter (of 100). */
export const DRY_PER_SPLASH = 8;

/** Points for one crossing at Level 1 (10 a crossing, 120 for twelve); levels with other counts scale them. */
const FOOT_POINTS = 3;
const SETTLE_POINTS: Record<SettleKind, number> = { steady: 4, late: 2, notSteady: 1, stumble: 0, none: 0 };
/**
 * Level 3 splits the six points for the feet three ways, so a crossing is
 * still worth 10: 2 for waiting the wave out on one leg, 2 for each foot over
 * the bar (less 2 for a foot in the puddle), and the stillness as before.
 */
const HOLD_LEVEL_POINTS = { hold: 2, foot: 2 } as const;
export const MONSOON_SCORE_CEILING = 120;

export interface MonsoonCaption {
  eyebrow?: string;
  line: string;
  sub?: string;
}

/**
 * How the obstacle at the player's feet is drawn: `showers` a rain puddle
 * under a bamboo bar on bricks (Level 1); `flood` a pothole hidden in the
 * floodwater, marked by a striped municipal barrier on two traffic cones
 * (Level 2); `tide` an open manhole welling up with the high tide, marked
 * by a bamboo pole lashed across two blue drums, the sea's waves rolling down
 * the lane (Level 3). Only the picture changes; the crossing is the same.
 */
export type MonsoonLook = 'showers' | 'flood' | 'tide';

/** What a level tells the round. */
export interface MonsoonLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  /** Crossings to each side (the source: six to the left and six to the right). */
  perSide: number;
  /** The bar's height: the lift it asks of the ankle, LL above where it rests. */
  barLL: number;
  /** How the bar is named in the report: "ankle-high", "knee-high". */
  barName: string;
  /** How the obstacle is drawn (`showers` when left out). */
  look?: MonsoonLook;
  introMs: number;
  endingMs: number;
  verdictMs: number;
  introCaption: MonsoonCaption;
  introLine: string;
  /** The first crossing's call; `{lead}` and `{trail}` name the feet. */
  firstCrossLine: string;
  /** Any other crossing's call. */
  nextCrossLine: string;
  /** A story line for a given crossing's call (1-based), in place of `nextCrossLine`. */
  crossLines?: Readonly<Record<number, string>>;
  endingCaptionAll: MonsoonCaption;
  endingCaptionSome: MonsoonCaption;
  endingLineAll: string;
  endingLineSome: string;
  /**
   * Level 3: before each step, hold the near foot up on one leg this long
   * while the wave passes, ms. Left out at the other levels (no wait).
   */
  holdMs?: number;
  /** The first wait's call, and any other wait's; `{lead}` names the foot. */
  waitFirstLine?: string;
  waitNextLine?: string;
  /** A story line for a given crossing's wait (1-based), in place of `waitNextLine`. */
  waitLines?: Readonly<Record<number, string>>;
  /** Said when the wave has passed, in turn. */
  stepLines?: readonly string[];
}

export const LEVEL1_SCRIPT: MonsoonLevelScript = {
  level: 1,
  levelName: 'First Showers',
  perSide: 6,
  barLL: 0.1,
  barName: 'ankle-high',
  introMs: 8500,
  endingMs: 6500,
  verdictMs: 1100,
  introCaption: {
    eyebrow: 'First Showers',
    line: 'The first big rain of the Mumbai monsoon.',
    sub: 'A box of hot jalebis, and a lane filling with puddles. Home without a splash.',
  },
  introLine: 'It is the first big rain of the Mumbai monsoon. You are walking home with a box of hot jalebis for your family, and the lane is filling with puddles. Step over each one, and keep the jalebis dry.',
  firstCrossLine: 'See the bar over the puddle? Lift your {lead} foot over it, step across, and bring your {trail} foot over too. Then stand still.',
  nextCrossLine: 'The next puddle. Lift your {lead} foot over the bar.',
  crossLines: {
    4: 'The street lights are coming on. Lift your {lead} foot over the bar.',
    7: 'Halfway home. A paper boat is sailing down the lane. Your {lead} foot first.',
    10: 'You can smell the rain on the hot road. Lift your {lead} foot over.',
    12: 'The last puddle. Home is just there. Your {lead} foot over the bar.',
  },
  endingCaptionAll: { eyebrow: 'First Showers', line: 'Home, and not one drop on the box.', sub: 'The jalebis are still warm. Tomorrow the lane floods.' },
  endingCaptionSome: { eyebrow: 'First Showers', line: 'Home through the first rain.', sub: 'Every high, steady step keeps the box dry.' },
  endingLineAll: 'Home, and not a single drop on the box. The jalebis are still warm, and your family is at the door. Your results are ready.',
  endingLineSome: 'Home through the first rain, and the family is at the door. Well walked. Your results are ready.',
};

/*
 * Level 2, the Flooded Lane: "The water rises and the potholes hide." The one
 * thing that changes is the bar: knee-high instead of ankle-high.
 *
 * Where the bar sits. The camera faces the player, and a knee lifted high
 * swings the foot toward the phone, which shrinks how far it seems to rise on
 * the screen: with the phone at table height a foot lifted 0.36 LL reads as
 * about 0.26 LL. The bar is drawn exactly where the foot must show above it
 * (so what the player sees is the rule), at 0.34 LL over the resting ankle:
 * on the screen it stands just under the knee. Clearing it asks for 0.27 LL
 * on the screen (CLEAR_FRAC of the bar), a real high-knee step, nearly three
 * times Level 1's, and still within reach of a steady adult. A bar at the
 * knee itself would ask most players to lift the thigh above level.
 */
export const LEVEL2_SCRIPT: MonsoonLevelScript = {
  level: 2,
  levelName: 'Flooded Lane',
  perSide: 6,
  barLL: 0.34,
  barName: 'knee-high',
  look: 'flood',
  introMs: 9500,
  endingMs: 6800,
  verdictMs: 1100,
  introCaption: {
    eyebrow: 'Flooded Lane',
    line: 'The rain has not stopped. The lane is a river now.',
    sub: 'The potholes hide under the water, each one marked with a barrier. Lift high, and keep the jalebis dry.',
  },
  introLine: 'The rain has not stopped, and the lane is flooding. The water is rising, and the potholes are hiding under it. The workers have marked each one with a barrier, knee-high. Lift your knee up high over every barrier, and keep the jalebis dry.',
  firstCrossLine: 'A pothole hides under this water, and the barrier marks it. Lift your {lead} knee up high, bring your foot over the bar, and step across. Then bring your {trail} foot over too, and stand still.',
  nextCrossLine: 'The next pothole. Lift your {lead} knee high, over the bar.',
  crossLines: {
    3: 'The water is at the doorsteps now. Your {lead} knee high, over the bar.',
    5: 'A lost chappal floats past. Lift your {lead} knee high, over the barrier.',
    7: 'Halfway home. The street lights shine on the water. Your {lead} knee high.',
    9: 'Thunder far over the sea. Keep the box high and dry. Your {lead} foot over the bar.',
    11: 'Nearly home. Aai has put sandbags at the door. Lift your {lead} knee high.',
    12: 'The last pothole. Home is just there. Your {lead} foot over the bar.',
  },
  endingCaptionAll: { eyebrow: 'Flooded Lane', line: 'Through the flood, and not one drop on the box.', sub: 'Aai is at the door with the lantern. Tomorrow, the high tide.' },
  endingCaptionSome: { eyebrow: 'Flooded Lane', line: 'Home through the flooded lane.', sub: 'Every high, steady step keeps the box dry.' },
  endingLineAll: 'Home through the flood, and not a single drop on the box. Aai is at the door with the lantern, and the jalebis are still warm. Your results are ready.',
  endingLineSome: 'Home through the flooded lane, and your family is at the door. Well walked. Your results are ready.',
};

/*
 * Level 3, High Tide: "A scooter passes and sends a wave, so I wait with my
 * foot in the air." The bar is Level 2's, knee-high; the one thing that
 * changes is the three-second hold on one leg before each step over, while
 * the wave rolls past under the lifted foot.
 */
export const LEVEL3_SCRIPT: MonsoonLevelScript = {
  level: 3,
  levelName: 'High Tide',
  perSide: 6,
  barLL: LEVEL2_SCRIPT.barLL,
  barName: 'knee-high, with a 3-second hold',
  look: 'tide',
  holdMs: 3000,
  introMs: 10000,
  endingMs: 7200,
  verdictMs: 1100,
  introCaption: {
    eyebrow: 'High Tide',
    line: 'High tide, and the sea is pushing up the lane.',
    sub: 'Every scooter sends a wave rolling down it. Lift your foot, wait for the wave to pass, then step over.',
  },
  introLine: 'It is high tide, and the sea is pushing up into the lane. The water is welling out of the drains, and every scooter that passes sends a wave rolling down it. At each barrier, lift your knee and hold it up, on one leg, while the wave goes by. When it has passed, step over, and keep the jalebis dry.',
  waitFirstLine: 'Here comes a scooter. Lift your {lead} knee and hold it up, on one leg, until its wave has passed.',
  waitNextLine: 'Another scooter. Lift your {lead} knee, and wait for the wave.',
  waitLines: {
    3: 'The sea is roaring over the wall. A scooter is coming. Lift your {lead} knee, and wait.',
    5: 'The milkman on his scooter, cans rattling. Lift your {lead} knee, and hold it up.',
    7: 'Halfway home. Another scooter. Your {lead} knee up, and wait for the wave.',
    9: 'Thunder far over the sea. A scooter splashes by. Lift your {lead} knee, and hold.',
    11: 'Nearly home. Aai is at the window. Lift your {lead} knee, and wait.',
    12: 'The last wave. Lift your {lead} knee and hold it, then step home.',
  },
  stepLines: [
    'The wave has passed. Now step over the bar.',
    'It has gone by. Over the bar now.',
    'The water is calm again. Step over.',
  ],
  firstCrossLine: 'Lift your {lead} foot over the bar, step across, and bring your {trail} foot over too. Then stand still.',
  nextCrossLine: 'Lift your {lead} foot over the bar.',
  endingCaptionAll: { eyebrow: 'High Tide', line: 'Home through the high tide, and not one drop on the box.', sub: 'The whole family is at the door. The jalebis are still warm.' },
  endingCaptionSome: { eyebrow: 'High Tide', line: 'Home through the high tide.', sub: 'Every steady wait, every high step, keeps the box dry.' },
  endingLineAll: 'Home through the high tide, and not a single drop on the box. The whole family is at the door, and the jalebis are still warm. Your results are ready.',
  endingLineSome: 'Home through the high tide, and the family is at the door. Well walked. Your results are ready.',
};

const SIDE_WORD: Record<Side, string> = { left: 'left', right: 'right' };

export const LINES = {
  move: (from: Side) => `Step to the dry step on your ${SIDE_WORD[from]}.`,
  outOfPuddle: (from: Side) => `Step out of the puddle, onto the dry step on your ${SIDE_WORD[from]}.`,
  still: 'Stand still a moment, feet down.',
  crossAgain: (lead: Side) => `Lift your ${SIDE_WORD[lead]} foot high over the bar, and step across.`,
  trail: (trail: Side) => `Now lift your ${SIDE_WORD[trail]} foot over too.`,
  allTheWay: 'All the way over, past the puddle.',
  dry: ['Dry!', 'Not a drop!', 'Nicely over. Dry!'],
  late: 'Across. Next time, be still a little sooner.',
  wobbly: 'Across. Freeze the moment both feet land.',
  clipLead: (lead: Side) => `Splash! Lift your ${SIDE_WORD[lead]} foot higher over the bar.`,
  clipTrail: (trail: Side) => `Splash! Lift your ${SIDE_WORD[trail]} foot over the bar too.`,
  puddle: 'Splash! Step right over the water.',
  stumble: 'Splash! Land, then keep your feet still.',
  again: 'Let’s try that one again.',
  skip: 'That’s alright. On to the next puddle.',
  lift: (lead: Side) => `Lift your ${SIDE_WORD[lead]} knee, and hold it up until the wave has passed.`,
  liftAgain: (lead: Side) => `Lift your ${SIDE_WORD[lead]} knee again, and wait for the wave.`,
  footDown: 'Splash! Keep your foot up until the wave has passed.',
  passedAnyway: 'The wave has gone by. Step over the bar now.',
} as const;

export type MonsoonSfx = 'appear' | 'lift' | 'clear' | 'land' | 'dry' | 'late' | 'splash' | 'lamp' | 'finale' | 'wave' | 'passed';

export type RoundEffect =
  | { kind: 'say'; text: string; priority: 'high' | 'normal' }
  | { kind: 'sfx'; name: MonsoonSfx }
  | { kind: 'done' };

/** One foot, for the drawing. */
export interface FootDraw {
  /** Lift above the standing foot, LL. */
  lift: number;
  up: boolean;
  /** Up and over the clearing height. */
  above: boolean;
  across: boolean;
}

/** What the engine draws this frame. */
export interface MonsoonDrawState {
  stage: MonsoonStage;
  /** 0 hidden, 1 full: the puddle fills in when a crossing is called. */
  puddle: number;
  /** Raw-x direction of the crossing under way (+1 / -1), the lane's middle, and its scale. */
  sign: 1 | -1;
  centerX: number;
  /** The ankles' resting line (raw y), and the bar's lift above it, LL. */
  floorY: number;
  barLL: number;
  /** The crossing under way (1-based), for the puddle's shape. */
  crossing: number;
  /** Each foot during the crossing; null outside it. */
  feet: Record<Side, FootDraw> | null;
  /** The foot that should lead. */
  leadFoot: Side;
  /** 0..1 through the two-second stillness, or null outside it. */
  holdFrac: number | null;
  /** The dry step to walk to (move stage), or to step onto (cross stage), as a lane position along `sign`. */
  targetU: number | null;
  /** How the obstacle is drawn. */
  look: MonsoonLook;
  /**
   * Level 3's wait, during the `wait` stage only: 0..1 through the hold (the
   * wave's progress past the foot), whether a foot is held up now, and which.
   */
  wait: { frac: number; holding: boolean; foot: Side | null } | null;
}

interface Baseline {
  floorL: number;
  floorR: number;
  relBase: number;
  hipX: number;
  hipY: number;
  hipTilt0: number;
  lean0: number;
}

interface ReadySample { t: number; ly: number; ry: number; hy: number; hx: number; tilt: number; lean: number }

function emptyRecord(n: number, dir: CrossDir): CrossingRecord {
  return {
    crossing: n, dir, outcome: 'notCrossed', leadFoot: null, leadClipped: false, trailClipped: false,
    inPuddle: false, settle: 'none', dry: true, points: 0,
  };
}

const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');

export class MonsoonRound {
  readonly hud: MonsoonHudState;
  stage: MonsoonStage = 'intro';
  records: CrossingRecord[] = [];
  splashLog: SplashEntry[] = [];
  /** Crossings the camera lost part-way and that were offered again. */
  voidCrossings = 0;
  done = false;

  private readonly total: number;
  private aspect = 1;
  private startAt = 0;
  private stageAt = 0;
  private rec: CrossingRecord;
  private retries = 0;
  private samples: ReadySample[] = [];
  private base: Baseline | null = null;
  private cross: CrossingTracker | null = null;
  private settle: SettleTracker | null = null;
  private hold: HoldTracker | null = null;
  /** Level 3: the foot already came down too soon this crossing (one splash a crossing). */
  private footDownSplashed = false;
  private firstWaitSaid = false;
  private stepLine = 0;
  private puddleSince = 0;
  private cueUntil = 0;
  private repeated = false;
  private trailNudged = false;
  private allTheWaySince: number | null = null;
  private allTheWaySaid = false;
  private firstCrossSaid = false;
  private dryLine = 0;
  private doneDir: Record<Side, number> = { left: 0, right: 0 };
  /** The player's side of the lane: their hips' lane position toward their own left, LL. */
  private hipLeftU = 0;
  private seen = false;

  constructor(readonly script: MonsoonLevelScript, readonly cal: MonsoonCalibration) {
    this.total = script.perSide * 2;
    this.hud = initialMonsoonHud(this.total);
    this.rec = emptyRecord(1, 'left');
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(t: number): RoundEffect[] {
    this.startAt = t;
    this.setStage('intro', t);
    this.hud.beat = 'lane';
    return [{ kind: 'say', text: this.script.introLine, priority: 'high' }];
  }

  /** The round's clock time since start, seconds. */
  elapsedSec(t: number): number {
    return Math.max(0, t - this.startAt) / 1000;
  }

  /** The raw-x sign of a crossing toward the player's `dir`. */
  signOf(dir: Side): 1 | -1 {
    return (dir === 'left' ? this.cal.leftDir : -this.cal.leftDir) as 1 | -1;
  }

  /**
   * The camera lost the player, or the shell paused, in the middle of a
   * crossing or its stillness. The crossing is thrown away and offered again
   * (a splash already counted stays counted); after MAX_RETRIES it is filed
   * without a reading.
   */
  interrupt(t: number): RoundEffect[] {
    if (this.done) return [];
    if (this.stage === 'wait' || this.stage === 'cross' || this.stage === 'settle') {
      const held = this.hold !== null && (this.hold.everStarted || this.hold.foot !== null);
      const touched = this.stage === 'settle' || held
        || (this.cross !== null && (this.cross.feet.left.up || this.cross.feet.right.up || this.cross.lead !== null));
      if (!touched) {
        // Nothing had happened yet: just measure the feet again.
        return this.toReady(t);
      }
      this.retries++;
      this.voidCrossings++;
      this.cross = null;
      this.settle = null;
      this.hold = null;
      if (this.retries > ROUND.MAX_RETRIES) {
        this.rec.outcome = 'void';
        return [...this.fileRecord(t), ...this.afterFiled(t)];
      }
      this.setCue('again', t);
      return [{ kind: 'say', text: LINES.again, priority: 'high' }, ...this.plan(t)];
    }
    if (this.stage === 'ready') this.samples = [];
    return [];
  }

  // -------------------------------------------------------------------------
  // The frame step
  // -------------------------------------------------------------------------

  /** One sure, in-frame frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[], aspect: number): RoundEffect[] {
    if (this.done) return [];
    this.aspect = aspect;
    this.seen = true;
    this.hipLeftU = laneU(hipMidX(lm), this.cal.centerX, this.cal.leftDir, aspect, this.cal.LL);
    const out: RoundEffect[] = [];
    this.expireCue(t);

    switch (this.stage) {
      case 'intro':
        if (t - this.stageAt >= this.script.introMs) {
          this.hud.beat = null;
          out.push(...this.plan(t));
        }
        break;
      case 'move':
        out.push(...this.stepMove(t, lm));
        break;
      case 'ready':
        out.push(...this.stepReady(t, lm));
        break;
      case 'wait':
        out.push(...this.stepWait(t, lm));
        break;
      case 'cross':
        out.push(...this.stepCross(t, lm));
        break;
      case 'settle':
        out.push(...this.stepSettle(t, lm));
        break;
      case 'verdict':
        out.push(...this.stepVerdict(t));
        break;
      case 'ending':
        if (t - this.stageAt >= this.script.endingMs) {
          this.done = true;
          out.push({ kind: 'done' });
        }
        break;
    }
    return out;
  }

  /** Called on frames that are held (tracking unsure, out of frame): only the story timers run. */
  idle(t: number): RoundEffect[] {
    if (this.done) return [];
    this.expireCue(t);
    if (this.stage === 'ending' && t - this.stageAt >= this.script.endingMs) {
      this.done = true;
      return [{ kind: 'done' }];
    }
    if (this.stage === 'verdict') return this.stepVerdict(t);
    return [];
  }

  /** End now (the round cap): file what was done. A crossing under way is filed as it stands. */
  forceEnd(t: number): void {
    if (this.done) return;
    if ((this.stage === 'wait' || this.stage === 'cross' || this.stage === 'settle') && this.records.length < this.total) {
      this.rec.outcome = 'notCrossed';
      this.fileRecord(t);
    }
    this.setStage('ending', t);
    this.done = true;
  }

  // -------------------------------------------------------------------------
  // Choosing the next crossing
  // -------------------------------------------------------------------------

  /** Where the player stands: on the left dry step, the right one, or in between. */
  private sideNow(): Side | 'middle' {
    if (this.hipLeftU >= LANE.START_HIP_U) return 'left';
    if (this.hipLeftU <= -LANE.START_HIP_U) return 'right';
    return 'middle';
  }

  private plan(t: number): RoundEffect[] {
    if (this.records.length >= this.total) return this.toEnding(t);
    const leftQuota = this.script.perSide - this.doneDir.left;
    const rightQuota = this.script.perSide - this.doneDir.right;
    const side = this.seen ? this.sideNow() : 'middle';
    // From a dry step the crossing goes the other way; from the middle, toward the side with more to do (left first).
    let dir: Side = side === 'left' ? 'right' : side === 'right' ? 'left' : leftQuota >= rightQuota ? 'left' : 'right';
    if ((dir === 'left' ? leftQuota : rightQuota) <= 0) dir = other(dir);
    this.hud.dir = dir;
    this.hud.leadFoot = dir;
    this.rec = emptyRecord(this.records.length + 1, dir);
    this.hud.crossing = this.rec.crossing;
    if (side === other(dir)) return this.toReady(t);
    return this.toMove(t);
  }

  private toMove(t: number): RoundEffect[] {
    this.setStage('move', t);
    this.base = null;
    this.cross = null;
    this.settle = null;
    this.hold = null;
    this.setCue('move', t, true);
    return [{ kind: 'say', text: LINES.move(other(this.hud.dir)), priority: 'normal' }];
  }

  /** On the start side of the crossing under way: hips and both ankles out of the puddle. */
  private onStartSide(lm: readonly Lm[]): { hips: boolean; feet: boolean; hipU: number } {
    const sign = this.signOf(this.hud.dir);
    const { centerX, LL } = this.cal;
    const hu = laneU(hipMidX(lm), centerX, sign, this.aspect, LL);
    const lu = laneU(lm[IDX.L_ANKLE].x, centerX, sign, this.aspect, LL);
    const ru = laneU(lm[IDX.R_ANKLE].x, centerX, sign, this.aspect, LL);
    return { hips: hu <= -LANE.START_HIP_U, feet: lu <= -LANE.START_ANKLE_U && ru <= -LANE.START_ANKLE_U, hipU: hu };
  }

  private stepMove(t: number, lm: readonly Lm[]): RoundEffect[] {
    const s = this.onStartSide(lm);
    if (s.hips && s.feet) return this.toReady(t);
    if (t - this.stageAt >= ROUND.MOVE_REPEAT_MS) {
      this.stageAt = t;
      this.setCue('move', t, true);
      return [{ kind: 'say', text: LINES.move(other(this.hud.dir)), priority: 'normal' }];
    }
    return [];
  }

  // -------------------------------------------------------------------------
  // Ready
  // -------------------------------------------------------------------------

  private toReady(t: number): RoundEffect[] {
    this.setStage('ready', t);
    this.samples = [];
    this.base = null;
    this.cross = null;
    this.settle = null;
    this.hold = null;
    if (this.hud.cue === 'move' || this.hud.cue === 'outOfPuddle') this.hud.cue = null;
    return [];
  }

  private stepReady(t: number, lm: readonly Lm[]): RoundEffect[] {
    const LL = this.cal.LL;
    this.samples.push({
      t,
      ly: lm[IDX.L_ANKLE].y,
      ry: lm[IDX.R_ANKLE].y,
      hy: hipMidY(lm),
      hx: hipMidX(lm),
      tilt: hipTiltDeg(lm, this.aspect),
      lean: trunkLeanDeg(lm, this.aspect, this.cal.leftDir),
    });
    while (this.samples.length > 0 && t - this.samples[0].t > ROUND.READY_STILL_MS) this.samples.shift();
    const waited = t - this.stageAt;
    const win = this.samples;
    const full = win.length >= 3 && t - win[0].t >= ROUND.READY_STILL_MS * 0.8;
    // The spread between the 10th and 90th percentiles: one jittery frame cannot spoil it.
    const range = (k: keyof ReadySample) => {
      const v = win.map(s => s[k]).sort((a, b) => a - b);
      const lo = v[Math.floor((v.length - 1) * 0.1)];
      const hi = v[Math.ceil((v.length - 1) * 0.9)];
      return hi - lo;
    };
    const relaxed = waited >= ROUND.READY_RELAX_MS;
    const k = relaxed ? 2 : 1;
    const still = full
      && range('ly') / LL <= READY_FEET_STILL_LL * k
      && range('ry') / LL <= READY_FEET_STILL_LL * k
      && range('hy') / LL <= READY_HIP_STILL_LL * k
      && (range('hx') * this.aspect) / LL <= READY_HIP_STILL_LL * k;
    const side = this.onStartSide(lm);

    if (side.hipU > -(LANE.START_HIP_U - READY_SIDE_SLACK_LL)) {
      // Wandered clearly off the dry step.
      return this.toMove(t);
    }
    const ok = side.hips && side.feet && (still || waited >= ROUND.READY_FORCE_MS);
    if (ok && win.length > 0) {
      const med = (key: keyof ReadySample) => median(win.map(s => s[key])) as number;
      this.base = {
        floorL: med('ly'), floorR: med('ry'), relBase: median(win.map(s => s.ry - s.ly)) as number,
        hipX: med('hx'), hipY: med('hy'), hipTilt0: med('tilt'), lean0: med('lean'),
      };
      return this.script.holdMs ? this.toWait(t) : this.toCross(t);
    }
    if (waited >= ROUND.READY_CUE_MS && this.hud.cue === null) {
      if (!side.feet) {
        this.setCue('outOfPuddle', t, true);
        return [{ kind: 'say', text: LINES.outOfPuddle(other(this.hud.dir)), priority: 'normal' }];
      }
      this.setCue('still', t);
      return [{ kind: 'say', text: LINES.still, priority: 'normal' }];
    }
    if (side.feet && this.hud.cue === 'outOfPuddle') this.hud.cue = null;
    return [];
  }

  // -------------------------------------------------------------------------
  // Cross
  // -------------------------------------------------------------------------

  private crossBaseline(b: Baseline): CrossBaseline {
    return {
      LL: this.cal.LL,
      aspect: this.aspect,
      centerX: this.cal.centerX,
      sign: this.signOf(this.hud.dir),
      dir: this.hud.dir,
      leftDir: this.cal.leftDir,
      floorL: b.floorL,
      floorR: b.floorR,
      relBase: b.relBase,
      barLL: this.script.barLL,
      hipTilt0: b.hipTilt0,
      lean0: b.lean0,
      // Level 3 holds the foot up before stepping: its height counts only over the bar.
      ...(this.script.holdMs ? { peakHalf: LANE.BAR_HALF } : {}),
    };
  }

  private crossLine(): string {
    const n = this.rec.crossing;
    let line: string;
    if (!this.firstCrossSaid) line = this.script.firstCrossLine;
    else line = (this.retries === 0 ? this.script.crossLines?.[n] : undefined) ?? this.script.nextCrossLine;
    this.firstCrossSaid = true;
    return line.replace(/\{lead\}/g, this.hud.leadFoot).replace(/\{trail\}/g, other(this.hud.leadFoot));
  }

  private toCross(t: number): RoundEffect[] {
    this.setStage('cross', t);
    this.cross = new CrossingTracker(this.crossBaseline(this.base as Baseline));
    this.puddleSince = t;
    this.repeated = false;
    this.trailNudged = false;
    this.allTheWaySince = null;
    this.allTheWaySaid = false;
    this.hud.appearKey++;
    this.setCue('cross', t, true);
    return [{ kind: 'sfx', name: 'appear' }, { kind: 'say', text: this.crossLine(), priority: 'normal' }];
  }

  /**
   * The crossing tracker's events while stepping over. True once both feet
   * are over (the round has moved on to the stillness).
   */
  private crossEvents(t: number, events: readonly CrossEvent[], out: RoundEffect[]): boolean {
    let liftedNow = false;
    for (const e of events) {
      if (e.kind === 'lift') {
        liftedNow = true;
      } else if (e.kind === 'over') {
        this.hud.clearKey++;
        out.push({ kind: 'sfx', name: 'clear' });
      } else if (e.kind === 'across') {
        if (e.clipped) out.push(...this.splash(e.role === 'lead' ? 'clipLead' : 'clipTrail', t));
        else if (e.role === 'lead' && this.hud.cue !== 'trail') this.setCue('trail', t, true);
      } else if (e.kind === 'puddle') {
        out.push(...this.splash('puddle', t));
      } else if (e.kind === 'crossed') {
        out.push(...this.toSettle(t, e.summary));
        return true;
      }
    }
    if (liftedNow && !this.repeated) out.push({ kind: 'sfx', name: 'lift' });
    return false;
  }

  private stepCross(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const cross = this.cross as CrossingTracker;
    if (this.crossEvents(t, cross.step(t, lm), out)) return out;

    const waited = t - this.stageAt;
    // The leading foot is over; the following foot has not come.
    if (cross.lead !== null) {
      const leadAt = cross.feet[cross.lead].acrossAt ?? t;
      if (!this.trailNudged && t - leadAt >= ROUND.TRAIL_NUDGE_MS) {
        this.trailNudged = true;
        this.setCue('trail', t, true);
        out.push({ kind: 'say', text: LINES.trail(other(cross.lead)), priority: 'normal' });
      }
      // Both feet down, but one short of the far side.
      const trail = cross.feet[other(cross.lead)];
      const stuck = !trail.up && trail.acrossAt === null && trail.u > -LANE.PUDDLE_ZONE;
      if (stuck) this.allTheWaySince ??= t;
      else this.allTheWaySince = null;
      if (!this.allTheWaySaid && this.allTheWaySince !== null && t - this.allTheWaySince >= ROUND.ALL_THE_WAY_MS) {
        this.allTheWaySaid = true;
        this.setCue('allTheWay', t, true);
        out.push({ kind: 'say', text: LINES.allTheWay, priority: 'normal' });
      }
    } else if (!this.repeated && waited >= ROUND.CROSS_REPEAT_MS && !cross.feet.left.up && !cross.feet.right.up) {
      this.repeated = true;
      this.setCue('crossAgain', t, true);
      out.push({ kind: 'say', text: LINES.crossAgain(this.hud.leadFoot), priority: 'normal' });
    }

    if (waited >= ROUND.CROSS_GIVEUP_MS) out.push(...this.giveUp(t));
    return out;
  }

  /** No crossing came. File it, and go on. */
  private giveUp(t: number): RoundEffect[] {
    this.rec.outcome = 'notCrossed';
    if (this.hold) this.rec.holdSec = round1(this.hold.longestMs / 1000);
    this.cross = null;
    this.hold = null;
    this.setCue('skip', t);
    return [{ kind: 'say', text: LINES.skip, priority: 'high' }, ...this.fileRecord(t), ...this.afterFiled(t)];
  }

  // -------------------------------------------------------------------------
  // Wait (Level 3): the foot held up while the wave passes
  // -------------------------------------------------------------------------

  private waitLine(): string {
    const n = this.rec.crossing;
    let line: string;
    if (!this.firstWaitSaid) line = this.script.waitFirstLine ?? LINES.lift(this.hud.leadFoot);
    else line = (this.retries === 0 ? this.script.waitLines?.[n] : undefined) ?? this.script.waitNextLine ?? LINES.lift(this.hud.leadFoot);
    this.firstWaitSaid = true;
    return line.replace(/\{lead\}/g, this.hud.leadFoot).replace(/\{trail\}/g, other(this.hud.leadFoot));
  }

  private toWait(t: number): RoundEffect[] {
    this.setStage('wait', t);
    const b = this.base as Baseline;
    // The crossing's tracker runs from now: the time on one leg and the borrowed movement include the wait.
    this.cross = new CrossingTracker(this.crossBaseline(b));
    this.hold = new HoldTracker({
      LL: this.cal.LL, aspect: this.aspect, floorL: b.floorL, floorR: b.floorR, relBase: b.relBase, holdMs: this.script.holdMs ?? 3000,
    });
    this.footDownSplashed = false;
    this.rec.holdOk = false;
    this.rec.holdSec = 0;
    this.rec.holdLeg = other(this.hud.leadFoot);
    this.puddleSince = t;
    this.repeated = false;
    this.trailNudged = false;
    this.allTheWaySince = null;
    this.allTheWaySaid = false;
    this.hud.appearKey++;
    this.setCue('lift', t, true);
    return [{ kind: 'sfx', name: 'appear' }, { kind: 'say', text: this.waitLine(), priority: 'normal' }];
  }

  /** The foot came down before the wave had passed: a splash, once a crossing. */
  private footDown(t: number): RoundEffect[] {
    if (this.footDownSplashed) {
      this.setCue('liftAgain', t, true);
      return [{ kind: 'say', text: LINES.liftAgain(this.hud.leadFoot), priority: 'normal' }];
    }
    this.footDownSplashed = true;
    return this.splash('footDown', t);
  }

  /** The wait is over and the step over begins (`early`: the player has already stepped). */
  private endWait(t: number, early: boolean): RoundEffect[] {
    const hold = this.hold as HoldTracker;
    this.rec.holdSec = round1(hold.longestMs / 1000);
    this.setStage('cross', t);
    this.repeated = false;
    this.hold = null;
    if (early) return [];
    (this.cross as CrossingTracker).freshSwing();
    const lines = this.script.stepLines ?? [];
    const text = !hold.done || lines.length === 0 ? LINES.passedAnyway : lines[this.stepLine++ % lines.length];
    // A splash card a moment ago stays up; otherwise, "step over".
    if (!(this.hud.cue !== null && this.isSplashCue(this.hud.cue) && t < this.cueUntil)) this.setCue('stepNow', t, true);
    return [{ kind: 'sfx', name: 'passed' }, { kind: 'say', text, priority: 'high' }];
  }

  private stepWait(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const cross = this.cross as CrossingTracker;
    const hold = this.hold as HoldTracker;

    // The crossing's tracker: a foot in the water, or a step over before the wave has passed.
    const events = cross.step(t, lm);
    const early = events.findIndex(e => e.kind === 'across' || e.kind === 'crossed');
    for (const e of early < 0 ? events : events.slice(0, early)) {
      // A foot put down in the water during the wait is that same foot-down: one splash, not two.
      if (e.kind === 'puddle' && !this.footDownSplashed) out.push(...this.splash('puddle', t));
    }
    if (early >= 0) {
      out.push(...this.footDown(t));
      out.push(...this.endWait(t, true));
      this.crossEvents(t, events.slice(early), out);
      return out;
    }

    for (const e of hold.step(t, lm)) {
      if (e.kind === 'start') {
        this.hud.waveKey++;
        if (!(this.hud.cue !== null && this.isSplashCue(this.hud.cue) && t < this.cueUntil)) this.setCue('waitHold', t, true);
        out.push({ kind: 'sfx', name: 'wave' });
      } else if (e.kind === 'down') {
        out.push(...this.footDown(t));
      } else if (e.kind === 'done') {
        this.rec.holdOk = !this.footDownSplashed;
        this.rec.holdLeg = other(e.foot);
        this.rec.holdSwayPct = round1(e.swayLL * 100);
        out.push(...this.endWait(t, false));
        return out;
      }
    }

    const waited = t - this.stageAt;
    if (!this.repeated && !hold.everStarted && hold.foot === null && waited >= ROUND.CROSS_REPEAT_MS) {
      this.repeated = true;
      this.setCue('lift', t, true);
      out.push({ kind: 'say', text: LINES.lift(this.hud.leadFoot), priority: 'normal' });
    }
    if (!hold.everStarted && waited >= ROUND.CROSS_GIVEUP_MS) {
      // The foot never came up. File it, and go on.
      out.push(...this.giveUp(t));
    } else if (hold.everStarted && !hold.started && waited >= ROUND.WAIT_GIVEUP_MS) {
      // Up and down, but never the whole wait: the wave passes anyway, and the step goes on.
      out.push(...this.endWait(t, false));
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Settle and verdict
  // -------------------------------------------------------------------------

  private toSettle(t: number, s: CrossSummary): RoundEffect[] {
    this.setStage('settle', t);
    const r = this.rec;
    r.outcome = 'crossed';
    r.leadFoot = s.leadFoot;
    r.leadLiftPct = Math.round(s.leadPeakLL * 1000) / 10;
    r.trailLiftPct = Math.round(s.trailPeakLL * 1000) / 10;
    r.leadClearPct = Math.round((s.leadPeakLL - this.script.barLL) * 1000) / 10;
    r.trailClearPct = Math.round((s.trailPeakLL - this.script.barLL) * 1000) / 10;
    r.leadClipped = s.leadClipped;
    r.trailClipped = s.trailClipped;
    r.inPuddle = s.inPuddle;
    r.oneLegLeftSec = round1(s.oneLegLeftMs / 1000);
    r.oneLegRightSec = round1(s.oneLegRightMs / 1000);
    r.trunkLeanDeg = Math.round(s.trunkLeanDeg * 10) / 10;
    r.hipHitchDeg = Math.round(s.hipHitchDeg * 10) / 10;
    this.settle = new SettleTracker(Math.min(t, s.landedAt), { LL: this.cal.LL, aspect: this.aspect });
    this.hud.landKey++;
    // A splash a moment ago keeps its card up; otherwise, "stand still".
    if (!(this.hud.cue !== null && this.isSplashCue(this.hud.cue) && t < this.cueUntil)) this.setCue('hold', t, true);
    return [{ kind: 'sfx', name: 'land' }];
  }

  private stepSettle(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const settle = this.settle as SettleTracker;
    for (const e of settle.step(t, lm)) {
      if (e.kind === 'stumble') {
        out.push(...this.splash('stumble', t));
      } else if (e.kind === 'done') {
        const res = e.result;
        this.rec.settle = res.stumbled ? 'stumble' : res.outcome;
        if (res.settleSec !== null) this.rec.settleSec = res.settleSec;
        if (this.rec.dry && !res.stumbled) {
          if (res.outcome === 'steady') {
            this.hud.dryKey++;
            this.setCue('dry', t);
            out.push({ kind: 'sfx', name: 'dry' });
            out.push({ kind: 'say', text: LINES.dry[this.dryLine++ % LINES.dry.length], priority: 'high' });
          } else {
            this.setCue(res.outcome === 'late' ? 'late' : 'wobbly', t);
            out.push({ kind: 'sfx', name: 'late' });
            out.push({ kind: 'say', text: res.outcome === 'late' ? LINES.late : LINES.wobbly, priority: 'normal' });
          }
        }
        out.push(...this.fileRecord(t));
        this.setStage('verdict', t);
        return out;
      }
    }
    return out;
  }

  private stepVerdict(t: number): RoundEffect[] {
    if (t - this.stageAt < this.script.verdictMs) return [];
    return this.afterFiled(t);
  }

  /** After a crossing is filed: the next one, or home. */
  private afterFiled(t: number): RoundEffect[] {
    this.retries = 0;
    this.cross = null;
    this.settle = null;
    this.hold = null;
    if (this.records.length >= this.total) return this.toEnding(t);
    return this.plan(t);
  }

  private toEnding(t: number): RoundEffect[] {
    this.setStage('ending', t);
    const all = this.records.length === this.total && this.records.every(r => r.outcome === 'crossed' && r.dry);
    this.hud.allDry = all;
    this.hud.beat = 'ending';
    this.hud.cue = null;
    return [
      { kind: 'sfx', name: 'finale' },
      { kind: 'say', text: all ? this.script.endingLineAll : this.script.endingLineSome, priority: 'high' },
    ];
  }

  // -------------------------------------------------------------------------
  // Bookkeeping
  // -------------------------------------------------------------------------

  private isSplashCue(c: Exclude<MonsoonCue, null>): boolean {
    return c === 'clipLead' || c === 'clipTrail' || c === 'puddle' || c === 'stumble' || c === 'footDown';
  }

  private splash(type: SplashType, t: number): RoundEffect[] {
    const dir = this.hud.dir;
    this.splashLog.push({ t: round1(this.elapsedSec(t)), type, crossing: this.rec.crossing, dir });
    this.rec.dry = false;
    this.hud.splashes++;
    this.hud.dry = Math.max(0, 100 - this.hud.splashes * DRY_PER_SPLASH);
    this.hud.lastSplash = type;
    this.hud.splashKey++;
    this.setCue(type, t);
    const lead = this.hud.leadFoot;
    const text = type === 'clipLead' ? LINES.clipLead(lead)
      : type === 'clipTrail' ? LINES.clipTrail(other(lead))
        : type === 'puddle' ? LINES.puddle
          : type === 'footDown' ? LINES.footDown
            : LINES.stumble;
    return [{ kind: 'sfx', name: 'splash' }, { kind: 'say', text, priority: 'high' }];
  }

  private fileRecord(t: number): RoundEffect[] {
    const r = this.rec;
    if (r.outcome !== 'crossed') r.dry = false;
    r.points = this.pointsFor(r);
    this.hud.pips += r.outcome !== 'crossed' ? 'n' : r.dry ? 'd' : 'w';
    this.records.push({ ...r });
    this.doneDir[r.dir]++;
    void t;
    return [{ kind: 'sfx', name: 'lamp' }];
  }

  private pointsFor(r: CrossingRecord): number {
    if (r.outcome !== 'crossed') return 0;
    const scale = MONSOON_SCORE_CEILING / (this.total * 10);
    if (this.script.holdMs) {
      const P = HOLD_LEVEL_POINTS;
      const feet = Math.max(0, (r.leadClipped ? 0 : P.foot) + (r.trailClipped ? 0 : P.foot) - (r.inPuddle ? P.foot : 0));
      return Math.round(((r.holdOk ? P.hold : 0) + feet + SETTLE_POINTS[r.settle]) * scale * 10) / 10;
    }
    const feet = Math.max(0, (r.leadClipped ? 0 : FOOT_POINTS) + (r.trailClipped ? 0 : FOOT_POINTS) - (r.inPuddle ? FOOT_POINTS : 0));
    return Math.round((feet + SETTLE_POINTS[r.settle]) * scale * 10) / 10;
  }

  private setStage(stage: MonsoonStage, t: number): void {
    this.stage = stage;
    this.stageAt = t;
    this.hud.stage = stage;
  }

  private setCue(cue: Exclude<MonsoonCue, null>, t: number, persistent = false): void {
    this.hud.cue = cue;
    this.hud.cueId++;
    this.cueUntil = persistent ? Number.POSITIVE_INFINITY : t + ROUND.CUE_MS;
  }

  /** A timed cue ran out: show the stage's standing instruction again, if it has one. */
  private expireCue(t: number): void {
    if (this.hud.cue === null || t < this.cueUntil) return;
    this.hud.cue = null;
    if (this.stage === 'settle') this.setCue('hold', t, true);
    else if (this.stage === 'wait') {
      const h = this.hold;
      this.setCue(h?.started ? 'waitHold' : h?.everStarted || this.footDownSplashed ? 'liftAgain' : 'lift', t, true);
    } else if (this.stage === 'cross') {
      const lead = this.cross?.lead ?? null;
      this.setCue(lead !== null ? 'trail' : 'cross', t, true);
    }
  }

  /** The words of the cue on screen now (for tests and the dev preview). */
  cueText(): string | null {
    return this.hud.cue ? monsoonCueText(this.hud.cue, this.hud).text : null;
  }

  // -------------------------------------------------------------------------
  // For the engine's drawing
  // -------------------------------------------------------------------------

  drawState(t: number): MonsoonDrawState {
    const sign = this.signOf(this.hud.dir);
    const fill = this.stage === 'cross' || this.stage === 'wait' ? Math.min(1, (t - this.puddleSince) / 700)
      : this.stage === 'settle' || this.stage === 'verdict' ? 1
        : this.stage === 'ready' ? 0.35
          : 0;
    const floorY = this.base ? (this.base.floorL + this.base.floorR) / 2 : this.cal.ankleFloorY;
    let feet: MonsoonDrawState['feet'] = null;
    const c = this.cross;
    if (c && (this.stage === 'cross' || this.stage === 'wait')) {
      const f = (s: Side): FootDraw => ({ lift: c.feet[s].lift, up: c.feet[s].up, above: c.aboveBar(s), across: c.feet[s].acrossAt !== null });
      feet = { left: f('left'), right: f('right') };
    }
    return {
      stage: this.stage,
      puddle: fill,
      sign,
      centerX: this.cal.centerX,
      floorY,
      barLL: this.script.barLL,
      crossing: this.hud.crossing,
      feet,
      leadFoot: this.hud.leadFoot,
      holdFrac: this.stage === 'settle' && this.settle ? this.settle.holdFrac(t) : null,
      targetU: this.stage === 'move' ? -LANE.SPOT_U : this.stage === 'cross' || this.stage === 'wait' ? LANE.SPOT_U : null,
      look: this.script.look ?? 'showers',
      wait: this.stage === 'wait' && this.hold
        ? { frac: this.hold.holdFrac(t), holding: this.hold.started, foot: this.hold.foot }
        : null,
    };
  }

  /** The beat for the caption card. */
  get beat(): MonsoonBeat {
    return this.hud.beat;
  }
}
