/**
 * mango-round.ts — the round every Mango Season level plays, as a pure state
 * machine. A level hands it a script (how many mangoes, its story lines); the
 * movement, the mango height and the squat depth never change between levels.
 *
 * One mango, stage by stage:
 *
 *   ready    stand still under the branch for READY_STILL_MS. The resting
 *            height of each foot and the standing hips are measured here,
 *            fresh for every jump.
 *   pluck    the mango glows a hand's length above the standing reach. Wait
 *            for the jump (repeat the call at JUMP_REPEAT_MS; at
 *            JUMP_GIVEUP_MS a breeze shakes it loose and the round moves on).
 *   air      both feet off the floor. Hands reaching the mango pluck it; a
 *            jump that falls short shakes it loose into the hands instead.
 *   landing  hold the landing still for two seconds. Steady in time: the
 *            mango turns golden. A step, or landing one foot first: a monkey
 *            snatches it.
 *   basket   squat, hands at the chest, until the hips are about level with
 *            the knees: the mango drops into the basket. Stand back up tall.
 *            Pushing on the thighs to rise, or not reaching the basket in
 *            SQUAT_TIMEOUT_MS: a monkey takes it.
 *   breath   a short breath, then the next mango.
 *
 * Every timer reads the play clock the engine passes in, which a pause or a
 * tracking hold freezes. Nothing rewards speed.
 */
import { IDX, hipMidX, hipMidY, kneeMidY, median, round1, type Lm } from './mango-geometry';
import { JumpTracker, type JumpBaseline } from './mango-jump';
import { LandingTracker } from './mango-landing';
import { SquatTracker } from './mango-squat';
import { initialMangoHud, type MangoBeat, type MangoCue, type MangoHudState, type MangoStage } from './mango-hud';
import type {
  MangoCalibration, MangoLandingKind, MangoRecord, MangoSquatKind, MangoStumbleEntry, MangoStumbleType,
} from './mango-types';

export const ROUND = {
  READY_STILL_MS: 600,
  /** After this long waiting, readiness asks only for stillness. */
  READY_RELAX_MS: 6000,
  /** After this long, the next mango appears anyway. */
  READY_FORCE_MS: 12000,
  READY_CUE_MS: 1500,
  JUMP_REPEAT_MS: 10000,
  JUMP_GIVEUP_MS: 20000,
  /** A short beat between the landing's verdict and the squat call. */
  AFTER_LAND_MS: 900,
  SQUAT_TIMEOUT_MS: 12000,
  /** In the basket but not standing up again: move on anyway. */
  SQUAT_STAND_TIMEOUT_MS: 8000,
  /** A squat stuck part-way this long earns "a little lower". */
  SHALLOW_NUDGE_MS: 2500,
  CUE_MS: 2600,
  /** A mango whose jump the camera loses this many times moves on without it. */
  MAX_RETRIES: 2,
} as const;

/** Ready: each ankle still within this over the window, LL. */
const READY_FEET_STILL_LL = 0.035;
/** Ready: hips still within this over the window, LL. */
const READY_HIP_STILL_LL = 0.045;
/** Ready: hips no lower than this below the calibrated standing height, LL. */
const READY_TALL_LL = 0.12;
/** Ready: hip mid-point within this of the middle of the spot, LL. */
const READY_CENTRE_LL = 0.5;

/** Part-way down at least this deep, for "a little lower". */
const STUCK_DEPTH = 0.2;
/** Back above this: no longer stuck part-way. */
const STUCK_RESET_DEPTH = 0.12;

/** The mango hangs this far above the standing wrist reach (centre), LL: about a hand's length above the fingertips. */
export const MANGO_ABOVE_REACH_LL = 0.36;
/** The mango's drawn radius, LL. */
export const MANGO_RADIUS_LL = 0.085;

/** Points for one mango at Level 1 (40 a mango, 120 for three); levels with more mangoes scale them down. */
const LANDING_POINTS: Record<MangoLandingKind, number> = { steady: 20, late: 12, notSteady: 6, stumble: 2, none: 0, void: 0 };
const SQUAT_POINTS: Record<MangoSquatKind, number> = { clean: 20, thighPush: 6, notFinished: 2, notStarted: 0 };
export const MANGO_SCORE_CEILING = 120;

export interface MangoCaption {
  eyebrow?: string;
  line: string;
  sub?: string;
}

/** What a level tells the round. */
export interface MangoLevelScript {
  level: 1 | 2 | 3;
  levelName: string;
  reps: number;
  introMs: number;
  endingMs: number;
  breathMs: number;
  introCaption: MangoCaption;
  introLine: string;
  firstJumpLine: string;
  nextJumpLine: string;
  /** A story line for a given mango's jump call (1-based), in place of `nextJumpLine`. */
  jumpLines?: Readonly<Record<number, string>>;
  endingCaptionAll: MangoCaption;
  endingCaptionSome: MangoCaption;
  endingLineAll: string;
  endingLineSome: string;
}

export const LEVEL1_SCRIPT: MangoLevelScript = {
  level: 1,
  levelName: 'Low Branches',
  reps: 3,
  introMs: 7500,
  endingMs: 5500,
  breathMs: 2500,
  introCaption: {
    eyebrow: 'Low Branches',
    line: 'May in Grandfather’s orchard. The Alphonsos are ripe.',
    sub: 'Gather the first few before the rain, and before the monkeys.',
  },
  introLine: 'It is May in Grandfather’s orchard in Ratnagiri. The Alphonso mangoes are ripe, and the rain is coming. Let’s gather the first few from the low branches.',
  firstJumpLine: 'See the glowing mango? Jump straight up from both feet, touch it with both hands, and land softly. Then hold still.',
  nextJumpLine: 'Jump for the next mango.',
  endingCaptionAll: { eyebrow: 'Low Branches', line: 'Three golden mangoes.', sub: 'Grandfather is proud. Tomorrow, the heavy bough.' },
  endingCaptionSome: { eyebrow: 'Low Branches', line: 'The low branches are picked.', sub: 'Every steady landing turns a mango gold.' },
  endingLineAll: 'Three golden mangoes from the low branches. Grandfather is proud of you. Your results are ready.',
  endingLineSome: 'The low branches are picked. Well gathered. Your results are ready.',
};

/**
 * Level 2, The Heavy Bough: the same jump, the same mango height and the same
 * squat depth as Level 1. Only the number of mangoes rises, three to five.
 */
export const LEVEL2_SCRIPT: MangoLevelScript = {
  level: 2,
  levelName: 'The Heavy Bough',
  reps: 5,
  introMs: 7500,
  endingMs: 5500,
  breathMs: 2500,
  introCaption: {
    eyebrow: 'The Heavy Bough',
    line: 'The best branch is loaded, and the monkeys have noticed.',
    sub: 'Five mangoes. Land soft and still, and they stay yours.',
  },
  introLine: 'Morning in the orchard. The best branch is bending with ripe mangoes, and the monkeys have noticed. Five mangoes today. Land softly and hold still, and they cannot take a single one.',
  firstJumpLine: 'See the glowing mango? Jump straight up from both feet, touch it with both hands, and land softly. Then hold still.',
  nextJumpLine: 'Jump for the next mango.',
  jumpLines: {
    3: 'The monkeys are creeping closer. Jump, and land like a stone.',
    5: 'The last mango on the heavy bough. Make it a golden one.',
  },
  endingCaptionAll: { eyebrow: 'The Heavy Bough', line: 'Five golden mangoes. Not one for the monkeys.', sub: 'Grandfather says the rain can come now. Almost.' },
  endingCaptionSome: { eyebrow: 'The Heavy Bough', line: 'The heavy bough is picked.', sub: 'Every soft, still landing keeps a mango from the monkeys.' },
  endingLineAll: 'Five golden mangoes from the heavy bough, and not one for the monkeys. Grandfather is delighted. Your results are ready.',
  endingLineSome: 'The heavy bough is picked. Well gathered. Your results are ready.',
};

/**
 * Level 3, Before the Rain: the same jump, the same mango height and the same
 * squat depth again. Only the number of mangoes rises, five to eight. The
 * monsoon clouds roll in as the tree is cleared; they set the mood, never the
 * pace, so nothing here hurries the player.
 */
export const LEVEL3_SCRIPT: MangoLevelScript = {
  level: 3,
  levelName: 'Before the Rain',
  reps: 8,
  introMs: 8000,
  endingMs: 6500,
  breathMs: 2500,
  introCaption: {
    eyebrow: 'Before the Rain',
    line: 'The monsoon clouds are rolling in from the sea.',
    sub: 'Eight mangoes left on the tree. Clear it before the first drops.',
  },
  introLine: 'The sky over the sea has turned dark. The monsoon is almost here, and eight ripe mangoes are still on the tree. Let’s clear it before the rain. No need to hurry: the clouds will wait for a steady landing.',
  firstJumpLine: 'See the glowing mango? Jump straight up from both feet, touch it with both hands, and land softly. Then hold still.',
  nextJumpLine: 'Jump for the next mango.',
  jumpLines: {
    3: 'Hear that? Thunder, far out over the sea. Land soft, and hold still.',
    5: 'Halfway there. The clouds are over the hills now. Same soft landing.',
    7: 'The wind is in the leaves. Take your time. Steady and still.',
    8: 'The last mango on the tree. Make it a golden one, before the rain.',
  },
  endingCaptionAll: { eyebrow: 'Before the Rain', line: 'Eight golden mangoes, and here comes the rain.', sub: 'The tree is clear. Grandfather opens his umbrella, smiling.' },
  endingCaptionSome: { eyebrow: 'Before the Rain', line: 'The tree is clear, just as the rain arrives.', sub: 'Every soft, still landing turns a mango gold.' },
  endingLineAll: 'Eight golden mangoes, and the tree is clear just as the first drops fall. Grandfather says it is the best harvest in years. Your results are ready.',
  endingLineSome: 'The tree is clear, just as the rain arrives. Well gathered. Your results are ready.',
};

export const LINES = {
  jumpAgain: 'Jump with both feet, and reach both hands up high.',
  breeze: 'A breeze shook it loose. Squat down and set it in the basket.',
  golden: 'Golden!',
  ripe: 'Plucked. Try to freeze a little sooner.',
  wobbly: 'Plucked. Next time, freeze the moment you land.',
  snatchedLanding: 'Oh! A monkey snatched it. Land softly on both feet, and keep still.',
  squatFirst: 'Hold it at your chest, and squat down as if sitting on a low stool. Set it in the basket.',
  squatNext: 'Squat to the basket.',
  lower: 'A little lower.',
  standTall: 'Now stand up tall.',
  snatchedBasket: 'A monkey grabbed it from the basket! Rise with your hands at your chest.',
  noThighs: 'Rise with your hands at your chest, not on your legs.',
  notFinished: 'That’s alright. Stand tall, and take a breath.',
  breath: 'Take a breath.',
  again: 'Let’s try that one again.',
  stand: 'Stand tall under the branch, feet under your hips.',
  center: 'Step back to the middle, under the branch.',
} as const;

export type MangoSfx =
  | 'appear' | 'takeoff' | 'pluck' | 'shake' | 'land' | 'golden' | 'ripe' | 'basket' | 'monkey' | 'lower' | 'finale';

export type RoundEffect =
  | { kind: 'say'; text: string; priority: 'high' | 'normal' }
  | { kind: 'sfx'; name: MangoSfx }
  | { kind: 'done' };

/** What the engine draws this frame. */
export interface MangoDrawState {
  /** The hanging mango, raw frame coordinates; null when none hangs. */
  target: { x: number; y: number; r: number; glow: boolean } | null;
  /** The mango in the hands. */
  held: 'none' | 'held' | 'golden';
  /** 0..1 through the landing hold, or null outside it. */
  holdFrac: number | null;
  /** Squat depth 0..1+, or null outside the basket stage. */
  depth: number | null;
  /** The resting floor line under the feet (raw y), when known. */
  floorY: number | null;
  /** Standing hip and knee mid-point heights (raw), for the squat gauge. */
  standHipY: number;
  standKneeY: number;
}

interface Baseline {
  floorL: number;
  floorR: number;
  hipY: number;
  hipX: number;
  kneeY: number;
}

interface ReadySample { t: number; ly: number; ry: number; hy: number; hx: number; ky: number }

function emptyRecord(n: number): MangoRecord {
  return {
    mango: n, jump: 'none', plucked: null, landing: 'none', oneFootFirst: false, steppedOnLanding: false,
    squat: 'notStarted', golden: false, inBasket: false, snatched: false, points: 0,
  };
}

export class MangoRound {
  readonly hud: MangoHudState;
  stage: MangoStage = 'intro';
  records: MangoRecord[] = [];
  stumbleLog: MangoStumbleEntry[] = [];
  /** Jumps whose flight or landing the camera lost, and that were offered again. */
  voidJumps = 0;
  done = false;

  private readonly aspectRef = { v: 1 };
  private startAt = 0;
  private stageAt = 0;
  private idx = 0;
  private rec: MangoRecord = emptyRecord(1);
  private retries = 0;
  private samples: ReadySample[] = [];
  private base: Baseline | null = null;
  private jump: JumpTracker | null = null;
  private landing: LandingTracker | null = null;
  private landingDoneAt: number | null = null;
  private squat: SquatTracker | null = null;
  private squatReachedAt: number | null = null;
  private squatStuckSince: number | null = null;
  private lastLowerAt = -1e9;
  private jumpRepeated = false;
  private cueUntil = 0;
  private held: MangoDrawState['held'] = 'none';
  private firstSquatSaid = false;
  private standTallSaid = false;

  constructor(readonly script: MangoLevelScript, readonly cal: MangoCalibration) {
    this.hud = initialMangoHud(script.reps);
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(t: number): RoundEffect[] {
    this.startAt = t;
    this.idx = 0;
    this.rec = emptyRecord(1);
    this.setStage('intro', t);
    this.hud.beat = 'orchard';
    return [{ kind: 'say', text: this.script.introLine, priority: 'high' }];
  }

  /** The round's clock time since start, seconds. */
  elapsedSec(t: number): number {
    return Math.max(0, t - this.startAt) / 1000;
  }

  /**
   * The camera lost the player, or the shell paused, in the middle of
   * something that must be seen whole. A flight or a landing is thrown away
   * and the same mango is offered again; a squat is asked for again.
   */
  interrupt(t: number): RoundEffect[] {
    if (this.done) return [];
    const out: RoundEffect[] = [];
    if (this.stage === 'air' || this.stage === 'landing') {
      // A stumble already counted stays counted.
      this.retries++;
      this.voidJumps++;
      this.jump = null;
      this.landing = null;
      this.landingDoneAt = null;
      if (this.retries > ROUND.MAX_RETRIES) {
        this.rec.jump = 'void';
        this.rec.landing = this.rec.landing === 'stumble' ? 'stumble' : 'void';
        if (this.held === 'none' && !this.rec.snatched) this.held = 'held';
        out.push(...this.toBasket(t));
      } else {
        if (!this.rec.snatched) this.held = 'none';
        this.setCue('again', t);
        out.push({ kind: 'say', text: LINES.again, priority: 'high' });
        this.toReady(t);
      }
    } else if (this.stage === 'basket' && this.squat) {
      if (this.squat.reached) {
        out.push(...this.finishMango(t));
      } else {
        this.squat = new SquatTracker(t, this.squatBaseline());
        this.squatStuckSince = null;
        this.stageAt = t;
      }
    } else if (this.stage === 'ready') {
      this.samples = [];
    } else if (this.stage === 'pluck' && this.base) {
      this.jump = new JumpTracker(this.jumpBaseline(this.base));
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // The frame step
  // -------------------------------------------------------------------------

  /** One sure, in-frame frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[], aspect: number): RoundEffect[] {
    if (this.done) return [];
    this.aspectRef.v = aspect;
    const out: RoundEffect[] = [];
    if (this.hud.cue !== null && t >= this.cueUntil) this.hud.cue = null;

    switch (this.stage) {
      case 'intro':
        if (t - this.stageAt >= this.script.introMs) {
          this.hud.beat = null;
          this.toReady(t);
        }
        break;
      case 'ready':
        out.push(...this.stepReady(t, lm, aspect));
        break;
      case 'pluck':
      case 'air':
        out.push(...this.stepJump(t, lm));
        break;
      case 'landing':
        out.push(...this.stepLanding(t, lm));
        break;
      case 'basket':
        out.push(...this.stepBasket(t, lm));
        break;
      case 'breath':
        out.push(...this.stepBreath(t));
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
    if (this.hud.cue !== null && t >= this.cueUntil) this.hud.cue = null;
    if (this.stage === 'intro' && t - this.stageAt >= this.script.introMs) {
      this.hud.beat = null;
      this.toReady(t);
    }
    if (this.stage === 'ending' && t - this.stageAt >= this.script.endingMs) {
      this.done = true;
      return [{ kind: 'done' }];
    }
    if (this.stage === 'breath') return this.stepBreath(t);
    return [];
  }

  /** End now (the round cap): file what was done. The mango in progress is filed as it stands. */
  forceEnd(t: number): void {
    if (this.done) return;
    if (this.stage !== 'intro' && this.stage !== 'ending' && this.stage !== 'breath' && this.records.length < this.script.reps) {
      // Only a mango that got as far as a jump is filed.
      if (this.rec.jump !== 'none' || this.rec.squat !== 'notStarted') this.fileRecord(t);
    }
    this.setStage('ending', t);
    this.done = true;
  }

  // -------------------------------------------------------------------------
  // Stages
  // -------------------------------------------------------------------------

  private toReady(t: number): void {
    this.setStage('ready', t);
    this.samples = [];
    this.base = null;
    this.jump = null;
    this.landing = null;
    this.landingDoneAt = null;
    this.jumpRepeated = false;
  }

  private stepReady(t: number, lm: readonly Lm[], aspect: number): RoundEffect[] {
    const LL = this.cal.LL;
    this.samples.push({
      t,
      ly: lm[IDX.L_ANKLE].y,
      ry: lm[IDX.R_ANKLE].y,
      hy: hipMidY(lm),
      hx: hipMidX(lm),
      ky: kneeMidY(lm),
    });
    while (this.samples.length > 0 && t - this.samples[0].t > ROUND.READY_STILL_MS) this.samples.shift();
    const waited = t - this.stageAt;
    const win = this.samples;
    const full = win.length >= 3 && t - win[0].t >= ROUND.READY_STILL_MS * 0.8;
    const range = (k: keyof ReadySample) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const s of win) {
        lo = Math.min(lo, s[k]);
        hi = Math.max(hi, s[k]);
      }
      return hi - lo;
    };
    const still = full
      && range('ly') / LL <= READY_FEET_STILL_LL
      && range('ry') / LL <= READY_FEET_STILL_LL
      && (range('hy') / LL) <= READY_HIP_STILL_LL
      && (range('hx') * aspect / LL) <= READY_HIP_STILL_LL;
    const last = win[win.length - 1];
    const tall = (last.hy - this.cal.hipStandY) / LL <= READY_TALL_LL;
    const centred = (Math.abs(last.hx - this.cal.centerX) * aspect) / LL <= READY_CENTRE_LL;

    const relaxed = waited >= ROUND.READY_RELAX_MS;
    const ok = (still && (relaxed || (tall && centred))) || waited >= ROUND.READY_FORCE_MS;
    if (ok) {
      const med = (k: keyof ReadySample) => median(win.map(s => s[k])) as number;
      this.base = { floorL: med('ly'), floorR: med('ry'), hipY: med('hy'), hipX: med('hx'), kneeY: med('ky') };
      return this.toPluck(t);
    }
    if (waited >= ROUND.READY_CUE_MS && this.hud.cue === null) {
      if (!centred) {
        this.setCue('center', t);
        return [{ kind: 'say', text: LINES.center, priority: 'normal' }];
      }
      if (!tall) {
        this.setCue('stand', t);
        return [{ kind: 'say', text: LINES.stand, priority: 'normal' }];
      }
    }
    return [];
  }

  private jumpBaseline(b: Baseline): JumpBaseline {
    return { floorL: b.floorL, floorR: b.floorR, hipBase: b.hipY, reachY: this.reachNow(b), LL: this.cal.LL };
  }

  /** The standing reach line, carried along with the hips if the player has moved since calibration. */
  private reachNow(b: Baseline): number {
    return b.hipY + (this.cal.reachY - this.cal.hipStandY);
  }

  private toPluck(t: number): RoundEffect[] {
    const b = this.base as Baseline;
    this.setStage('pluck', t);
    this.jump = new JumpTracker(this.jumpBaseline(b));
    this.setCue('jump', t, true);
    const first = this.idx === 0 && this.retries === 0;
    const story = this.retries === 0 ? this.script.jumpLines?.[this.idx + 1] : undefined;
    return [
      { kind: 'sfx', name: 'appear' },
      { kind: 'say', text: first ? this.script.firstJumpLine : story ?? this.script.nextJumpLine, priority: 'normal' },
    ];
  }

  private stepJump(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const jump = this.jump as JumpTracker;
    for (const e of jump.step(t, lm)) {
      if (e.kind === 'takeoff') {
        this.setStage('air', t);
        out.push({ kind: 'sfx', name: 'takeoff' });
      } else if (e.kind === 'pluck') {
        if (!this.rec.snatched) this.held = 'held';
        this.hud.pluckKey++;
        out.push({ kind: 'sfx', name: 'pluck' });
      } else if (e.kind === 'landed') {
        if (e.forced) {
          // Not a real landing: the camera lost the flight. Offer the mango again.
          this.stage = 'air';
          out.push(...this.interrupt(t));
          return out;
        }
        out.push(...this.onLanded(t, lm, e.at, e.oneFootFirst));
      }
    }
    if (this.stage === 'pluck') {
      const waited = t - this.stageAt;
      if (!this.jumpRepeated && waited >= ROUND.JUMP_REPEAT_MS) {
        this.jumpRepeated = true;
        this.setCue('jumpAgain', t, true);
        out.push({ kind: 'say', text: LINES.jumpAgain, priority: 'normal' });
      } else if (waited >= ROUND.JUMP_GIVEUP_MS) {
        // No jump came. The mango falls on its own, and the squat still happens.
        this.rec.jump = 'none';
        this.rec.landing = 'none';
        if (!this.rec.snatched) this.held = 'held';
        this.setCue('breeze', t);
        out.push({ kind: 'sfx', name: 'shake' });
        out.push({ kind: 'say', text: LINES.breeze, priority: 'high' });
        out.push(...this.toBasket(t, true));
      }
    }
    return out;
  }

  private onLanded(t: number, lm: readonly Lm[], at: number, oneFootFirst: boolean): RoundEffect[] {
    const out: RoundEffect[] = [];
    const jump = this.jump as JumpTracker;
    const summary = jump.summary();
    this.rec.jump = 'made';
    this.rec.plucked = jump.peakWristRiseLL === null ? null : jump.plucked;
    if (summary) this.rec.jumpHeightPct = Math.max(0, Math.round((summary.peakHipRiseLL * this.cal.LL / this.cal.stature) * 1000) / 10);
    this.hud.landKey++;
    out.push({ kind: 'sfx', name: 'land' });
    if (!jump.plucked && !this.rec.snatched) {
      // The hands fell short: the jump shook it loose into the hands.
      this.held = 'held';
      this.hud.pluckKey++;
      out.push({ kind: 'sfx', name: 'shake' });
    }
    this.setStage('landing', t);
    this.landing = new LandingTracker(at, {
      LL: this.cal.LL, aspect: this.aspectRef.v, kneeBaseL: this.cal.kneeBaseL, kneeBaseR: this.cal.kneeBaseR,
    });
    this.landingDoneAt = null;
    this.setCue('hold', t, true);
    if (oneFootFirst) {
      this.rec.oneFootFirst = true;
      out.push(...this.stumble('oneFootFirst', t));
    }
    // The landing frame itself is the first sample.
    out.push(...this.stepLandingTracker(t, lm));
    return out;
  }

  private stepLanding(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    // A pluck still counts just after landing.
    if (this.jump && !this.jump.plucked) {
      for (const e of this.jump.step(t, lm)) {
        if (e.kind === 'pluck') {
          this.rec.plucked = true;
        }
      }
    }
    if (this.landingDoneAt === null) out.push(...this.stepLandingTracker(t, lm));
    else if (t - this.landingDoneAt >= ROUND.AFTER_LAND_MS) out.push(...this.toBasket(t));
    return out;
  }

  private stepLandingTracker(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const landing = this.landing;
    if (!landing) return out;
    for (const e of landing.step(t, lm)) {
      if (e.kind === 'step') {
        this.rec.steppedOnLanding = true;
        out.push(...this.stumble('stepOnLanding', t));
      } else if (e.kind === 'done') {
        const r = e.result;
        this.rec.kneeInLeftPct = Math.round(r.kneeInL * 1000) / 10;
        this.rec.kneeInRightPct = Math.round(r.kneeInR * 1000) / 10;
        if (r.settleSec !== null) this.rec.settleSec = r.settleSec;
        const stumbled = this.rec.oneFootFirst || this.rec.steppedOnLanding;
        this.rec.landing = stumbled ? 'stumble' : r.outcome;
        this.landingDoneAt = t;
        if (!stumbled) {
          if (r.outcome === 'steady') {
            this.rec.golden = true;
            this.held = 'golden';
            this.hud.goldenKey++;
            this.setCue('golden', t);
            out.push({ kind: 'sfx', name: 'golden' });
            out.push({ kind: 'say', text: LINES.golden, priority: 'high' });
          } else if (r.outcome === 'late') {
            this.setCue('ripe', t);
            out.push({ kind: 'sfx', name: 'ripe' });
            out.push({ kind: 'say', text: LINES.ripe, priority: 'normal' });
          } else {
            this.setCue('wobbly', t);
            out.push({ kind: 'sfx', name: 'ripe' });
            out.push({ kind: 'say', text: LINES.wobbly, priority: 'normal' });
          }
        }
      }
    }
    return out;
  }

  private squatBaseline() {
    const b = this.base;
    return {
      hipY: b?.hipY ?? this.cal.hipStandY,
      hipX: b?.hipX ?? this.cal.centerX,
      kneeY: b?.kneeY ?? this.cal.kneeStandY,
      LL: this.cal.LL,
      HW: this.cal.HW,
      aspect: this.aspectRef.v,
      leftDir: this.cal.leftDir,
    };
  }

  private toBasket(t: number, quiet = false): RoundEffect[] {
    this.setStage('basket', t);
    this.landing = null;
    this.landingDoneAt = null;
    this.squat = new SquatTracker(t, this.squatBaseline());
    this.squatReachedAt = null;
    this.squatStuckSince = null;
    if (this.hud.cue !== 'breeze') this.setCue('squat', t, true);
    if (quiet) return [];
    const line = this.firstSquatSaid ? LINES.squatNext : LINES.squatFirst;
    this.firstSquatSaid = true;
    return [{ kind: 'say', text: line, priority: 'normal' }];
  }

  private stepBasket(t: number, lm: readonly Lm[]): RoundEffect[] {
    const out: RoundEffect[] = [];
    const squat = this.squat as SquatTracker;
    for (const e of squat.step(t, lm)) {
      if (e.kind === 'basket') {
        this.squatReachedAt = t;
        if (!this.rec.snatched) {
          this.rec.inBasket = true;
          this.held = 'none';
          this.hud.basket++;
          this.hud.basketKey++;
        }
        out.push({ kind: 'sfx', name: 'basket' });
        this.setCue('standUp', t);
        if (!this.standTallSaid) {
          this.standTallSaid = true;
          out.push({ kind: 'say', text: LINES.standTall, priority: 'normal' });
        }
      } else if (e.kind === 'thighPush') {
        const fromBasket = this.rec.inBasket && !this.rec.snatched;
        out.push(...this.stumble('thighPush', t));
        this.setCue('noThighs', t);
        out.push({ kind: 'say', text: fromBasket ? LINES.snatchedBasket : LINES.noThighs, priority: 'high' });
      } else if (e.kind === 'shallow') {
        out.push(...this.nudgeLower(t));
      } else if (e.kind === 'stood') {
        out.push(...this.finishMango(t));
        return out;
      }
    }
    if (this.stage !== 'basket') return out;

    // Stuck part-way down (a brief bob does not reset it; standing up does).
    if (!squat.reached && squat.depth >= STUCK_DEPTH) {
      this.squatStuckSince ??= t;
      if (t - this.squatStuckSince >= ROUND.SHALLOW_NUDGE_MS) {
        this.squatStuckSince = t;
        out.push(...this.nudgeLower(t));
      }
    } else if (squat.reached || squat.depth < STUCK_RESET_DEPTH) {
      this.squatStuckSince = null;
    }

    if (!squat.reached && t - this.stageAt >= ROUND.SQUAT_TIMEOUT_MS) {
      out.push(...this.stumble('squatNotFinished', t));
      out.push({ kind: 'say', text: LINES.notFinished, priority: 'high' });
      out.push(...this.finishMango(t));
    } else if (squat.reached && this.squatReachedAt !== null && t - this.squatReachedAt >= ROUND.SQUAT_STAND_TIMEOUT_MS) {
      out.push(...this.finishMango(t));
    }
    return out;
  }

  private nudgeLower(t: number): RoundEffect[] {
    if (t - this.lastLowerAt < 3000) return [];
    this.lastLowerAt = t;
    this.setCue('lower', t);
    return [{ kind: 'sfx', name: 'lower' }, { kind: 'say', text: LINES.lower, priority: 'normal' }];
  }

  private finishMango(t: number): RoundEffect[] {
    this.fileRecord(t);
    const out: RoundEffect[] = [];
    if (this.idx + 1 >= this.script.reps) {
      this.setStage('ending', t);
      const all = this.records.length === this.script.reps && this.records.every(r => r.golden && r.inBasket);
      this.hud.allGolden = all;
      this.hud.beat = 'ending';
      this.hud.cue = null;
      out.push({ kind: 'sfx', name: 'finale' });
      out.push({ kind: 'say', text: all ? this.script.endingLineAll : this.script.endingLineSome, priority: 'high' });
      return out;
    }
    this.setStage('breath', t);
    this.setCue('breath', t, true);
    out.push({ kind: 'say', text: LINES.breath, priority: 'normal' });
    return out;
  }

  private stepBreath(t: number): RoundEffect[] {
    const left = this.script.breathMs - (t - this.stageAt);
    this.hud.breathSecs = Math.max(0, Math.ceil(left / 1000));
    if (left > 0) return [];
    this.idx++;
    this.retries = 0;
    this.rec = emptyRecord(this.idx + 1);
    this.hud.mango = this.idx + 1;
    this.hud.cue = null;
    this.held = 'none';
    this.toReady(t);
    return [];
  }

  // -------------------------------------------------------------------------
  // Bookkeeping
  // -------------------------------------------------------------------------

  private fileRecord(t: number): void {
    const squat = this.squat;
    if (squat && this.stage === 'basket') {
      const r = squat.result();
      if (r.maxDepth >= 0.3 || r.reached) {
        this.rec.squatDepthPct = Math.round(Math.max(0, r.maxDepth) * 100);
        this.rec.squatShiftPct = Math.round(r.shiftHW * 100);
      }
      this.rec.squat = r.reached ? (r.thighPush ? 'thighPush' : 'clean') : (r.maxDepth >= 0.3 || this.rec.squat === 'notFinished' ? 'notFinished' : 'notStarted');
      if (!r.reached && this.stumbleLog.some(s => s.mango === this.rec.mango && s.type === 'squatNotFinished')) this.rec.squat = 'notFinished';
    }
    this.rec.points = this.pointsFor(this.rec);
    const code = this.rec.snatched || !this.rec.inBasket ? 's' : this.rec.golden ? 'g' : 'r';
    this.hud.pips += code;
    this.records.push(this.rec);
    this.squat = null;
    void t;
  }

  private pointsFor(r: MangoRecord): number {
    const scale = MANGO_SCORE_CEILING / (this.script.reps * 40);
    return Math.round((LANDING_POINTS[r.landing] + SQUAT_POINTS[r.squat]) * scale * 10) / 10;
  }

  private stumble(type: MangoStumbleType, t: number): RoundEffect[] {
    this.stumbleLog.push({ t: round1(this.elapsedSec(t)), type, mango: this.rec.mango });
    this.hud.stumbles++;
    if (type === 'squatNotFinished') this.rec.squat = 'notFinished';
    if (this.rec.snatched) return [{ kind: 'sfx', name: 'monkey' }];
    // A monkey takes it: from the hands, or from the basket if it already went in.
    this.rec.snatched = true;
    this.rec.golden = false;
    const inBasket = this.rec.inBasket;
    if (inBasket) {
      this.rec.inBasket = false;
      this.hud.basket = Math.max(0, this.hud.basket - 1);
    }
    this.held = 'none';
    this.hud.snatched++;
    this.hud.snatchKey++;
    this.hud.snatchFrom = inBasket ? 'basket' : 'hands';
    const out: RoundEffect[] = [{ kind: 'sfx', name: 'monkey' }];
    if (type === 'oneFootFirst' || type === 'stepOnLanding') {
      this.setCue('snatched', t);
      out.push({ kind: 'say', text: LINES.snatchedLanding, priority: 'high' });
    } else if (type === 'squatNotFinished') {
      this.setCue('snatched', t);
    }
    return out;
  }

  private setStage(stage: MangoStage, t: number): void {
    this.stage = stage;
    this.stageAt = t;
    this.hud.stage = stage;
    if (stage !== 'breath') this.hud.breathSecs = 0;
  }

  private setCue(cue: Exclude<MangoCue, null>, t: number, persistent = false): void {
    this.hud.cue = cue;
    this.hud.cueId++;
    this.cueUntil = persistent ? Number.POSITIVE_INFINITY : t + ROUND.CUE_MS;
  }

  // -------------------------------------------------------------------------
  // For the engine's drawing
  // -------------------------------------------------------------------------

  drawState(t: number): MangoDrawState {
    const LL = this.cal.LL;
    let target: MangoDrawState['target'] = null;
    if ((this.stage === 'pluck' || this.stage === 'air') && this.base && !(this.jump?.plucked)) {
      target = {
        x: this.base.hipX,
        y: this.reachNow(this.base) - MANGO_ABOVE_REACH_LL * LL,
        r: MANGO_RADIUS_LL * LL,
        glow: this.stage === 'pluck',
      };
    }
    return {
      target,
      held: this.held,
      holdFrac: this.stage === 'landing' && this.landing && this.landingDoneAt === null ? this.landing.holdFrac(t) : null,
      depth: this.stage === 'basket' && this.squat ? this.squat.depth : null,
      floorY: this.base ? (this.base.floorL + this.base.floorR) / 2 : null,
      standHipY: this.base?.hipY ?? this.cal.hipStandY,
      standKneeY: this.base?.kneeY ?? this.cal.kneeStandY,
    };
  }

  /** The beat for the caption card. */
  get beat(): MangoBeat {
    return this.hud.beat;
  }
}
