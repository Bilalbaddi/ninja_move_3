/**
 * monsoon-march-wave.ts — Level 3's wave: one knee held up while a scooter's
 * wave goes by, in the middle of the march. Pure.
 *
 * From the source document, Level 3 (High Tide): "A scooter passes and sends
 * a wave, so I wait with my foot in the air ... when each wave comes I hold
 * one knee up for 3 seconds before marching on. Four waves, two on each leg."
 * How the camera reads it: "Holds (Level 3): one ankle point staying clearly
 * above the other for 3 seconds, then side movement of the hip mid-point until
 * it is quiet." What the doctor sees: "time on one leg for each side, and
 * settling time when the foot comes down."
 *
 *   up        the asked foot is up when its ankle is UP_LL above the OTHER
 *             ankle, less the gap measured standing (the march's own ankle
 *             lift, so a drift toward the phone cannot fake it). Only the
 *             asked foot counts: the other one keeps marching or stands.
 *   a hold    the asked foot up, unbroken, timed from the moment it left the
 *             floor. Down for less than COMMIT_MS it was an ordinary marching
 *             step (the player had not heard the call yet): nothing is
 *             counted, and the call stands. Down after COMMIT_MS but before
 *             the hold asked for, it came down before the wave had passed.
 *   down      the asked ankle under DOWN_LL for DOWN_CONFIRM_MS (wider than
 *             the march's own, so a camera's jitter on a foot held up cannot
 *             read as a touchdown).
 *   held      up, unbroken, for the hold asked for (three seconds).
 *   settling  once held, the foot comes down: from the frame it touched down,
 *             the hip mid-point's sideways position is followed until it stays
 *             within QUIET_DRIFT_LL of one place for QUIET_MS; the time from
 *             touchdown to the start of that quiet is the settling time. Not
 *             quiet within SETTLE_MAX_MS: not settled (left out, never 0).
 *             Marching on at once is fine: an even march moves the hips
 *             sideways less than the quiet allows.
 */
import { IDX, hipMidX, round1, type Lm, type Side } from './monsoon-geometry';

export const WAVE = {
  /** The asked foot is up when its ankle is this far above the other ankle, LL ... */
  UP_LL: 0.07,
  /** ... and has come down when it is under this ... */
  DOWN_LL: 0.035,
  /** ... for this long, ms. */
  DOWN_CONFIRM_MS: 180,
  /** Up at least this long before coming down: a hold attempt, not a marching step, ms. */
  COMMIT_MS: 1200,
  /** The wave goes by anyway this long after it came, held or not, ms. */
  GIVE_UP_MS: 12000,
  /** Held: the foot has this long to come down before the wave is filed without a settling time, ms. */
  TOUCHDOWN_WAIT_MS: 5000,
  /** Settling: the hips quiet within this sideways, LL ... */
  QUIET_DRIFT_LL: 0.045,
  /** ... for this long, ms ... */
  QUIET_MS: 400,
  /** ... within this long of touchdown, or not settled, ms. */
  SETTLE_MAX_MS: 4000,
} as const;

export interface WaveHoldBaseline {
  LL: number;
  aspect: number;
  /** Right ankle y minus left ankle y standing (raw). */
  relBase: number;
  /** How long the knee must stay up, ms. */
  holdMs: number;
}

/**
 *   wait      the wave has come: lift the asked knee
 *   holding   the asked foot is up (committed once up COMMIT_MS)
 *   down      the hold is done: waiting for the foot to come down
 *   settling  the foot is down: following the hips until they are quiet
 *   over      the wave has passed and is filed
 */
export type WavePhase = 'wait' | 'holding' | 'down' | 'settling' | 'over';

export type WaveEvent =
  | { kind: 'commit'; at: number }
  | { kind: 'footDown'; at: number; heldMs: number }
  | { kind: 'held'; at: number }
  | { kind: 'over'; at: number };

/** The ankles' lift above each other, LL (as the march reads it). */
function liftOf(lm: readonly Lm[], side: Side, b: WaveHoldBaseline): number {
  const rel = (lm[IDX.R_ANKLE].y - lm[IDX.L_ANKLE].y - b.relBase) / b.LL;
  return side === 'left' ? rel : -rel;
}

export class WaveHold {
  phase: WavePhase = 'wait';
  /** The hold asked for was done, unbroken. */
  held = false;
  /** The foot came down after committing to a hold, before the wave had passed (at least once). */
  footDown = false;
  /** The longest unbroken time the foot was up in a committed hold, ms (at most the hold asked for). */
  longestMs = 0;
  /** From touchdown to quiet hips, ms; null when not (yet) settled. */
  settleMs: number | null = null;

  private upSince: number | null = null;
  private downSince: number | null = null;
  private committed = false;
  /** The camera lost the player: a foot already up when they are seen again was not seen going up, so its hold is not judged. */
  private afterGap = false;
  private unjudged = false;
  private heldAt = 0;
  private touchAt = 0;
  private cand: { t: number; x: number } | null = null;

  constructor(readonly foot: Side, readonly startAt: number, readonly base: WaveHoldBaseline) {}

  /** 0..1 through the hold while the foot is up; 1 once held. */
  holdFrac(t: number): number {
    if (this.held) return 1;
    if (this.phase !== 'holding' || this.upSince === null) return 0;
    return Math.max(0, Math.min(1, (t - this.upSince) / this.base.holdMs));
  }

  /** The asked foot is up now, in a hold that has gone on past COMMIT_MS. */
  get isCommitted(): boolean {
    return this.phase === 'holding' && this.committed;
  }

  /**
   * The camera lost the player, or the round paused: a hold half seen is
   * dropped (no foot-down is counted across the gap), and a settling under
   * way is left unknown.
   */
  cancel(t: number): WaveEvent[] {
    if (this.phase === 'holding' || this.phase === 'wait') {
      this.phase = 'wait';
      this.upSince = null;
      this.downSince = null;
      this.committed = false;
      this.afterGap = true;
      return [];
    }
    if (this.phase === 'down' || this.phase === 'settling') {
      this.phase = 'over';
      return [{ kind: 'over', at: t }];
    }
    return [];
  }

  step(t: number, lm: readonly Lm[]): WaveEvent[] {
    const out: WaveEvent[] = [];
    const b = this.base;
    const lift = liftOf(lm, this.foot, b);
    const afterGap = this.afterGap;
    this.afterGap = false;
    switch (this.phase) {
      case 'wait': {
        if (lift > WAVE.UP_LL) {
          this.phase = 'holding';
          this.upSince = t;
          this.downSince = null;
          this.committed = false;
          // Up on the first frame after a gap: it may have been up all along, so it can be held through but never counts as a foot down.
          this.unjudged = afterGap;
        } else if (t - this.startAt >= WAVE.GIVE_UP_MS) {
          this.phase = 'over';
          out.push({ kind: 'over', at: t });
        }
        return out;
      }
      case 'holding': {
        const since = this.upSince as number;
        if (lift < WAVE.DOWN_LL) {
          this.downSince ??= t;
          if (t - this.downSince < WAVE.DOWN_CONFIRM_MS) return out;
          const heldMs = Math.max(0, this.downSince - since);
          if (this.committed && !this.unjudged) {
            this.longestMs = Math.max(this.longestMs, Math.min(heldMs, b.holdMs));
            this.footDown = true;
            out.push({ kind: 'footDown', at: t, heldMs });
          }
          this.phase = 'wait';
          this.upSince = null;
          this.downSince = null;
          this.committed = false;
          // The wave goes by while the foot is down: a hold under way is never cut off.
          if (t - this.startAt >= WAVE.GIVE_UP_MS) {
            this.phase = 'over';
            out.push({ kind: 'over', at: t });
          }
          return out;
        }
        this.downSince = null;
        if (!this.committed && t - since >= WAVE.COMMIT_MS) {
          this.committed = true;
          out.push({ kind: 'commit', at: t });
        }
        if (t - since >= b.holdMs) {
          this.held = true;
          this.longestMs = b.holdMs;
          this.phase = 'down';
          this.heldAt = t;
          out.push({ kind: 'held', at: t });
        }
        return out;
      }
      case 'down': {
        if (lift < WAVE.DOWN_LL) {
          if (this.downSince === null) {
            this.downSince = t;
            this.cand = null;
          }
          // The hips are followed from the touchdown frame itself.
          this.quiet(t, lm);
          if (t - this.downSince < WAVE.DOWN_CONFIRM_MS) return out;
          this.phase = 'settling';
          this.touchAt = this.downSince;
          return this.settled(t, out);
        }
        this.downSince = null;
        this.cand = null;
        if (t - this.heldAt >= WAVE.TOUCHDOWN_WAIT_MS) {
          this.phase = 'over';
          out.push({ kind: 'over', at: t });
        }
        return out;
      }
      case 'settling':
        this.quiet(t, lm);
        return this.settled(t, out);
      default:
        return out;
    }
  }

  /** The hips' quiet: a place they have stayed within QUIET_DRIFT_LL of since `cand.t`. */
  private quiet(t: number, lm: readonly Lm[]): void {
    const x = (hipMidX(lm) * this.base.aspect) / this.base.LL;
    if (this.cand === null || Math.abs(x - this.cand.x) > WAVE.QUIET_DRIFT_LL) this.cand = { t, x };
  }

  private settled(t: number, out: WaveEvent[]): WaveEvent[] {
    if (this.cand !== null && t - this.cand.t >= WAVE.QUIET_MS) {
      this.settleMs = Math.max(0, this.cand.t - this.touchAt);
      this.phase = 'over';
      out.push({ kind: 'over', at: t });
      return out;
    }
    if (t - this.touchAt >= WAVE.SETTLE_MAX_MS + WAVE.QUIET_MS) {
      this.phase = 'over';
      out.push({ kind: 'over', at: t });
    }
    return out;
  }

  /** The settling time in seconds, one decimal, when within SETTLE_MAX_MS. */
  get settleSec(): number | null {
    return this.settleMs !== null && this.settleMs <= WAVE.SETTLE_MAX_MS ? round1(this.settleMs / 1000) : null;
  }
}
