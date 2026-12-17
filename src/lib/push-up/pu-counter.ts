/**
 * pu-counter.ts — reads push-ups ("dands") from the elbow angle and the line
 * of the body, for every Push-up Test level. Pure: no DOM, no clock of its
 * own (the caller passes the time).
 *
 * The rules (Code X p.158–160, Build Spec B5):
 *   - lower until the elbows reach 90°, then push back up to straight arms;
 *   - the body stays straight (L1: "Body straight; elbows reach 90°");
 *   - x counts the push-ups whose elbows reached 90°; y, the depth, is the
 *     push-ups reaching 90° ÷ all push-ups;
 *   - "form breaks" (reported, Code X p.158): hip sag or pike, or a short
 *     bottom position.
 *
 * How the angle is read:
 *
 *   unknown ─(arms seen straight)→ top ─(bends past START)→ lowering
 *   lowering ─(opens TURN past its smallest)→ rising
 *   rising ─(straight again)→ top        the push-up is judged here
 *   rising ─(goes back down before straight)→ lowering   (the same push-up)
 *
 * A push-up is judged as the arms come back to straight ("push all the way
 * back up", Build Spec B5 story: "each push-up that reaches a right angle at
 * the elbow and pushes all the way up beats the dhol once"):
 *   - its smallest angle at or under DEPTH_DEG, the body straight: a "dand"
 *     (counted);
 *   - at or under DEPTH_DEG, the body bent through it: "bent" (reached 90°,
 *     so it is deep; not counted, a form break) [my reading of "Body
 *     straight" as a rule of the count];
 *   - bent less than that: "shallow" (a push-up, not deep; a form break);
 *   - bent less than SHALLOW_BEND_DEG past straight: not a push-up at all
 *     (a sway, or the camera's noise).
 *
 * Choices the source leaves open [added]:
 *   - 90° as the camera reads it: the pose model reads joint angles to about
 *     4–7° (Build Spec A8, Stenum 2021), and seen from the side the forearm
 *     is a little foreshortened at the bottom. A push-up counts as reaching a
 *     right angle at 100° or less (DEPTH_DEG): the error allowance and a
 *     little more, so a true 90° is never missed.
 *   - "straight" is set from the arms as they rested on the wall at the
 *     camera check: 15° short of it, never under 135° nor over 155°.
 *   - the body is "bent" when the angle at the hip closes more than BEND_DEG
 *     from how the player stood at the camera check, for BEND_MS.
 */

/** A right angle at the elbow, as the camera reads it (90° plus the reading error allowance). */
export const DEPTH_DEG = 100;
/** Straight, at most and at least (the level is set from the arms at rest on the wall). */
export const TOP_MAX_DEG = 155;
export const TOP_MIN_DEG = 135;
/** Straight is this much short of the arms at rest. */
export const TOP_BELOW_REST_DEG = 15;
/** A push-up starts when the elbow bends this much past straight. */
export const START_BELOW_TOP_DEG = 12;
/** A push-up must bend at least this far past straight to be a push-up at all. */
export const SHALLOW_BEND_DEG = 22;
/** The lowering has turned back up when the angle opens this much past its smallest. */
export const TURN_DEG = 12;
/** The body line closing this far from the camera check's, held BEND_MS, is a bent body. */
export const BEND_DEG = 24;
export const BEND_MS = 250;
/** Out of sight this long, a push-up under way is dropped (not counted). */
export const LOST_REP_MS = 700;

export type DandEventKind = 'dand' | 'shallow' | 'bent' | 'shortTop';

export interface DandEvent {
  kind: DandEventKind;
  /** When, on the caller's clock (ms). */
  t: number;
  /** The smallest elbow angle of the push-up, degrees. */
  minAngle: number;
  /** The most the body line closed from the camera check's, degrees (0 when never read). */
  bendDeg: number;
}

/** One frame's reading, or null when the arm is not seen. */
export interface DandSample {
  /** Elbow angle, degrees (null when unreadable this frame). */
  angle: number | null;
  /** The body line at the hip, degrees (null when not read this frame). */
  body: number | null;
}

export type DandState = 'unknown' | 'top' | 'lowering' | 'rising';

export interface DandCounterOptions {
  /** The elbow angle with the hands on the wall and the arms straight, at the camera check. */
  restAngle: number;
  /** The body line as the player stood at the camera check (null when it could not be read). */
  restBody: number | null;
  /** How far the body line may close before the body is "bent", and for how long (default BEND_DEG, BEND_MS). */
  bendDeg?: number;
  bendMs?: number;
}

export interface DandTally {
  /** Push-ups to 90° with the body straight: the count. */
  dands: number;
  /** Push-ups that did not reach 90°. */
  shallow: number;
  /** Push-ups that reached 90° with the body bent. */
  bent: number;
  /** Times the arms went back down before they were straight (said, not counted). */
  shortTops: number;
  /** The most bent and the straightest the elbow was read, degrees (null if never read). */
  deepest: number | null;
  straightest: number | null;
}

/** All the push-ups the counter judged. */
export function allPushUps(t: Pick<DandTally, 'dands' | 'shallow' | 'bent'>): number {
  return t.dands + t.shallow + t.bent;
}

/** The push-ups whose elbows reached 90° (the depth's numerator). */
export function deepPushUps(t: Pick<DandTally, 'dands' | 'bent'>): number {
  return t.dands + t.bent;
}

/** "Straight" for arms that rested on the wall at `restAngle`. */
export function topDegFor(restAngle: number): number {
  const d = (Number.isFinite(restAngle) ? restAngle : 165) - TOP_BELOW_REST_DEG;
  return Math.max(TOP_MIN_DEG, Math.min(TOP_MAX_DEG, d));
}

export class DandCounter {
  readonly topDeg: number;
  readonly startDeg: number;
  private state: DandState = 'unknown';
  private minAngle = 180;
  private maxRise = 0;
  private bendMax = 0;
  private bentSince: number | null = null;
  private bentRep = false;
  private hinted = false;
  private lostSince: number | null = null;
  private tally: DandTally = { dands: 0, shallow: 0, bent: 0, shortTops: 0, deepest: null, straightest: null };

  constructor(private readonly opts: DandCounterOptions) {
    this.topDeg = topDegFor(opts.restAngle);
    this.startDeg = this.topDeg - START_BELOW_TOP_DEG;
  }

  /** Where the push-up is. */
  get phase(): DandState {
    return this.state;
  }

  /** True while a push-up is under way. */
  get inRep(): boolean {
    return this.state === 'lowering' || this.state === 'rising';
  }

  /** The body bent in the push-up under way (for the picture). */
  get bentNow(): boolean {
    return this.bentRep;
  }

  /** The counts so far. */
  counts(): Readonly<DandTally> {
    return this.tally;
  }

  /** A pause, or the arm lost: the push-up under way is dropped; the next one starts from straight arms. */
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
  update(t: number, s: DandSample | null): DandEvent | null {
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
        if (a >= this.topDeg) this.state = 'top';
        return null;
      case 'top':
        if (a < this.startDeg) {
          this.clearRep();
          this.state = 'lowering';
          this.minAngle = a;
          this.trackBody(t, s.body);
        }
        return null;
      case 'lowering':
        this.minAngle = Math.min(this.minAngle, a);
        this.trackBody(t, s.body);
        if (a >= this.minAngle + TURN_DEG) {
          this.state = 'rising';
          this.maxRise = a;
        }
        return this.judgeIfStraight(t, a);
      case 'rising': {
        this.trackBody(t, s.body);
        const ev = this.judgeIfStraight(t, a);
        if (ev || this.state !== 'rising') return ev;
        this.maxRise = Math.max(this.maxRise, a);
        if (a <= this.maxRise - TURN_DEG) {
          // Back down before the arms were straight: the same push-up goes on.
          this.state = 'lowering';
          this.minAngle = Math.min(this.minAngle, a);
          if (!this.hinted) {
            this.hinted = true;
            this.tally.shortTops++;
            return { kind: 'shortTop', t, minAngle: this.minAngle, bendDeg: this.bendMax };
          }
        }
        return null;
      }
    }
    return null;
  }

  /** Straight again: judge the push-up and go back to the top. */
  private judgeIfStraight(t: number, a: number): DandEvent | null {
    if (a < this.topDeg) return null;
    const min = this.minAngle;
    const bend = this.bendMax;
    const bentBody = this.bentRep;
    this.state = 'top';
    this.clearRep();
    if (min > this.topDeg - SHALLOW_BEND_DEG) return null;
    if (min > DEPTH_DEG) {
      this.tally.shallow++;
      return { kind: 'shallow', t, minAngle: min, bendDeg: bend };
    }
    if (bentBody) {
      this.tally.bent++;
      return { kind: 'bent', t, minAngle: min, bendDeg: bend };
    }
    this.tally.dands++;
    return { kind: 'dand', t, minAngle: min, bendDeg: bend };
  }

  private clearRep(): void {
    this.minAngle = 180;
    this.maxRise = 0;
    this.bendMax = 0;
    this.bentSince = null;
    this.bentRep = false;
    this.hinted = false;
  }

  private trackBody(t: number, body: number | null): void {
    const rest = this.opts.restBody;
    if (rest === null || body === null) {
      this.bentSince = null;
      return;
    }
    const closed = Math.max(0, rest - body);
    this.bendMax = Math.max(this.bendMax, closed);
    if (closed > (this.opts.bendDeg ?? BEND_DEG)) {
      if (this.bentSince === null) this.bentSince = t;
      if (t - this.bentSince >= (this.opts.bendMs ?? BEND_MS)) this.bentRep = true;
    } else {
      this.bentSince = null;
    }
  }
}
