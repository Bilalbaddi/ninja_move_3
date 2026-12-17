/**
 * curl-counter.ts — reads curls from the elbow angle, for every Arm Curl
 * level. Pure: no DOM, no clock of its own (the caller passes the time).
 *
 * The rules (Code X p.130, Build Spec B4 L2, which Level 1 practises):
 *   - a curl goes from straight to fully bent; the upper arm stays still;
 *   - a curl that does not reach full bend, or a swinging upper arm, is a
 *     partial curl;
 *   - a curl more than halfway up when the 30 s end still counts.
 *
 * How the angle is read:
 *
 *   unknown ─(arm seen straight)→ down ─(bends past START)→ lifting
 *   lifting ─(reaches FULL, upper arm still)→ top     (a full curl: "pour")
 *   lifting ─(reaches FULL, upper arm swung)→ top     (a swung curl: "splash")
 *   lifting ─(turns back down from part way)→ lowering (a half lift: "dribble")
 *   top / lowering ─(straight again)→ down
 *
 * A full curl is counted the moment the arm reaches full bend, so the pour
 * lands as the hand reaches the shoulder; the arm must then come back down
 * straight before the next curl can count ("from straight to fully bent").
 * A swing is judged on the way up, where it does the lifting.
 *
 * "Straight" is set from the arm as it hung at the camera check: 15° short of
 * it, never under 135° nor over 150°, so a camera that reads a hanging arm at
 * 160° is not asked for 175°.
 */

/** Fully bent: the elbow angle at or under this. */
export const FULL_DEG = 75;
/** Halfway up: at or under this a lift is a half lift (and counts if the 30 s end there). */
export const HALF_DEG = 110;
/** Straight, at most and at least (the level is set from the arm at rest). */
export const DOWN_MAX_DEG = 150;
export const DOWN_MIN_DEG = 135;
/** Straight is this much short of the arm at rest. */
export const DOWN_BELOW_REST_DEG = 15;
/** A curl starts when the elbow bends this much past straight. */
export const START_BELOW_DOWN_DEG = 12;
/** A lift has turned back down when the angle opens this much past its smallest. */
export const TURN_DEG = 15;
/** The upper arm swinging forward (or back) of where it hung, degrees, held SWING_MS. */
export const SWING_FWD_DEG = 38;
export const SWING_BACK_DEG = 40;
/** The trunk rocking from where it sat, degrees, held SWING_MS. */
export const ROCK_DEG = 20;
export const SWING_MS = 150;
/** Out of sight this long, a curl under way is dropped (not counted). */
export const LOST_REP_MS = 700;

export type CurlEventKind = 'pour' | 'splash' | 'dribble' | 'late' | 'shortBottom';

export interface CurlEvent {
  kind: CurlEventKind;
  /** When, on the caller's clock (ms). */
  t: number;
  /** The smallest elbow angle of the lift, degrees. */
  minAngle: number;
  /** For a splash: what swung. */
  swing?: 'elbow' | 'rock';
}

/** One frame's reading of the arm, or null when it is not seen. */
export interface CurlSample {
  /** Elbow angle, degrees (null when unreadable this frame). */
  angle: number | null;
  /** Upper arm against the trunk, degrees, forward positive. */
  upperArm: number;
  /** Trunk lean, degrees, forward positive. */
  lean: number;
}

export type CurlState = 'unknown' | 'down' | 'lifting' | 'top' | 'lowering';

export interface CurlCounterOptions {
  /** The elbow angle with the arm hanging at the camera check. */
  restAngle: number;
  /** The upper arm against the trunk with the arm hanging. */
  restUpperArm: number;
  /** The trunk lean as the player sat. */
  restLean: number;
}

export interface CurlTally {
  pours: number;
  splashes: number;
  dribbles: number;
  /** 1 when a curl more than halfway up at the end was counted. */
  late: number;
  /** Times the arm went back up without straightening. */
  shortBottoms: number;
  /** The most bent and the straightest the elbow was read, degrees (null if never read). */
  deepest: number | null;
  straightest: number | null;
}

/** "Straight" for an arm that hung at `restAngle`. */
export function downDegFor(restAngle: number): number {
  const d = (Number.isFinite(restAngle) ? restAngle : 165) - DOWN_BELOW_REST_DEG;
  return Math.max(DOWN_MIN_DEG, Math.min(DOWN_MAX_DEG, d));
}

export class CurlCounter {
  readonly downDeg: number;
  readonly startDeg: number;
  private state: CurlState = 'unknown';
  private minAngle = 180;
  private maxAngle = 0;
  private swungSince: number | null = null;
  private swung: 'elbow' | 'rock' | null = null;
  private dribbled = false;
  private hinted = false;
  private lostSince: number | null = null;
  private tally: CurlTally = { pours: 0, splashes: 0, dribbles: 0, late: 0, shortBottoms: 0, deepest: null, straightest: null };

  constructor(private readonly opts: CurlCounterOptions) {
    this.downDeg = downDegFor(opts.restAngle);
    this.startDeg = this.downDeg - START_BELOW_DOWN_DEG;
  }

  /** Where the curl is. */
  get phase(): CurlState {
    return this.state;
  }

  /** The counts so far. */
  counts(): Readonly<CurlTally> {
    return this.tally;
  }

  /** True while a lift is under way that has not reached full bend. */
  get lifting(): boolean {
    return this.state === 'lifting';
  }

  /** A pause, or the arm lost: the curl under way is dropped; the next one starts from straight. */
  reset(): void {
    this.state = 'unknown';
    this.clearRep();
    this.lostSince = null;
  }

  /**
   * Read one frame. Returns what happened on it, or null.
   *
   * @param t The caller's clock, ms.
   * @param s This frame's reading, or null when the arm is not seen.
   */
  update(t: number, s: CurlSample | null): CurlEvent | null {
    if (!s || s.angle === null) {
      if (this.lostSince === null) this.lostSince = t;
      if (t - this.lostSince >= LOST_REP_MS && this.state !== 'unknown') {
        this.state = 'unknown';
        this.clearRep();
      }
      return null;
    }
    this.lostSince = null;
    const a = s.angle;
    this.tally.deepest = this.tally.deepest === null ? a : Math.min(this.tally.deepest, a);
    this.tally.straightest = this.tally.straightest === null ? a : Math.max(this.tally.straightest, a);

    switch (this.state) {
      case 'unknown':
        if (a >= this.downDeg) this.state = 'down';
        return null;
      case 'down':
        if (a < this.startDeg) {
          this.clearRep();
          this.state = 'lifting';
          this.minAngle = a;
          this.trackSwing(t, s);
        }
        return null;
      case 'lifting': {
        this.minAngle = Math.min(this.minAngle, a);
        this.trackSwing(t, s);
        if (a <= FULL_DEG) {
          this.state = 'top';
          this.maxAngle = a;
          if (this.swung) {
            this.tally.splashes++;
            return { kind: 'splash', t, minAngle: this.minAngle, swing: this.swung };
          }
          this.tally.pours++;
          return { kind: 'pour', t, minAngle: this.minAngle };
        }
        if (a >= this.downDeg) {
          // Back to straight without a turn we saw: a half lift if it got halfway.
          const half = this.minAngle <= HALF_DEG && !this.dribbled;
          const min = this.minAngle;
          this.state = 'down';
          this.clearRep();
          if (half) {
            this.tally.dribbles++;
            return { kind: 'dribble', t, minAngle: min };
          }
          return null;
        }
        if (a >= this.minAngle + TURN_DEG) {
          // Turned back down from part way.
          this.state = 'lowering';
          this.maxAngle = a;
          if (this.minAngle <= HALF_DEG) {
            this.dribbled = true;
            this.tally.dribbles++;
            return { kind: 'dribble', t, minAngle: this.minAngle };
          }
        }
        return null;
      }
      case 'top':
      case 'lowering': {
        if (a >= this.downDeg) {
          this.state = 'down';
          this.clearRep();
          return null;
        }
        this.maxAngle = Math.max(this.maxAngle, a);
        // Going back up before the arm was straight: say so once a curl.
        if (!this.hinted && this.state === 'top' && this.maxAngle > FULL_DEG + TURN_DEG && a <= this.maxAngle - TURN_DEG) {
          this.hinted = true;
          this.tally.shortBottoms++;
          return { kind: 'shortBottom', t, minAngle: this.minAngle };
        }
        return null;
      }
    }
    return null;
  }

  /**
   * The 30 s are up: a curl more than halfway up and not yet counted counts
   * (Code X p.130). Returns the event, or null.
   */
  finish(t: number): CurlEvent | null {
    if (this.state === 'lifting' && this.minAngle <= HALF_DEG && !this.swung) {
      this.tally.pours++;
      this.tally.late = 1;
      const ev: CurlEvent = { kind: 'late', t, minAngle: this.minAngle };
      this.state = 'top';
      return ev;
    }
    return null;
  }

  private clearRep(): void {
    this.minAngle = 180;
    this.maxAngle = 0;
    this.swungSince = null;
    this.swung = null;
    this.dribbled = false;
    this.hinted = false;
  }

  private trackSwing(t: number, s: CurlSample): void {
    if (this.swung) return;
    const d = s.upperArm - this.opts.restUpperArm;
    const elbow = d > SWING_FWD_DEG || d < -SWING_BACK_DEG;
    const rock = Math.abs(s.lean - this.opts.restLean) > ROCK_DEG;
    if (elbow || rock) {
      if (this.swungSince === null) this.swungSince = t;
      if (t - this.swungSince >= SWING_MS) this.swung = elbow ? 'elbow' : 'rock';
    } else {
      this.swungSince = null;
    }
  }
}
