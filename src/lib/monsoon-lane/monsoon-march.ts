/**
 * monsoon-march.ts — marching on the spot, knee by knee. Pure.
 *
 * Level 1 (First Showers) from the source: "I march on the spot, lifting each
 * knee above the flood water drawn on the screen." The camera faces the
 * player, and the knees rise and fall straight up and down, so their height
 * reads cleanly and neither leg hides behind the other.
 *
 *   the line   the water line is set from the hip and knee points measured
 *              standing: `lineFrac` of the way up from the kneecap to the hip
 *              (Level 1: a quarter). It is kept against the hips, not the
 *              floor, and scaled with the trunk, so a player who drifts a
 *              little toward or away from the phone keeps the same line. The
 *              hips' height and the body's size are eased over REF_TAU_MS, so
 *              the line holds still while the hips bob with each step.
 *   knee lift  how far each knee has risen, as a share of the way from where
 *              it stood to the hip (0 standing, 1 level with the hip).
 *   a step     a knee rising past STEP_KNEE_FRAC, or its ankle rising
 *              STEP_ANKLE_LL above the other ankle, held UP_CONFIRM_MS; it is
 *              over when the knee and the ankle are back down for
 *              DOWN_CONFIRM_MS. A step whose knee rose over the line (within
 *              CLEAR_FRAC of it, the knee point's own jitter) cleared it; one
 *              that never did stayed under the water.
 *   the spot   where the feet stood at the start. The feet averaged over
 *              SPOT_AVG_MS more than OFF_SPOT_LL sideways from it for
 *              OFF_SPOT_MS have wandered off the spot; back within
 *              BACK_ON_SPOT_LL, they are on it again.
 *   stumble    the hips lurching STUMBLE_LL sideways over the feet within
 *              STUMBLE_WINDOW_MS. Taken against the feet, so walking off the
 *              spot (the feet going along with the hips) is the drift, not a
 *              stumble as well.
 *
 * While a knee is up, the tracker also keeps the borrowed movement the source
 * names: the tilt of the shoulder-to-hip line (trunk lean) and of the line
 * between the hips (the lifted side's hip hitching up), each averaged over
 * BORROWED_WINDOW_MS before its peak is taken.
 */
import { IDX, ankleMidX, hipMidX, hipMidY, hipTiltDeg, shoulderMidX, shoulderMidY, trunkLeanDeg, type Lm, type Side } from './monsoon-geometry';

export const MARCH = {
  /** A step starts when a knee rises this share of the way to the hip ... */
  STEP_KNEE_FRAC: 0.15,
  /** ... or its ankle rises this far above the other ankle, LL ... */
  STEP_ANKLE_LL: 0.07,
  /** ... for this long, ms. */
  UP_CONFIRM_MS: 80,
  /** The step is over when the knee is back under this share ... */
  DOWN_KNEE_FRAC: 0.08,
  /** ... and the ankle under this, LL ... */
  DOWN_ANKLE_LL: 0.035,
  /** ... for this long, ms. */
  DOWN_CONFIRM_MS: 90,
  /** A knee whose peak reaches this share of the line's height has cleared it (the knee point's own jitter). */
  CLEAR_FRAC: 0.85,
  /** The hips' height and the body's size the line hangs from are eased over this long, ms. */
  REF_TAU_MS: 1200,
  /** The body's size against the one measured standing is kept within these. */
  SCALE_MIN: 0.8,
  SCALE_MAX: 1.25,
  /** Trunk lean and hip hitch are averaged over this window before their peak is taken, ms. */
  BORROWED_WINDOW_MS: 250,
  /** The feet are averaged over this long before their drift is read, ms. */
  SPOT_AVG_MS: 300,
  /** Off the spot: the feet this far sideways from where they started, LL ... */
  OFF_SPOT_LL: 0.3,
  /** ... for this long, ms ... */
  OFF_SPOT_MS: 400,
  /** ... and back on it once within this, LL. */
  BACK_ON_SPOT_LL: 0.18,
  /** A stumble: the hips lurch this far sideways over the feet ... */
  STUMBLE_LL: 0.14,
  /** ... within this long, ms ... */
  STUMBLE_WINDOW_MS: 300,
  /** ... the hips over the feet averaged over this long first, so the camera's own jitter is no lurch, ms. */
  STUMBLE_AVG_MS: 120,
  /** No second stumble this soon after one, ms. */
  STUMBLE_COOLDOWN_MS: 1500,
} as const;

export interface MarchBaseline {
  LL: number;
  aspect: number;
  leftDir: 1 | -1;
  /** Each knee's drop below the hip mid-point standing (raw y): the thigh on the screen. */
  kneeDropL: number;
  kneeDropR: number;
  /** The hip mid-point's height standing (raw y). */
  hipY: number;
  /** Shoulder mid-point to hip mid-point standing, frame-height units. */
  trunk: number;
  /** Right ankle y minus left ankle y standing (raw), removed from every ankle lift. */
  relBase: number;
  /** Where the feet stood: the ankle mid-point's raw x. */
  spotX: number;
  /** Hip-line tilt and trunk lean standing, degrees. */
  hipTilt0: number;
  lean0: number;
  /** The water line: this share of the way up from the kneecap to the hip. */
  lineFrac: number;
}

export interface MarchStep {
  foot: Side;
  /** When the knee started up, and when the foot was back down (play clock, ms). */
  startAt: number;
  endAt: number;
  /** The knee's highest point, as a share of the way from where it stood to the hip. */
  peakFrac: number;
  /** The knee rose over the water line. */
  cleared: boolean;
  /** Borrowed movement while the knee was up: trunk lean from standing, and the lifted side's hip hitching up, degrees. */
  leanDeg: number;
  hitchDeg: number;
}

export type MarchEvent =
  | { kind: 'lift'; foot: Side; at: number }
  | { kind: 'over'; foot: Side; at: number }
  | { kind: 'step'; step: MarchStep }
  | { kind: 'offSpot'; at: number; driftLL: number }
  | { kind: 'backOnSpot'; at: number }
  | { kind: 'stumble'; at: number };

/** One knee, for the drawing. */
export interface KneeNow {
  /** How far up it is, as a share of the way from where it stood to the hip. */
  frac: number;
  up: boolean;
  /** Up, and over the line. */
  over: boolean;
}

interface Leg {
  frac: number;
  ankle: number;
  up: boolean;
  upCand: number | null;
  downCand: number | null;
  startAt: number;
  peak: number;
  over: boolean;
  lean: number;
  hitch: number;
}

function freshLeg(): Leg {
  return { frac: 0, ankle: 0, up: false, upCand: null, downCand: null, startAt: 0, peak: 0, over: false, lean: 0, hitch: 0 };
}

interface Sample { t: number; v: number }

/** The mean of a window's values. */
function mean(s: readonly Sample[]): number {
  let a = 0;
  for (const x of s) a += x.v;
  return s.length ? a / s.length : 0;
}

function trim(s: Sample[], t: number, ms: number): void {
  while (s.length > 0 && t - s[0].t > ms) s.shift();
}

export class MarchTracker {
  readonly legs: Record<Side, Leg> = { left: freshLeg(), right: freshLeg() };
  /** The hips' height and the body's size the line hangs from, eased. */
  refHipY: number;
  scale = 1;
  /** The feet's sideways distance from the spot now, LL (averaged), and the largest so far. */
  drift = 0;
  maxDrift = 0;
  offSpot = false;

  private readonly kneeDrop: number;
  private lastT: number | null = null;
  private readonly lean: Sample[] = [];
  private readonly tilt: Sample[] = [];
  private readonly feet: Sample[] = [];
  private readonly offs: Sample[] = [];
  private readonly hips: Sample[] = [];
  private offSince: number | null = null;
  private stumbleAt = -Infinity;

  constructor(readonly base: MarchBaseline) {
    this.refHipY = base.hipY;
    this.kneeDrop = (base.kneeDropL + base.kneeDropR) / 2;
  }

  /** The thigh's drop on the screen now (raw y): standing knee to hip. */
  get thigh(): number {
    return this.kneeDrop * this.scale;
  }

  /** Where a standing knee is now (raw y). */
  get kneeStandY(): number {
    return this.refHipY + this.thigh;
  }

  /** The water line now (raw y). */
  get lineY(): number {
    return this.kneeStandY - this.base.lineFrac * this.thigh;
  }

  /** The knee lift that counts as over the line. */
  get clearAt(): number {
    return this.base.lineFrac * MARCH.CLEAR_FRAC;
  }

  knee(side: Side): KneeNow {
    const l = this.legs[side];
    return { frac: l.frac, up: l.up, over: l.frac >= this.clearAt };
  }

  /**
   * The camera lost the player, or the round paused: a step half seen is
   * dropped (never judged from the frames either side of the gap), and the
   * windows start again. The line and the spot are kept.
   */
  cancel(): void {
    this.legs.left = freshLeg();
    this.legs.right = freshLeg();
    this.lean.length = 0;
    this.tilt.length = 0;
    this.feet.length = 0;
    this.offs.length = 0;
    this.hips.length = 0;
    this.offSince = null;
    this.lastT = null;
  }

  /** One frame of smoothed landmarks at play-clock time `t`. */
  step(t: number, lm: readonly Lm[]): MarchEvent[] {
    const b = this.base;
    const out: MarchEvent[] = [];
    const dt = this.lastT === null ? 0 : Math.max(0, Math.min(250, t - this.lastT));
    this.lastT = t;

    // The reference the line hangs from: the hips' height and the trunk's size, eased.
    const hy = hipMidY(lm);
    const sx = (shoulderMidX(lm) - hipMidX(lm)) * b.aspect;
    const sy = shoulderMidY(lm) - hy;
    const trunk = Math.sqrt(sx * sx + sy * sy);
    const target = b.trunk > 0 ? Math.min(MARCH.SCALE_MAX, Math.max(MARCH.SCALE_MIN, trunk / b.trunk)) : 1;
    const k = dt > 0 ? 1 - Math.exp(-dt / MARCH.REF_TAU_MS) : 0;
    this.refHipY += (hy - this.refHipY) * k;
    this.scale += (target - this.scale) * k;

    // Each knee's lift, and each ankle's lift above the other foot.
    const thigh = this.thigh;
    const stand = this.kneeStandY;
    const rel = (lm[IDX.R_ANKLE].y - lm[IDX.L_ANKLE].y - b.relBase) / b.LL;
    const lift: Record<Side, number> = { left: Math.max(0, rel), right: Math.max(0, -rel) };
    const frac: Record<Side, number> = {
      left: thigh > 1e-6 ? (stand - lm[IDX.L_KNEE].y) / thigh : 0,
      right: thigh > 1e-6 ? (stand - lm[IDX.R_KNEE].y) / thigh : 0,
    };

    // Borrowed movement, averaged.
    this.lean.push({ t, v: trunkLeanDeg(lm, b.aspect, b.leftDir) - b.lean0 });
    this.tilt.push({ t, v: hipTiltDeg(lm, b.aspect) - b.hipTilt0 });
    trim(this.lean, t, MARCH.BORROWED_WINDOW_MS);
    trim(this.tilt, t, MARCH.BORROWED_WINDOW_MS);
    const leanNow = Math.abs(mean(this.lean));
    const tiltNow = mean(this.tilt);

    for (const side of ['left', 'right'] as const) {
      const l = this.legs[side];
      l.frac = frac[side];
      l.ankle = lift[side];
      if (!l.up) {
        const rising = l.frac >= MARCH.STEP_KNEE_FRAC || l.ankle >= MARCH.STEP_ANKLE_LL;
        if (!rising) {
          l.upCand = null;
          l.peak = 0;
          continue;
        }
        if (l.upCand === null) {
          l.upCand = t;
          l.peak = l.frac;
        }
        l.peak = Math.max(l.peak, l.frac);
        if (t - l.upCand < MARCH.UP_CONFIRM_MS) continue;
        l.up = true;
        l.startAt = l.upCand;
        l.upCand = null;
        l.downCand = null;
        l.over = false;
        l.lean = 0;
        l.hitch = 0;
        out.push({ kind: 'lift', foot: side, at: l.startAt });
      }
      // Up: the knee's peak, the line, the borrowed movement, and the way back down.
      l.peak = Math.max(l.peak, l.frac);
      if (!l.over && l.peak >= this.clearAt) {
        l.over = true;
        out.push({ kind: 'over', foot: side, at: t });
      }
      l.lean = Math.max(l.lean, leanNow);
      l.hitch = Math.max(l.hitch, side === 'left' ? tiltNow : -tiltNow);
      const down = l.frac < MARCH.DOWN_KNEE_FRAC && l.ankle < MARCH.DOWN_ANKLE_LL;
      if (!down) {
        l.downCand = null;
        continue;
      }
      l.downCand ??= t;
      if (t - l.downCand < MARCH.DOWN_CONFIRM_MS) continue;
      out.push({
        kind: 'step',
        step: {
          foot: side, startAt: l.startAt, endAt: l.downCand, peakFrac: l.peak, cleared: l.over,
          leanDeg: l.lean, hitchDeg: Math.max(0, l.hitch),
        },
      });
      this.legs[side] = freshLeg();
      this.legs[side].frac = frac[side];
      this.legs[side].ankle = lift[side];
    }

    // The spot: the feet, averaged, against where they stood.
    this.feet.push({ t, v: ankleMidX(lm) });
    trim(this.feet, t, MARCH.SPOT_AVG_MS);
    this.drift = (Math.abs(mean(this.feet) - b.spotX) * b.aspect) / b.LL;
    this.maxDrift = Math.max(this.maxDrift, this.drift);
    if (!this.offSpot) {
      if (this.drift > MARCH.OFF_SPOT_LL) {
        this.offSince ??= t;
        if (t - this.offSince >= MARCH.OFF_SPOT_MS) {
          this.offSpot = true;
          this.offSince = null;
          out.push({ kind: 'offSpot', at: t, driftLL: this.drift });
        }
      } else {
        this.offSince = null;
      }
    } else if (this.drift < MARCH.BACK_ON_SPOT_LL) {
      this.offSpot = false;
      out.push({ kind: 'backOnSpot', at: t });
    }

    // A lurch of the hips over the feet.
    this.offs.push({ t, v: hipMidX(lm) - ankleMidX(lm) });
    trim(this.offs, t, MARCH.STUMBLE_AVG_MS);
    this.hips.push({ t, v: mean(this.offs) });
    trim(this.hips, t, MARCH.STUMBLE_WINDOW_MS);
    let lo = Infinity;
    let hi = -Infinity;
    for (const s of this.hips) {
      lo = Math.min(lo, s.v);
      hi = Math.max(hi, s.v);
    }
    if (((hi - lo) * b.aspect) / b.LL >= MARCH.STUMBLE_LL && t - this.stumbleAt >= MARCH.STUMBLE_COOLDOWN_MS) {
      this.stumbleAt = t;
      out.push({ kind: 'stumble', at: t });
    }
    return out;
  }
}
