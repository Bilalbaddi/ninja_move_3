/**
 * shikara-sit.ts — reads the held sitting position of the Floating Market
 * (Level 3), frame by frame: how low the hips are held, whether the player has
 * stood up, and whether the hands have come to rest on the thighs. Pure.
 *
 * The source: "Sitting position (Level 3): the hip points staying close to
 * knee height. Hips rising means the person is standing up." The camera check
 * at Level 3 is taken standing tall, so the gap from the hips down to the
 * knees there is the standing thigh. The sit is read as how much of that gap
 * the hips have dropped:
 *
 *   drop   0 standing tall, 1 hips level with the knees (on screen)
 *
 *   low    drop at least LOW_DROP: the player is in the sit (hips back and
 *          down, knees bent). A front camera sees the knees come forward and
 *          the hips go back, which shortens the drop on screen, so the bar for
 *          "low" sits well under the source's "close to knee height".
 *   up     drop back under UP_DROP for UP_CONFIRM_MS: the player has stood up.
 *          One stand-up is one event: the player must sink again (past
 *          REARM_DROP for REARM_MS) before another can count.
 *
 * Between UP_DROP and LOW_DROP the hips are high: not counted as standing, and
 * not yet low enough to start a stretch. Knees the model cannot see are never
 * read as standing: a doubt is never a penalty.
 *
 * Hands on the thighs, from the source ("rest my hands on my thighs in Level
 * 3"): both wrists low, at or under the hips, each on its own side of the
 * body, for HANDS.CONFIRM_MS. A stroke never looks like that: it sweeps both
 * hands down on the SAME side. Counted once, until the hands come away.
 */
import { IDX, vis, type HandsReading, type Lm } from './shikara-geometry';

export const SIT = {
  /** Hips dropped at least this share of the standing thigh: in the sit. */
  LOW_DROP: 0.3,
  /** Back under this: standing ... */
  UP_DROP: 0.12,
  /** ... for this long, ms. */
  UP_CONFIRM_MS: 500,
  /** After a stand-up, sunk past this, for REARM_MS, before another can count. */
  REARM_DROP: 0.24,
  REARM_MS: 250,
  /** The drop the gauge calls "hips at knee height" on screen. */
  TARGET_DROP: 0.6,
  /** Below this visibility a knee or hip is not read. */
  MIN_VIS: 0.3,
  /** The standing thigh is never taken as shorter than this many trunk heights. */
  MIN_THIGH_TRV: 0.3,
} as const;

export const HANDS = {
  /** Both wrists at least this low in the body frame (0 shoulders, 1 hips). */
  V: 0.82,
  /** Each wrist at least this far out on its own side, SW. */
  SIDE_U: 0.08,
  /** The wrists at least this far apart, SW. */
  GAP_SW: 0.4,
  /** And no further out than this (an arm flung wide is not resting), SW. */
  MAX_U: 1.4,
  /** Resting must hold this long, ms. */
  CONFIRM_MS: 800,
  /** The hands away from the thighs this long re-arm the next count, ms. */
  CLEAR_MS: 300,
} as const;

/** The sit as the gauge shows it: low enough, too high, standing, or not seen. */
export type SitState = 'low' | 'high' | 'up' | 'unseen';

export type SitEvent = { kind: 'up' } | { kind: 'rearmed' };

export class SitReader {
  /** The hips' drop toward the knees (0 standing, 1 at knee height); null when it cannot be read. */
  drop: number | null = null;
  /** In the sit this frame. */
  low = false;
  /** Standing this frame (unconfirmed). */
  standing = false;
  /** A stand-up is confirmed and the player has not sunk since. */
  upNow = false;
  /** A new stand-up can count. */
  armed = true;
  private readonly thigh: number;
  private upSince: number | null = null;
  private rearmSince: number | null = null;

  /** `kneeY - hipY` from the standing camera check, and the trunk height (frame-height units). */
  constructor(standingThigh: number, TRv: number) {
    this.thigh = Math.max(standingThigh, SIT.MIN_THIGH_TRV * Math.max(1e-6, TRv), 1e-6);
  }

  get state(): SitState {
    if (this.drop === null) return 'unseen';
    if (this.low) return 'low';
    return this.standing ? 'up' : 'high';
  }

  /** Forget timing in flight (after a gap or a pause). Whether a stand-up is still owed a sink is kept. */
  resetFrames(): void {
    this.upSince = null;
    this.rearmSince = null;
  }

  /** A fresh start (each stretch): no stand-up is owed a sink any more. */
  rearm(): void {
    this.armed = true;
    this.upNow = false;
    this.upSince = null;
    this.rearmSince = null;
  }

  step(lm: readonly Lm[], t: number): SitEvent[] {
    const out: SitEvent[] = [];
    this.drop = this.read(lm);
    const d = this.drop;
    this.low = d !== null && d >= SIT.LOW_DROP;
    this.standing = d !== null && d <= SIT.UP_DROP;

    // Sunk again after a stand-up: another can count.
    if (!this.armed) {
      if (d !== null && d >= SIT.REARM_DROP) {
        this.rearmSince ??= t;
        if (t - this.rearmSince >= SIT.REARM_MS) {
          this.armed = true;
          this.upNow = false;
          this.rearmSince = null;
          out.push({ kind: 'rearmed' });
        }
      } else this.rearmSince = null;
    }

    if (!this.standing) {
      this.upSince = null;
      return out;
    }
    this.upSince ??= t;
    if (this.armed && t - this.upSince >= SIT.UP_CONFIRM_MS) {
      this.armed = false;
      this.upNow = true;
      this.rearmSince = null;
      out.push({ kind: 'up' });
    }
    return out;
  }

  /** The drop from the hips and whichever knees can be seen; null when none can. */
  private read(lm: readonly Lm[]): number | null {
    const ok = (i: number) => {
      const p = lm[i];
      return !!p && Number.isFinite(p.y) && vis(p) >= SIT.MIN_VIS;
    };
    if (!ok(IDX.L_HIP) || !ok(IDX.R_HIP)) return null;
    const knees = [IDX.L_KNEE, IDX.R_KNEE].filter(ok).map(i => lm[i].y);
    if (knees.length === 0) return null;
    const hipY = (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2;
    const kneeY = knees.reduce((a, y) => a + y, 0) / knees.length;
    return 1 - (kneeY - hipY) / this.thigh;
  }
}

export type HandsRestEvent = { kind: 'rest' } | { kind: 'cleared' };

/** Hands resting on the thighs (Level 3). Fed the stroke reader's hands reading. */
export class HandsRestReader {
  /** Both hands low and apart this frame. */
  resting = false;
  /** A rest is confirmed and the hands have not come away since. */
  restNow = false;
  private since: number | null = null;
  private clearSince: number | null = null;

  /** Is this the hands-on-thighs shape? */
  static isResting(h: HandsReading): boolean {
    return h.lv >= HANDS.V && h.rv >= HANDS.V
      && h.lu >= HANDS.SIDE_U && h.ru <= -HANDS.SIDE_U
      && h.lu <= HANDS.MAX_U && h.ru >= -HANDS.MAX_U
      && h.gap >= HANDS.GAP_SW;
  }

  resetFrames(): void {
    this.since = null;
    this.clearSince = null;
  }

  rearm(): void {
    this.restNow = false;
    this.since = null;
    this.clearSince = null;
  }

  /** `active`: a rest can be counted now (in a stretch, and the player is not standing). */
  step(h: HandsReading | null, t: number, active: boolean): HandsRestEvent[] {
    const out: HandsRestEvent[] = [];
    this.resting = !!h && HandsRestReader.isResting(h);
    if (this.restNow) {
      if (!this.resting) {
        this.clearSince ??= t;
        if (t - this.clearSince >= HANDS.CLEAR_MS) {
          this.restNow = false;
          this.clearSince = null;
          out.push({ kind: 'cleared' });
        }
      } else this.clearSince = null;
      return out;
    }
    if (!this.resting || !active) {
      this.since = null;
      return out;
    }
    this.since ??= t;
    if (t - this.since >= HANDS.CONFIRM_MS) {
      this.restNow = true;
      this.since = null;
      out.push({ kind: 'rest' });
    }
    return out;
  }
}
