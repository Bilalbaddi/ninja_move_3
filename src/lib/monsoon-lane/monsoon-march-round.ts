/**
 * monsoon-march-round.ts — the march on the spot as a pure state machine:
 * march for two minutes, lifting each knee above the water line drawn across
 * the legs. Level 1 (First Showers) and Level 2 (Flooded Lane) are the same
 * round; only the water line's height differs (`lineFrac`).
 *
 * From the source document:
 *
 *   "A water line appears across my legs on the screen, showing how high to
 *   lift my knees. Nothing real is on the floor. When the drum starts, I march
 *   on the spot at my own comfortable pace, lifting each knee above the water
 *   line in turn. I stay on the spot. The lane moves toward me with every
 *   clean step ... Each level is one stretch of 2 minutes of marching ... A
 *   clean step keeps the jalebi box dry. A splash is counted if my knee stays
 *   below the water line, I stumble or my feet wander off the spot, or I touch
 *   the support."
 *
 *   Level 1, First Showers: "Shallow water: I lift each knee about a quarter
 *   of the way from my kneecap to my hip."
 *
 *   Level 2, Flooded Lane ("The water rises and the potholes hide"):
 *   "Knee-deep water: I lift each knee halfway between my kneecap and my
 *   hip, the clinic step-test height."
 *
 *   Level 3, High Tide ("A scooter passes and sends a wave, so I wait with my
 *   foot in the air"): "The Level 2 water line, and when each wave comes I
 *   hold one knee up for 3 seconds before marching on. Four waves, two on
 *   each leg."
 *
 *   "The pace and the 2-minute length stay the same in every level. Only the
 *   knee-lift height and, in Level 3, the hold on one leg change."
 *
 * Stage by stage:
 *
 *   intro    the story card.
 *   ready    stand still, feet down, for READY_STILL_MS: the standing knees,
 *            hips, trunk and feet are measured here, and the water line is
 *            set from them (MarchTracker).
 *   march    the drum starts. Two minutes of marching on the play clock
 *            (which a pause or a tracking hold freezes), in twelve stretches
 *            of ten seconds: a street light comes on at the end of each, gold
 *            when the stretch was dry. Every step is read (MarchTracker); a
 *            knee that stays under the line, a lurch, or feet off the spot is
 *            a splash.
 *            Level 3: at each of the script's `waves` a scooter goes by and
 *            its wave rolls down the lane. The player lifts the knee named
 *            and holds it up for `holdMs` (WaveHold); the march clock runs
 *            on through it. A foot put down before the wave has passed, or a
 *            wave that goes by with no hold, is a splash (once a wave). Once
 *            held, the foot comes down and the hips' settling is timed.
 *   ending   home: the family at the door.
 *
 * The lane reaches home when the two minutes are up however fast the player
 * marches: nothing rewards speed. A ten-second stretch counts as marching
 * from MIN_STEPS steps (a slow 24 a minute), less the share of it spent on a
 * wave; more earns nothing. Slowing down or resting is never a splash.
 *
 * Touching the support is not read: the camera cannot tell a hand resting on
 * a chair back from a hand swinging beside the hip.
 */
import { IDX, ankleMidX, hipMidX, hipMidY, hipTiltDeg, median, round1, shoulderMidX, shoulderMidY, trunkLeanDeg, type Lm, type Side } from './monsoon-geometry';
import { MarchTracker, type KneeNow, type MarchBaseline, type MarchEvent, type MarchStep } from './monsoon-march';
import { WaveHold, type WaveEvent, type WavePhase } from './monsoon-march-wave';
import { initialMonsoonHud, monsoonCueText, type MonsoonBeat, type MonsoonCue, type MonsoonHudState, type MonsoonStage } from './monsoon-hud';
import type { MonsoonCaption } from './monsoon-round';
import type { MonsoonCalibration, SplashType } from './monsoon-types';

export const MARCH_ROUND = {
  READY_STILL_MS: 600,
  /** After this long waiting, readiness asks for a looser stillness. */
  READY_RELAX_MS: 6000,
  /** After this long, the march starts anyway, from the last window's readings. */
  READY_FORCE_MS: 12000,
  READY_CUE_MS: 1500,
  CUE_MS: 2600,
  /** The same splash's words are said at most this often: a run of low steps is one correction, not a stream, ms. */
  SPLASH_SAY_MS: 6000,
  /** No step for this long while marching: a gentle word that it is fine to rest, ms ... */
  REST_NUDGE_MS: 7000,
  /** ... said at most this often, ms. */
  REST_NUDGE_REPEAT_MS: 20000,
  /** Fewer steps than this in a ten-second stretch is resting, not marching (24 a minute). */
  MIN_STEPS: 4,
  /** The water fills in this long after the drum starts, ms. */
  WATER_FILL_MS: 900,
} as const;

/** Ready: each ankle and the hips still within this over the window, LL (doubled once relaxed). */
const READY_FEET_STILL_LL = 0.05;
const READY_HIP_STILL_LL = 0.06;
/** The standing thigh on the screen is kept within these shares of the leg length (a bad reading never sets the line). */
const KNEE_DROP_MIN_LL = 0.3;
const KNEE_DROP_MAX_LL = 0.65;

/** A splash takes this much off the jalebi box's dry meter (of 100): two minutes hold well over a hundred steps. */
export const DRY_PER_MARCH_SPLASH = 2;

/**
 * Points for one ten-second stretch: 6 for the knees over the line, 4 for
 * staying steady on the spot. Twelve stretches: 120. Level 3 gives its four
 * waves a share of the same 120 (`kneePoints`, `steadyPoints`, WAVE_POINTS).
 */
const KNEE_POINTS = 6;
const STEADY_POINTS = 4;
export const MARCH_SCORE_CEILING = 120;

/** Points for one wave (Level 3): the knee held up the whole three seconds, and the hips settling once the foot is down. */
export const WAVE_POINTS = {
  /** Held unbroken at the first try ... */
  held: 4,
  /** ... or held only after the foot had come down once. */
  heldAfterDown: 2,
  /** Settled within this long of touchdown ... */
  steadyBySec: 1.5,
  steady: 2,
  /** ... or settled later (within WAVE.SETTLE_MAX_MS). */
  late: 1,
} as const;

/** One wave of Level 3: when it comes (seconds into the march), and the knee to hold up. */
export interface MarchWaveCall {
  atSec: number;
  foot: Side;
}

export interface MonsoonMarchScript {
  level: 1 | 2 | 3;
  levelName: string;
  /** The water line: this share of the way up from the kneecap to the hip. */
  lineFrac: number;
  /** The line in words, for the report. */
  lineName: string;
  /** How long the march lasts on the play clock, ms (the clinic step test's two minutes). */
  marchMs: number;
  /** One street light for each stretch this long, ms. */
  stretchMs: number;
  introMs: number;
  endingMs: number;
  introCaption: MonsoonCaption;
  introLine: string;
  /** Said when the drum starts. */
  startLine: string;
  /** Story lines said at these seconds into the march. */
  storyLines: readonly { atSec: number; text: string }[];
  endingCaptionAll: MonsoonCaption;
  endingCaptionSome: MonsoonCaption;
  endingLineAll: string;
  endingLineSome: string;
  /** Level 3: the waves, each with its knee to hold up; none at Levels 1 and 2. */
  waves?: readonly MarchWaveCall[];
  /** Level 3: how long each knee is held up, ms. */
  holdMs?: number;
  /** Level 3: said as each wave comes (`{knee}` is the knee to lift), one per wave. */
  waveLines?: readonly string[];
  /** A stretch's points for the knees and for steadiness (6 and 4 when left out). */
  kneePoints?: number;
  steadyPoints?: number;
}

export const MARCH_LEVEL1_SCRIPT: MonsoonMarchScript = {
  level: 1,
  levelName: 'First Showers',
  lineFrac: 0.25,
  lineName: 'A quarter of the way from kneecap to hip',
  marchMs: 120000,
  stretchMs: 10000,
  introMs: 9000,
  endingMs: 7000,
  introCaption: {
    eyebrow: 'First Showers',
    line: 'The first big rain of the Mumbai monsoon.',
    sub: 'A box of hot jalebis, and a lane filling with water. March home without a splash.',
  },
  introLine: 'It is the first big rain of the Mumbai monsoon. You are walking home with a box of hot jalebis for your family, and the lane is filling with water. March on the spot, lift each knee above the water line, and keep the jalebis dry.',
  startLine: 'There is the drum. March on the spot, at your own pace. Lift each knee above the water line.',
  storyLines: [
    { atSec: 30, text: 'The street lights are coming on. Keep lifting each knee above the water.' },
    { atSec: 60, text: 'Halfway home. A paper boat is sailing down the lane.' },
    { atSec: 90, text: 'You can smell the rain on the hot road. Knees above the water.' },
    { atSec: 110, text: 'Nearly home. The door is just there.' },
  ],
  endingCaptionAll: { eyebrow: 'First Showers', line: 'Home, and not one drop on the box.', sub: 'The jalebis are still warm. Tomorrow the lane floods.' },
  endingCaptionSome: { eyebrow: 'First Showers', line: 'Home through the first rain.', sub: 'Every high, steady step keeps the box dry.' },
  endingLineAll: 'Home, and not a single drop on the box. The jalebis are still warm, and your family is at the door. Your results are ready.',
  endingLineSome: 'Home through the first rain, and your family is at the door. Well marched. Your results are ready.',
};

/**
 * Level 2, the Flooded Lane: the same two minutes at the same pace, with the
 * water line halfway from the kneecap to the hip. Nothing else changes.
 */
export const MARCH_LEVEL2_SCRIPT: MonsoonMarchScript = {
  level: 2,
  levelName: 'Flooded Lane',
  lineFrac: 0.5,
  lineName: 'Halfway from kneecap to hip, the clinic step-test height',
  marchMs: MARCH_LEVEL1_SCRIPT.marchMs,
  stretchMs: MARCH_LEVEL1_SCRIPT.stretchMs,
  introMs: 9000,
  endingMs: 7000,
  introCaption: {
    eyebrow: 'Flooded Lane',
    line: 'The water rises, and the potholes hide.',
    sub: 'Knee-deep water all the way home. Lift each knee halfway to your hip.',
  },
  introLine: 'The rain has not stopped, and the lane is flooding. The water is rising and the potholes hide under it. March on the spot, lift each knee halfway up to your hip, above the water line, and keep the jalebis dry.',
  startLine: 'There is the drum. March on the spot, at your own pace. Lift each knee halfway to your hip, above the water.',
  storyLines: [
    { atSec: 30, text: 'The street lights are coming on over the flood. Keep each knee above the water.' },
    { atSec: 60, text: 'Halfway home. A paper boat is bobbing past the stranded taxi.' },
    { atSec: 90, text: 'The water is deep here. Knees up, halfway to your hip.' },
    { atSec: 110, text: 'Nearly home. Your family is waiting behind the sandbags.' },
  ],
  endingCaptionAll: { eyebrow: 'Flooded Lane', line: 'Home through the flood, and not one drop on the box.', sub: 'The jalebis are still warm. Tomorrow comes the high tide.' },
  endingCaptionSome: { eyebrow: 'Flooded Lane', line: 'Home through the flooded lane.', sub: 'Every high, steady step keeps the box dry.' },
  endingLineAll: 'Home through the flood, and not a single drop on the box. The jalebis are still warm, and your family is at the door. Your results are ready.',
  endingLineSome: 'Home through the flooded lane, and your family is at the door. Well marched. Your results are ready.',
};

/**
 * Level 3, the High Tide: Level 2's water line and the same two minutes at
 * the same pace; the one change is the four waves, two on each leg, each
 * waited out with one knee held up for three seconds before marching on.
 * The waves alternate knees and are spread through the march, the last well
 * before the end, so each has time to pass.
 */
export const MARCH_LEVEL3_SCRIPT: MonsoonMarchScript = {
  level: 3,
  levelName: 'High Tide',
  lineFrac: MARCH_LEVEL2_SCRIPT.lineFrac,
  lineName: MARCH_LEVEL2_SCRIPT.lineName,
  marchMs: MARCH_LEVEL2_SCRIPT.marchMs,
  stretchMs: MARCH_LEVEL2_SCRIPT.stretchMs,
  introMs: 10000,
  endingMs: 7000,
  holdMs: 3000,
  waves: [
    { atSec: 20, foot: 'left' },
    { atSec: 45, foot: 'right' },
    { atSec: 70, foot: 'left' },
    { atSec: 95, foot: 'right' },
  ],
  waveLines: [
    'Here comes a scooter, and its wave is rolling down the lane. Lift your {knee} knee and hold it up until the wave has passed.',
    'Another scooter. Lift your {knee} knee, and hold it up for the wave.',
    'The milkman on his scooter, cans rattling. Your {knee} knee up, and hold it.',
    'The last scooter. Lift your {knee} knee, and hold it up.',
  ],
  // The four waves take 24 of the 120: each stretch is worth 8 here, not 10.
  kneePoints: 5,
  steadyPoints: 3,
  introCaption: {
    eyebrow: 'High Tide',
    line: 'A scooter passes and sends a wave.',
    sub: 'March home through the high tide. When a wave comes, wait with your foot in the air.',
  },
  introLine: 'It is high tide, and the sea is pushing up into the lane. March on the spot, lifting each knee halfway up to your hip, above the water line. When a scooter sends a wave down the lane, hold one knee up until the wave has passed, then march on.',
  startLine: 'There is the drum. March on the spot, at your own pace. Lift each knee halfway to your hip, above the water.',
  storyLines: [
    { atSec: 33, text: 'The sea is roaring over the wall. Keep each knee above the water.' },
    { atSec: 58, text: 'Halfway home. A fishing boat has floated up the lane.' },
    { atSec: 83, text: 'The moon is breaking through the clouds. Knees up, halfway to your hip.' },
    { atSec: 112, text: 'Nearly home. Aai is at the window.' },
  ],
  endingCaptionAll: { eyebrow: 'High Tide', line: 'Home through the high tide, and not one drop on the box.', sub: 'The whole family is at the door. The jalebis are still warm.' },
  endingCaptionSome: { eyebrow: 'High Tide', line: 'Home through the high tide.', sub: 'Every high step and every steady wait keeps the box dry.' },
  endingLineAll: 'Home through the high tide, and not a single drop on the box. The whole family is at the door, and the jalebis are still warm. Your results are ready.',
  endingLineSome: 'Home through the high tide, and the family is at the door. Well marched. Your results are ready.',
};

/** The march's script per level. */
export const MARCH_SCRIPTS: Readonly<Record<MonsoonMarchScript['level'], MonsoonMarchScript>> = {
  1: MARCH_LEVEL1_SCRIPT, 2: MARCH_LEVEL2_SCRIPT, 3: MARCH_LEVEL3_SCRIPT,
};

export const MARCH_LINES = {
  still: 'Stand still a moment, feet down.',
  lowKnee: (foot: Side) => `Splash! Lift your ${foot} knee above the water line.`,
  offSpot: 'Splash! Come back to your spot, and march there.',
  stumble: 'Splash! Steady. Keep marching on the spot.',
  backOnSpot: 'Back on your spot. Keep marching.',
  rest: 'March on when you are ready. You can rest a hand on your support.',
  waveHold: 'Hold it up. The wave is passing.',
  wavePassed: 'The wave has passed. Foot down, and march on.',
  waveFootDown: (foot: Side) => `Splash! Lift your ${foot} knee again, and hold it up until the wave has passed.`,
  waveMissed: 'Splash! The wave has gone by. March on.',
} as const;

export type MarchSfx = 'appear' | 'drum' | 'step' | 'splash' | 'lamp' | 'dry' | 'finale' | 'wave' | 'passed';

export type MarchEffect =
  | { kind: 'say'; text: string; priority: 'high' | 'normal' }
  | { kind: 'sfx'; name: MarchSfx }
  | { kind: 'done' };

/** A splash while marching (Level 3 adds `footDown`: a wave not waited out with the knee up). */
export type MarchSplashType = Extract<SplashType, 'lowKnee' | 'offSpot' | 'stumble' | 'footDown'>;

export interface MarchSplashEntry {
  /** Seconds into the march, one decimal. */
  t: number;
  type: MarchSplashType;
  /** 1-based stretch. */
  stretch: number;
  /** The knee that stayed under the line (low steps), or that the wave asked to hold up (`footDown`). */
  foot?: Side;
}

/** One wave of Level 3, as the report keeps it. */
export interface MarchWaveRecord {
  /** 1-based. */
  wave: number;
  /** Seconds into the march when it came, one decimal. */
  atSec: number;
  /** The knee asked to hold up, and the leg stood on meanwhile. */
  foot: Side;
  standLeg: Side;
  /** The knee was held up the whole time asked, unbroken. */
  held: boolean;
  /** The longest unbroken time the knee was held up, seconds, one decimal (at most the time asked). */
  heldSec: number;
  /** The foot came down before the wave had passed (at least once). */
  footDown: boolean;
  /** From the foot touching down after the hold to the hips going quiet, seconds; absent when not settled. */
  settleSec?: number;
  points: number;
}

/** A wave under way: its call, its hold, and when it came (play clock). */
interface ActiveWave {
  n: number;
  call: MarchWaveCall;
  hold: WaveHold;
  startAt: number;
  splashed: boolean;
}

/** One step, as the report keeps it. */
export interface MarchStepEntry {
  /** Seconds into the march when the knee started up, one decimal. */
  t: number;
  foot: Side;
  /** The knee's highest point, % of the way from kneecap to hip. */
  liftPct: number;
  cleared: boolean;
  /** Seconds the foot was off the floor. */
  upSec: number;
  /** Borrowed movement while the knee was up, degrees. */
  leanDeg: number;
  hitchDeg: number;
}

/** One ten-second stretch of the march. */
export interface MarchStretch {
  stretch: number;
  /** Seconds of the stretch actually played (ten, or less for one cut short). */
  sec: number;
  steps: number;
  cleared: number;
  lowKnee: number;
  offSpot: number;
  stumbles: number;
  /** Level 3: waves not waited out with the knee up (always 0 at Levels 1 and 2). */
  footDowns: number;
  /** Fewer than MIN_STEPS steps (less the share spent on a wave): resting, not marching. */
  rested: boolean;
  /** No splash in it. */
  dry: boolean;
  /** The largest drift from the spot in it, % of leg length. */
  driftPct: number;
  points: number;
}

/** What the engine draws this frame. */
export interface MarchDrawState {
  stage: MonsoonStage;
  /** The water line (raw y), and where a standing knee is (raw y); null before the knees are measured. */
  lineY: number | null;
  kneeStandY: number | null;
  /** The knee lift that counts as over the line. */
  clearAt: number;
  /** The feet's resting line (raw y), and the spot (raw x). */
  floorY: number;
  spotX: number;
  /** Each knee while marching; null outside it. */
  knees: Record<Side, KneeNow> | null;
  /** 0..1: the water fills in when the drum starts. */
  water: number;
  /** Clean steps so far (the lane flows toward the player one step each), and when the last came. */
  flow: number;
  flowAt: number;
  /** 0..1 through the two minutes. */
  marchFrac: number;
  offSpot: boolean;
  /** Level 3: the wave under way (the knee to hold up, how far through the hold it is); null otherwise. */
  wave: { foot: Side; phase: WavePhase; holdFrac: number; sinceMs: number } | null;
}

interface ReadySample {
  t: number; ly: number; ry: number; hy: number; hx: number; kl: number; kr: number; trunk: number; ax: number; tilt: number; lean: number;
}

export class MarchRound {
  readonly hud: MonsoonHudState;
  stage: MonsoonStage = 'intro';
  done = false;
  steps: MarchStep[] = [];
  stretches: MarchStretch[] = [];
  splashLog: MarchSplashEntry[] = [];
  /** The play clock when the drum started, and how far the march got, ms. */
  marchAt: number | null = null;
  marchedMs = 0;
  /** Clean steps so far, and when the last came: the lane flows toward the player. */
  flow = 0;
  flowAt = -1e9;
  /** Effect keys the engine's drawing follows (kept off the HUD, so the page does not redraw every step). */
  stepKey = 0;
  overKey = 0;
  lastStepFoot: Side = 'left';
  /** The feet's drift from the spot, summed over the march's frames, for its mean. */
  driftSum = 0;
  driftFrames = 0;
  tracker: MarchTracker | null = null;
  /** Level 3: the waves filed so far, and the play-clock spans they took (left out of the rhythm and of the stretches' step count). */
  waves: MarchWaveRecord[] = [];
  waveSpans: { from: number; to: number }[] = [];

  private readonly total: number;
  private wave: ActiveWave | null = null;
  private waveNext = 0;
  private lastT = 0;
  private aspect = 1;
  private stageAt = 0;
  private samples: ReadySample[] = [];
  private floorY: number;
  private cueUntil = 0;
  private storyNext = 0;
  private lastStepAt = 0;
  private restSaidAt = -1e9;
  private saidAt: Partial<Record<MarchSplashType, number>> = {};
  /** The stretch under way. */
  private cur: MarchStretch;

  constructor(readonly script: MonsoonMarchScript, readonly cal: MonsoonCalibration) {
    this.total = Math.max(1, Math.round(script.marchMs / script.stretchMs));
    this.hud = initialMonsoonHud(this.total);
    this.floorY = cal.ankleFloorY;
    this.cur = this.emptyStretch(1);
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(t: number): MarchEffect[] {
    this.setStage('intro', t);
    this.hud.beat = 'lane';
    return [{ kind: 'say', text: this.script.introLine, priority: 'high' }];
  }

  /** Seconds into the march at play-clock time `t` (0 before the drum). */
  marchSec(t: number): number {
    return this.marchAt === null ? 0 : Math.max(0, Math.min(this.script.marchMs, t - this.marchAt)) / 1000;
  }

  /**
   * The camera lost the player, or the shell paused. A step half seen is
   * dropped; the readiness window starts again. The march's clock itself was
   * frozen by the engine for as long as the player was not seen.
   */
  interrupt(): MarchEffect[] {
    if (this.done) return [];
    const out: MarchEffect[] = [];
    if (this.stage === 'march') {
      this.tracker?.cancel();
      // A hold half seen is dropped (never a foot-down across the gap); a settling under way is left unknown.
      if (this.wave) for (const e of this.wave.hold.cancel(this.lastT)) out.push(...this.onWaveEvent(this.lastT, e));
    }
    if (this.stage === 'ready') this.samples = [];
    return out;
  }

  /** One sure, in-frame frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[], aspect: number): MarchEffect[] {
    if (this.done) return [];
    this.aspect = aspect;
    this.expireCue(t);
    switch (this.stage) {
      case 'intro':
        if (t - this.stageAt >= this.script.introMs) {
          this.hud.beat = null;
          this.setStage('ready', t);
          this.samples = [];
        }
        return [];
      case 'ready':
        return this.stepReady(t, lm);
      case 'march':
        return this.stepMarch(t, lm);
      case 'ending':
        return this.stepEnding(t);
      default:
        return [];
    }
  }

  /** Frames that are held (tracking unsure, out of frame): only the story timers run. */
  idle(t: number): MarchEffect[] {
    if (this.done) return [];
    this.expireCue(t);
    if (this.stage === 'ending') return this.stepEnding(t);
    return [];
  }

  /** End now (the round cap): file what was done. A stretch under way is filed as it stands. */
  forceEnd(t: number): void {
    if (this.done) return;
    if (this.wave) this.closeWave(t);
    if (this.stage === 'march' && this.marchAt !== null) {
      this.marchedMs = Math.min(this.script.marchMs, t - this.marchAt);
      const playedMs = this.marchedMs - (this.cur.stretch - 1) * this.script.stretchMs;
      if (playedMs > 0 && this.stretches.length < this.total) this.fileStretch(playedMs);
    }
    this.setStage('ending', t);
    this.done = true;
  }

  // -------------------------------------------------------------------------
  // Ready: stand still, and the knees are measured
  // -------------------------------------------------------------------------

  private stepReady(t: number, lm: readonly Lm[]): MarchEffect[] {
    const LL = this.cal.LL;
    const a = this.aspect;
    const hy = hipMidY(lm);
    const sx = (shoulderMidX(lm) - hipMidX(lm)) * a;
    const sy = shoulderMidY(lm) - hy;
    this.samples.push({
      t, ly: lm[IDX.L_ANKLE].y, ry: lm[IDX.R_ANKLE].y, hy, hx: hipMidX(lm),
      kl: lm[IDX.L_KNEE].y, kr: lm[IDX.R_KNEE].y, trunk: Math.sqrt(sx * sx + sy * sy), ax: ankleMidX(lm),
      tilt: hipTiltDeg(lm, a), lean: trunkLeanDeg(lm, a, this.cal.leftDir),
    });
    while (this.samples.length > 0 && t - this.samples[0].t > MARCH_ROUND.READY_STILL_MS) this.samples.shift();
    const waited = t - this.stageAt;
    const win = this.samples;
    const full = win.length >= 3 && t - win[0].t >= MARCH_ROUND.READY_STILL_MS * 0.8;
    // The spread between the 10th and 90th percentiles: one jittery frame cannot spoil it.
    const range = (k: keyof ReadySample) => {
      const v = win.map(s => s[k]).sort((x, y) => x - y);
      return v[Math.ceil((v.length - 1) * 0.9)] - v[Math.floor((v.length - 1) * 0.1)];
    };
    const k = waited >= MARCH_ROUND.READY_RELAX_MS ? 2 : 1;
    const still = full
      && range('ly') / LL <= READY_FEET_STILL_LL * k
      && range('ry') / LL <= READY_FEET_STILL_LL * k
      && range('hy') / LL <= READY_HIP_STILL_LL * k
      && (range('hx') * a) / LL <= READY_HIP_STILL_LL * k;
    if ((still || (waited >= MARCH_ROUND.READY_FORCE_MS && full)) && win.length > 0) return this.toMarch(t);
    if (waited >= MARCH_ROUND.READY_CUE_MS && this.hud.cue === null) {
      this.setCue('still', t, true);
      return [{ kind: 'say', text: MARCH_LINES.still, priority: 'normal' }];
    }
    return [];
  }

  private toMarch(t: number): MarchEffect[] {
    const LL = this.cal.LL;
    const win = this.samples;
    const med = (key: keyof ReadySample) => median(win.map(s => s[key])) as number;
    const clampDrop = (v: number) => Math.min(KNEE_DROP_MAX_LL * LL, Math.max(KNEE_DROP_MIN_LL * LL, v));
    const hipY = med('hy');
    const base: MarchBaseline = {
      LL,
      aspect: this.aspect,
      leftDir: this.cal.leftDir,
      kneeDropL: clampDrop(median(win.map(s => s.kl - s.hy)) as number),
      kneeDropR: clampDrop(median(win.map(s => s.kr - s.hy)) as number),
      hipY,
      trunk: med('trunk') > 0 ? med('trunk') : this.cal.TR,
      relBase: median(win.map(s => s.ry - s.ly)) as number,
      spotX: med('ax'),
      hipTilt0: med('tilt'),
      lean0: med('lean'),
      lineFrac: this.script.lineFrac,
    };
    this.floorY = (med('ly') + med('ry')) / 2;
    this.tracker = new MarchTracker(base);
    this.samples = [];
    this.setStage('march', t);
    this.marchAt = t;
    this.lastStepAt = t;
    this.cur = this.emptyStretch(1);
    this.hud.crossing = 1;
    this.hud.appearKey++;
    this.setCue('march', t, true);
    return [{ kind: 'sfx', name: 'drum' }, { kind: 'sfx', name: 'appear' }, { kind: 'say', text: this.script.startLine, priority: 'high' }];
  }

  // -------------------------------------------------------------------------
  // March
  // -------------------------------------------------------------------------

  private stepMarch(t: number, lm: readonly Lm[]): MarchEffect[] {
    const out: MarchEffect[] = [];
    const tracker = this.tracker as MarchTracker;
    this.lastT = t;
    for (const e of tracker.step(t, lm)) out.push(...this.onEvent(t, e));
    if (this.wave) for (const e of this.wave.hold.step(t, lm)) out.push(...this.onWaveEvent(t, e));
    this.driftSum += tracker.drift;
    this.driftFrames++;
    this.cur.driftPct = Math.max(this.cur.driftPct, round1(tracker.drift * 100));
    out.push(...this.clockTick(t));
    return out;
  }

  private onEvent(t: number, e: MarchEvent): MarchEffect[] {
    switch (e.kind) {
      case 'lift':
        return [];
      case 'over':
        this.overKey++;
        this.lastStepFoot = e.foot;
        return [];
      case 'step': {
        const s = e.step;
        this.steps.push(s);
        this.cur.steps++;
        this.lastStepAt = t;
        this.lastStepFoot = s.foot;
        if (this.hud.cue === 'marchOn') this.setCue('march', t, true);
        if (s.cleared) {
          this.cur.cleared++;
          this.stepKey++;
          this.flow++;
          this.flowAt = t;
          return [{ kind: 'sfx', name: 'step' }];
        }
        this.cur.lowKnee++;
        return this.splash('lowKnee', t, s.foot);
      }
      case 'offSpot':
        this.cur.offSpot++;
        return this.splash('offSpot', t);
      case 'backOnSpot':
        if (this.hud.cue === 'offSpot') this.setCue('march', t, true);
        // The wave's call is not talked over.
        return this.waveOwnsCard() ? [] : [{ kind: 'say', text: MARCH_LINES.backOnSpot, priority: 'normal' }];
      case 'stumble':
        this.cur.stumbles++;
        return this.splash('stumble', t);
    }
  }

  /** The march's clock: story lines, a word after a long rest, the street lights, home. */
  private clockTick(t: number): MarchEffect[] {
    const out: MarchEffect[] = [];
    const at = this.marchAt as number;
    const elapsed = t - at;
    const lines = this.script.storyLines;
    // A story line waits while a wave is under way, and is said once it has passed.
    while (this.wave === null && this.storyNext < lines.length && elapsed >= lines[this.storyNext].atSec * 1000) {
      const line = lines[this.storyNext++];
      // A story line never talks over a splash's correction.
      if (!(this.isSplashCue(this.hud.cue) && t < this.cueUntil)) out.push({ kind: 'say', text: line.text, priority: 'normal' });
    }
    // Standing on one leg through a wave is never a rest.
    if (this.wave === null && t - this.lastStepAt >= MARCH_ROUND.REST_NUDGE_MS && t - this.restSaidAt >= MARCH_ROUND.REST_NUDGE_REPEAT_MS) {
      this.restSaidAt = t;
      this.setCue('marchOn', t, true);
      out.push({ kind: 'say', text: MARCH_LINES.rest, priority: 'normal' });
    }
    const calls = this.script.waves ?? [];
    if (this.wave === null && this.waveNext < calls.length && elapsed >= calls[this.waveNext].atSec * 1000 && elapsed < this.script.marchMs) {
      out.push(...this.startWave(t, calls[this.waveNext]));
    }
    while (this.stretches.length < this.total && elapsed >= this.cur.stretch * this.script.stretchMs) {
      out.push(...this.fileStretch(this.script.stretchMs));
    }
    if (elapsed >= this.script.marchMs) {
      this.marchedMs = this.script.marchMs;
      out.push(...this.toEnding(t));
    }
    return out;
  }

  private emptyStretch(n: number): MarchStretch {
    return { stretch: n, sec: 0, steps: 0, cleared: 0, lowKnee: 0, offSpot: 0, stumbles: 0, footDowns: 0, rested: false, dry: true, driftPct: 0, points: 0 };
  }

  /** How much of play-clock span [from, to) went on waves, ms. */
  private waveOverlapMs(from: number, to: number): number {
    let ms = 0;
    for (const s of this.waveSpans) ms += Math.max(0, Math.min(to, s.to) - Math.max(from, s.from));
    return ms;
  }

  // -------------------------------------------------------------------------
  // Level 3: the waves
  // -------------------------------------------------------------------------

  /** The wave's call is on the card: from the moment it comes until the knee has been held up the whole time. */
  private waveOwnsCard(): boolean {
    const p = this.wave?.hold.phase;
    return p === 'wait' || p === 'holding';
  }

  private startWave(t: number, call: MarchWaveCall): MarchEffect[] {
    const tracker = this.tracker as MarchTracker;
    const n = ++this.waveNext;
    this.wave = {
      n,
      call,
      startAt: t,
      splashed: false,
      hold: new WaveHold(call.foot, t, { LL: this.cal.LL, aspect: this.aspect, relBase: tracker.base.relBase, holdMs: this.script.holdMs ?? 3000 }),
    };
    this.waveSpans.push({ from: t, to: Number.POSITIVE_INFINITY });
    this.hud.leadFoot = call.foot;
    this.hud.waveKey++;
    this.setCue('lift', t, true);
    const line = (this.script.waveLines?.[n - 1] ?? 'Lift your {knee} knee, and hold it up until the wave has passed.').replace('{knee}', call.foot);
    return [{ kind: 'sfx', name: 'wave' }, { kind: 'say', text: line, priority: 'high' }];
  }

  private onWaveEvent(t: number, e: WaveEvent): MarchEffect[] {
    const w = this.wave;
    if (!w) return [];
    switch (e.kind) {
      case 'commit':
        if (this.hud.cue !== 'footDown') this.setCue('waitHold', t, true);
        return [{ kind: 'say', text: MARCH_LINES.waveHold, priority: 'normal' }];
      case 'footDown': {
        if (w.splashed) {
          this.setCue('liftAgain', t, true);
          return [];
        }
        w.splashed = true;
        this.recordSplash('footDown', t, w.call.foot);
        this.setCue('footDown', t);
        return [{ kind: 'sfx', name: 'splash' }, { kind: 'say', text: MARCH_LINES.waveFootDown(w.call.foot), priority: 'high' }];
      }
      case 'held':
        this.setCue('wavePassed', t);
        return [{ kind: 'sfx', name: 'passed' }, { kind: 'say', text: MARCH_LINES.wavePassed, priority: 'high' }];
      case 'over': {
        const out: MarchEffect[] = [];
        // The wave went by and the knee was never held up through it: the box is splashed (once a wave).
        if (!w.hold.held && !w.splashed) {
          w.splashed = true;
          this.recordSplash('footDown', t, w.call.foot);
          this.setCue('footDown', t);
          out.push({ kind: 'sfx', name: 'splash' }, { kind: 'say', text: MARCH_LINES.waveMissed, priority: 'high' });
        }
        this.closeWave(t);
        return out;
      }
    }
  }

  /** File the wave under way, as it stands, and go back to marching. */
  private closeWave(t: number): void {
    const w = this.wave;
    if (!w) return;
    const h = w.hold;
    const settleSec = h.held ? h.settleSec : null;
    let points = 0;
    if (h.held) points += h.footDown ? WAVE_POINTS.heldAfterDown : WAVE_POINTS.held;
    if (settleSec !== null) points += settleSec <= WAVE_POINTS.steadyBySec ? WAVE_POINTS.steady : WAVE_POINTS.late;
    this.waves.push({
      wave: w.n,
      atSec: round1(this.marchSec(w.startAt)),
      foot: w.call.foot,
      standLeg: w.call.foot === 'left' ? 'right' : 'left',
      held: h.held,
      heldSec: round1(h.longestMs / 1000),
      footDown: h.footDown,
      ...(settleSec !== null ? { settleSec } : {}),
      points,
    });
    const span = this.waveSpans[this.waveSpans.length - 1];
    if (span) span.to = t;
    this.wave = null;
    // The rest nudge counts from the end of the wave, not from the last step before it.
    this.lastStepAt = Math.max(this.lastStepAt, t);
    if (this.hud.cue === 'lift' || this.hud.cue === 'waitHold' || this.hud.cue === 'liftAgain') this.setCue(this.tracker?.offSpot ? 'offSpot' : 'march', t, true);
  }

  /** The stretch under way is over (`playedMs` of it was played): its street light comes on. */
  private fileStretch(playedMs: number): MarchEffect[] {
    const s = this.cur;
    s.sec = round1(playedMs / 1000);
    // A stretch cut short, or partly spent holding a knee up through a wave, asks for its share of the steps.
    const from = (this.marchAt as number) + (s.stretch - 1) * this.script.stretchMs;
    const marchedMs = Math.max(0, playedMs - this.waveOverlapMs(from, from + playedMs));
    const share = Math.min(1, marchedMs / this.script.stretchMs);
    const need = share <= 0 ? 0 : Math.max(1, MARCH_ROUND.MIN_STEPS * share);
    s.rested = need > 0 && s.steps < need;
    s.dry = s.lowKnee + s.offSpot + s.stumbles + s.footDowns === 0;
    const marching = need === 0 ? 1 : Math.min(1, s.steps / need);
    const knees = s.steps > 0 ? s.cleared / s.steps : need === 0 ? 1 : 0;
    const steady = s.offSpot + s.stumbles === 0 ? 1 : 0;
    const kneePts = this.script.kneePoints ?? KNEE_POINTS;
    const steadyPts = this.script.steadyPoints ?? STEADY_POINTS;
    s.points = round1((kneePts * knees + steadyPts * steady) * marching * Math.min(1, playedMs / this.script.stretchMs));
    this.stretches.push({ ...s });
    this.hud.pips += s.dry ? 'd' : 'w';
    const out: MarchEffect[] = [{ kind: 'sfx', name: 'lamp' }];
    // A paper boat bobs past after a steady, dry stretch of marching.
    if (s.dry && !s.rested) {
      this.hud.dryKey++;
      out.push({ kind: 'sfx', name: 'dry' });
    }
    this.cur = this.emptyStretch(s.stretch + 1);
    this.hud.crossing = Math.min(this.total, this.cur.stretch);
    return out;
  }

  private toEnding(t: number): MarchEffect[] {
    // A wave still under way when the two minutes are up is filed as it stands (the end cut it short: no splash).
    if (this.wave) this.closeWave(t);
    this.setStage('ending', t);
    const all = this.stretches.length === this.total && this.splashLog.length === 0;
    this.hud.allDry = all;
    this.hud.beat = 'ending';
    this.hud.cue = null;
    return [
      { kind: 'sfx', name: 'finale' },
      { kind: 'say', text: all ? this.script.endingLineAll : this.script.endingLineSome, priority: 'high' },
    ];
  }

  private stepEnding(t: number): MarchEffect[] {
    if (t - this.stageAt < this.script.endingMs) return [];
    this.done = true;
    return [{ kind: 'done' }];
  }

  // -------------------------------------------------------------------------
  // Bookkeeping
  // -------------------------------------------------------------------------

  private isSplashCue(c: MonsoonCue): boolean {
    return c === 'lowKnee' || c === 'offSpot' || c === 'marchStumble' || c === 'footDown';
  }

  /** A splash into the log, the stretch, the dry meter and the scene (no words, no card). */
  private recordSplash(type: MarchSplashType, t: number, foot?: Side): void {
    this.splashLog.push({ t: round1(this.marchSec(t)), type, stretch: this.cur.stretch, ...(foot ? { foot } : {}) });
    if (type === 'footDown') this.cur.footDowns++;
    this.hud.splashes++;
    this.hud.dry = Math.max(0, 100 - this.hud.splashes * DRY_PER_MARCH_SPLASH);
    this.hud.lastSplash = type;
    this.hud.splashKey++;
  }

  private splash(type: Exclude<MarchSplashType, 'footDown'>, t: number, foot?: Side): MarchEffect[] {
    this.recordSplash(type, t, foot);
    // While a wave's call is on the card, a splash is counted and heard, but the call is not covered or talked over.
    if (this.waveOwnsCard()) return [{ kind: 'sfx', name: 'splash' }];
    if (foot) this.hud.leadFoot = foot;
    const cue: Exclude<MonsoonCue, null> = type === 'lowKnee' ? 'lowKnee' : type === 'offSpot' ? 'offSpot' : 'marchStumble';
    // The same correction already on the card stays up a little longer, not re-dealt.
    if (this.hud.cue === cue && t < this.cueUntil) this.cueUntil = t + MARCH_ROUND.CUE_MS;
    else this.setCue(cue, t, type === 'offSpot');
    const out: MarchEffect[] = [{ kind: 'sfx', name: 'splash' }];
    const last = this.saidAt[type];
    if (last === undefined || t - last >= MARCH_ROUND.SPLASH_SAY_MS) {
      this.saidAt[type] = t;
      const text = type === 'lowKnee' ? MARCH_LINES.lowKnee(foot ?? 'left') : type === 'offSpot' ? MARCH_LINES.offSpot : MARCH_LINES.stumble;
      out.push({ kind: 'say', text, priority: 'high' });
    }
    return out;
  }

  private setStage(stage: MonsoonStage, t: number): void {
    this.stage = stage;
    this.stageAt = t;
    this.hud.stage = stage;
  }

  private setCue(cue: Exclude<MonsoonCue, null>, t: number, persistent = false): void {
    this.hud.cue = cue;
    this.hud.cueId++;
    this.cueUntil = persistent ? Number.POSITIVE_INFINITY : t + MARCH_ROUND.CUE_MS;
  }

  /** A timed cue ran out: the march's standing instruction comes back (off the spot, it stays until the player is back). */
  private expireCue(t: number): void {
    if (this.hud.cue === null || t < this.cueUntil) return;
    this.hud.cue = null;
    if (this.stage !== 'march') return;
    const w = this.wave;
    if (w && this.waveOwnsCard()) {
      this.hud.leadFoot = w.call.foot;
      this.setCue(w.hold.isCommitted ? 'waitHold' : w.hold.footDown ? 'liftAgain' : 'lift', t, true);
    } else {
      this.setCue(this.tracker?.offSpot ? 'offSpot' : 'march', t, true);
    }
  }

  /** The words of the cue on screen now (for tests and the dev preview). */
  cueText(): string | null {
    return this.hud.cue ? monsoonCueText(this.hud.cue, this.hud).text : null;
  }

  // -------------------------------------------------------------------------
  // For the engine's drawing
  // -------------------------------------------------------------------------

  drawState(t: number): MarchDrawState {
    const tr = this.tracker;
    const marching = this.stage === 'march' && tr !== null;
    const water = this.marchAt === null ? 0 : this.stage === 'ending' ? 1 : Math.min(1, (t - this.marchAt) / MARCH_ROUND.WATER_FILL_MS);
    return {
      stage: this.stage,
      lineY: tr ? tr.lineY : null,
      kneeStandY: tr ? tr.kneeStandY : null,
      clearAt: tr ? tr.clearAt : this.script.lineFrac,
      floorY: this.floorY,
      spotX: tr ? tr.base.spotX : this.cal.centerX,
      knees: marching ? { left: tr.knee('left'), right: tr.knee('right') } : null,
      water,
      flow: this.flow,
      flowAt: this.flowAt,
      marchFrac: this.marchAt === null ? 0 : Math.min(1, Math.max(0, t - this.marchAt) / this.script.marchMs),
      offSpot: marching && tr.offSpot,
      wave: marching && this.wave
        ? { foot: this.wave.call.foot, phase: this.wave.hold.phase, holdFrac: this.wave.hold.holdFrac(t), sinceMs: t - this.wave.startAt }
        : null,
    };
  }

  /** The beat for the caption card. */
  get beat(): MonsoonBeat {
    return this.hud.beat;
  }
}
