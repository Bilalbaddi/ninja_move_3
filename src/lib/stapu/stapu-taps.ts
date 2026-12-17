/**
 * stapu-taps.ts — the tap court and the attempt state machine, shared by every
 * Stapu level. Pure: fed one frame at a time on the play clock.
 *
 * The court is placed from the planted standing ankle in LL. How far each box
 * sits comes from a distance policy, so a level can grow the court without
 * touching this logic.
 */
import type { LegSide } from './stapu-geometry';

export type BoxId = 'side' | 'cross';
export type Outcome = 'clean' | 'slipped' | 'missed';
export type TapPhase = 'waiting' | 'reaching' | 'touched' | 'returning';

/** A box order decided as the leg goes (Level 2): the box for an attempt, or null when the leg is over. */
export interface BoxSource {
  boxAt(index: number): BoxId | null;
}

export interface DistancePolicy {
  /** Box centre distance from the planted ankle, LL. */
  nextDistance(box: BoxId, leg: LegSide): number;
  onOutcome(box: BoxId, leg: LegSide, outcome: Outcome): void;
}

/** Home: the free foot at floor level within this gap range, LL. */
export const HOME_G_MIN = 0;
export const HOME_G_MAX = 0.35; // feet under the hips sit around 0.2 LL apart
/** Half-width of a box, LL. A touch counts from the near edge outward. */
export const BOX_HALF_LL = 0.1;
/** Level 1's bigger boxes: readable from three metres, and a forgiving reach. */
export const L1_BOX_HALF_LL = 0.14; // spans 0.36-0.64 LL around 0.5, still clear of home (<= 0.35)
/** Level 1's fixed box distance, LL. */
export const L1_BOX_DISTANCE = 0.5; // about half a leg length: a warm-up reach
/** At floor level in the touch zone this long = a touch. */
export const TOUCH_DWELL_MS = 60; // two frames, so a skim over the line is not a tap
/** The box lights this long after the last outcome. */
export const RELIGHT_MS = 500;
/** Free foot home this long = the attempt is over. */
export const HOME_SETTLE_MS = 150;
/** A reach that has not touched within this long is a miss. */
export const REACH_WINDOW_MS = 6000;
/** A clean tap is home within this long of the touch. */
export const CLEAN_RETURN_MS = 3000;
/** No reach this long after the box lights: cue the player. */
export const NO_REACH_CUE_MS = 6000;
/** No reach this long after the box lights: file a miss and move on. */
export const NO_REACH_MISS_MS = 12000;
/** An attempt still open this long after the reach is filed regardless, so the round never hangs. */
export const ATTEMPT_CAP_MS = 12000;

export const fixedDistancePolicy = (distance: number): DistancePolicy => ({
  nextDistance: () => distance,
  onOutcome: () => {},
});

export interface TapFrame {
  t: number;
  g: number;
  freeAtFloor: boolean;
  /** The standing foot is off the floor (the wrong foot is reaching). */
  standLifted: boolean;
  /** The open attempt already has a slip. */
  attemptSlipped: boolean;
}

export type TapEvent =
  | { kind: 'lit'; box: BoxId; distance: number }
  | { kind: 'reach'; box: BoxId }
  | { kind: 'touch'; box: BoxId; g: number }
  | { kind: 'outcome'; box: BoxId; outcome: Outcome; peakG: number | null; touched: boolean }
  | { kind: 'cue'; cue: 'tap' | 'otherFoot' };

export class StapuTapMachine {
  private readonly events: TapEvent[] = [];
  private leg: LegSide = 'right';
  private seq: readonly BoxId[] | BoxSource = [];
  private index = 0;
  private _phase: TapPhase = 'waiting';
  private _lit = false;
  private _distance = 0;
  private lastOutcomeT = 0;
  private litAt = 0;
  private cuedTap = false;
  private reachAt = 0;
  private touchAt: number | null = null;
  private touchSince: number | null = null;
  private homeSince: number | null = null;
  private peak = 0;
  private otherFootCued = false;

  private readonly boxHalf: number;

  constructor(private readonly policy: DistancePolicy, opts: { boxHalf?: number } = {}) {
    this.boxHalf = opts.boxHalf ?? BOX_HALF_LL;
  }

  /** Begin a leg: `attempts` boxes in the given order, or boxes from a source. */
  startLeg(leg: LegSide, sequence: readonly BoxId[] | BoxSource, t: number): void {
    this.leg = leg;
    this.seq = sequence;
    this.index = 0;
    this._phase = 'waiting';
    this._lit = false;
    this.lastOutcomeT = t;
    this.resetAttempt();
  }

  get phase(): TapPhase { return this._phase; }
  get lit(): boolean { return this._lit; }
  get distance(): number { return this._distance; }
  get box(): BoxId | null { return this.boxAtIndex(this.index); }
  get attemptIndex(): number { return this.index; }
  get done(): boolean { return this.boxAtIndex(this.index) === null; }

  private boxAtIndex(i: number): BoxId | null {
    const s = this.seq;
    if ('boxAt' in s) return s.boxAt(i);
    return i < s.length ? s[i] : null;
  }
  /** An attempt is open: from the reach until the foot is home. */
  get inAttempt(): boolean { return this._phase !== 'waiting'; }
  /** Ms since the touch, or null. */
  msSinceTouch(t: number): number | null { return this.touchAt === null ? null : t - this.touchAt; }

  /** The free foot is home (at floor level, 0 <= g <= 0.35). */
  static isHome(g: number, atFloor: boolean): boolean {
    return atFloor && g >= HOME_G_MIN && g <= HOME_G_MAX;
  }

  /** The free foot is at floor level in the touch zone of `box` at `distance`. */
  static inTouchZone(box: BoxId, distance: number, g: number, atFloor: boolean, half: number = BOX_HALF_LL): boolean {
    if (!atFloor) return false;
    const edge = distance - half;
    return box === 'side' ? g >= edge : g <= -edge;
  }

  step(f: TapFrame): readonly TapEvent[] {
    this.events.length = 0;
    const box = this.boxAtIndex(this.index);
    if (box === null) return this.events;
    const home = StapuTapMachine.isHome(f.g, f.freeAtFloor);

    if (this._phase === 'waiting') {
      if (!this._lit) {
        if (home && f.t - this.lastOutcomeT >= RELIGHT_MS) {
          this._lit = true;
          this._distance = this.policy.nextDistance(box, this.leg);
          this.litAt = f.t;
          this.events.push({ kind: 'lit', box, distance: this._distance });
        }
        return this.events;
      }
      if (!home) {
        this._phase = 'reaching';
        this.reachAt = f.t;
        this.events.push({ kind: 'reach', box });
      } else {
        if (f.standLifted) {
          if (!this.otherFootCued) {
            this.otherFootCued = true;
            this.events.push({ kind: 'cue', cue: 'otherFoot' });
          }
        } else this.otherFootCued = false;
        const idle = f.t - this.litAt;
        if (idle >= NO_REACH_MISS_MS) {
          this.file(f.t, box, 'missed', false);
        } else if (idle >= NO_REACH_CUE_MS && !this.cuedTap) {
          this.cuedTap = true;
          this.events.push({ kind: 'cue', cue: 'tap' });
        }
        return this.events;
      }
    }

    // An attempt is open.
    const inZone = StapuTapMachine.inTouchZone(box, this._distance, f.g, f.freeAtFloor, this.boxHalf);
    if (this.touchAt === null) {
      if (inZone) {
        this.touchSince ??= f.t;
        if (f.t - this.touchSince >= TOUCH_DWELL_MS) {
          this.touchAt = f.t;
          this._phase = 'touched';
          this.peak = Math.abs(f.g);
          this.events.push({ kind: 'touch', box, g: f.g });
        }
      } else this.touchSince = null;
    } else {
      if (inZone) {
        if (Math.abs(f.g) > this.peak) this.peak = Math.abs(f.g);
      } else if (this._phase === 'touched') {
        this._phase = 'returning';
      }
    }

    if (home) {
      this.homeSince ??= f.t;
      if (f.t - this.homeSince >= HOME_SETTLE_MS) {
        const touched = this.touchAt !== null;
        let outcome: Outcome;
        if (f.attemptSlipped) outcome = 'slipped';
        else if (!touched) outcome = 'missed';
        else outcome = this.homeSince - (this.touchAt as number) <= CLEAN_RETURN_MS ? 'clean' : 'slipped';
        this.file(f.t, box, outcome, touched);
        return this.events;
      }
    } else this.homeSince = null;

    const open = f.t - this.reachAt;
    if (this.touchAt === null && !f.attemptSlipped && open >= REACH_WINDOW_MS) {
      this.file(f.t, box, 'missed', false);
    } else if (open >= ATTEMPT_CAP_MS) {
      this.file(f.t, box, f.attemptSlipped ? 'slipped' : 'missed', this.touchAt !== null);
    }
    return this.events;
  }

  private file(t: number, box: BoxId, outcome: Outcome, touched: boolean): void {
    this.events.push({ kind: 'outcome', box, outcome, peakG: touched ? this.peak : null, touched });
    this.policy.onOutcome(box, this.leg, outcome);
    this.index++;
    this.lastOutcomeT = t;
    this._phase = 'waiting';
    this._lit = false;
    this.resetAttempt();
  }

  private resetAttempt(): void {
    this.touchAt = null;
    this.touchSince = null;
    this.homeSince = null;
    this.peak = 0;
    this.cuedTap = false;
    this.otherFootCued = false;
  }
}

/** Level 1's order on each leg: five rounds of side then cross. */
export const L1_SEQUENCE: readonly BoxId[] = Object.freeze(
  Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? 'side' : 'cross') as BoxId),
);
