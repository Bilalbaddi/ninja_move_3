/**
 * kathak-stumbles.ts — the four stumbles of the source document, their
 * thresholds, and the log entry each one leaves.
 *
 * Extra steps and stopped mid-turn are decided by the settle and turn trackers;
 * this module owns stepped sideways and touched the support, and the rule that
 * each type counts at most once per turn. Pure.
 */
import { IDX, ankleMidX, round1, shoulderMidX, shoulderMidY, vis, type Lm } from './kathak-geometry';

export type StumbleType = 'extra-steps' | 'side-step' | 'stopped-mid-turn' | 'support';

/** The raw-data key that counts each stumble type. */
export const STUMBLE_KEY: Record<StumbleType, 'stumbleExtraSteps' | 'stumbleSideStep' | 'stumbleStoppedMidTurn' | 'stumbleSupport'> = {
  'extra-steps': 'stumbleExtraSteps',
  'side-step': 'stumbleSideStep',
  'stopped-mid-turn': 'stumbleStoppedMidTurn',
  support: 'stumbleSupport',
};

/**
 * How far into the turn a stumble happened: quarters gained so far, after the
 * stop, on the way back, or at the change of direction of a turn that reverses.
 */
export type StumbleQuarter = number | 'after-stop' | 'return' | 'change';

export interface StumbleEntry {
  type: StumbleType;
  /** Round-clock time, seconds with one decimal. */
  atSec: number;
  /** Turn slot number, 1-based. */
  turn: number;
  quarter: StumbleQuarter;
}

/** Stepped sideways: the ankle mid-point more than this from where the turn began, in LL. */
export const SIDE_STEP_LL = 0.35; // beyond the painted circle's half width with room to spare
/** The nearest petals glow as a warning past this, in LL. */
export const SIDE_GLOW_LL = 0.25;
/** Support: a wrist at least this visible ... */
export const SUPPORT_MIN_VIS = 0.5;
/** ... more than this share of SW0 sideways from the shoulder mid-point ... */
export const SUPPORT_OUT_SW = 1.2; // a hand resting by the thigh never reaches this far out
/** ... at least this share of TR below the shoulder line ... */
export const SUPPORT_BELOW_TR = 0.5; // a chair back sits about hip height
/** ... nearly still (slower than this, LL per second) ... */
export const SUPPORT_MAX_SPEED_LL = 0.3;
/** ... for this long. */
export const SUPPORT_MS = 500; // a brush of the arm is not a touch; a resting hand is
/** Wrist speed is measured over this window. */
const SPEED_WINDOW_MS = 150;

interface WristSample { t: number; x: number; y: number }

export class StumbleDetector {
  private fired = new Set<StumbleType>();
  private originX = 0;
  private supportSince: number | null = null;
  private wrists: [WristSample[], WristSample[]] = [[], []];
  /** Distance of the ankle mid-point from where the turn began, in LL. */
  sideLL = 0;
  /** The same, signed along raw screen x (for the petal glow). */
  sideSigned = 0;

  constructor(
    private readonly LL: number,
    private readonly SW0: number,
    private readonly TR: number,
    private readonly aspect: number,
  ) {}

  /** Start a new turn (or return): clears the once-per-turn rule and the origin. */
  begin(lm: readonly Lm[] | null): void {
    this.fired.clear();
    this.supportSince = null;
    this.wrists = [[], []];
    this.sideLL = 0;
    this.sideSigned = 0;
    if (lm) this.originX = ankleMidX(lm) * this.aspect;
  }

  has(type: StumbleType): boolean {
    return this.fired.has(type);
  }

  /** Types fired in this turn so far. */
  count(): number {
    return this.fired.size;
  }

  /**
   * Record a stumble once per turn. Returns the log entry, or null when this
   * type was already counted in this turn.
   */
  record(type: StumbleType, t: number, turn: number, quarter: StumbleQuarter): StumbleEntry | null {
    if (this.fired.has(type)) return null;
    this.fired.add(type);
    return { type, atSec: round1(t / 1000), turn, quarter };
  }

  /** Stepped-sideways test for this frame. */
  sideStep(lm: readonly Lm[]): boolean {
    this.sideSigned = (ankleMidX(lm) * this.aspect - this.originX) / this.LL;
    this.sideLL = Math.abs(this.sideSigned);
    return this.sideLL > SIDE_STEP_LL;
  }

  /** Support test for this frame: true once a wrist has rested out to the side for SUPPORT_MS. */
  support(t: number, lm: readonly Lm[]): boolean {
    let touching = false;
    const midX = shoulderMidX(lm) * this.aspect;
    const below = shoulderMidY(lm) + SUPPORT_BELOW_TR * this.TR;
    const idx = [IDX.L_WRIST, IDX.R_WRIST];
    for (let k = 0; k < 2; k++) {
      const w = lm[idx[k]];
      const hist = this.wrists[k];
      const x = w.x * this.aspect;
      hist.push({ t, x, y: w.y });
      while (hist.length > 1 && t - hist[0].t > SPEED_WINDOW_MS) hist.shift();
      if (vis(w) < SUPPORT_MIN_VIS) continue;
      if (Math.abs(x - midX) <= SUPPORT_OUT_SW * this.SW0) continue;
      if (w.y < below) continue;
      const a = hist[0];
      const dt = (t - a.t) / 1000;
      const speed = dt > 0 ? Math.hypot(x - a.x, w.y - a.y) / dt : 0;
      if (speed >= SUPPORT_MAX_SPEED_LL * this.LL) continue;
      touching = true;
    }
    if (!touching) {
      this.supportSince = null;
      return false;
    }
    if (this.supportSince === null) this.supportSince = t;
    return t - this.supportSince >= SUPPORT_MS;
  }
}
